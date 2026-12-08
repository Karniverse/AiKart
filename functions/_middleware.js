const DEFAULT_IMAGE_HOST = 'https://images.karmukil.in/';

function normalizeBase(url) {
	return url.endsWith('/') ? url : `${url}/`;
}

function resolveAbsoluteUrl(base, rawPath) {
	if (!rawPath) return '';
	if (/^https?:\/\//i.test(rawPath)) return rawPath;
	const cleanPath = String(rawPath).replace(/^\/+/, '');
	const encodedPath = cleanPath
		.split('/')
		.map((segment) => encodeURIComponent(segment))
		.join('/');
	return `${base}${encodedPath}`;
}

function formatDisplayTitle(rawName, meta) {
	const name = (rawName || 'Artwork').trim();
	const isTechnicalName =
		/^(?:upscaled|seedvr2|comfyui|img|image|output|txt2img|img2img)[_-]/i.test(name) ||
		/^\d{4}[-_]\d{2}[-_]\d{2}/.test(name);

	if (isTechnicalName && meta?.prompt) {
		const cleanPrompt = meta.prompt.replace(/\s+/g, ' ').replace(/[,\s.;:]+$/, '').trim();
		const words = cleanPrompt.split(' ').slice(0, 8).join(' ');
		if (words.length >= 6) {
			return cleanPrompt.length > words.length ? `${words}…` : words;
		}
	}

	const cleaned = name
		.replace(/^\d{1,6}[-_]+/, '')
		.replace(/[-_](?:[A-Za-z0-9.]+XL|[A-Za-z0-9._]*v\d+[A-Za-z0-9._]*)[-_]\d{5,}$/i, '')
		.replace(/[-_]\d{6,}$/, '')
		.replace(/[_]+/g, ' ')
		.replace(/\s*[-–]\s*$/, '')
		.replace(/\s+/g, ' ')
		.trim();

	return cleaned || name;
}

export async function onRequest(context) {
	const { request, env } = context;

	if (request.method !== 'GET' && request.method !== 'HEAD') {
		return context.next();
	}

	const url = new URL(request.url);
	const artParam = url.searchParams.get('art')?.trim();
	const response = await context.next();

	if (!artParam) {
		return response;
	}

	const contentType = response.headers.get('content-type') || '';
	if (!contentType.includes('text/html')) {
		return response;
	}

	try {
		const hostBase = normalizeBase(env.VITE_IMAGE_HOST || DEFAULT_IMAGE_HOST);
		const manifestRes = await fetch(`${hostBase}images.json`, {
			signal: AbortSignal.timeout(2500),
			headers: { Accept: 'application/json' }
		});

		if (!manifestRes.ok) {
			return response;
		}

		const items = await manifestRes.json();
		if (!Array.isArray(items)) {
			return response;
		}

		const targetLower = artParam.toLowerCase();
		const match = items.find((item) => (item?.name || '').toLowerCase() === targetLower);
		if (!match) {
			return response;
		}

		const displayTitle = formatDisplayTitle(match.name, match.meta);
		const title = `${displayTitle} — AiKart`;
		const imageUrl = resolveAbsoluteUrl(
			hostBase,
			match.large || match.full || match.thumb || match.original
		);

		const descParts = [];
		if (match.width && match.height) descParts.push(`${match.width}×${match.height}`);
		if (match.meta?.model) descParts.push(`Model: ${match.meta.model}`);
		if (match.meta?.prompt) descParts.push(match.meta.prompt.slice(0, 140));
		const description =
			descParts.join(' · ') || 'High-resolution AI artwork wallpaper on AiKart by KarMukil.';

		if (!imageUrl) {
			return response;
		}

		return new HTMLRewriter()
			.on('title', {
				element(el) {
					el.setInnerContent(title);
				}
			})
			.on('meta[property="og:title"]', {
				element(el) {
					el.setAttribute('content', title);
				}
			})
			.on('meta[property="og:description"]', {
				element(el) {
					el.setAttribute('content', description);
				}
			})
			.on('meta[property="og:image"]', {
				element(el) {
					el.setAttribute('content', imageUrl);
				}
			})
			.on('meta[property="og:url"]', {
				element(el) {
					el.setAttribute('content', url.toString());
				}
			})
			.on('meta[name="twitter:title"]', {
				element(el) {
					el.setAttribute('content', title);
				}
			})
			.on('meta[name="twitter:description"]', {
				element(el) {
					el.setAttribute('content', description);
				}
			})
			.on('meta[name="twitter:image"]', {
				element(el) {
					el.setAttribute('content', imageUrl);
				}
			})
			.transform(response);
	} catch {
		return response;
	}
}
