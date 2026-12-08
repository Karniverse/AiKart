<script>
	import GalleryCard from '#lib/components/GalleryCard.svelte';
	import Lightbox from '#lib/components/Lightbox.svelte';

	let {
		images = [],
		loading = false,
		errorMessage = '',
		onLoadSamples = null,
		onResetFilters = null
	} = $props();

	let innerWidth = $state(1200);
	let selectedIndex = $state(null);

	let columnCount = $derived(
		innerWidth >= 1400
			? 5
			: innerWidth >= 1100
				? 4
				: innerWidth >= 768
					? 3
					: innerWidth >= 380
						? 2
						: 1
	);

	let effectiveColumns = $derived(
		images.length === 1 ? 1 : Math.min(columnCount, Math.max(2, images.length))
	);

	// Distribute items into the shortest column to keep newest items near the top.
	let columns = $derived.by(() => {
		const cols = Array.from({ length: effectiveColumns }, () => []);
		const heights = new Array(effectiveColumns).fill(0);

		images.forEach((image, index) => {
			let shortest = 0;
			for (let i = 1; i < effectiveColumns; i++) {
				if (heights[i] < heights[shortest]) shortest = i;
			}
			cols[shortest].push({ image, index });
			const ratio = image.width > 0 && image.height > 0 ? image.height / image.width : 1.15;
			heights[shortest] += ratio + 0.08;
		});

		return cols;
	});

	$effect(() => {
		if (selectedIndex !== null && selectedIndex >= images.length) {
			selectedIndex = null;
		}
	});
</script>

<svelte:window bind:innerWidth />

<section class="gallery-wrap" aria-label="Artwork gallery">
	{#if loading}
		<div class="skeleton-grid" style={`--cols: ${columnCount};`} aria-label="Loading gallery">
			{#each Array.from({ length: columnCount * 2 }) as _, idx (idx)}
				<div class="skeleton-card" style={`aspect-ratio: ${idx % 2 === 0 ? '3 / 4' : '4 / 3'};`}></div>
			{/each}
		</div>
	{:else if errorMessage}
		<div class="state-card error">
			<img class="error-thumb" src="/error.jpg" alt="Unable to load remote gallery" />
			<div class="state-copy">
				<h2>Image host unavailable</h2>
				<p>{errorMessage}</p>
				{#if onLoadSamples}
					<button type="button" class="action-btn" onclick={onLoadSamples}>
						Load Local Sample Images
					</button>
				{/if}
			</div>
		</div>
	{:else if images.length === 0}
		<div class="state-card">
			<h2>No matching artworks</h2>
			<p>Try clearing your search or switching orientation filters.</p>
			{#if onResetFilters}
				<button type="button" class="action-btn" onclick={onResetFilters}>
					Reset Filters
				</button>
			{/if}
		</div>
	{:else}
		<div
			class="masonry"
			class:single={images.length === 1}
			style={`--cols: ${effectiveColumns};`}
		>
			{#each columns as column, colIdx (colIdx)}
				<div class="masonry-col">
					{#each column as item (item.image.full)}
						<GalleryCard
							image={item.image}
							onOpen={() => (selectedIndex = item.index)}
						/>
					{/each}
				</div>
			{/each}
		</div>
	{/if}
</section>

<Lightbox {images} bind:selectedIndex />

<style>
	.gallery-wrap {
		max-width: 1480px;
		margin: 0 auto;
		padding: 0 16px 48px;
	}

	.masonry {
		display: grid;
		grid-template-columns: repeat(var(--cols), minmax(0, 1fr));
		gap: 14px;
		align-items: start;
	}

	.masonry.single {
		max-width: 440px;
		margin: 0 auto;
	}

	.masonry-col {
		display: flex;
		flex-direction: column;
		gap: 14px;
		min-width: 0;
	}

	.skeleton-grid {
		display: grid;
		grid-template-columns: repeat(var(--cols), minmax(0, 1fr));
		gap: 14px;
	}

	.skeleton-card {
		width: 100%;
		border-radius: 14px;
		background: linear-gradient(
			90deg,
			var(--bg-skeleton) 0%,
			var(--bg-skeleton-highlight) 50%,
			var(--bg-skeleton) 100%
		);
		background-size: 200% 100%;
		animation: shimmer 1.4s infinite linear;
		border: 1px solid var(--border-subtle);
	}

	@keyframes shimmer {
		0% {
			background-position: 200% 0;
		}
		100% {
			background-position: -200% 0;
		}
	}

	.state-card {
		max-width: 520px;
		margin: 24px auto;
		padding: 24px;
		display: flex;
		flex-direction: column;
		align-items: center;
		text-align: center;
		gap: 14px;
		border-radius: 18px;
		background: var(--bg-surface);
		border: 1px solid var(--border-subtle);
		box-shadow: var(--shadow-card);
	}

	.state-card.error {
		border-color: var(--error-border);
	}

	.state-copy h2 {
		margin: 0 0 6px;
		font-family: 'Space Grotesk', sans-serif;
		font-size: 1.2rem;
	}

	.state-copy p {
		margin: 0;
		color: var(--text-secondary);
		font-size: 0.92rem;
		word-break: break-word;
	}

	.state-card.error .state-copy p {
		color: var(--error-text);
	}

	.error-thumb {
		width: 100%;
		max-width: 300px;
		border-radius: 12px;
	}

	.action-btn {
		margin-top: 14px;
		height: 40px;
		padding: 0 18px;
		border-radius: 10px;
		border: none;
		background: var(--accent);
		color: var(--accent-contrast);
		font-weight: 500;
		cursor: pointer;
		transition: background-color 0.16s ease, transform 0.16s ease;
	}

	.action-btn:hover {
		background: var(--accent-strong);
		transform: translateY(-1px);
	}

	@media (max-width: 640px) {
		.gallery-wrap {
			padding: 0 10px 36px;
		}

		.masonry,
		.masonry-col,
		.skeleton-grid {
			gap: 10px;
		}
	}
</style>
