export const DEFAULT_HOST_URL = import.meta.env.VITE_IMAGE_HOST || 'https://images.karmukil.in/';

const IMAGE_EXT_RE = /\.(jpg|jpeg|png|gif|webp)$/i;
const NGINX_DATE_RE = /(\d{2}-[A-Za-z]{3}-\d{4}\s+\d{2}:\d{2})/;
const ISO_DATE_RE = /(\d{4}-\d{2}-\d{2}(?:\s+\d{2}:\d{2}(?::\d{2})?)?)/;
const FAVORITES_STORAGE_KEY = 'aikart-favorites';

/**
 * Normalize a base URL so it always ends with a trailing slash.
 * @param {string} url
 * @returns {string}
 */
export function normalizeBaseUrl(url) {
	return url.endsWith('/') ? url : `${url}/`;
}

/**
 * Format byte count into a human-readable label.
 * @param {number} bytes
 * @returns {string}
 */
export function formatBytes(bytes) {
	if (!bytes || bytes <= 0) return '';
	const units = ['B', 'KB', 'MB', 'GB'];
	let idx = 0;
	let value = bytes;
	while (value >= 1024 && idx < units.length - 1) {
		value /= 1024;
		idx += 1;
	}
	return `${value >= 10 || idx === 0 ? value.toFixed(0) : value.toFixed(1)} ${units[idx]}`;
}

/**
 * Format a timestamp in milliseconds as a concise date string.
 * @param {number} timestamp
 * @returns {string}
 */
export function formatDate(timestamp) {
	if (!timestamp || timestamp <= 0) return '';
	try {
		return new Intl.DateTimeFormat(undefined, {
			year: 'numeric',
			month: 'short',
			day: 'numeric'
		}).format(new Date(timestamp));
	} catch {
		return '';
	}
}

export const COLOR_BUCKETS = [
	{ id: 'all', label: 'All Colors', swatch: '' },
	{ id: 'crimson', label: 'Crimson', swatch: '#f43f5e' },
	{ id: 'amber', label: 'Amber', swatch: '#f59e0b' },
	{ id: 'emerald', label: 'Emerald', swatch: '#10b981' },
	{ id: 'teal', label: 'Teal', swatch: '#06b6d4' },
	{ id: 'blue', label: 'Cobalt', swatch: '#3b82f6' },
	{ id: 'violet', label: 'Violet', swatch: '#8b5cf6' },
	{ id: 'mono', label: 'Mono', swatch: '#94a3b8' }
];

/**
 * Map a #RRGGBB hex color into a perceptual color bucket for swatch filtering.
 * @param {string} hex
 * @returns {string}
 */
export function getColorBucket(hex) {
	const match = /^#?([0-9a-f]{6})$/i.exec((hex || '').trim());
	if (!match) return 'mono';

	const num = parseInt(match[1], 16);
	const r = ((num >> 16) & 255) / 255;
	const g = ((num >> 8) & 255) / 255;
	const b = (num & 255) / 255;

	const max = Math.max(r, g, b);
	const min = Math.min(r, g, b);
	const delta = max - min;
	const l = (max + min) / 2;
	const s = delta === 0 ? 0 : delta / (1 - Math.abs(2 * l - 1));

	if (s < 0.14 || l < 0.08 || l > 0.94) return 'mono';

	let h = 0;
	if (delta !== 0) {
		if (max === r) h = ((g - b) / delta) % 6;
		else if (max === g) h = (b - r) / delta + 2;
		else h = (r - g) / delta + 4;
		h = Math.round(h * 60);
		if (h < 0) h += 360;
	}

	if (h < 20 || h >= 335) return 'crimson';
	if (h < 68) return 'amber';
	if (h < 155) return 'emerald';
	if (h < 200) return 'teal';
	if (h < 252) return 'blue';
	return 'violet';
}

/**
 * Check if any extracted palette color on an artwork matches the selected bucket.
 * @param {string[]} colors
 * @param {string} bucket
 * @returns {boolean}
 */
export function matchesColorBucket(colors, bucket) {
	if (!bucket || bucket === 'all') return true;
	if (!Array.isArray(colors) || colors.length === 0) return false;
	return colors.some((hex) => getColorBucket(hex) === bucket);
}

