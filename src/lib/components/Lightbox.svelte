<script>
	import { fade } from 'svelte/transition';
	import {
		boostGlowColor,
		buildShareUrl,
		downloadOriginalImage,
		exitFullscreenIfActive,
		formatBytes,
		formatDate,
		getOrientation,
		isFullscreenActive,
		toggleFullscreen
	} from '#lib/gallery.js';

	let {
		images = [],
		selectedIndex = $bindable(null),
		favoriteNames = new Set(),
		ambientGlow = true,
		onClose = null,
		onToggleFavorite = () => {},
		onToggleAmbient = () => {}
	} = $props();

	const hasViewTransition =
		typeof document !== 'undefined' && typeof document.startViewTransition === 'function';

	let zoomed = $state(false);
	let showInfo = $state(false);
	let frameMode = $state('none'); // 'none' | 'phone' | 'desktop'
	let isFullscreen = $state(false);
	let hudVisible = $state(true);
	let lightboxEl = $state(null);
	let downloading = $state(false);
	let copiedShare = $state(false);
	let copiedPrompt = $state(false);
	let copiedHex = $state('');
	let stripEl = $state(null);
	let startX = 0;
	let hideTimer;

	let selectedImage = $derived(
		selectedIndex !== null && images[selectedIndex] ? images[selectedIndex] : null
	);

	let glowColors = $derived.by(() => {
		if (!ambientGlow || !selectedImage) return null;
		const c1 = boostGlowColor(selectedImage.colors?.[0] || '#8b5cf6');
		const c2 = boostGlowColor(selectedImage.colors?.[1] || selectedImage.colors?.[0] || '#38bdf8');
		const c3 = boostGlowColor(selectedImage.colors?.[2] || c1);
		return { c1, c2, c3 };
	});

	let ambientStyle = $derived.by(() => {
		if (!glowColors) return '';
		const { c1, c2, c3 } = glowColors;
		return `background-image: radial-gradient(circle at 20% 35%, ${c1}7a 0%, transparent 56%), radial-gradient(circle at 80% 65%, ${c2}6b 0%, transparent 56%), radial-gradient(circle at 50% 50%, ${c3}4d 0%, transparent 65%);`;
	});

	let isFavorite = $derived(selectedImage ? favoriteNames.has(selectedImage.name) : false);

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

	let hasAiMeta = $derived.by(() => {
		const m = selectedImage?.meta;
		return Boolean(m && (m.prompt || m.negative || m.model || m.seed || m.steps || m.sampler || m.cfg));
	});

	function syncFullscreen() {
		isFullscreen = isFullscreenActive();
		revealHud();
	}

	function revealHud() {
		hudVisible = true;
		clearTimeout(hideTimer);
		if (isFullscreen && !showInfo && !zoomed && selectedIndex !== null) {
			hideTimer = setTimeout(() => {
				hudVisible = false;
			}, 2800);
		}
	}

	async function handleToggleFullscreen() {
		await toggleFullscreen(lightboxEl);
		syncFullscreen();
	}

	function close() {
		clearTimeout(hideTimer);
		exitFullscreenIfActive();
		isFullscreen = false;
		hudVisible = true;
		zoomed = false;
		frameMode = 'none';
		if (onClose) {
			onClose();
		} else {
			selectedIndex = null;
		}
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

	function cycleFrameMode() {
		zoomed = false;
		frameMode = frameMode === 'none' ? 'phone' : frameMode === 'phone' ? 'desktop' : 'none';
	}

	function toggleZoom() {
		frameMode = 'none';
		zoomed = !zoomed;
	}

	async function handleShare() {
		if (!selectedImage) return;
		const url = buildShareUrl(selectedImage);
		try {
			await navigator.clipboard.writeText(url);
			copiedShare = true;
			setTimeout(() => (copiedShare = false), 1800);
		} catch {
			window.prompt('Copy artwork link:', url);
		}
	}

	async function handleCopyPrompt() {
		const prompt = selectedImage?.meta?.prompt;
		if (!prompt) return;
		try {
			await navigator.clipboard.writeText(prompt);
			copiedPrompt = true;
			setTimeout(() => (copiedPrompt = false), 1800);
		} catch {
			// Ignore clipboard failures.
		}
	}

	async function handleCopyHex(hex) {
		try {
			await navigator.clipboard.writeText(hex);
			copiedHex = hex;
			setTimeout(() => {
				if (copiedHex === hex) copiedHex = '';
			}, 1400);
		} catch {
			// Ignore clipboard failures.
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
		revealHud();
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
			toggleZoom();
		} else if (event.key === 'i' || event.key === 'I') {
			event.stopPropagation();
			showInfo = !showInfo;
		} else if (event.key === 'f' || event.key === 'F') {
			event.preventDefault();
			event.stopPropagation();
			handleToggleFullscreen();
		} else if (event.key === 'l' || event.key === 'L') {
			event.stopPropagation();
			if (selectedImage) onToggleFavorite(selectedImage);
		}
	}

	$effect(() => {
		if (selectedIndex === null) {
			clearTimeout(hideTimer);
			return;
		}

		for (const offset of [-1, 1]) {
			const neighbor = images[selectedIndex + offset];
			if (neighbor) {
				const img = new Image();
				img.src = neighbor.full;
			}
		}

		const activeBtn = stripEl?.querySelector(`[data-index="${selectedIndex}"]`);
		activeBtn?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });

		return () => clearTimeout(hideTimer);
	});
