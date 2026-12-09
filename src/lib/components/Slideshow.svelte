<script>
	import { untrack } from 'svelte';
	import { fade } from 'svelte/transition';
	import {
		boostGlowColor,
		downloadOriginalImage,
		exitFullscreenIfActive,
		isFullscreenActive,
		toggleFullscreen
	} from '#lib/gallery.js';

	let {
		images = [],
		favoriteImages = [],
		active = false,
		ambientGlow = true,
		onClose = () => {},
		onToggleAmbient = () => {}
	} = $props();

	let currentIndex = $state(0);
	let isPlaying = $state(true);
	let mode = $state('random');
	let kenBurns = $state(true);
	let sourceMode = $state('all'); // 'all' | 'favorites'
	let intervalSec = $state(5);
	let hudVisible = $state(true);
	let isFullscreen = $state(false);
	let slideshowEl = $state(null);
	let downloading = $state(false);
	let slideKey = $state(0);

	let hideTimer;
	const intervals = [3, 5, 8, 12];

	let activeList = $derived(
		sourceMode === 'favorites' && favoriteImages.length > 0 ? favoriteImages : images
	);

	function pickNextIndex(fromIndex, length, orderMode) {
		if (length <= 1) return 0;
		if (orderMode === 'sequential') {
			return (fromIndex + 1) % length;
		}
		let next;
		do {
			next = Math.floor(Math.random() * length);
		} while (next === fromIndex);
		return next;
	}

	function goNext() {
		if (activeList.length === 0) return;
		currentIndex = pickNextIndex(currentIndex, activeList.length, mode);
		slideKey += 1;
	}

	function goPrev() {
		if (activeList.length === 0) return;
		currentIndex = (currentIndex - 1 + activeList.length) % activeList.length;
		slideKey += 1;
	}

	function syncFullscreen() {
		isFullscreen = isFullscreenActive();
	}

	async function handleToggleFullscreen() {
		await toggleFullscreen(slideshowEl);
		syncFullscreen();
		revealHud();
	}

	function closeSlideshow() {
		exitFullscreenIfActive();
		isFullscreen = false;
		onClose();
	}

	function revealHud() {
		hudVisible = true;
		clearTimeout(hideTimer);
		if (isPlaying && active) {
			hideTimer = setTimeout(() => {
				hudVisible = false;
			}, 2800);
		}
	}

	async function handleDownload(event) {
		event.stopPropagation();
		if (!currentImage || downloading) return;
		downloading = true;
		try {
			await downloadOriginalImage(currentImage);
		} finally {
			downloading = false;
		}
	}

	function handleKeyDown(event) {
		if (!active) return;
		revealHud();
		if (event.key === 'Escape') {
			event.stopPropagation();
			closeSlideshow();
		} else if (event.key === ' ') {
			event.preventDefault();
			event.stopPropagation();
			isPlaying = !isPlaying;
		} else if (event.key === 'f' || event.key === 'F') {
			event.preventDefault();
			event.stopPropagation();
			handleToggleFullscreen();
		} else if (event.key === 'ArrowRight') {
			event.stopPropagation();
			goNext();
		} else if (event.key === 'ArrowLeft') {
			event.stopPropagation();
			goPrev();
		}
	}

	$effect(() => {
		if (!active || activeList.length === 0) return;

		untrack(() => {
			isPlaying = true;
			currentIndex = mode === 'random' ? pickNextIndex(-1, activeList.length, 'random') : 0;
			slideKey += 1;
			revealHud();
		});

		return () => clearTimeout(hideTimer);
	});

	$effect(() => {
		if (!active || !isPlaying || activeList.length <= 1) return;

		const timer = setInterval(() => {
			goNext();
		}, intervalSec * 1000);

		return () => clearInterval(timer);
	});

	$effect(() => {
		if (!active || activeList.length <= 1) return;
		const preloadIdx = (currentIndex + 1) % activeList.length;
		const img = new Image();
		img.src = activeList[preloadIdx].full;
	});

	let currentImage = $derived(activeList[currentIndex] || null);

	let glowColors = $derived.by(() => {
		if (!ambientGlow || !currentImage) return null;
		const c1 = boostGlowColor(currentImage.colors?.[0] || '#8b5cf6');
		const c2 = boostGlowColor(currentImage.colors?.[1] || currentImage.colors?.[0] || '#38bdf8');
		return { c1, c2 };
	});

	let ambientStyle = $derived.by(() => {
		if (!glowColors) return '';
		return `background-image: radial-gradient(circle at 22% 40%, ${glowColors.c1}80 0%, transparent 58%), radial-gradient(circle at 78% 60%, ${glowColors.c2}70 0%, transparent 58%);`;
	});
</script>

<svelte:window onkeydown={handleKeyDown} />
<svelte:document onfullscreenchange={syncFullscreen} onwebkitfullscreenchange={syncFullscreen} />