/**
 * Check whether an artwork's aspect ratio fits the user's screen comfortably.
 * @param {number} width
 * @param {number} height
 * @param {number} screenRatio
 * @returns {boolean}
 */
export function matchesScreenAspect(width, height, screenRatio) {
	if (!width || !height || !screenRatio) return false;
	const artRatio = width / height;
	const sameOrientation = (screenRatio >= 1 && artRatio >= 0.95) || (screenRatio < 1 && artRatio <= 1.05);
	if (!sameOrientation) return false;
	const ratioDiff = Math.max(screenRatio / artRatio, artRatio / screenRatio);
	return ratioDiff <= 1.5;
}

/**
 * Boost a #RRGGBB hex color's saturation and lightness so ambient glows stay vivid
 * even when an artwork's dominant palette contains dark shadows.
 * @param {string} hex
 * @returns {string}
 */
export function boostGlowColor(hex) {
	const match = /^#?([0-9a-f]{6})$/i.exec((hex || '').trim());
	if (!match) return '#8b5cf6';

	const num = parseInt(match[1], 16);
	let r = ((num >> 16) & 255) / 255;
	let g = ((num >> 8) & 255) / 255;
	let b = (num & 255) / 255;

	const max = Math.max(r, g, b);
	const min = Math.min(r, g, b);
	const delta = max - min;
	let l = (max + min) / 2;
	let s = delta === 0 ? 0 : delta / (1 - Math.abs(2 * l - 1));

	let h = 0;
	if (delta !== 0) {
		if (max === r) h = ((g - b) / delta) % 6;
		else if (max === g) h = (b - r) / delta + 2;
		else h = (r - g) / delta + 4;
		h /= 6;
		if (h < 0) h += 1;
	} else {
		h = 0.72; // Neutral grays lift gently toward soft violet
	}

	s = Math.max(s, 0.72);
	l = Math.max(0.52, Math.min(0.68, l < 0.4 ? 0.56 : l));

	const hue2rgb = (p, q, t) => {
		if (t < 0) t += 1;
		if (t > 1) t -= 1;
		if (t < 1 / 6) return p + (q - p) * 6 * t;
		if (t < 1 / 2) return q;
		if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
		return p;
	};

	const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
	const p = 2 * l - q;
	const nr = Math.round(hue2rgb(p, q, h + 1 / 3) * 255);
	const ng = Math.round(hue2rgb(p, q, h) * 255);
	const nb = Math.round(hue2rgb(p, q, h - 1 / 3) * 255);

	return `#${nr.toString(16).padStart(2, '0')}${ng.toString(16).padStart(2, '0')}${nb.toString(16).padStart(2, '0')}`;
}

/**
 * Build a human-friendly display title from a raw AI artwork filename (and optional prompt),
 * while leaving `image.name` intact for search, `?art=` links, and original downloads.
 * @param {string} rawName
 * @param {{ prompt?: string } | null} [meta]
 * @returns {string}
 */
export function formatDisplayTitle(rawName, meta = null) {
	const name = (rawName || 'Artwork').trim();
	const isTechnicalName = /^(?:upscaled|seedvr2|comfyui|img|image|output|txt2img|img2img)[_-]/i.test(name) ||
		/^\d{4}[-_]\d{2}[-_]\d{2}/.test(name);

	if (isTechnicalName && meta?.prompt) {
		const cleanPrompt = meta.prompt
			.replace(/\s+/g, ' ')
			.replace(/[,\s.;:]+$/, '')
			.trim();
		const words = cleanPrompt.split(' ').slice(0, 8).join(' ');
		if (words.length >= 6) {
			return cleanPrompt.length > words.length ? `${words}…` : words;
		}
	}

	let cleaned = name
		.replace(/^\d{1,6}[-_]+/, '')
		.replace(/[-_](?:[A-Za-z0-9.]+XL|[A-Za-z0-9._]*v\d+[A-Za-z0-9._]*)[-_]\d{5,}$/i, '')
		.replace(/[-_]\d{6,}$/, '')
		.replace(/[_]+/g, ' ')
		.replace(/\s*[-–]\s*$/, '')
		.replace(/\s+/g, ' ')
		.trim();

	return cleaned || name;
}

/**
 * Determine image orientation from pixel dimensions.
 * @param {number} width
 * @param {number} height
 * @returns {'portrait' | 'landscape' | 'square' | 'unknown'}
 */
