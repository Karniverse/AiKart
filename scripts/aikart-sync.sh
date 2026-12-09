#!/usr/bin/env bash
set -euo pipefail

BASE_DIR="/home/orangepi/AiKart"
ORIG_DIR="$BASE_DIR/original"
LARGE_DIR="$BASE_DIR/large"
THUMB_DIR="$BASE_DIR/thumbnail"
MANIFEST="$BASE_DIR/images.json"
LIST_FILE="/var/www/aikart/image-list.txt"
LOCK_FILE="/tmp/aikart-sync.lock"

mkdir -p "$ORIG_DIR" "$LARGE_DIR" "$THUMB_DIR"

exec 9>"$LOCK_FILE"
if ! flock -n 9; then
    echo "[aikart-sync] Another sync is already running, exiting."
    exit 0
fi

if command -v magick >/dev/null 2>&1; then
    IM_CONVERT=(magick)
    IM_IDENTIFY=(magick identify)
else
    IM_CONVERT=(convert)
    IM_IDENTIFY=(identify)
fi

shopt -s nullglob nocaseglob

has_pending_uploads() {
    local f fname
    for f in "$BASE_DIR"/*.{jpg,jpeg,png,webp,gif}; do
        [ -f "$f" ] || continue
        fname="$(basename "$f")"
        [[ "$fname" == .* ]] && continue
        return 0
    done
    return 1
}

run_sync() {
    echo "[aikart-sync] Checking $BASE_DIR..."

    if has_pending_uploads; then
        sleep 3
        for f in "$BASE_DIR"/*.{jpg,jpeg,png,webp,gif}; do
            [ -f "$f" ] || continue
            fname="$(basename "$f")"
            [[ "$fname" == .* ]] && continue
            echo "[aikart-sync] Moving upload -> original/$fname"
            mv -f "$f" "$ORIG_DIR/$fname"
        done
    fi

    for orig in "$ORIG_DIR"/*.{jpg,jpeg,png,webp,gif}; do
        [ -f "$orig" ] || continue
        fname="$(basename "$orig")"
        [[ "$fname" == .* ]] && continue

        large_out="$LARGE_DIR/${fname}.webp"
        thumb_out="$THUMB_DIR/${fname}.webp"

        if [ ! -f "$large_out" ] || [ "$orig" -nt "$large_out" ]; then
            echo "[aikart-sync] Creating large/$fname.webp"
            tmp_large="/tmp/.aikart_large_${fname}.webp"
            "${IM_CONVERT[@]}" "$orig" -auto-orient -strip -quality 82 "$tmp_large"
            mv -f "$tmp_large" "$large_out"
        fi

        if [ ! -f "$thumb_out" ] || [ "$orig" -nt "$thumb_out" ]; then
            echo "[aikart-sync] Creating thumbnail/$fname.webp"
            tmp_thumb="/tmp/.aikart_thumb_${fname}.webp"
            "${IM_CONVERT[@]}" "${orig}[0]" -auto-orient -strip -thumbnail '400x400>' -quality 80 "$tmp_thumb"
            mv -f "$tmp_thumb" "$thumb_out"
        fi
    done

    for generated in "$LARGE_DIR"/*.webp "$THUMB_DIR"/*.webp; do
        [ -f "$generated" ] || continue
        gname="$(basename "$generated")"
        orig_name="${gname%.webp}"
        if [ ! -f "$ORIG_DIR/$orig_name" ]; then
            echo "[aikart-sync] Removing orphan $gname"
            rm -f "$generated"
        fi
    done

    local tmp_json="/tmp/aikart-images.json"
    local tmp_list="/tmp/aikart-image-list.txt"

    python3 - "$ORIG_DIR" "$LARGE_DIR" "$THUMB_DIR" "$MANIFEST" "$tmp_json" "$tmp_list" "${IM_IDENTIFY[*]}" "${IM_CONVERT[*]}" <<'PY'
import datetime, email.utils, json, os, re, struct, subprocess, sys, zlib

orig_dir, large_dir, thumb_dir, existing_manifest, out_json, out_list, identify_cmd, convert_cmd = sys.argv[1:9]
identify_parts = identify_cmd.split()
convert_parts = convert_cmd.split()
exts = {'.jpg', '.jpeg', '.png', '.webp', '.gif'}

cached_by_orig = {}
if os.path.isfile(existing_manifest):
    try:
        with open(existing_manifest, 'r', encoding='utf-8') as f:
            prev = json.load(f)
        if isinstance(prev, list):
            for item in prev:
                if isinstance(item, dict) and 'original' in item:
                    cached_by_orig[item['original']] = item
    except Exception:
        pass


def read_png_chunks(path):
    chunks = {}
    try:
        with open(path, 'rb') as f:
            if f.read(8) != b'\x89PNG\r\n\x1a\n':
                return chunks
            while True:
                hdr = f.read(8)
                if len(hdr) < 8:
                    break
                length, ctype = struct.unpack('>I4s', hdr)
                if ctype in (b'tEXt', b'zTXt', b'iTXt') and length <= 4 * 1024 * 1024:
                    data = f.read(length)
                    f.read(4)
                    if ctype == b'tEXt' and b'\x00' in data:
                        k, v = data.split(b'\x00', 1)
                        chunks[k.decode('latin-1', 'replace')] = v.decode('utf-8', 'replace')
                    elif ctype == b'zTXt' and b'\x00' in data:
                        k, rest = data.split(b'\x00', 1)
                        if len(rest) > 1:
                            try:
                                val = zlib.decompress(rest[1:]).decode('utf-8', 'replace')
                                chunks[k.decode('latin-1', 'replace')] = val
                            except Exception:
                                pass
                    elif ctype == b'iTXt' and b'\x00' in data:
                        k, rest = data.split(b'\x00', 1)
                        if len(rest) >= 2:
                            comp_flag = rest[0]
                            parts = rest[2:].split(b'\x00', 2)
                            if len(parts) == 3:
                                text_bytes = parts[2]
                                if comp_flag == 1:
                                    try:
                                        text_bytes = zlib.decompress(text_bytes)
                                    except Exception:
                                        text_bytes = b''
                                chunks[k.decode('latin-1', 'replace')] = text_bytes.decode('utf-8', 'replace')
                else:
                    f.seek(length + 4, os.SEEK_CUR)
                    if ctype == b'IEND':
                        break
    except Exception:
        pass
    return chunks


def parse_a1111_params(text):
    text = (text or '').strip()
    if not text:
        return None
    meta = {}
    neg_idx = text.find('Negative prompt:')
    steps_match = re.search(r'(?m)^Steps:\s*', text)

    if neg_idx != -1:
        meta['prompt'] = text[:neg_idx].strip()
        rest = text[neg_idx + len('Negative prompt:'):]
        if steps_match and steps_match.start() > neg_idx:
            rel_steps = steps_match.start() - (neg_idx + len('Negative prompt:'))
            meta['negative'] = rest[:rel_steps].strip()
            footer = rest[rel_steps:].strip()
        else:
            meta['negative'] = rest.strip()
            footer = ''
    elif steps_match:
        meta['prompt'] = text[:steps_match.start()].strip()
        footer = text[steps_match.start():].strip()
    else:
        meta['prompt'] = text
        footer = ''

    if footer:
        for pair in re.split(r',\s*(?=[A-Za-z0-9 _-]+:)', footer):
            if ':' in pair:
                k, v = pair.split(':', 1)
                kl = k.strip().lower()
                val = v.strip()
                if kl == 'steps':
                    meta['steps'] = val
                elif kl == 'sampler':
                    meta['sampler'] = val
                elif kl == 'cfg scale':
                    meta['cfg'] = val
                elif kl == 'seed':
                    meta['seed'] = val
                elif kl == 'model':
                    meta['model'] = val

    return {k: v for k, v in meta.items() if v} or None


def parse_comfy_prompt(raw_json):
    try:
        graph = json.loads(raw_json)
    except Exception:
        return None
    if not isinstance(graph, dict):
        return None

    meta = {}
    prompts = []
    for node in graph.values():
        if not isinstance(node, dict):
            continue
        ctype = node.get('class_type', '')
        inputs = node.get('inputs', {})
        if not isinstance(inputs, dict):
            continue
        if 'CLIPTextEncode' in ctype and isinstance(inputs.get('text'), str):
            t = inputs['text'].strip()
            if t:
                prompts.append(t)
        if 'KSampler' in ctype:
            if 'seed' in inputs and 'seed' not in meta:
                meta['seed'] = str(inputs['seed'])
            elif 'noise_seed' in inputs and 'seed' not in meta:
                meta['seed'] = str(inputs['noise_seed'])
            if 'steps' in inputs and 'steps' not in meta:
                meta['steps'] = str(inputs['steps'])
            if 'cfg' in inputs and 'cfg' not in meta:
                meta['cfg'] = str(inputs['cfg'])
            if 'sampler_name' in inputs and 'sampler' not in meta:
                meta['sampler'] = str(inputs['sampler_name'])
        if ('CheckpointLoader' in ctype or 'UNETLoader' in ctype) and 'model' not in meta:
            mname = inputs.get('ckpt_name') or inputs.get('unet_name')
            if isinstance(mname, str) and mname:
                meta['model'] = mname

    if prompts:
        meta['prompt'] = prompts[0]
        if len(prompts) > 1:
            meta['negative'] = prompts[1]
    return meta or None


def parse_datetime_value(raw):
    val = (raw or '').strip().strip('\x00')
    if not val:
        return 0
    # Handle EXIF format "YYYY:MM:DD HH:MM:SS"
    exif_m = re.match(r'^(\d{4}):(\d{2}):(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?', val)
    if exif_m:
        y, mo, d = int(exif_m.group(1)), int(exif_m.group(2)), int(exif_m.group(3))
        hh = int(exif_m.group(4) or 0)
        mm = int(exif_m.group(5) or 0)
        ss = int(exif_m.group(6) or 0)
        try:
            return int(datetime.datetime(y, mo, d, hh, mm, ss).timestamp() * 1000)
        except Exception:
            pass
    try:
        iso_clean = val.replace('Z', '+00:00')
        dt = datetime.datetime.fromisoformat(iso_clean)
        return int(dt.timestamp() * 1000)
    except Exception:
        pass
    try:
        dt = email.utils.parsedate_to_datetime(val)
        return int(dt.timestamp() * 1000)
    except Exception:
        pass
    return 0


def parse_filename_date(fname):
    stem = os.path.splitext(fname)[0]
    # Matches YYYY-MM-DD[-_ ,T]HH[,._-:]MM([,._-:]SS)? or YYYY-MM-DD
    m = re.search(
        r'(?<!\d)(20\d{2})[-_.](\d{2})[-_.](\d{2})(?:[-_ T](\d{2})[,:._-](\d{2})(?:[,:._-](\d{2}))?)?(?!\d)',
        stem
    )
    if not m:
        # Matches compact IMG_20251218_190832 or 20251218-190832 or 20251218
        m = re.search(
            r'(?<!\d)(20\d{2})(\d{2})(\d{2})(?:[-_ ]?(\d{2})(\d{2})(\d{2})?)?(?!\d)',
            stem
        )
    if not m:
        return 0
    y, mo, d = int(m.group(1)), int(m.group(2)), int(m.group(3))
    hh = int(m.group(4) or 0)
    mm = int(m.group(5) or 0)
    ss = int(m.group(6) or 0)
    if not (2015 <= y <= 2035 and 1 <= mo <= 12 and 1 <= d <= 31 and hh <= 23 and mm <= 59 and ss <= 59):
        return 0
    try:
        return int(datetime.datetime(y, mo, d, hh, mm, ss).timestamp() * 1000)
    except Exception:
        return 0


def extract_creation_date_ms(path, fname, ext, st, png_chunks=None):
    # 1. Embedded EXIF / XMP creation tags (camera, upscaler, Photoshop, etc.)
    try:
        res = subprocess.run(
            identify_parts + [
                '-format',
                '%[EXIF:DateTimeOriginal]\n%[EXIF:CreateDate]\n%[EXIF:DateTimeDigitized]\n%[XMP:CreateDate]\n%[XMP:DateCreated]',
                f'{path}[0]'
            ],
            capture_output=True, text=True, timeout=10
        )
        if res.returncode == 0:
            for line in res.stdout.splitlines():
                ts = parse_datetime_value(line)
                if ts > 0:
                    return ts
    except Exception:
        pass

    # 2. Embedded PNG tEXt / iTXt Creation Time chunks
    if ext == '.png':
        chunks = png_chunks if png_chunks is not None else read_png_chunks(path)
        for key in ('Creation Time', 'creation time', 'CreateDate', 'Created', 'Generation time', 'Date'):
            for ck, cv in chunks.items():
                if ck.lower() == key.lower():
                    ts = parse_datetime_value(cv)
                    if ts > 0:
                        return ts

    # 3. Embedded timestamp inside filename (e.g. 2025-12-18-19,08)
    fname_ts = parse_filename_date(fname)
    if fname_ts > 0:
        return fname_ts

    # 4. Earliest valid filesystem timestamp (preserving pre-upload mtime/birthtime)
    candidates = [st.st_mtime]
    btime = getattr(st, 'st_birthtime', 0)
    if btime and btime > 0:
        candidates.append(btime)
    return int(min(candidates) * 1000)


def extract_ai_meta(path, ext, png_chunks=None):
    if ext == '.png':
        chunks = png_chunks if png_chunks is not None else read_png_chunks(path)
        if 'parameters' in chunks:
            parsed = parse_a1111_params(chunks['parameters'])
            if parsed:
                return parsed
        if 'prompt' in chunks:
            parsed = parse_comfy_prompt(chunks['prompt'])
            if parsed:
                return parsed
    try:
        res = subprocess.run(
            identify_parts + ['-format', '%[EXIF:UserComment]\n%[EXIF:ImageDescription]', f'{path}[0]'],
            capture_output=True, text=True, timeout=10
        )
        if res.returncode == 0:
            raw = res.stdout.strip()
            if raw.startswith('UNICODE'):
                raw = raw[7:].strip('\x00 ').strip()
            elif raw.startswith('ASCII'):
                raw = raw[5:].strip('\x00 ').strip()
            if 'Steps:' in raw or 'Negative prompt:' in raw:
                return parse_a1111_params(raw)
    except Exception:
        pass
    return None


def extract_dominant_colors(sample_path):
    try:
        res = subprocess.run(
            convert_parts + [f'{sample_path}[0]', '-resize', '64x64!', '-colors', '6', '-depth', '8', '-format', '%c', 'histogram:info:-'],
            capture_output=True, text=True, timeout=10
        )
        if res.returncode != 0:
            return []
        buckets = []
        for line in res.stdout.splitlines():
            m = re.search(r'^\s*(\d+):.*#([0-9A-Fa-f]{6})', line)
            if m:
                count = int(m.group(1))
                hex_code = f'#{m.group(2).lower()}'
                buckets.append((count, hex_code))
        buckets.sort(reverse=True)

        picked = []
        for _, hex_code in buckets:
            r, g, b = int(hex_code[1:3], 16), int(hex_code[3:5], 16), int(hex_code[5:7], 16)
            if any(((r - pr) ** 2 + (g - pg) ** 2 + (b - pb) ** 2) ** 0.5 < 36 for pr, pg, pb in picked):
                continue
            picked.append((r, g, b))
            if len(picked) >= 4:
                break
        return [f'#{r:02x}{g:02x}{b:02x}' for r, g, b in picked]
    except Exception:
        return []


entries = []
filenames = []

for fname in os.listdir(orig_dir):
    if fname.startswith('.'):
        continue
    ext = os.path.splitext(fname)[1].lower()
    if ext not in exts:
        continue
    orig_path = os.path.join(orig_dir, fname)
    if not os.path.isfile(orig_path):
        continue

    filenames.append(fname)
    st = os.stat(orig_path)
    mtime_ms = int(st.st_mtime * 1000)
    orig_rel = f"original/{fname}"

    thumb_abs = os.path.join(thumb_dir, f"{fname}.webp")
    large_abs = os.path.join(large_dir, f"{fname}.webp")
    large_rel = f"large/{fname}.webp" if os.path.isfile(large_abs) else orig_rel
    thumb_rel = f"thumbnail/{fname}.webp" if os.path.isfile(thumb_abs) else large_rel

    cached = cached_by_orig.get(orig_rel)
    if (
        cached
        and cached.get('size') == st.st_size
        and cached.get('added') == mtime_ms
        and 'created' in cached
        and 'colors' in cached
    ):
        width = int(cached.get('width') or 0)
        height = int(cached.get('height') or 0)
        created_ms = int(cached.get('created') or mtime_ms)
        ai_meta = cached.get('meta')
        colors = cached.get('colors') or []
    else:
        width, height = 0, 0
        try:
            res = subprocess.run(
                identify_parts + ['-format', '%w %h', f'{orig_path}[0]'],
                capture_output=True, text=True, timeout=10
            )
            if res.returncode == 0:
                parts = res.stdout.strip().split()
                if len(parts) >= 2:
                    width, height = int(parts[0]), int(parts[1])
        except Exception:
            pass
        png_chunks = read_png_chunks(orig_path) if ext == '.png' else None
        created_ms = extract_creation_date_ms(orig_path, fname, ext, st, png_chunks)
        ai_meta = extract_ai_meta(orig_path, ext, png_chunks)
        sample_for_colors = thumb_abs if os.path.isfile(thumb_abs) else orig_path
        colors = extract_dominant_colors(sample_for_colors)

    entry = {
        "name": os.path.splitext(fname)[0],
        "thumb": thumb_rel,
        "large": large_rel,
        "original": orig_rel,
        "width": width,
        "height": height,
        "size": st.st_size,
        "date": created_ms,
        "created": created_ms,
        "added": mtime_ms,
        "colors": colors
    }
    if ai_meta:
        entry["meta"] = ai_meta

    entries.append(entry)

entries.sort(key=lambda x: (-x["date"], x["name"].lower()))
with open(out_json, "w", encoding="utf-8") as f:
    json.dump(entries, f, ensure_ascii=False, separators=(",", ":"))

filenames.sort(key=str.lower)
with open(out_list, "w", encoding="utf-8") as f:
    for name in filenames:
        f.write(f"{name}\n")
PY

    if [ ! -f "$MANIFEST" ] || ! cmp -s "$tmp_json" "$MANIFEST"; then
        echo "[aikart-sync] Updating images.json"
        mv -f "$tmp_json" "$MANIFEST"
    else
        rm -f "$tmp_json"
    fi

    if [ ! -f "$LIST_FILE" ] || ! cmp -s "$tmp_list" "$LIST_FILE"; then
        echo "[aikart-sync] Updating $LIST_FILE"
        mv -f "$tmp_list" "$LIST_FILE"
    else
        rm -f "$tmp_list"
    fi
}

while true; do
    run_sync
    has_pending_uploads || break
done

echo "[aikart-sync] Done."
