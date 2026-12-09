<script>
	import { boostGlowColor, downloadOriginalImage, formatBytes } from '#lib/gallery.js';

	let {
		image,
		isFavorite = false,
		ambientGlow = true,
		viewTransitionActive = false,
		onOpen = () => {},
		onToggleFavorite = () => {}
	} = $props();

	let loaded = $state(false);
	let downloading = $state(false);
	let tiltX = $state(0);
	let tiltY = $state(0);
	let glareX = $state(50);
	let glareY = $state(50);
	let hovering = $state(false);

	let aspectStyle = $derived(
		image.width > 0 && image.height > 0 ? `aspect-ratio: ${image.width} / ${image.height};` : ''
	);

	let cardTransformStyle = $derived.by(() => {
		if (!ambientGlow) {
			return hovering
				? `transform: perspective(900px) rotateX(${tiltX.toFixed(2)}deg) rotateY(${tiltY.toFixed(2)}deg) translateY(-3px);`
				: '';
		}
		const c1 = boostGlowColor(image.colors?.[0] || '#8b5cf6');
		const c2 = boostGlowColor(image.colors?.[1] || image.colors?.[0] || '#38bdf8');
		const glowVar = `--card-glow-1: ${c1}; --card-glow-2: ${c2};`;
		if (hovering) {
			return `${glowVar} transform: perspective(900px) rotateX(${tiltX.toFixed(2)}deg) rotateY(${tiltY.toFixed(2)}deg) translateY(-4px);`;
		}
		return glowVar;
	});

	let glareStyle = $derived(
		`background: radial-gradient(circle at ${glareX}% ${glareY}%, rgba(255,255,255,0.22) 0%, rgba(167,139,250,0.09) 35%, transparent 68%);`
	);

	let metaLabel = $derived.by(() => {
		const parts = [];
		if (image.width > 0 && image.height > 0) parts.push(`${image.width}×${image.height}`);
		if (image.size > 0) parts.push(formatBytes(image.size));
		return parts.join(' · ');
	});

	function handlePointerMove(event) {
		if (event.pointerType && event.pointerType !== 'mouse') return;
		const rect = event.currentTarget.getBoundingClientRect();
		const px = (event.clientX - rect.left) / rect.width;
		const py = (event.clientY - rect.top) / rect.height;
		tiltY = (px - 0.5) * 9;
		tiltX = (0.5 - py) * 9;
		glareX = Math.round(px * 100);
		glareY = Math.round(py * 100);
		hovering = true;
	}

	function handlePointerLeave() {
		hovering = false;
		tiltX = 0;
		tiltY = 0;
	}

	async function handleDownload(event) {
		event.stopPropagation();
		if (downloading) return;
		downloading = true;
		try {
			await downloadOriginalImage(image);
		} finally {
			downloading = false;
		}
	}

	function handleFavClick(event) {
		event.stopPropagation();
		onToggleFavorite(image);
	}
</script>

<article
	class="card"
	class:tilting={hovering}
	style={cardTransformStyle}
	onpointermove={handlePointerMove}
	onpointerleave={handlePointerLeave}
