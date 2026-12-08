<script>
	import { untrack } from 'svelte';
	import { fade } from 'svelte/transition';
	import { downloadOriginalImage } from '#lib/gallery.js';

	let { images = [], active = false, onClose = () => {} } = $props();

	let currentIndex = $state(0);
	let isPlaying = $state(true);
	let mode = $state('random');
	let intervalSec = $state(5);
	let hudVisible = $state(true);
	let downloading = $state(false);
	let slideKey = $state(0);

	let hideTimer;

	const intervals = [3, 5, 8, 12];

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
		if (images.length === 0) return;
		currentIndex = pickNextIndex(currentIndex, images.length, mode);
		slideKey += 1;
	}

	function goPrev() {
		if (images.length === 0) return;
		currentIndex = (currentIndex - 1 + images.length) % images.length;
		slideKey += 1;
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
			onClose();
		} else if (event.key === ' ') {
			event.preventDefault();
			event.stopPropagation();
			isPlaying = !isPlaying;
		} else if (event.key === 'ArrowRight') {
			event.stopPropagation();
			goNext();
		} else if (event.key === 'ArrowLeft') {
			event.stopPropagation();
			goPrev();
		}
	}

	$effect(() => {
		if (!active || images.length === 0) return;

		untrack(() => {
			isPlaying = true;
			currentIndex = mode === 'random' ? pickNextIndex(-1, images.length, 'random') : 0;
			slideKey += 1;
			revealHud();
		});

		return () => clearTimeout(hideTimer);
	});

	$effect(() => {
		if (!active || !isPlaying || images.length <= 1) return;

		const timer = setInterval(() => {
			goNext();
		}, intervalSec * 1000);

		return () => clearInterval(timer);
	});

	$effect(() => {
		if (!active || images.length <= 1) return;
		const preloadIdx = (currentIndex + 1) % images.length;
		const img = new Image();
		img.src = images[preloadIdx].full;
	});

	let currentImage = $derived(images[currentIndex] || null);
</script>

<svelte:window onkeydown={handleKeyDown} />

{#if active && currentImage}
	<div
		class="slideshow"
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
		{#key currentImage.full}
			<img
				class="slide-img"
				src={currentImage.full}
				alt={currentImage.name}
				transition:fade={{ duration: 320 }}
			/>
		{/key}

		<div
			class="hud"
			class:visible={hudVisible || !isPlaying}
			role="presentation"
			onclick={(event) => event.stopPropagation()}
		>
			<div class="hud-meta">
				<span class="hud-title" title={currentImage.name}>{currentImage.name}</span>
				<span class="hud-count">{currentIndex + 1} / {images.length}</span>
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
					onclick={handleDownload}
					disabled={downloading}
					aria-label="Download original"
				>
					{downloading ? 'Saving...' : 'Download'}
				</button>

				<button
					type="button"
					class="hud-btn close"
					onclick={onClose}
					aria-label="Close slideshow"
				>
					&times;
				</button>
			</div>
		</div>

		{#if isPlaying && images.length > 1}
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

	.slide-img {
		position: absolute;
		max-width: 96%;
		max-height: 94%;
		object-fit: contain;
		border-radius: 10px;
		user-select: none;
	}

	.hud {
		position: fixed;
		left: 50%;
		bottom: max(18px, env(safe-area-inset-bottom));
		transform: translate(-50%, 10px);
		width: min(94vw, 760px);
		display: flex;
		flex-direction: column;
		gap: 10px;
		padding: 12px 14px;
		border-radius: 16px;
		background: rgba(12, 15, 24, 0.8);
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
		height: 36px;
		padding: 0 12px;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		border-radius: 10px;
		border: 1px solid rgba(255, 255, 255, 0.16);
		background: rgba(255, 255, 255, 0.08);
		color: #ffffff;
		font-size: 0.85rem;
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

	.hud-btn.primary {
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
			padding: 0 10px;
			font-size: 0.8rem;
		}
	}
</style>