export function getOrientation(width, height) {
	if (!width || !height) return 'unknown';
	const ratio = width / height;
	if (ratio > 1.05) return 'landscape';
	if (ratio < 0.95) return 'portrait';
	return 'square';
}

/**
 * Load saved favorite artwork keys from localStorage.
 * @returns {string[]}
 */
export function loadFavoriteNames() {
	try {
		const raw = localStorage.getItem(FAVORITES_STORAGE_KEY);
		const parsed = raw ? JSON.parse(raw) : [];
		return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
	} catch {
		return [];
	}
}

/**
 * Persist favorite artwork keys to localStorage.
 * @param {string[]} names
 */
export function saveFavoriteNames(names) {
	try {
		localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(names));
	} catch {
		// Ignore storage errors in restricted environments.
	}
}

/**
 * Build a shareable URL pointing to a specific artwork in the Lightbox.
 * @param {{ name: string }} image
 * @returns {string}
 */
export function buildShareUrl(image) {
	const url = new URL(window.location.href);
	url.searchParams.set('art', image.name);
	return url.toString();
}

/**
 * Trigger a browser download for the original artwork file via CORS Blob fetch,
 * falling back to opening the URL in a new tab if cross-origin Blob fetch fails.
 * @param {{ name: string, original?: string, full: string }} image
 */
export async function downloadOriginalImage(image) {
	const url = image.original || image.full;
	if (!url) return;

	const rawSegment = url.split('?')[0].split('/').pop() || `${image.name}.png`;
	let filename = rawSegment;
	try {
		filename = decodeURIComponent(rawSegment);
	} catch {
		// Keep raw segment when URI decoding fails.
	}

	try {
		const response = await fetch(url);
		if (!response.ok) throw new Error(`HTTP ${response.status}`);
		const blob = await response.blob();
		const objectUrl = URL.createObjectURL(blob);
		const link = document.createElement('a');
		link.href = objectUrl;
		link.download = filename;
		document.body.appendChild(link);
		link.click();
		link.remove();
		setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
	} catch {
		window.open(url, '_blank', 'noopener,noreferrer');
	}
}

function parseListingDate(text) {
	const nginxMatch = text.match(NGINX_DATE_RE);
	if (nginxMatch) {
		const parsed = Date.parse(nginxMatch[1].replace(/-/g, ' '));
		if (!Number.isNaN(parsed)) return parsed;
	}

	const isoMatch = text.match(ISO_DATE_RE);
	if (isoMatch) {
		const parsed = Date.parse(isoMatch[1]);
		if (!Number.isNaN(parsed)) return parsed;
	}

	return 0;
}

/**
 * Parse an HTML directory listing into normalized gallery image entries.
 * @param {string} html
 * @param {string} baseUrl
 */
export function parseHtmlDirectoryListing(html, baseUrl) {
	const base = normalizeBaseUrl(baseUrl);
	const doc = new DOMParser().parseFromString(html, 'text/html');
	const links = Array.from(doc.querySelectorAll('a[href]'));
	const seen = new Set();
	const entries = [];

	for (const link of links) {
		const rawHref = link.getAttribute('href') || '';
		if (!rawHref || rawHref.startsWith('?') || rawHref.startsWith('#') || rawHref === '../') {
			continue;
		}

		const cleanHref = rawHref.split('?')[0].split('#')[0];
		if (!IMAGE_EXT_RE.test(cleanHref)) continue;

		const segments = cleanHref.split('/').filter(Boolean);
		const encodedName = segments.at(-1);
		if (!encodedName || seen.has(encodedName)) continue;

		const parentDir = segments.at(-2);
		if (segments.length >= 2 && (parentDir === 'th' || parentDir === 'thumbnail' || parentDir === 'large')) {
			continue;
		}

		seen.add(encodedName);

		let decodedName = encodedName;
		try {
			decodedName = decodeURIComponent(encodedName);
		} catch {
			// Keep raw filename if malformed URI encoding appears.
		}

		const rowText =
			link.closest('tr')?.textContent ||
			link.nextSibling?.textContent ||
			link.parentElement?.textContent ||
			'';

		entries.push({
			name: decodedName,
			title: formatDisplayTitle(decodedName),
			thumb: `${base}thumbnail/${encodedName}`,
			full: `${base}large/${encodedName}`,
			original: `${base}original/${encodedName}`,
			width: 0,
			height: 0,
			size: 0,
			date: parseListingDate(rowText),
			meta: null,
			colors: []
		});
	}

	entries.sort((a, b) => b.date - a.date || a.name.localeCompare(b.name));
	return entries;
}