>
	<button
		type="button"
		class="image-trigger"
		style={aspectStyle}
		onclick={onOpen}
		aria-label={`View ${image.title || image.name}`}
	>
		{#if !loaded}
			<div class="skeleton" aria-hidden="true"></div>
		{/if}
		<img
			src={image.thumb}
			alt={image.title || image.name}
			loading="lazy"
			class:loaded
			style={viewTransitionActive ? 'view-transition-name: aikart-hero;' : ''}
			onload={() => (loaded = true)}
			onerror={() => (loaded = true)}
		/>
		<div class="foil-glare" class:active={hovering} style={glareStyle} aria-hidden="true"></div>
	</button>

	<div class="overlay">
		<div class="overlay-info">
			<p class="title" title={image.name}>{image.title || image.name}</p>
			{#if metaLabel}
				<span class="meta">{metaLabel}</span>
			{/if}
		</div>

		<div class="overlay-actions">
			<button
				type="button"
				class="card-btn"
				class:fav-active={isFavorite}
				onclick={handleFavClick}
				aria-label={isFavorite ? `Remove ${image.name} from favorites` : `Add ${image.name} to favorites`}
				title={isFavorite ? 'Remove favorite' : 'Add to favorites'}
			>
				<svg viewBox="0 0 24 24" width="15" height="15" fill={isFavorite ? 'currentColor' : 'none'} stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
					<path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
				</svg>
			</button>

			<button
				type="button"
				class="card-btn"
				onclick={handleDownload}
				aria-label={`Download original ${image.name}`}
				title="Download original"
				disabled={downloading}
			>
				{#if downloading}
					<span class="spinner" aria-hidden="true"></span>
				{:else}
					<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
						<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
						<polyline points="7 10 12 15 17 10" />
						<line x1="12" y1="15" x2="12" y2="3" />
					</svg>
				{/if}
			</button>
		</div>
	</div>
</article>

<style>
	.card {
		position: relative;
		width: 100%;
		border-radius: 14px;
		overflow: hidden;
		background: var(--bg-skeleton);
		border: 1px solid var(--border-subtle);
		box-shadow: 0 4px 16px rgba(0, 0, 0, 0.18);
		transform-style: preserve-3d;
		transition: transform 0.22s ease, box-shadow 0.22s ease, border-color 0.22s ease;
	}

	.card:hover {
		transform: translateY(-4px);
		border-color: var(--card-glow-1, var(--border-strong));
		box-shadow:
			0 0 0 1px var(--card-glow-1, rgba(139, 92, 246, 0.55)),
			0 16px 38px -6px color-mix(in srgb, var(--card-glow-1, #8b5cf6) 65%, transparent),
			0 0 46px -8px color-mix(in srgb, var(--card-glow-2, #38bdf8) 50%, transparent);
	}

	.card.tilting {
		transition: transform 0.08s linear, box-shadow 0.22s ease, border-color 0.22s ease;
		border-color: var(--card-glow-1, var(--border-strong));
		box-shadow:
			0 0 0 2px var(--card-glow-1, rgba(139, 92, 246, 0.7)),
			0 20px 44px -6px color-mix(in srgb, var(--card-glow-1, #8b5cf6) 75%, transparent),
			0 0 58px -6px color-mix(in srgb, var(--card-glow-2, #38bdf8) 60%, transparent);
	}

	.image-trigger {
		position: relative;
		display: block;
		width: 100%;
		padding: 0;
		border: none;
		background: transparent;
		cursor: zoom-in;
	}

	.skeleton {
		position: absolute;
		inset: 0;
		background: linear-gradient(
			90deg,
			var(--bg-skeleton) 0%,
			var(--bg-skeleton-highlight) 50%,
			var(--bg-skeleton) 100%
		);
		background-size: 200% 100%;
		animation: shimmer 1.4s infinite linear;
	}

	@keyframes shimmer {
		0% {
			background-position: 200% 0;
		}
		100% {
			background-position: -200% 0;
		}
	}

	.image-trigger img {
		display: block;
		width: 100%;
		height: auto;
		opacity: 0;
		transition: opacity 0.28s ease;
	}

	.image-trigger img.loaded {
		opacity: 1;
	}

	.foil-glare {
		position: absolute;
		inset: 0;
		pointer-events: none;
		opacity: 0;
		mix-blend-mode: screen;
		transition: opacity 0.22s ease;
	}

	.foil-glare.active {
		opacity: 1;
	}

	.overlay {
		position: absolute;
		inset-inline: 0;
		bottom: 0;
		display: flex;
		align-items: flex-end;
		justify-content: space-between;
		gap: 8px;
		padding: 28px 10px 10px;
		background: linear-gradient(to top, rgba(6, 8, 14, 0.88) 0%, rgba(6, 8, 14, 0.45) 55%, transparent 100%);
		color: #f9fafb;
		opacity: 0;
		pointer-events: none;
		transition: opacity 0.2s ease;
	}

	.card:hover .overlay,
	.card:focus-within .overlay {
		opacity: 1;
	}

	.overlay-info {
		min-width: 0;
		flex: 1;
	}

	.title {
		margin: 0;
		font-size: 0.82rem;
		font-weight: 500;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.meta {
		display: block;
		margin-top: 2px;
		font-size: 0.72rem;
		color: #cbd5e1;
	}

	.overlay-actions {
		pointer-events: auto;
		display: flex;
		align-items: center;
		gap: 6px;
		flex-shrink: 0;
	}

	.card-btn {
		width: 2.15rem;
		height: 2.15rem;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		border-radius: 0.6rem;
		border: 1px solid rgba(255, 255, 255, 0.24);
		background: rgba(15, 23, 42, 0.74);
		backdrop-filter: blur(8px);
		color: #ffffff;
		cursor: pointer;
		transition: background-color 0.16s ease, transform 0.16s ease, color 0.16s ease;
	}

	.card-btn:hover:not(:disabled) {
		background: var(--accent);
		border-color: var(--accent);
		transform: scale(1.06);
	}

	.card-btn.fav-active {
		color: #fb7185;
		border-color: rgba(251, 113, 133, 0.65);
	}

	.card-btn.fav-active:hover:not(:disabled) {
		background: #e11d48;
		border-color: #e11d48;
		color: #ffffff;
	}

	.card-btn:disabled {
		opacity: 0.65;
		cursor: wait;
	}

	.spinner {
		width: 14px;
		height: 14px;
		border: 2px solid rgba(255, 255, 255, 0.35);
		border-top-color: #ffffff;
		border-radius: 50%;
		animation: spin 0.7s linear infinite;
	}

	@keyframes spin {
		to {
			transform: rotate(360deg);
		}
	}

	@media (hover: none), (max-width: 768px) {
		.card {
			border-radius: 12px;
		}

		.foil-glare {
			display: none;
		}

		.overlay {
			opacity: 1;
			justify-content: flex-end;
			padding: 18px 8px 8px;
			background: linear-gradient(to top, rgba(6, 8, 14, 0.7) 0%, transparent 100%);
		}

		.overlay-info {
			display: none;
		}

		.card-btn {
			width: 30px;
			height: 30px;
			border-radius: 8px;
		}
	}
</style>
