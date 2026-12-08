<script>
	import { downloadOriginalImage, formatBytes } from '#lib/gallery.js';

	let { image, onOpen = () => {} } = $props();

	let loaded = $state(false);
	let downloading = $state(false);

	let aspectStyle = $derived(
		image.width > 0 && image.height > 0 ? `aspect-ratio: ${image.width} / ${image.height};` : ''
	);

	let metaLabel = $derived.by(() => {
		const parts = [];
		if (image.width > 0 && image.height > 0) parts.push(`${image.width}×${image.height}`);
		if (image.size > 0) parts.push(formatBytes(image.size));
		return parts.join(' · ');
	});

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
</script>

<article class="card">
	<button
		type="button"
		class="image-trigger"
		style={aspectStyle}
		onclick={onOpen}
		aria-label={`View ${image.name}`}
	>
		{#if !loaded}
			<div class="skeleton" aria-hidden="true"></div>
		{/if}
		<img
			src={image.thumb}
			alt={image.name}
			loading="lazy"
			class:loaded
			onload={() => (loaded = true)}
			onerror={() => (loaded = true)}
		/>
	</button>

	<div class="overlay">
		<div class="overlay-info">
			<p class="title" title={image.name}>{image.name}</p>
			{#if metaLabel}
				<span class="meta">{metaLabel}</span>
			{/if}
		</div>

		<button
			type="button"
			class="dl-btn"
			onclick={handleDownload}
			aria-label={`Download original ${image.name}`}
			title="Download original"
			disabled={downloading}
		>
			{#if downloading}
				<span class="spinner" aria-hidden="true"></span>
			{:else}
				<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
					<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
					<polyline points="7 10 12 15 17 10" />
					<line x1="12" y1="15" x2="12" y2="3" />
				</svg>
			{/if}
		</button>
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
		transition: transform 0.22s ease, box-shadow 0.22s ease, border-color 0.22s ease;
	}

	.card:hover {
		transform: translateY(-3px);
		border-color: var(--border-strong);
		box-shadow: var(--shadow-glow);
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
		transition: opacity 0.28s ease, transform 0.35s ease;
	}

	.image-trigger img.loaded {
		opacity: 1;
	}

	.card:hover .image-trigger img.loaded {
		transform: scale(1.02);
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

	.dl-btn {
		pointer-events: auto;
		flex-shrink: 0;
		width: 34px;
		height: 34px;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		border-radius: 10px;
		border: 1px solid rgba(255, 255, 255, 0.25);
		background: rgba(15, 23, 42, 0.72);
		backdrop-filter: blur(8px);
		color: #ffffff;
		cursor: pointer;
		transition: background-color 0.16s ease, transform 0.16s ease;
	}

	.dl-btn:hover:not(:disabled) {
		background: var(--accent);
		border-color: var(--accent);
		transform: scale(1.06);
	}

	.dl-btn:disabled {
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

		.overlay {
			opacity: 1;
			padding: 18px 8px 8px;
			background: linear-gradient(to top, rgba(6, 8, 14, 0.72) 0%, transparent 100%);
		}

		.overlay-info {
			display: none;
		}

		.overlay {
			justify-content: flex-end;
		}

		.dl-btn {
			width: 32px;
			height: 32px;
			border-radius: 8px;
		}
	}
</style>