function resolveAssetUrl(base, rawPath) {
	if (/^https?:\/\//i.test(rawPath)) return rawPath;
	const cleanPath = rawPath.replace(/^\/+/, '');
	const encodedPath = cleanPath
		.split('/')
		.map((segment) => encodeURIComponent(segment))
		.join('/');
	return `${base}${encodedPath}`;
}

/**
 * Extract an embedded creation timestamp from common artwork filename patterns
 * (e.g. "Upscaled_2025-12-18-19,08_..." or "IMG_20251218_190832").
 * @param {string} name
 * @returns {number}
 */
export function parseFilenameDateMs(name) {
	const raw = (name || '').trim();
	const sepMatch =
		/(?<!\d)(20\d{2})[-_.](\d{2})[-_.](\d{2})(?:[-_ T](\d{2})[,:._-](\d{2})(?:[,:._-](\d{2}))?)?(?!\d)/.exec(
			raw
		);
	const compactMatch = !sepMatch
		? /(?<!\d)(20\d{2})(\d{2})(\d{2})(?:[-_ ]?(\d{2})(\d{2})(\d{2})?)?(?!\d)/.exec(raw)
		: null;
	const match = sepMatch || compactMatch;
	if (!match) return 0;

	const year = Number(match[1]);
	const month = Number(match[2]);
	const day = Number(match[3]);
	const hour = Number(match[4] || 0);
	const minute = Number(match[5] || 0);
	const second = Number(match[6] || 0);
	if (year < 2015 || year > 2035 || month < 1 || month > 12 || day < 1 || day > 31) return 0;
	if (hour > 23 || minute > 59 || second > 59) return 0;

	const ms = new Date(year, month - 1, day, hour, minute, second).getTime();
	return Number.isNaN(ms) ? 0 : ms;
}

function normalizeManifestEntries(data, base) {
	return data.map((item) => {
		const name = item.name || item.file || 'Artwork';
		const largePath = item.large || item.full || item.original || name;
		const thumbPath = item.thumb || largePath;
		const originalPath = item.original || item.full || largePath;

		const meta = item.meta && typeof item.meta === 'object' ? item.meta : null;
		const rawDate = item.date ? new Date(item.date).getTime() || 0 : 0;
		const added = item.added ? new Date(item.added).getTime() || 0 : rawDate;
		const created = item.created
			? new Date(item.created).getTime() || 0
			: parseFilenameDateMs(name) || rawDate;
		const displayDate = created || rawDate;

		return {
			name,
			title: formatDisplayTitle(name, meta),
			thumb: resolveAssetUrl(base, thumbPath),
			full: resolveAssetUrl(base, largePath),
			original: resolveAssetUrl(base, originalPath),
			width: Number(item.width) || 0,
			height: Number(item.height) || 0,
			size: Number(item.size) || 0,
			date: displayDate,
			created: displayDate,
			added: added || displayDate,
			meta,
			colors: Array.isArray(item.colors)
				? item.colors.filter((c) => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c))
				: []
		};
	});
}

/**
 * Fetch gallery images from `images.json` (or fall back to an HTML directory listing on 404).
 * @param {string} [hostUrl]
 */