{#if active && currentImage}
	<div
		bind:this={slideshowEl}
		class="slideshow"
		class:hide-cursor={!hudVisible && isPlaying}
		class:is-fullscreen={isFullscreen}
		style={ambientStyle}
		role="dialog"
		aria-modal="true"
		aria-label="Fullscreen slideshow"
		tabindex="-1"
		onclick={revealHud}
		onmousemove={revealHud}
		ontouchstart={revealHud}
		onkeydown={handleKeyDown}
		transition:fade={{ duration: 180 }}
	>
		{#if glowColors}
			<div
				class="slide-aura"
				style={`background: radial-gradient(circle at 35% 40%, ${glowColors.c1}, transparent 62%), radial-gradient(circle at 68% 60%, ${glowColors.c2}, transparent 62%);`}
				aria-hidden="true"
			></div>
		{/if}

		{#key `${currentImage.full}-${slideKey}`}
			<img
				class="slide-img"
				class:ken-burns={kenBurns}
				class:paused={!isPlaying}
				style={kenBurns ? `animation-duration: ${intervalSec + 1.5}s;` : ''}
				src={currentImage.full}
				alt={currentImage.name}
				transition:fade={{ duration: 350 }}
			/>
		{/key}

		<div
			class="hud"
			class:visible={hudVisible || !isPlaying}
			role="presentation"
			onclick={(event) => event.stopPropagation()}
		>
			<div class="hud-meta">
				<span class="hud-title" title={currentImage.name}>{currentImage.title || currentImage.name}</span>
				<span class="hud-count">{currentIndex + 1} / {activeList.length}</span>
			</div>

			<div class="hud-controls">
				<button type="button" class="hud-btn" onclick={goPrev} aria-label="Previous slide">
					&#10094;
				</button>

				<button
					type="button"
					class="hud-btn primary"
					onclick={() => {
						isPlaying = !isPlaying;
						revealHud();
					}}
					aria-label={isPlaying ? 'Pause slideshow' : 'Play slideshow'}
				>
					{isPlaying ? 'Pause' : 'Play'}
				</button>

				<button type="button" class="hud-btn" onclick={goNext} aria-label="Next slide">
					&#10095;
				</button>

				<button
					type="button"
					class="hud-btn"
					onclick={() => {
						mode = mode === 'random' ? 'sequential' : 'random';
						revealHud();
					}}
					title="Toggle slide order"
				>
					{mode === 'random' ? 'Random' : 'In Order'}
				</button>

				<button
					type="button"
					class="hud-btn"
					class:active={kenBurns}
					onclick={() => {
						kenBurns = !kenBurns;
						revealHud();
					}}
					title="Toggle Ken Burns slow pan and zoom"
				>
					Motion: {kenBurns ? 'On' : 'Off'}
				</button>

				<button
					type="button"
					class="hud-btn"
					class:active={ambientGlow}
					onclick={() => {
						onToggleAmbient();
						revealHud();
					}}
					title="Toggle dynamic ambient glow"
				>
					Glow: {ambientGlow ? 'On' : 'Off'}
				</button>

				{#if favoriteImages.length > 0}
					<button
						type="button"
						class="hud-btn"
						class:active={sourceMode === 'favorites'}
						onclick={() => {
							sourceMode = sourceMode === 'favorites' ? 'all' : 'favorites';
							currentIndex = 0;
							slideKey += 1;
							revealHud();
						}}
						title="Switch between all artworks and your favorites"
					>
						{sourceMode === 'favorites' ? `Favs (${favoriteImages.length})` : 'All'}
					</button>
				{/if}

				<select
					class="hud-select"
					bind:value={intervalSec}
					aria-label="Slide duration"
					onchange={revealHud}
				>
					{#each intervals as sec (sec)}
						<option value={sec}>{sec}s</option>
					{/each}
				</select>

				<button
					type="button"
					class="hud-btn"
					class:active={isFullscreen}
					onclick={handleToggleFullscreen}
					aria-label={isFullscreen ? 'Exit fullscreen art-frame' : 'Enter fullscreen art-frame'}
					aria-pressed={isFullscreen}
					title="Toggle Fullscreen Art-Frame (F)"
				>
					{#if isFullscreen}
						<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
							<path d="M8 3v3a2 2 0 0 1-2 2H3" />
							<path d="M21 8h-3a2 2 0 0 1-2-2V3" />
							<path d="M3 16h3a2 2 0 0 1 2 2v3" />
							<path d="M16 21v-3a2 2 0 0 1 2-2h3" />
						</svg>
					{:else}
						<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
							<path d="M15 3h6v6" />
							<path d="M9 21H3v-6" />
							<path d="M21 3l-7 7" />
							<path d="M3 21l7-7" />
						</svg>
					{/if}
					<span>{isFullscreen ? 'Exit FS' : 'Fullscreen'}</span>
				</button>

				<button
					type="button"
					class="hud-btn"
					onclick={handleDownload}
					disabled={downloading}
					aria-label="Download original"
				>
					{downloading ? 'Saving...' : 'Download'}
				</button>

				<button
					type="button"
					class="hud-btn close"
					onclick={closeSlideshow}
					aria-label="Close slideshow"
				>
					&times;
				</button>
			</div>
		</div>

		{#if isPlaying && activeList.length > 1}
			{#key `${slideKey}-${intervalSec}`}
				<div
					class="progress-bar"
					style={`animation-duration: ${intervalSec}s;`}
					aria-hidden="true"
				></div>
			{/key}
		{/if}
	</div>
{/if}

<style>
	.slideshow {
		position: fixed;
		inset: 0;
		height: 100dvh;
		background: #040509;
		display: flex;
		align-items: center;
		justify-content: center;
		z-index: 1100;
		overflow: hidden;
	}

	.slideshow.hide-cursor {
		cursor: none;
	}

	.slideshow.is-fullscreen .slide-img {
		max-width: 99.6%;
		max-height: 99.2%;
		border-radius: 4px;
	}

	.slide-aura {
		position: absolute;
		width: min(82vw, 900px);
		height: min(74dvh, 720px);
		border-radius: 50%;
		filter: blur(85px);
		opacity: 0.72;
		pointer-events: none;
		z-index: 0;
		transition: background 0.45s ease;
	}

	.slide-img {
		position: absolute;
		max-width: 98.5%;
		max-height: 97.5%;
		object-fit: contain;
		border-radius: 6px;
		user-select: none;
		z-index: 1;
	}

	.slide-img.ken-burns {
		animation-name: ken-burns-pan;
		animation-timing-function: ease-in-out;
		animation-fill-mode: forwards;
	}

	.slide-img.ken-burns.paused {
		animation-play-state: paused;
	}

	@keyframes ken-burns-pan {
		0% {
			transform: scale(1) translate3d(0, 0, 0);
		}
		100% {
			transform: scale(1.08) translate3d(-1%, -0.8%, 0);
		}
	}

	.hud {
		position: fixed;
		left: 50%;
		bottom: max(18px, env(safe-area-inset-bottom));
		transform: translate(-50%, 10px);
		width: min(94vw, 56rem);
		display: flex;
		flex-direction: column;
		gap: 0.65rem;
		padding: 0.75rem 0.9rem;
		border-radius: 1rem;
		background: rgba(12, 15, 24, 0.82);
		backdrop-filter: blur(14px);
		-webkit-backdrop-filter: blur(14px);
		border: 1px solid rgba(255, 255, 255, 0.14);
		color: #f3f4f8;
		opacity: 0;
		pointer-events: none;
		transition: opacity 0.25s ease, transform 0.25s ease;
		z-index: 2;
	}

	.hud.visible {
		opacity: 1;
		transform: translate(-50%, 0);
		pointer-events: auto;
	}

	.hud-meta {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		font-size: 0.85rem;
	}

	.hud-title {
		min-width: 0;
		flex: 1;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
		font-weight: 500;
	}

	.hud-count {
		flex-shrink: 0;
		color: #9ca3b8;
		font-family: 'Space Grotesk', sans-serif;
	}

	.hud-controls {
		display: flex;
		align-items: center;
		justify-content: center;
		flex-wrap: wrap;
		gap: 8px;
	}

	.hud-btn,
	.hud-select {
		height: 2.3rem;
		padding: 0 0.75rem;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 0.35rem;
		border-radius: 0.65rem;
		border: 1px solid rgba(255, 255, 255, 0.16);
		background: rgba(255, 255, 255, 0.08);
		color: #ffffff;
		font-size: 0.84rem;
		font-weight: 500;
		cursor: pointer;
	}

	.hud-select {
		padding: 6px 10px;
		line-height: 1.2;
	}

	.hud-select option {
		background: #131724;
		color: #ffffff;
	}

	.hud-btn:hover:not(:disabled) {
		background: rgba(255, 255, 255, 0.18);
	}

	.hud-btn.primary,
	.hud-btn.active {
		background: var(--accent);
		border-color: var(--accent);
	}

	.hud-btn.close {
		width: 36px;
		padding: 0;
		font-size: 1.3rem;
		line-height: 1;
	}

	.progress-bar {
		position: fixed;
		left: 0;
		bottom: 0;
		height: 3px;
		width: 100%;
		background: var(--accent-strong);
		transform-origin: left center;
		animation-name: slide-progress;
		animation-timing-function: linear;
		animation-fill-mode: forwards;
		z-index: 3;
	}

	@keyframes slide-progress {
		from {
			transform: scaleX(0);
		}
		to {
			transform: scaleX(1);
		}
	}

	@media (max-width: 600px) {
		.hud {
			width: calc(100vw - 20px);
			padding: 10px;
			gap: 8px;
		}

		.hud-btn,
		.hud-select {
			height: 34px;
			padding: 0 9px;
			font-size: 0.78rem;
		}
	}
</style>
