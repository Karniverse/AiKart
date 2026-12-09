<script>
	import { tick } from 'svelte';
	import GalleryCard from '#lib/components/GalleryCard.svelte';
	import Lightbox from '#lib/components/Lightbox.svelte';

	const BATCH_SIZE = 48;

	let {
		images = [],
		selectedIndex = $bindable(null),
		favoriteNames = new Set(),
		ambientGlow = true,
		density = 'large',
		loading = false,
		errorMessage = '',
		onLoadSamples = null,
		onResetFilters = null,
		onToggleFavorite = () => {},
		onToggleAmbient = () => {}
	} = $props();

	let innerWidth = $state(1200);
	let visibleLimit = $state(BATCH_SIZE);
	let sentinelEl = $state(null);
	let transitioningIndex = $state(null);

	async function openLightbox(index) {
		const reduced =
			typeof window !== 'undefined' &&
			window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		if (typeof document === 'undefined' || !document.startViewTransition || reduced) {
			selectedIndex = index;
			return;
		}
		transitioningIndex = index;
		await tick();
		const transition = document.startViewTransition(async () => {
			transitioningIndex = null;
			selectedIndex = index;
			await tick();
		});
		transition.finished.catch(() => {});
	}

	async function closeLightbox() {
		const closingIdx = selectedIndex;
		if (closingIdx === null) return;
		const reduced =
			typeof window !== 'undefined' &&
			window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		if (
			typeof document === 'undefined' ||
			!document.startViewTransition ||
			reduced ||
			closingIdx >= visibleLimit
		) {
			selectedIndex = null;
			return;
		}
		const transition = document.startViewTransition(async () => {
			selectedIndex = null;
			transitioningIndex = closingIdx;
			await tick();
		});
		await transition.finished.catch(() => {});
		transitioningIndex = null;
	}

	let columnCount = $derived.by(() => {
		if (density === 'compact') {
			if (innerWidth >= 1600) return 6;
			if (innerWidth >= 1200) return 5;
			if (innerWidth >= 820) return 4;
			if (innerWidth >= 540) return 3;
			return 2;
		}
		if (density === 'large') {
			if (innerWidth >= 1600) return 4;
			if (innerWidth >= 1060) return 3;
			if (innerWidth >= 600) return 2;
			return 1;
		}
		if (innerWidth >= 1760) return 5;
		if (innerWidth >= 1200) return 4;
		if (innerWidth >= 820) return 3;
		if (innerWidth >= 380) return 2;
		return 1;
	});

	let visibleImages = $derived(images.slice(0, visibleLimit));
	let hasMore = $derived(visibleLimit < images.length);

	let effectiveColumns = $derived(
		visibleImages.length === 1 ? 1 : Math.min(columnCount, Math.max(2, visibleImages.length))
	);

	// Distribute items into the shortest column to keep newest items near the top.
	let columns = $derived.by(() => {
		const cols = Array.from({ length: effectiveColumns }, () => []);
		const heights = new Array(effectiveColumns).fill(0);

		visibleImages.forEach((image, index) => {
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
		// Reset visible batch size when the filtered image set changes.
		images;
		visibleLimit = BATCH_SIZE;
	});

	$effect(() => {
		if (!sentinelEl || !hasMore) return;

		const observer = new IntersectionObserver(
			(entries) => {
				if (entries.some((entry) => entry.isIntersecting)) {
					visibleLimit = Math.min(images.length, visibleLimit + BATCH_SIZE);
				}
			},
			{ rootMargin: '400px 0px' }
		);

		observer.observe(sentinelEl);
		return () => observer.disconnect();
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
			class:single={visibleImages.length === 1}
			style={`--cols: ${effectiveColumns};`}
		>
			{#each columns as column, colIdx (colIdx)}
				<div class="masonry-col">
					{#each column as item (item.image.full)}
						<GalleryCard
							image={item.image}
							isFavorite={favoriteNames.has(item.image.name)}
							{ambientGlow}
							viewTransitionActive={transitioningIndex === item.index}
							onOpen={() => openLightbox(item.index)}
							{onToggleFavorite}
						/>
					{/each}
				</div>
			{/each}
		</div>

		{#if hasMore}
			<div class="load-more-wrap" bind:this={sentinelEl}>
				<button
					type="button"
					class="load-more-btn"
					onclick={() => (visibleLimit = Math.min(images.length, visibleLimit + BATCH_SIZE))}
				>
					Load more ({images.length - visibleLimit} remaining)
				</button>
			</div>
		{/if}
	{/if}
</section>

<Lightbox
	{images}
	bind:selectedIndex
	{favoriteNames}
	{ambientGlow}
	onClose={closeLightbox}
	{onToggleFavorite}
	{onToggleAmbient}
/>

<style>
	.gallery-wrap {
		max-width: 1840px;
		margin: 0 auto;
		padding: 0 1rem 3rem;
	}

	.masonry {
		display: grid;
		grid-template-columns: repeat(var(--cols), minmax(0, 1fr));
		gap: 0.9rem;
		align-items: start;
	}

	.masonry.single {
		max-width: 28rem;
		margin: 0 auto;
	}

	.masonry-col {
		display: flex;
		flex-direction: column;
		gap: 0.9rem;
		min-width: 0;
	}

	.load-more-wrap {
		display: flex;
		justify-content: center;
		padding: 24px 0 8px;
	}

	.load-more-btn {
		height: 40px;
		padding: 0 20px;
		border-radius: 12px;
		border: 1px solid var(--border-subtle);
		background: var(--bg-surface);
		color: var(--text-primary);
		font-size: 0.88rem;
		font-weight: 500;
		cursor: pointer;
		transition: background-color 0.16s ease, border-color 0.16s ease;
	}

	.load-more-btn:hover {
		background: var(--bg-pill-hover);
		border-color: var(--border-strong);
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
