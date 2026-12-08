export const DEFAULT_HOST_URL = import.meta.env.VITE_IMAGE_HOST || 'https://images.karmukil.in/';

const IMAGE_EXT_RE = /\.(jpg|jpeg|png|gif|webp)$/i;
const NGINX_DATE_RE = /(\d{2}-[A-Za-z]{3}-\d{4}\s+\d{2}:\d{2})/;
const ISO_DATE_RE = /(\d{4}-\d{2}-\d{2}(?:\s+\d{2}:\d{2}(?::\d{2})?)?)/;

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

/**
 * Extract a sortable timestamp from text near a directory listing link.
 * @param {string} text
 * @returns {number}
 */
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
 * Parse an HTML directory listing (Nginx autoindex, simple-http-server, Python http.server, etc.)
 * into normalized gallery image entries.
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
			thumb: `${base}thumbnail/${encodedName}`,
			full: `${base}large/${encodedName}`,
			original: `${base}original/${encodedName}`,
			width: 0,
			height: 0,
			size: 0,
			date: parseListingDate(rowText)
		});
	}

	entries.sort((a, b) => b.date - a.date || a.name.localeCompare(b.name));
	return entries;
}

/**
 * Resolve a relative asset path from images.json against the host base URL.
 * @param {string} base
 * @param {string} rawPath
 * @returns {string}
 */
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
 * Normalize a JSON array of image entries from images.json or an API endpoint.
 * Maps `large` to `full` for lightbox/slideshow display while keeping `original` for downloads.
 * @param {Array<Record<string, any>>} data
 * @param {string} base
 */
function normalizeManifestEntries(data, base) {
	return data.map((item) => {
		const name = item.name || item.file || 'Artwork';
		const largePath = item.large || item.full || item.original || name;
		const thumbPath = item.thumb || largePath;
		const originalPath = item.original || item.full || largePath;

		return {
			name,
			thumb: resolveAssetUrl(base, thumbPath),
			full: resolveAssetUrl(base, largePath),
			original: resolveAssetUrl(base, originalPath),
			width: Number(item.width) || 0,
			height: Number(item.height) || 0,
			size: Number(item.size) || 0,
			date: item.date ? new Date(item.date).getTime() || 0 : 0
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
	return [
		{
			name: 'Celestial Banner (Landscape Sample)',
			thumb: '/header.gif',
			full: '/header.gif',
			original: '/header.gif',
			width: 1200,
			height: 675,
			size: 497215,
			date: 1765190400000
		},
		{
			name: 'Error Horizon (Landscape Sample)',
			thumb: '/error.jpg',
			full: '/error.jpg',
			original: '/error.jpg',
			width: 1280,
			height: 720,
			size: 96619,
			date: 1765104000000
		},
		{
			name: 'AiKart Emblem (Square Sample)',
			thumb: '/favicon.png',
			full: '/favicon.png',
			original: '/favicon.png',
			width: 512,
			height: 512,
			size: 10443,
			date: 1765017600000
		}
	];
}