</script>

<svelte:window onkeydown={handleKeyDown} />
<svelte:document onfullscreenchange={syncFullscreen} onwebkitfullscreenchange={syncFullscreen} />

{#if selectedImage}
	<div
		bind:this={lightboxEl}
		class="lightbox"
		class:is-fullscreen={isFullscreen}
		class:hud-hidden={isFullscreen && !hudVisible && !showInfo && !zoomed}
		style={ambientStyle}
		role="dialog"
		aria-modal="true"
		aria-label="Image viewer"
		tabindex="-1"
		onmousemove={revealHud}
		ontouchstart={revealHud}
		onkeydown={handleKeyDown}
		transition:fade={{ duration: hasViewTransition ? 0 : 150 }}
	>
		<div class="top-bar">
			<div class="title-block">
				<h2 class="title" title={selectedImage.name}>{selectedImage.title || selectedImage.name}</h2>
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
					class:active={showInfo}
					onclick={() => (showInfo = !showInfo)}
					aria-label="Toggle generation recipe and info"
					title="Info & AI Recipe (I)"
				>
					<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
						<circle cx="12" cy="12" r="10" />
						<line x1="12" y1="16" x2="12" y2="12" />
						<line x1="12" y1="8" x2="12.01" y2="8" />
					</svg>
					<span class="btn-label">Info</span>
				</button>

				<button
					type="button"
					class="bar-btn"
					class:active={frameMode !== 'none'}
					onclick={cycleFrameMode}
					aria-label="Preview as phone or desktop wallpaper"
					title="Preview as phone/desktop wallpaper"
				>
					<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
						<rect x="5" y="2" width="14" height="20" rx="2" ry="2" />
						<line x1="12" y1="18" x2="12.01" y2="18" />
					</svg>
					<span class="btn-label">
						{frameMode === 'none' ? 'Frame' : frameMode === 'phone' ? 'Phone' : 'Desktop'}
					</span>
				</button>

				<button
					type="button"
					class="bar-btn"
					class:active={zoomed}
					onclick={toggleZoom}
					aria-label={zoomed ? 'Fit image to screen' : 'Zoom image'}
					title="Toggle zoom (Z)"
				>
					<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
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
					class="bar-btn"
					class:active={ambientGlow}
					onclick={onToggleAmbient}
					aria-label={ambientGlow ? 'Turn ambient glow off' : 'Turn ambient glow on'}
					title="Toggle ambient glow"
				>
					<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
						<path d="M12 3l1.9 4.5L18.5 9l-4.6 1.5L12 15l-1.9-4.5L5.5 9l4.6-1.5L12 3z" />
						<path d="M5 17l.9 2.1L8 20l-2.1.9L5 23l-.9-2.1L2 20l2.1-.9L5 17z" />
					</svg>
					<span class="btn-label">Glow</span>
				</button>

				<button
					type="button"
					class="bar-btn"
					class:active={isFullscreen}
					onclick={handleToggleFullscreen}
					aria-label={isFullscreen ? 'Exit fullscreen art-frame' : 'Fullscreen art-frame'}
					aria-pressed={isFullscreen}
					title="Fullscreen Art-Frame (F)"
				>
					{#if isFullscreen}
						<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
							<path d="M8 3v3a2 2 0 0 1-2 2H3" />
							<path d="M21 8h-3a2 2 0 0 1-2-2V3" />
							<path d="M3 16h3a2 2 0 0 1 2 2v3" />
							<path d="M16 21v-3a2 2 0 0 1 2-2h3" />
						</svg>
					{:else}
						<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
							<path d="M15 3h6v6" />
							<path d="M9 21H3v-6" />
							<path d="M21 3l-7 7" />
							<path d="M3 21l7-7" />
						</svg>
					{/if}
					<span class="btn-label">{isFullscreen ? 'Exit' : 'Full'}</span>
				</button>

				<button
					type="button"
					class="bar-btn"
					class:fav-active={isFavorite}
					onclick={() => onToggleFavorite(selectedImage)}
					aria-label={isFavorite ? 'Remove favorite' : 'Add to favorites'}
					title="Favorite (L)"
				>
					<svg viewBox="0 0 24 24" width="17" height="17" fill={isFavorite ? 'currentColor' : 'none'} stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
						<path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
					</svg>
				</button>

				<button
					type="button"
					class="bar-btn"
					onclick={handleShare}
					aria-label="Copy shareable link"
					title="Copy direct link"
				>
					<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
						<circle cx="18" cy="5" r="3" />
						<circle cx="6" cy="12" r="3" />
						<circle cx="18" cy="19" r="3" />
						<line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
						<line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
					</svg>
					<span class="btn-label">{copiedShare ? 'Copied!' : 'Share'}</span>
				</button>

				<button
					type="button"
					class="bar-btn primary"
					onclick={handleDownload}
					disabled={downloading}
					aria-label="Download original artwork"
				>
					<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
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

		<div class="body-area">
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

				{#if glowColors}
					<div
						class="stage-aura"
						style={`background: radial-gradient(circle at 35% 40%, ${glowColors.c1}, transparent 62%), radial-gradient(circle at 68% 60%, ${glowColors.c2}, transparent 62%);`}
						aria-hidden="true"
					></div>
				{/if}

				{#if frameMode === 'phone'}
					<div class="mockup-phone">
						<img class="mockup-bg" src={selectedImage.full} alt={selectedImage.name} />
						<div class="phone-notch" aria-hidden="true"></div>
						<div class="phone-clock" aria-hidden="true">
							<span class="phone-date">Tue, Dec 8</span>
							<span class="phone-time">12:45</span>
						</div>
						<div class="phone-bottom" aria-hidden="true">
							<span class="phone-dot"></span>
							<span class="phone-bar"></span>
							<span class="phone-dot"></span>
						</div>
					</div>
				{:else if frameMode === 'desktop'}
					<div class="mockup-desktop">
						<img class="mockup-bg" src={selectedImage.full} alt={selectedImage.name} />
						<div class="desktop-dock" aria-hidden="true">
							<span></span><span></span><span></span><span></span><span></span>
						</div>
					</div>
				{:else}
					<button
						type="button"
						class="stage-zoom-btn"
						class:zoomed
						onclick={toggleZoom}
						aria-label={zoomed ? 'Fit image to screen' : 'Zoom image'}
					>
						<img
							class="stage-img"
							class:zoomed
							style={!zoomed ? 'view-transition-name: aikart-hero;' : ''}
							src={selectedImage.full}
							alt={selectedImage.name}
						/>
					</button>
				{/if}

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

			{#if showInfo}
				<aside class="info-drawer" aria-label="Artwork details and AI recipe">
					<div class="drawer-header">
						<h3>Details &amp; Recipe</h3>
						<button type="button" class="drawer-close" onclick={() => (showInfo = false)} aria-label="Close info panel">
							&times;
						</button>
					</div>

					<dl class="meta-grid">
						<div class="span-2">
							<dt>Filename</dt>
							<dd>{selectedImage.name}</dd>
						</div>
						{#if selectedImage.width > 0 && selectedImage.height > 0}
							<div>
								<dt>Resolution</dt>
								<dd>{selectedImage.width} × {selectedImage.height}</dd>
							</div>
							<div>
								<dt>Orientation</dt>
								<dd class="cap">{getOrientation(selectedImage.width, selectedImage.height)}</dd>
							</div>
						{/if}
						{#if selectedImage.size > 0}
							<div>
								<dt>Original Size</dt>
								<dd>{formatBytes(selectedImage.size)}</dd>
							</div>
						{/if}
						{#if selectedImage.date > 0}
							<div>
								<dt>Added</dt>
								<dd>{formatDate(selectedImage.date)}</dd>
							</div>
						{/if}
					</dl>

					{#if selectedImage.colors?.length}
						<div class="palette-section">
							<span class="palette-label">Dominant Palette</span>
							<div class="palette-chips">
								{#each selectedImage.colors as hex (hex)}
									<button
										type="button"
										class="palette-chip"
										onclick={() => handleCopyHex(hex)}
										title={`Copy ${hex}`}
									>
										<span class="palette-dot" style={`background-color: ${hex};`}></span>
										<span>{copiedHex === hex ? 'Copied' : hex.toUpperCase()}</span>
									</button>
								{/each}
							</div>
						</div>
					{/if}

					{#if hasAiMeta}
						<div class="recipe-section">
							<dl class="meta-grid">
								{#if selectedImage.meta.model}
									<div class="span-2">
										<dt>Model / Checkpoint</dt>
										<dd>{selectedImage.meta.model}</dd>
									</div>
								{/if}
								{#if selectedImage.meta.sampler}
									<div>
										<dt>Sampler</dt>
										<dd>{selectedImage.meta.sampler}</dd>
									</div>
								{/if}
								{#if selectedImage.meta.steps}
									<div>
										<dt>Steps</dt>
										<dd>{selectedImage.meta.steps}</dd>
									</div>
								{/if}
								{#if selectedImage.meta.cfg}
									<div>
										<dt>CFG Scale</dt>
										<dd>{selectedImage.meta.cfg}</dd>
									</div>
								{/if}
								{#if selectedImage.meta.seed}
									<div>
										<dt>Seed</dt>
										<dd>{selectedImage.meta.seed}</dd>
									</div>
								{/if}
							</dl>

							{#if selectedImage.meta.prompt}
								<div class="prompt-box">
									<div class="prompt-head">
										<span>Prompt</span>
										<button type="button" class="copy-btn" onclick={handleCopyPrompt}>
											{copiedPrompt ? 'Copied!' : 'Copy'}
										</button>
									</div>
									<p>{selectedImage.meta.prompt}</p>
								</div>
							{/if}

							{#if selectedImage.meta.negative}
								<div class="prompt-box negative">
									<div class="prompt-head">
										<span>Negative Prompt</span>
									</div>
									<p>{selectedImage.meta.negative}</p>
								</div>
							{/if}
						</div>
					{:else}
						<p class="no-meta">No embedded AI generation recipe found in this file.</p>
					{/if}
				</aside>
			{/if}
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
		background: rgba(6, 8, 14, 0.95);
		backdrop-filter: blur(16px);
		-webkit-backdrop-filter: blur(16px);
		color: #f3f4f8;
		z-index: 1000;
	}

	.lightbox.is-fullscreen .top-bar {
		position: absolute;
		top: 0;
		left: 0;
		right: 0;
		z-index: 6;
		transition: opacity 0.28s ease, transform 0.28s ease;
	}

	.lightbox.is-fullscreen .strip {
		position: absolute;
		bottom: 0;
		left: 0;
		right: 0;
		z-index: 6;
		transition: opacity 0.28s ease, transform 0.28s ease;
	}

	.lightbox.is-fullscreen .stage {
		padding: 4px 8px;
	}

	.lightbox.is-fullscreen .stage-img:not(.zoomed) {
		max-width: calc(100vw - 16px);
		max-height: calc(100dvh - 12px);
		border-radius: 4px;
	}

	.lightbox.hud-hidden .top-bar {
		opacity: 0;
		transform: translateY(-10px);
		pointer-events: none;
	}

	.lightbox.hud-hidden .strip {
		opacity: 0;
		transform: translateY(10px);
		pointer-events: none;
	}

	.lightbox.hud-hidden .nav-btn {
		opacity: 0;
		pointer-events: none;
	}

	.lightbox.hud-hidden .stage,
	.lightbox.hud-hidden .stage-zoom-btn {
		cursor: none;
	}

	.top-bar {
		flex-shrink: 0;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		padding: 10px 16px;
		border-bottom: 1px solid rgba(255, 255, 255, 0.1);
		background: rgba(12, 15, 24, 0.78);
	}

	.title-block {
		min-width: 0;
		flex: 1;
	}

	.title {
		margin: 0;
		font-family: 'Space Grotesk', sans-serif;
		font-size: 0.98rem;
		font-weight: 600;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.subtitle {
		margin: 2px 0 0;
		font-size: 0.78rem;
		color: #9ca3b8;
		display: flex;
		gap: 6px;
		flex-wrap: wrap;
	}

	.bar-actions {
		display: flex;
		align-items: center;
		gap: 6px;
		flex-shrink: 0;
	}

	.bar-btn {
		height: 2.3rem;
		padding: 0 0.72rem;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 0.4rem;
		border-radius: 0.65rem;
		border: 1px solid rgba(255, 255, 255, 0.16);
		background: rgba(255, 255, 255, 0.08);
		color: #ffffff;
		font-size: 0.84rem;
		font-weight: 500;
		cursor: pointer;
		transition: background-color 0.16s ease, border-color 0.16s ease, color 0.16s ease;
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

	.bar-btn.fav-active {
		color: #fb7185;
		border-color: rgba(251, 113, 133, 0.55);
	}

	.bar-btn:disabled {
		opacity: 0.6;
		cursor: wait;
	}

	.close-btn {
		width: 2.3rem;
		padding: 0;
		font-size: 1.35rem;
		line-height: 1;
	}

	.body-area {
		flex: 1;
		min-height: 0;
		display: flex;
		flex-direction: row;
		overflow: hidden;
	}

	.stage {
		position: relative;
		flex: 1;
		min-width: 0;
		min-height: 0;
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 14px 62px;
		overflow: hidden;
	}

	.stage-aura {
		position: absolute;
		width: min(76vw, 760px);
		height: min(68dvh, 620px);
		border-radius: 50%;
		filter: blur(76px);
		opacity: 0.72;
		pointer-events: none;
		z-index: 0;
		transition: background 0.4s ease;
	}

	.stage-zoom-btn,
	.mockup-phone,
	.mockup-desktop {
		position: relative;
		z-index: 1;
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

	/* Wallpaper Framing Mockups */
	.mockup-phone {
		position: relative;
		flex-shrink: 0;
		height: min(70dvh, 560px);
		width: calc(min(70dvh, 560px) * 9 / 19.5);
		border-radius: 34px;
		border: 4px solid #262b3d;
		overflow: hidden;
		background: #090b12;
		box-shadow: 0 24px 60px rgba(0, 0, 0, 0.7), 0 0 0 1px rgba(255, 255, 255, 0.14);
	}

	.mockup-desktop {
		position: relative;
		flex-shrink: 0;
		width: min(78vw, 760px);
		max-height: 68dvh;
		aspect-ratio: 16 / 9;
		border-radius: 12px;
		border: 4px solid #262b3d;
		overflow: hidden;
		background: #090b12;
		box-shadow: 0 24px 60px rgba(0, 0, 0, 0.7), 0 0 0 1px rgba(255, 255, 255, 0.14);
	}

	.mockup-bg {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		object-fit: cover;
		display: block;
		z-index: 1;
	}

	.phone-notch {
		position: absolute;
		top: 10px;
		left: 50%;
		transform: translateX(-50%);
		width: 34%;
		height: 18px;
		border-radius: 999px;
		background: #090b12;
		z-index: 3;
	}

	.phone-clock {
		position: absolute;
		top: 0;
		inset-inline: 0;
		padding: 46px 12px 24px;
		background: linear-gradient(to bottom, rgba(0, 0, 0, 0.55) 0%, transparent 100%);
		display: flex;
		flex-direction: column;
		align-items: center;
		color: #ffffff;
		text-shadow: 0 2px 14px rgba(0, 0, 0, 0.75);
		pointer-events: none;
		z-index: 2;
	}

	.phone-date {
		font-size: 0.78rem;
		font-weight: 500;
		opacity: 0.95;
	}

	.phone-time {
		font-family: 'Space Grotesk', sans-serif;
		font-size: 2.6rem;
		font-weight: 700;
		line-height: 1.05;
	}

	.phone-bottom {
		position: absolute;
		bottom: 12px;
		inset-inline: 18px;
		display: flex;
		align-items: center;
		justify-content: space-between;
		z-index: 2;
	}

	.phone-dot {
		width: 26px;
		height: 26px;
		border-radius: 999px;
		background: rgba(15, 23, 42, 0.55);
		backdrop-filter: blur(8px);
		border: 1px solid rgba(255, 255, 255, 0.25);
	}

	.phone-bar {
		width: 36%;
		height: 4px;
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.85);
	}

	.desktop-dock {
		position: absolute;
		bottom: 10px;
		left: 50%;
		transform: translateX(-50%);
		display: flex;
		gap: 8px;
		padding: 6px 12px;
		border-radius: 12px;
		background: rgba(15, 23, 42, 0.62);
		backdrop-filter: blur(10px);
		border: 1px solid rgba(255, 255, 255, 0.2);
		z-index: 2;
	}

	.desktop-dock span {
		width: 18px;
		height: 18px;
		border-radius: 5px;
		background: rgba(255, 255, 255, 0.72);
	}

	/* Info / Recipe Sidebar */
	.info-drawer {
		width: 21rem;
		flex-shrink: 0;
		overflow-y: auto;
		padding: 1rem;
		background: rgba(15, 19, 30, 0.92);
		border-left: 1px solid rgba(255, 255, 255, 0.12);
		display: flex;
		flex-direction: column;
		gap: 0.9rem;
	}

	.drawer-header {
		display: flex;
		align-items: center;
		justify-content: space-between;
	}

	.drawer-header h3 {
		margin: 0;
		font-family: 'Space Grotesk', sans-serif;
		font-size: 1rem;
	}

	.drawer-close {
		width: 28px;
		height: 28px;
		border-radius: 8px;
		border: 1px solid rgba(255, 255, 255, 0.14);
		background: rgba(255, 255, 255, 0.08);
		color: #ffffff;
		font-size: 1.1rem;
		cursor: pointer;
	}

	.meta-grid {
		margin: 0;
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 10px;
	}

	.meta-grid > div {
		padding: 8px 10px;
		border-radius: 10px;
		background: rgba(255, 255, 255, 0.05);
		border: 1px solid rgba(255, 255, 255, 0.08);
	}

	.meta-grid > div.span-2 {
		grid-column: 1 / -1;
	}

	.meta-grid dt {
		font-size: 0.72rem;
		color: #9ca3b8;
		margin-bottom: 2px;
	}

	.meta-grid dd {
		margin: 0;
		font-size: 0.84rem;
		font-weight: 500;
		word-break: break-word;
	}

	.cap {
		text-transform: capitalize;
	}

	.recipe-section {
		display: flex;
		flex-direction: column;
		gap: 12px;
	}

	.prompt-box {
		padding: 10px 12px;
		border-radius: 10px;
		background: rgba(255, 255, 255, 0.05);
		border: 1px solid rgba(255, 255, 255, 0.1);
	}

	.prompt-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		margin-bottom: 6px;
		font-size: 0.75rem;
		font-weight: 600;
		color: #cbd5e1;
	}

	.copy-btn {
		padding: 3px 8px;
		border-radius: 6px;
		border: 1px solid rgba(255, 255, 255, 0.18);
		background: rgba(139, 92, 246, 0.35);
		color: #ffffff;
		font-size: 0.72rem;
		cursor: pointer;
	}

	.prompt-box p {
		margin: 0;
		font-size: 0.82rem;
		line-height: 1.45;
		color: #e5e7eb;
		word-break: break-word;
	}

	.prompt-box.negative p {
		color: #cbd5e1;
	}

	.no-meta {
		margin: 0;
		padding: 12px;
		border-radius: 10px;
		background: rgba(255, 255, 255, 0.04);
		color: #9ca3b8;
		font-size: 0.84rem;
	}

	.palette-section {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}

	.palette-label {
		font-size: 0.75rem;
		font-weight: 600;
		color: #cbd5e1;
	}

	.palette-chips {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}

	.palette-chip {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		padding: 5px 9px;
		border-radius: 999px;
		border: 1px solid rgba(255, 255, 255, 0.14);
		background: rgba(255, 255, 255, 0.06);
		color: #e5e7eb;
		font-size: 0.75rem;
		font-family: 'Space Grotesk', sans-serif;
		cursor: pointer;
	}

	.palette-chip:hover {
		background: rgba(255, 255, 255, 0.14);
	}

	.palette-dot {
		width: 11px;
		height: 11px;
		border-radius: 999px;
		border: 1px solid rgba(255, 255, 255, 0.35);
	}

	.nav-btn {
		position: absolute;
		top: 50%;
		transform: translateY(-50%);
		width: 2.7rem;
		height: 3.2rem;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		border: 1px solid rgba(255, 255, 255, 0.16);
		border-radius: 0.75rem;
		background: rgba(15, 20, 32, 0.68);
		color: #ffffff;
		font-size: 1.35rem;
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
		background: rgba(12, 15, 24, 0.78);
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
		width: 46px;
		height: 58px;
		object-fit: cover;
	}

	@media (max-width: 768px) {
		.body-area {
			flex-direction: column;
		}

		.info-drawer {
			width: 100%;
			max-height: 40dvh;
			border-left: none;
			border-top: 1px solid rgba(255, 255, 255, 0.12);
		}
	}

	@media (max-width: 640px) {
		.top-bar {
			flex-direction: column;
			align-items: stretch;
			gap: 8px;
			padding: 10px 12px;
		}

		.bar-actions {
			width: 100%;
			justify-content: space-between;
			gap: 4px;
		}

		.btn-label {
			display: none;
		}

		.bar-btn {
			flex: 1;
			max-width: 38px;
			height: 36px;
			padding: 0;
		}

		.stage {
			padding: 10px;
		}

		.lightbox.is-fullscreen .stage {
			padding: 4px;
		}

		.stage-img {
			max-height: calc(100dvh - 210px);
		}

		.nav-btn {
			width: 34px;
			height: 42px;
			font-size: 1.1rem;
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
			width: 40px;
			height: 50px;
		}
	}
</style>
