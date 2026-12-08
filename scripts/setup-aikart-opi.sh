#!/usr/bin/env bash
set -euo pipefail

# --- Configuration ---
OP_USER="orangepi"
IMAGE_DIR="/home/orangepi/AiKart"
SCRIPT_DIR="/var/www/aikart"
HTTP_PORT="8085"

if [ "${EUID}" -ne 0 ]; then
    echo "Please run as root (e.g. sudo $0)"
    exit 1
fi

if ! id "$OP_USER" >/dev/null 2>&1; then
    echo "User '$OP_USER' does not exist."
    exit 1
fi

# 1. Locate simple-http-server
HTTP_BIN="$(command -v simple-http-server || true)"
if [ -z "$HTTP_BIN" ]; then
    for candidate in \
        "/usr/local/bin/simple-http-server" \
        "/usr/bin/simple-http-server" \
        "/home/$OP_USER/.cargo/bin/simple-http-server"; do
        if [ -x "$candidate" ]; then
            HTTP_BIN="$candidate"
            break
        fi
    done
fi

if [ -z "$HTTP_BIN" ]; then
    echo "Error: simple-http-server not found in PATH, /usr/local/bin, or /home/$OP_USER/.cargo/bin."
    echo "Install it first (e.g. cargo install simple-http-server) and re-run this script."
    exit 1
fi
echo "Using simple-http-server: $HTTP_BIN"

# 2. Ensure required tools (ImageMagick, python3, flock)
MISSING_PKGS=()
if ! command -v magick >/dev/null 2>&1 && ! command -v convert >/dev/null 2>&1; then
    MISSING_PKGS+=(imagemagick)
fi
if ! command -v python3 >/dev/null 2>&1; then
    MISSING_PKGS+=(python3)
fi
if ! command -v flock >/dev/null 2>&1; then
    MISSING_PKGS+=(util-linux)
fi

if [ "${#MISSING_PKGS[@]}" -gt 0 ]; then
    echo "Installing missing packages: ${MISSING_PKGS[*]}"
    apt-get update -qq
    apt-get install -y "${MISSING_PKGS[@]}"
fi

# 3. Create directories & ownership
mkdir -p "$SCRIPT_DIR" "$IMAGE_DIR" "$IMAGE_DIR/original" "$IMAGE_DIR/large" "$IMAGE_DIR/thumbnail"
chown -R "$OP_USER:$OP_USER" "$SCRIPT_DIR" "$IMAGE_DIR"

# 4. Write /var/www/aikart/aikart-sync.sh
cat <<EOF > "$SCRIPT_DIR/aikart-sync.sh"
#!/usr/bin/env bash
set -euo pipefail

BASE_DIR="$IMAGE_DIR"
EOF

cat <<'SYNC_BODY_EOF' >> "$SCRIPT_DIR/aikart-sync.sh"
ORIG_DIR="$BASE_DIR/original"
LARGE_DIR="$BASE_DIR/large"
THUMB_DIR="$BASE_DIR/thumbnail"
MANIFEST="$BASE_DIR/images.json"
LOCK_FILE="/tmp/aikart-sync.lock"
DIRTY_FILE="/tmp/aikart-sync.dirty"

mkdir -p "$ORIG_DIR" "$LARGE_DIR" "$THUMB_DIR"

exec 9>"$LOCK_FILE"
if ! flock -n 9; then
    touch "$DIRTY_FILE"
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

