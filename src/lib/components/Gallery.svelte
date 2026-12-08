<script>
	import { fade } from 'svelte/transition';

	let {
		images = [],
		loading = false,
		errorMessage = '',
		onLoadSamples = null
	} = $props();

	let selectedIndex = $state(null);
	let startX = 0;

	let selectedImage = $derived(
		selectedIndex !== null && images[selectedIndex] ? images[selectedIndex] : null
	);

	function openLightbox(index) {
		selectedIndex = index;
	}

	function closeLightbox(event) {
		if (!event || event.target === event.currentTarget) {
			selectedIndex = null;
		}
	}

	function nextImage(event) {
		if (event) event.stopPropagation();
		if (selectedIndex !== null && selectedIndex < images.length - 1) {
			selectedIndex += 1;
		}
	}

	function prevImage(event) {
		if (event) event.stopPropagation();
		if (selectedIndex !== null && selectedIndex > 0) {
			selectedIndex -= 1;
		}
	}

	function selectImage(event, index) {
		event.stopPropagation();
		selectedIndex = index;
	}

	function handleTouchStart(event) {
		startX = event.touches[0].clientX;
	}

	function handleTouchEnd(event) {
		const endX = event.changedTouches[0].clientX;
		if (startX - endX > 50) {
			nextImage();
		} else if (endX - startX > 50) {
			prevImage();
		}
	}

	function handleKeyDown(event) {
		if (selectedIndex === null) return;
		if (event.key === 'ArrowRight') {
			event.stopPropagation();
			nextImage();
		} else if (event.key === 'ArrowLeft') {
			event.stopPropagation();
			prevImage();
		} else if (event.key === 'Escape') {
			event.stopPropagation();
			selectedIndex = null;
		}
	}

	$effect(() => {
		// Reset lightbox selection if the filtered list shrinks below the active index.
		if (selectedIndex !== null && selectedIndex >= images.length) {
			selectedIndex = null;
		}
	});
</script>

<svelte:window onkeydown={handleKeyDown} />

{#if loading}
	<p class="status">Loading gallery images...</p>
{:else if errorMessage}
	<div class="status-box">
		<p class="status error">{errorMessage}</p>
		{#if onLoadSamples}
			<button type="button" class="sample-btn" onclick={onLoadSamples}>
				Load Local Sample Images
			</button>
		{/if}
		<div class="fallback-preview">
			<img src="/error.jpg" alt="Unable to load remote gallery" />
		</div>
	</div>
{:else if images.length === 0}
	<p class="status">No matching images found.</p>
{:else}
	<div class="gallery">
		{#each images as image, index (image.full)}
			<button
				type="button"
				class="thumb-btn"
				onclick={() => openLightbox(index)}
				aria-label={`View ${image.name}`}
			>
				<img src={image.thumb} alt={image.name} loading="lazy" />
			</button>
		{/each}
	</div>
{/if}

{#if selectedImage}
	<div
		class="lightbox"
		role="dialog"
		aria-modal="true"
		aria-label="Image viewer"
		tabindex="-1"
		onclick={closeLightbox}
		onkeydown={handleKeyDown}
		transition:fade={{ duration: 150 }}
		ontouchstart={handleTouchStart}
		ontouchend={handleTouchEnd}
	>
		<button
			type="button"
			class="nav-btn prev"
			onclick={prevImage}
			disabled={selectedIndex === 0}
			aria-label="Previous image"
		>
			&#10094;
		</button>

		<img class="lightbox-main" src={selectedImage.full} alt={selectedImage.name} />

		<button
			type="button"
			class="nav-btn next"
			onclick={nextImage}
			disabled={selectedIndex === images.length - 1}
			aria-label="Next image"
		>
			&#10095;
		</button>

		<div class="thumbnails">
			{#each images as thumb, index (thumb.full)}
				<button
					type="button"
					class="strip-btn"
					class:active={index === selectedIndex}
					onclick={(event) => selectImage(event, index)}
					aria-label={`Select ${thumb.name}`}
				>
					<img src={thumb.thumb} alt={thumb.name} />
				</button>
			{/each}
		</div>
	</div>
{/if}

<style>
	.status-box {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 12px;
		padding: 16px;
		text-align: center;
	}

	.status {
		text-align: center;
		font-family: 'Lucida Sans', Geneva, Verdana, sans-serif;
		padding: 24px 16px;
		margin: 0;
	}

	.status.error {
		padding: 0;
		color: #9b1c1c;
	}

	.sample-btn {
		padding: 8px 16px;
		border: 1px solid #333;
		border-radius: 6px;
		background: #fff;
		cursor: pointer;
		font-size: 0.95rem;
	}

	.sample-btn:hover {
		background: #f3f3f3;
	}

	.fallback-preview img {
		max-width: 360px;
		width: 100%;
		border-radius: 8px;
	}

	.gallery {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 8px;
		padding: 0 12px 24px;
	}

	.thumb-btn {
		flex-grow: 1;
		max-width: calc(20% - 10px);
		padding: 0;
		border: none;
		background: transparent;
		cursor: pointer;
		border-radius: 8px;
		overflow: hidden;
		transition: transform 0.2s ease-in-out;
	}

	.thumb-btn:hover {
		transform: scale(1.06);
		z-index: 2;
	}

	.thumb-btn img {
		display: block;
		width: 100%;
		height: 100%;
		object-fit: cover;
	}

	.lightbox {
		position: fixed;
		inset: 0;
		background: rgba(0, 0, 0, 0.85);
		display: flex;
		justify-content: center;
		align-items: center;
		flex-direction: column;
		z-index: 1000;
	}

	.lightbox-main {
		max-width: 90%;
		max-height: 78vh;
		border-radius: 10px;
		box-shadow: 0 0 20px rgba(255, 255, 255, 0.4);
		object-fit: contain;
	}

	.thumbnails {
		display: flex;
		justify-content: center;
		margin-top: 12px;
		overflow-x: auto;
		max-width: 90%;
		padding-bottom: 10px;
		gap: 6px;
	}

	.thumbnails::-webkit-scrollbar {
		height: 8px;
	}

	.thumbnails::-webkit-scrollbar-thumb {
		background: rgba(255, 255, 255, 0.5);
		border-radius: 4px;
	}

	.strip-btn {
		padding: 0;
		border: 2px solid transparent;
		background: transparent;
		cursor: pointer;
		flex-shrink: 0;
		transition: transform 0.2s, border-color 0.2s;
	}

	.strip-btn.active,
	.strip-btn:hover {
		transform: scale(1.08);
		border-color: white;
	}

	.strip-btn img {
		display: block;
		width: 44px;
		height: 60px;
		object-fit: cover;
	}

	.nav-btn {
		position: absolute;
		top: 50%;
		transform: translateY(-50%);
		background: rgba(255, 255, 255, 0.3);
		color: #fff;
		border: none;
		font-size: 30px;
		padding: 10px 14px;
		cursor: pointer;
		border-radius: 6px;
	}

	.nav-btn:disabled {
		opacity: 0.25;
		cursor: default;
	}

	.prev {
		left: 20px;
	}

	.next {
		right: 20px;
	}

	@media (max-width: 1024px) {
		.thumb-btn {
			max-width: calc(33.333% - 10px);
		}
	}

	@media (max-width: 768px) {
		.thumb-btn {
			max-width: calc(50% - 10px);
		}
	}
</style>
