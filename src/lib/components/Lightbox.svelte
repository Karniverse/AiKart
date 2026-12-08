<script>
	import { fade } from 'svelte/transition';
	import { downloadOriginalImage, formatBytes, formatDate } from '#lib/gallery.js';

	let { images = [], selectedIndex = $bindable(null) } = $props();

	let zoomed = $state(false);
	let downloading = $state(false);
	let stripEl = $state(null);
	let startX = 0;

	let selectedImage = $derived(
		selectedIndex !== null && images[selectedIndex] ? images[selectedIndex] : null
	);

	let metaText = $derived.by(() => {
		if (!selectedImage) return '';
		const parts = [];
		if (selectedImage.width > 0 && selectedImage.height > 0) {
			parts.push(`${selectedImage.width} × ${selectedImage.height}`);
		}
		if (selectedImage.size > 0) parts.push(formatBytes(selectedImage.size));
		if (selectedImage.date > 0) parts.push(formatDate(selectedImage.date));
		return parts.join(' · ');
	});

	function close() {
		selectedIndex = null;
		zoomed = false;
	}

	function handleBackdropClick(event) {
		if (event.target === event.currentTarget) {
			close();
		}
	}

	function next(event) {
		if (event) event.stopPropagation();
		if (selectedIndex !== null && selectedIndex < images.length - 1) {
			selectedIndex += 1;
			zoomed = false;
		}
	}

	function prev(event) {
		if (event) event.stopPropagation();
		if (selectedIndex !== null && selectedIndex > 0) {
			selectedIndex -= 1;
			zoomed = false;
		}
	}

	async function handleDownload(event) {
		event.stopPropagation();
		if (!selectedImage || downloading) return;
		downloading = true;
		try {
			await downloadOriginalImage(selectedImage);
		} finally {
			downloading = false;
		}
	}

	function handleTouchStart(event) {
		if (zoomed) return;
		startX = event.touches[0].clientX;
	}

	function handleTouchEnd(event) {
		if (zoomed) return;
		const endX = event.changedTouches[0].clientX;
		if (startX - endX > 50) next();
		else if (endX - startX > 50) prev();
	}

	function handleKeyDown(event) {
		if (selectedIndex === null) return;
		if (event.key === 'ArrowRight') {
			event.stopPropagation();
			next();
		} else if (event.key === 'ArrowLeft') {
			event.stopPropagation();
			prev();
		} else if (event.key === 'Escape') {
			event.stopPropagation();
			close();
		} else if (event.key === 'z' || event.key === 'Z') {
			event.stopPropagation();
			zoomed = !zoomed;
		}
	}

	$effect(() => {
		if (selectedIndex === null) return;

		// Preload adjacent full-resolution previews.
		for (const offset of [-1, 1]) {
			const neighbor = images[selectedIndex + offset];
			if (neighbor) {
				const img = new Image();
				img.src = neighbor.full;
			}
		}

		// Keep active thumbnail centered in the strip.
		const activeBtn = stripEl?.querySelector(`[data-index="${selectedIndex}"]`);
		activeBtn?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
	});
</script>

<svelte:window onkeydown={handleKeyDown} />

