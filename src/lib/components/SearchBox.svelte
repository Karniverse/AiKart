<script>
	import { COLOR_BUCKETS } from '#lib/gallery.js';

	let {
		query = $bindable(''),
		orientation = $bindable('all'),
		sortBy = $bindable('newest'),
		density = $bindable('large'),
		favoritesOnly = $bindable(false),
		fitsScreen = $bindable(false),
		screenLabel = '',
		colorFilter = $bindable('all'),
		favoriteCount = 0,
		hasColors = false
	} = $props();

	let inputEl = $state(null);

	const orientations = [
		{ id: 'all', label: 'All' },
		{ id: 'portrait', label: 'Portrait' },
		{ id: 'landscape', label: 'Landscape' },
		{ id: 'square', label: 'Square' }
	];

	const densities = [
		{ id: 'compact', label: 'Compact' },
		{ id: 'cozy', label: 'Cozy' },
		{ id: 'large', label: 'Large' }
	];

	function handleGlobalKeyDown(event) {
		if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey) return;

		const target = event.target;
		if (
			target instanceof HTMLElement &&
			(target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')
		) {
			return;
		}

		if (document.querySelector('[role="dialog"]')) return;

		event.preventDefault();
		inputEl?.focus();
	}
</script>

<svelte:window onkeydown={handleGlobalKeyDown} />