export async function fetchGalleryImages(hostUrl = DEFAULT_HOST_URL) {
	const isDirectJson = /\.json($|\?)/i.test(hostUrl);
	const base = isDirectJson
		? normalizeBaseUrl(hostUrl.replace(/[^/]+(\?.*)?$/, ''))
		: normalizeBaseUrl(hostUrl);
	const manifestUrl = isDirectJson ? hostUrl : `${base}images.json`;

	const response = await fetch(manifestUrl, { cache: 'no-cache' });

	if (response.ok) {
		const contentType = response.headers.get('content-type') || '';
		if (contentType.includes('application/json') || isDirectJson || manifestUrl.endsWith('images.json')) {
			const data = await response.json();
			if (!Array.isArray(data)) {
				throw new Error('images.json must contain a JSON array');
			}
			const entries = normalizeManifestEntries(data, base);
			entries.sort((a, b) => b.date - a.date || a.name.localeCompare(b.name));
			return entries;
		}
	}

	if (response.status !== 404 || isDirectJson) {
		throw new Error(`HTTP ${response.status} from ${manifestUrl}`);
	}

	const fallbackResponse = await fetch(base);
	if (!fallbackResponse.ok) {
		throw new Error(`HTTP ${fallbackResponse.status} from ${base}`);
	}

	const html = await fallbackResponse.text();
	const entries = parseHtmlDirectoryListing(html, base);
	if (entries.length === 0) {
		throw new Error(`No images found in listing at ${base}`);
	}
	return entries;
}

/**
 * Local sample entries using bundled static assets for offline UI testing.
 */
export function getSampleImages() {
	const samples = [
		{
			name: '2310-An old, abandoned lighthouse stands tall-animaPencilXL_v500-475840262',
			thumb: '/header.gif',
			full: '/header.gif',
			original: '/header.gif',
			width: 1200,
			height: 675,
			size: 497215,
			date: 1765190400000,
			colors: ['#8b5cf6', '#38bdf8', '#1e1b4b'],
			meta: {
				prompt:
					'ethereal cosmic aurora swirling over futuristic glass spires, volumetric lighting, ultra detailed digital art, 8k',
				negative: 'blurry, lowres, watermark, distorted text',
				model: 'animaPencilXL_v500',
				seed: '475840262',
				steps: '28',
				sampler: 'DPM++ 2M Karras',
				cfg: '7.0'
			}
		},
		{
			name: 'Upscaled_2025-12-18-19,08_zImageTurboAIO_46880646565862',
			thumb: '/error.jpg',
			full: '/error.jpg',
			original: '/error.jpg',
			width: 1280,
			height: 720,
			size: 96619,
			date: 1765104000000,
			colors: ['#f59e0b', '#f43f5e', '#292524'],
			meta: null
		},
		{
			name: 'AiKart Emblem (Square Sample)',
			thumb: '/favicon.png',
			full: '/favicon.png',
			original: '/favicon.png',
			width: 512,
			height: 512,
			size: 10443,
			date: 1765017600000,
			colors: ['#14b8a6', '#3b82f6', '#0f172a'],
			meta: {
				prompt: 'minimalist neon monogram crest on dark obsidian background, crisp vector lines',
				model: 'flux-dev-fp8',
				seed: '91827364'
			}
		}
	];

	return samples.map((item) => {
		const created = parseFilenameDateMs(item.name) || item.date;
		return {
			...item,
			date: created,
			created,
			added: item.date,
			title: formatDisplayTitle(item.name, item.meta)
		};
	});
}

/**
 * Check whether any element is currently displayed in browser fullscreen mode.
 * @returns {boolean}
 */
export function isFullscreenActive() {
	if (typeof document === 'undefined') return false;
	return Boolean(document.fullscreenElement || document.webkitFullscreenElement);
}

/**
 * Exit browser fullscreen mode if currently active.
 * @returns {Promise<void>}
 */
export async function exitFullscreenIfActive() {
	if (!isFullscreenActive()) return;
	try {
		if (document.exitFullscreen) {
			await document.exitFullscreen();
		} else if (document.webkitExitFullscreen) {
			document.webkitExitFullscreen();
		}
	} catch {
		// Ignore fullscreen exit rejections from sandboxed/unsupported environments.
	}
}

/**
 * Toggle browser fullscreen mode for a given element (defaults to documentElement).
 * @param {HTMLElement | null} [targetEl]
 * @returns {Promise<boolean>}
 */
export async function toggleFullscreen(targetEl = null) {
	if (typeof document === 'undefined') return false;
	if (isFullscreenActive()) {
		await exitFullscreenIfActive();
		return false;
	}
	const el = targetEl || document.documentElement;
	try {
		if (el.requestFullscreen) {
			await el.requestFullscreen();
			return true;
		}
		if (el.webkitRequestFullscreen) {
			el.webkitRequestFullscreen();
			return true;
		}
	} catch {
		// Ignore fullscreen request rejections from blocked/unsupported contexts.
	}
	return isFullscreenActive();
}