{#if selectedImage}
	<div
		class="lightbox"
		role="dialog"
		aria-modal="true"
		aria-label="Image viewer"
		tabindex="-1"
		onkeydown={handleKeyDown}
		transition:fade={{ duration: 150 }}
	>
		<div class="top-bar">
			<div class="title-block">
				<h2 class="title" title={selectedImage.name}>{selectedImage.name}</h2>
				<p class="subtitle">
					<span>{selectedIndex + 1} / {images.length}</span>
					{#if metaText}
						<span>· {metaText}</span>
					{/if}
				</p>
			</div>

			<div class="bar-actions">
				<button
					type="button"
					class="bar-btn"
					class:active={zoomed}
					onclick={() => (zoomed = !zoomed)}
					aria-label={zoomed ? 'Fit image to screen' : 'Zoom image'}
					title="Toggle zoom (Z)"
				>
					<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
						<circle cx="11" cy="11" r="8" />
						<line x1="21" y1="21" x2="16.65" y2="16.65" />
						{#if zoomed}
							<line x1="8" y1="11" x2="14" y2="11" />
						{:else}
							<line x1="11" y1="8" x2="11" y2="14" />
							<line x1="8" y1="11" x2="14" y2="11" />
						{/if}
					</svg>
					<span class="btn-label">{zoomed ? 'Fit' : 'Zoom'}</span>
				</button>

				<button
					type="button"
					class="bar-btn primary"
					onclick={handleDownload}
					disabled={downloading}
					aria-label="Download original artwork"
				>
					<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
						<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
						<polyline points="7 10 12 15 17 10" />
						<line x1="12" y1="15" x2="12" y2="3" />
					</svg>
					<span class="btn-label">{downloading ? 'Saving...' : 'Original'}</span>
				</button>

				<button
					type="button"
					class="bar-btn close-btn"
					onclick={close}
					aria-label="Close viewer"
					title="Close (Esc)"
				>
					&times;
				</button>
			</div>
		</div>

		<div
			class="stage"
			class:zoomed
			role="presentation"
			onclick={handleBackdropClick}
			ontouchstart={handleTouchStart}
			ontouchend={handleTouchEnd}
		>
			<button
				type="button"
				class="nav-btn prev"
				onclick={prev}
				disabled={selectedIndex === 0}
				aria-label="Previous image"
			>
				&#10094;
			</button>

			<button
				type="button"
				class="stage-zoom-btn"
				class:zoomed
				onclick={() => (zoomed = !zoomed)}
				aria-label={zoomed ? 'Fit image to screen' : 'Zoom image'}
			>
				<img
					class="stage-img"
					class:zoomed
					src={selectedImage.full}
					alt={selectedImage.name}
				/>
			</button>

			<button
				type="button"
				class="nav-btn next"
				onclick={next}
				disabled={selectedIndex === images.length - 1}
				aria-label="Next image"
			>
				&#10095;
			</button>
		</div>

		<div class="strip" bind:this={stripEl}>
			{#each images as thumb, index (thumb.full)}
				<button
					type="button"
					data-index={index}
					class="strip-btn"
					class:active={index === selectedIndex}
					onclick={() => {
						selectedIndex = index;
						zoomed = false;
					}}
					aria-label={`Select ${thumb.name}`}
				>
					<img src={thumb.thumb} alt={thumb.name} loading="lazy" />
				</button>
			{/each}
		</div>
	</div>
{/if}

<style>
	.lightbox {
		position: fixed;
		inset: 0;
		height: 100dvh;
		display: flex;
		flex-direction: column;
		background: rgba(6, 8, 14, 0.94);
		backdrop-filter: blur(16px);
		-webkit-backdrop-filter: blur(16px);
		color: #f3f4f8;
		z-index: 1000;
	}

	.top-bar {
		flex-shrink: 0;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		padding: 12px 16px;
		border-bottom: 1px solid rgba(255, 255, 255, 0.1);
		background: rgba(12, 15, 24, 0.72);
	}

	.title-block {
		min-width: 0;
		flex: 1;
	}

	.title {
		margin: 0;
		font-family: 'Space Grotesk', sans-serif;
		font-size: 1rem;
		font-weight: 600;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.subtitle {
		margin: 2px 0 0;
		font-size: 0.8rem;
		color: #9ca3b8;
		display: flex;
		gap: 6px;
		flex-wrap: wrap;
	}

	.bar-actions {
		display: flex;
		align-items: center;
		gap: 8px;
		flex-shrink: 0;
	}

	.bar-btn {
		height: 38px;
		padding: 0 12px;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 7px;
		border-radius: 10px;
		border: 1px solid rgba(255, 255, 255, 0.16);
		background: rgba(255, 255, 255, 0.08);
		color: #ffffff;
		font-size: 0.85rem;
		font-weight: 500;
		cursor: pointer;
		transition: background-color 0.16s ease, border-color 0.16s ease;
	}

	.bar-btn:hover:not(:disabled) {
		background: rgba(255, 255, 255, 0.16);
	}

	.bar-btn.active,
	.bar-btn.primary {
		background: var(--accent);
		border-color: var(--accent);
	}

	.bar-btn.primary:hover:not(:disabled) {
		background: var(--accent-strong);
	}

	.bar-btn:disabled {
		opacity: 0.6;
		cursor: wait;
	}

	.close-btn {
		width: 38px;
		padding: 0;
		font-size: 1.4rem;
		line-height: 1;
	}

	.stage {
		position: relative;
		flex: 1;
		min-height: 0;
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 16px 64px;
		overflow: hidden;
	}

	.stage.zoomed {
		overflow: auto;
		align-items: flex-start;
		justify-content: flex-start;
		padding: 16px;
	}

	.stage-zoom-btn {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		max-width: 100%;
		max-height: 100%;
		padding: 0;
		border: none;
		background: transparent;
		cursor: zoom-in;
	}

	.stage-zoom-btn.zoomed {
		max-width: none;
		max-height: none;
		margin: auto;
		cursor: zoom-out;
	}

	.stage-img {
		display: block;
		max-width: 100%;
		max-height: calc(100dvh - 180px);
		object-fit: contain;
		border-radius: 10px;
		box-shadow: 0 14px 44px rgba(0, 0, 0, 0.6);
		user-select: none;
	}

	.stage-img.zoomed {
		max-width: none;
		max-height: none;
		width: auto;
		height: auto;
	}

	.nav-btn {
		position: absolute;
		top: 50%;
		transform: translateY(-50%);
		width: 44px;
		height: 52px;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		border: 1px solid rgba(255, 255, 255, 0.16);
		border-radius: 12px;
		background: rgba(15, 20, 32, 0.68);
		color: #ffffff;
		font-size: 1.4rem;
		cursor: pointer;
		z-index: 2;
		transition: background-color 0.16s ease;
	}

	.nav-btn:hover:not(:disabled) {
		background: rgba(139, 92, 246, 0.75);
	}

	.nav-btn:disabled {
		opacity: 0.25;
		cursor: default;
	}

	.prev {
		left: 14px;
	}

	.next {
		right: 14px;
	}

	.strip {
		flex-shrink: 0;
		display: flex;
		align-items: center;
		gap: 8px;
		padding: 10px 16px;
		overflow-x: auto;
		border-top: 1px solid rgba(255, 255, 255, 0.1);
		background: rgba(12, 15, 24, 0.72);
	}

	.strip-btn {
		flex-shrink: 0;
		padding: 0;
		border: 2px solid transparent;
		border-radius: 8px;
		overflow: hidden;
		background: transparent;
		cursor: pointer;
		opacity: 0.6;
		transition: opacity 0.16s ease, transform 0.16s ease, border-color 0.16s ease;
	}

	.strip-btn.active,
	.strip-btn:hover {
		opacity: 1;
		transform: translateY(-2px);
		border-color: var(--accent-strong);
	}

	.strip-btn img {
		display: block;
		width: 48px;
		height: 60px;
		object-fit: cover;
	}

	@media (max-width: 640px) {
		.top-bar {
			padding: 10px 12px;
		}

		.btn-label {
			display: none;
		}

		.bar-btn {
			width: 36px;
			height: 36px;
			padding: 0;
		}

		.stage {
			padding: 10px 10px;
		}

		.nav-btn {
			width: 36px;
			height: 44px;
			font-size: 1.15rem;
			background: rgba(15, 20, 32, 0.45);
		}

		.prev {
			left: 8px;
		}

		.next {
			right: 8px;
		}

		.strip {
			padding: 8px 12px;
		}

		.strip-btn img {
			width: 42px;
			height: 52px;
		}
	}
</style>