run_sync() {
    sleep 3

    for f in "$BASE_DIR"/*.{jpg,jpeg,png,webp,gif}; do
        [ -f "$f" ] || continue
        fname="$(basename "$f")"
        [[ "$fname" == .* ]] && continue
        mv -f "$f" "$ORIG_DIR/$fname"
    done

    for orig in "$ORIG_DIR"/*.{jpg,jpeg,png,webp,gif}; do
        [ -f "$orig" ] || continue
        fname="$(basename "$orig")"
        [[ "$fname" == .* ]] && continue

        large_out="$LARGE_DIR/${fname}.webp"
        thumb_out="$THUMB_DIR/${fname}.webp"

        if [ ! -f "$large_out" ] || [ "$orig" -nt "$large_out" ]; then
            tmp_large="$LARGE_DIR/.tmp_${fname}.webp"
            "${IM_CONVERT[@]}" "$orig" -auto-orient -strip -quality 82 "$tmp_large"
            mv -f "$tmp_large" "$large_out"
        fi

        if [ ! -f "$thumb_out" ] || [ "$orig" -nt "$thumb_out" ]; then
            tmp_thumb="$THUMB_DIR/.tmp_${fname}.webp"
            "${IM_CONVERT[@]}" "${orig}[0]" -auto-orient -strip -thumbnail '400x400>' -quality 80 "$tmp_thumb"
            mv -f "$tmp_thumb" "$thumb_out"
        fi
    done

    for generated in "$LARGE_DIR"/*.webp "$THUMB_DIR"/*.webp; do
        [ -f "$generated" ] || continue
        gname="$(basename "$generated")"
        orig_name="${gname%.webp}"
        if [ ! -f "$ORIG_DIR/$orig_name" ]; then
            rm -f "$generated"
        fi
    done

    local tmp_json="$BASE_DIR/.tmp_images.json"
    python3 - "$ORIG_DIR" "$LARGE_DIR" "$THUMB_DIR" "$tmp_json" "${IM_IDENTIFY[*]}" <<'PY'
import json, os, subprocess, sys

orig_dir, large_dir, thumb_dir, out_path, identify_cmd = sys.argv[1:6]
identify_parts = identify_cmd.split()
exts = {'.jpg', '.jpeg', '.png', '.webp', '.gif'}

entries = []
for fname in os.listdir(orig_dir):
    if fname.startswith('.'):
        continue
    if os.path.splitext(fname)[1].lower() not in exts:
        continue
    orig_path = os.path.join(orig_dir, fname)
    if not os.path.isfile(orig_path):
        continue

    st = os.stat(orig_path)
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

    large_rel = f"large/{fname}.webp" if os.path.isfile(os.path.join(large_dir, f"{fname}.webp")) else f"original/{fname}"
    thumb_rel = f"thumbnail/{fname}.webp" if os.path.isfile(os.path.join(thumb_dir, f"{fname}.webp")) else large_rel

    entries.append({
        "name": os.path.splitext(fname)[0],
        "thumb": thumb_rel,
        "large": large_rel,
        "original": f"original/{fname}",
        "width": width,
        "height": height,
        "size": st.st_size,
        "date": int(st.st_mtime * 1000)
    })

entries.sort(key=lambda x: (-x["date"], x["name"].lower()))
with open(out_path, "w", encoding="utf-8") as f:
    json.dump(entries, f, ensure_ascii=False, separators=(",", ":"))
PY

    if [ ! -f "$MANIFEST" ] || ! cmp -s "$tmp_json" "$MANIFEST"; then
        mv -f "$tmp_json" "$MANIFEST"
    else
        rm -f "$tmp_json"
    fi
}

while true; do
    rm -f "$DIRTY_FILE"
    run_sync
    [ -f "$DIRTY_FILE" ] || break
done
SYNC_BODY_EOF

chown "$OP_USER:$OP_USER" "$SCRIPT_DIR/aikart-sync.sh"
chmod +x "$SCRIPT_DIR/aikart-sync.sh"

# 5. Create systemd units
cat <<EOF > /etc/systemd/system/aikart-sync.service
[Unit]
Description=Sync AiKart images, thumbnails, and images.json

[Service]
Type=oneshot
User=$OP_USER
Group=$OP_USER
ExecStart=$SCRIPT_DIR/aikart-sync.sh
EOF

cat <<EOF > /etc/systemd/system/aikart-sync.path
[Unit]
Description=Watch AiKart folders for new, changed, or deleted images

[Path]
PathChanged=$IMAGE_DIR
PathChanged=$IMAGE_DIR/original
Unit=aikart-sync.service

[Install]
WantedBy=multi-user.target
EOF

cat <<EOF > /etc/systemd/system/aikart-http.service
[Unit]
Description=AiKart Static Image Server
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=$OP_USER
Group=$OP_USER
WorkingDirectory=$IMAGE_DIR
ExecStart=$HTTP_BIN $IMAGE_DIR -p $HTTP_PORT --cors
Restart=on-failure
RestartSec=3

[Install]
WantedBy=multi-user.target
EOF

# 6. Run initial sync as OP_USER & enable/start services
runuser -u "$OP_USER" -- "$SCRIPT_DIR/aikart-sync.sh"

systemctl daemon-reload
systemctl enable aikart-sync.path aikart-http.service
systemctl restart aikart-sync.path aikart-http.service

echo ""
echo "=== AiKart Setup Complete ==="
echo "aikart-sync.path : $(systemctl is-active aikart-sync.path)"
echo "aikart-http.service: $(systemctl is-active aikart-http.service)"
echo "Test locally with: curl -I http://127.0.0.1:$HTTP_PORT/images.json"
echo "Reminder: ensure cloudflared maps images.karmukil.in -> http://localhost:$HTTP_PORT"