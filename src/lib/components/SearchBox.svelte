<script>
	let {
		query = $bindable(''),
		orientation = $bindable('all'),
		sortBy = $bindable('newest')
	} = $props();

	let inputEl = $state(null);

	const orientations = [
		{ id: 'all', label: 'All' },
		{ id: 'portrait', label: 'Portrait' },
		{ id: 'landscape', label: 'Landscape' },
		{ id: 'square', label: 'Square' }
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
				placeholder="Search artworks by prompt or title..."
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

			<label class="sort-wrap">
				<span class="sr-only">Sort images</span>
				<select class="sort-select" bind:value={sortBy} aria-label="Sort images">
					<option value="newest">Newest first</option>
					<option value="oldest">Oldest first</option>
					<option value="name">Name (A–Z)</option>
					<option value="largest">Largest file</option>
				</select>
			</label>
		</div>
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
		max-width: 1480px;
		margin: 0 auto;
		padding: 6px 16px 16px;
	}

	.toolbar {
		display: flex;
		align-items: center;
		justify-content: space-between;
		flex-wrap: wrap;
		gap: 12px;
		padding: 10px 14px;
		background: var(--bg-surface);
		backdrop-filter: blur(12px);
		-webkit-backdrop-filter: blur(12px);
		border: 1px solid var(--border-subtle);
		border-radius: 16px;
		box-shadow: var(--shadow-card);
	}

	.search-field {
		position: relative;
		flex: 1 1 280px;
		display: flex;
		align-items: center;
	}

	.search-icon {
		position: absolute;
		left: 12px;
		color: var(--text-secondary);
		pointer-events: none;
	}

	.search-input {
		width: 100%;
		height: 40px;
		padding: 0 38px 0 38px;
		border-radius: 10px;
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

	.filter-pills {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		padding: 4px;
		border-radius: 10px;
		background: var(--bg-pill);
		border: 1px solid var(--border-subtle);
	}

	.filter-pill {
		height: 30px;
		padding: 0 11px;
		border: none;
		border-radius: 7px;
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

	.sort-select {
		padding: 8px 12px;
		line-height: 1.3;
		border-radius: 10px;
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

		.sort-wrap,
		.sort-select {
			width: 100%;
			font-size: 0.86rem;
		}
	}
</style>