<section class="toolbar-wrap" aria-label="Search and filter gallery">
	<div class="toolbar">
		<div class="search-field">
			<svg class="search-icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
				<circle cx="11" cy="11" r="8" />
				<path d="m21 21-4.3-4.3" />
			</svg>

			<input
				bind:this={inputEl}
				type="search"
				class="search-input"
				bind:value={query}
				placeholder="Search artworks, prompts, or models..."
				aria-label="Search images"
			/>

			{#if query}
				<button
					type="button"
					class="clear-btn"
					onclick={() => (query = '')}
					aria-label="Clear search"
				>
					&times;
				</button>
			{:else}
				<kbd class="shortcut-hint" aria-hidden="true">/</kbd>
			{/if}
		</div>

		<div class="controls-row">
			<div class="filter-pills" role="group" aria-label="Filter by orientation">
				{#each orientations as opt (opt.id)}
					<button
						type="button"
						class="filter-pill"
						class:active={orientation === opt.id}
						aria-pressed={orientation === opt.id}
						onclick={() => (orientation = opt.id)}
					>
						{opt.label}
					</button>
				{/each}
			</div>

			<div class="secondary-controls">
				<button
					type="button"
					class="fav-filter-btn"
					class:active={favoritesOnly}
					aria-pressed={favoritesOnly}
					onclick={() => (favoritesOnly = !favoritesOnly)}
					title="Show only favorited artworks"
				>
					<svg viewBox="0 0 24 24" width="15" height="15" fill={favoritesOnly ? 'currentColor' : 'none'} stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
						<path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
					</svg>
					<span>Favs ({favoriteCount})</span>
				</button>

				<button
					type="button"
					class="screen-filter-btn"
					class:active={fitsScreen}
					aria-pressed={fitsScreen}
					onclick={() => (fitsScreen = !fitsScreen)}
					title={screenLabel ? `Match your ${screenLabel} screen aspect ratio` : 'Match your screen aspect ratio'}
				>
					<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
						<rect x="2" y="3" width="20" height="14" rx="2" ry="2" />
						<line x1="8" y1="21" x2="16" y2="21" />
						<line x1="12" y1="17" x2="12" y2="21" />
					</svg>
					<span>Fits Screen</span>
				</button>

				<label class="sort-wrap">
					<span class="sr-only">Sort images</span>
					<select class="sort-select" bind:value={sortBy} aria-label="Sort images">
						<option value="newest">Newest created</option>
						<option value="oldest">Oldest created</option>
						<option value="added">Recently added</option>
						<option value="name">Name (A–Z)</option>
						<option value="largest">Largest file</option>
					</select>
				</label>

				<div class="density-pills" role="group" aria-label="Grid density">
					{#each densities as opt (opt.id)}
						<button
							type="button"
							class="filter-pill"
							class:active={density === opt.id}
							aria-pressed={density === opt.id}
							onclick={() => (density = opt.id)}
						>
							{opt.label}
						</button>
					{/each}
				</div>
			</div>
		</div>

		{#if hasColors}
			<div class="color-row" role="group" aria-label="Filter by dominant color">
				<span class="color-label">Palette:</span>
				<div class="color-pills">
					{#each COLOR_BUCKETS as bucket (bucket.id)}
						<button
							type="button"
							class="color-pill"
							class:active={colorFilter === bucket.id}
							aria-pressed={colorFilter === bucket.id}
							onclick={() => (colorFilter = bucket.id)}
						>
							{#if bucket.swatch}
								<span class="swatch-dot" style={`background-color: ${bucket.swatch};`} aria-hidden="true"></span>
							{/if}
							<span>{bucket.label}</span>
						</button>
					{/each}
				</div>
			</div>
		{/if}
	</div>
</section>

<style>
	.sr-only {
		position: absolute;
		width: 1px;
		height: 1px;
		padding: 0;
		margin: -1px;
		overflow: hidden;
		clip: rect(0, 0, 0, 0);
		border: 0;
	}

	.toolbar-wrap {
		max-width: 1840px;
		margin: 0 auto;
		padding: 0.4rem 1rem 1rem;
	}

	.toolbar {
		display: flex;
		align-items: center;
		justify-content: space-between;
		flex-wrap: wrap;
		gap: 0.75rem;
		padding: 0.65rem 0.9rem;
		background: var(--bg-surface);
		backdrop-filter: blur(12px);
		-webkit-backdrop-filter: blur(12px);
		border: 1px solid var(--border-subtle);
		border-radius: 1rem;
		box-shadow: var(--shadow-card);
	}

	.search-field {
		position: relative;
		flex: 1 1 16rem;
		display: flex;
		align-items: center;
	}

	.search-icon {
		position: absolute;
		left: 0.75rem;
		color: var(--text-secondary);
		pointer-events: none;
	}

	.search-input {
		width: 100%;
		height: 2.55rem;
		padding: 0 2.4rem;
		border-radius: 0.65rem;
		border: 1px solid var(--border-subtle);
		background: var(--bg-input);
		color: var(--text-primary);
		font-size: 0.94rem;
		outline: none;
		transition: border-color 0.2s ease, box-shadow 0.2s ease;
	}

	.search-input:focus {
		border-color: var(--accent);
		box-shadow: 0 0 0 3px rgba(139, 92, 246, 0.2);
	}

	.search-input::-webkit-search-cancel-button {
		-webkit-appearance: none;
	}

	.clear-btn,
	.shortcut-hint {
		position: absolute;
		right: 10px;
		display: inline-flex;
		align-items: center;
		justify-content: center;
	}

	.clear-btn {
		width: 24px;
		height: 24px;
		border: none;
		border-radius: 999px;
		background: var(--bg-pill-hover);
		color: var(--text-primary);
		font-size: 1rem;
		line-height: 1;
		cursor: pointer;
	}

	.shortcut-hint {
		padding: 2px 7px;
		border-radius: 6px;
		border: 1px solid var(--border-subtle);
		background: var(--bg-pill);
		color: var(--text-secondary);
		font-size: 0.75rem;
		font-family: 'Space Grotesk', sans-serif;
		pointer-events: none;
	}

	.controls-row {
		display: flex;
		align-items: center;
		gap: 10px;
		flex-wrap: wrap;
	}

	.secondary-controls {
		display: flex;
		align-items: center;
		gap: 10px;
		flex-wrap: wrap;
	}

	.filter-pills,
	.density-pills {
		display: inline-flex;
		align-items: center;
		gap: 0.25rem;
		padding: 0.25rem;
		border-radius: 0.65rem;
		background: var(--bg-pill);
		border: 1px solid var(--border-subtle);
	}

	.filter-pill {
		height: 1.95rem;
		padding: 0 0.7rem;
		border: none;
		border-radius: 0.45rem;
		background: transparent;
		color: var(--text-secondary);
		font-size: 0.84rem;
		font-weight: 500;
		cursor: pointer;
		transition: background-color 0.16s ease, color 0.16s ease;
	}

	.filter-pill:hover {
		color: var(--text-primary);
	}

	.filter-pill.active {
		background: var(--accent);
		color: var(--accent-contrast);
	}

	.fav-filter-btn,
	.screen-filter-btn {
		height: 2.45rem;
		padding: 0 0.75rem;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 0.4rem;
		border-radius: 0.65rem;
		border: 1px solid var(--border-subtle);
		background: var(--bg-pill);
		color: var(--text-secondary);
		font-size: 0.85rem;
		font-weight: 500;
		cursor: pointer;
		white-space: nowrap;
		transition: background-color 0.16s ease, color 0.16s ease, border-color 0.16s ease;
	}

	.fav-filter-btn:hover,
	.screen-filter-btn:hover {
		color: var(--text-primary);
		background: var(--bg-pill-hover);
	}

	.fav-filter-btn.active {
		background: rgba(225, 29, 72, 0.18);
		border-color: rgba(251, 113, 133, 0.6);
		color: #fb7185;
	}

	.screen-filter-btn.active {
		background: rgba(139, 92, 246, 0.2);
		border-color: var(--accent);
		color: var(--text-primary);
	}

	.sort-select {
		padding: 0.52rem 0.75rem;
		line-height: 1.3;
		border-radius: 0.65rem;
		border: 1px solid var(--border-subtle);
		background: var(--bg-input);
		color: var(--text-primary);
		font-size: 0.86rem;
		font-weight: 500;
		cursor: pointer;
		outline: none;
	}

	.sort-select:focus {
		border-color: var(--accent);
	}

	.color-row {
		flex-basis: 100%;
		display: flex;
		align-items: center;
		gap: 10px;
		padding-top: 8px;
		border-top: 1px solid var(--border-subtle);
	}

	.color-label {
		flex-shrink: 0;
		font-size: 0.8rem;
		font-weight: 500;
		color: var(--text-secondary);
	}

	.color-pills {
		display: flex;
		align-items: center;
		gap: 6px;
		flex-wrap: wrap;
	}

	.color-pill {
		height: 1.95rem;
		padding: 0 0.68rem;
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
		border-radius: 999px;
		border: 1px solid var(--border-subtle);
		background: var(--bg-pill);
		color: var(--text-secondary);
		font-size: 0.82rem;
		font-weight: 500;
		cursor: pointer;
		white-space: nowrap;
		transition: background-color 0.16s ease, color 0.16s ease, border-color 0.16s ease;
	}

	.color-pill:hover {
		color: var(--text-primary);
		background: var(--bg-pill-hover);
	}

	.color-pill.active {
		border-color: var(--accent);
		background: var(--bg-pill-hover);
		color: var(--text-primary);
		box-shadow: 0 0 0 1px var(--accent);
	}

	.swatch-dot {
		width: 10px;
		height: 10px;
		border-radius: 999px;
		flex-shrink: 0;
	}

	@media (max-width: 720px) {
		.toolbar-wrap {
			padding: 4px 10px 12px;
		}

		.toolbar {
			padding: 10px;
			gap: 10px;
		}

		.shortcut-hint {
			display: none;
		}

		.controls-row {
			width: 100%;
			flex-direction: column;
			align-items: stretch;
			gap: 8px;
		}

		.filter-pills {
			width: 100%;
			display: grid;
			grid-template-columns: repeat(4, minmax(0, 1fr));
		}

		.filter-pill {
			width: 100%;
			white-space: nowrap;
			padding: 0 6px;
			font-size: 0.82rem;
		}

		.secondary-controls {
			width: 100%;
			display: grid;
			grid-template-columns: 1fr 1fr;
			gap: 8px;
		}

		.density-pills {
			grid-column: 1 / -1;
			width: 100%;
			display: grid;
			grid-template-columns: repeat(3, minmax(0, 1fr));
		}

		.fav-filter-btn,
		.screen-filter-btn,
		.sort-wrap,
		.sort-select {
			width: 100%;
			font-size: 0.84rem;
		}

		.sort-wrap {
			grid-column: 1 / -1;
		}

		.color-row {
			gap: 8px;
		}

		.color-label {
			display: none;
		}

		.color-pills {
			width: 100%;
			flex-wrap: nowrap;
			overflow-x: auto;
			scrollbar-width: none;
			padding-bottom: 2px;
		}

		.color-pills::-webkit-scrollbar {
			display: none;
		}
	}
</style>
