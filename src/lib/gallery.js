export const DEFAULT_HOST_URL = import.meta.env.VITE_IMAGE_HOST || 'https://opi.karmukil.in/AiKart/';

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

		// Skip thumbnail subfolder links if a server lists them flatly.
		if (segments.length >= 2 && segments.at(-2) === 'th') continue;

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
			thumb: `${base}th/${encodedName}`,
			full: `${base}${encodedName}`,
			date: parseListingDate(rowText)
		});
	}

	entries.sort((a, b) => b.date - a.date || a.name.localeCompare(b.name));
	return entries;
}

/**
 * Fetch gallery images from either a JSON manifest/API or an HTML directory listing.
 * @param {string} [hostUrl]
 */
export async function fetchGalleryImages(hostUrl = DEFAULT_HOST_URL) {
	const base = normalizeBaseUrl(hostUrl);
	const response = await fetch(base);

	if (!response.ok) {
		throw new Error(`HTTP ${response.status} from ${base}`);
	}

	const contentType = response.headers.get('content-type') || '';
	if (contentType.includes('application/json')) {
		const data = await response.json();
		if (!Array.isArray(data)) {
			throw new Error('JSON response must be an array of image entries');
		}
		return data.map((item) => {
			const name = item.name || item.file || 'Artwork';
			const full = item.full?.startsWith('http') ? item.full : `${base}${item.full || name}`;
			const thumb = item.thumb
				? item.thumb.startsWith('http')
					? item.thumb
					: `${base}${item.thumb}`
				: full;
			return {
				name,
				thumb,
				full,
				date: item.date ? new Date(item.date).getTime() || 0 : 0
			};
		});
	}

	const html = await response.text();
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
		{ name: 'Header Animation (Sample)', thumb: '/header.gif', full: '/header.gif', date: 3 },
		{ name: 'Fallback Artwork (Sample)', thumb: '/error.jpg', full: '/error.jpg', date: 2 },
		{ name: 'Favicon Icon (Sample)', thumb: '/favicon.png', full: '/favicon.png', date: 1 }
	];
}
