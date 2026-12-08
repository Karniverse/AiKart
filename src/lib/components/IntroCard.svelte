<script>
	import { formatBytes } from '#lib/gallery.js';

	let {
		totalCount = 0,
		visibleCount = 0,
		totalBytes = 0,
		theme = 'dark',
		onToggleTheme = () => {},
		onStartSlideshow = () => {},
		onSurpriseMe = () => {},
		onOpenShortcuts = () => {}
	} = $props();

	let sizeLabel = $derived(formatBytes(totalBytes));
</script>

<header class="hero-wrap">
	<div class="hero-card">
		<div class="hero-left">
			<a class="pill-btn" href="https://www.karmukil.in">
				<img class="pill-icon" src="/home.png" alt="" />
				<span>Home</span>
			</a>
			<button
				type="button"
				class="pill-btn accent"
				onclick={onStartSlideshow}
				disabled={totalCount === 0}
			>
				<img class="pill-icon" src="/play.png" alt="" />
				<span>Slideshow</span>
			</button>
			<button
				type="button"
				class="pill-btn"
				onclick={onSurpriseMe}
				disabled={totalCount === 0}
				title="Open a random artwork (S)"
			>
				<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
					<polyline points="16 3 21 3 21 8" />
					<line x1="4" y1="20" x2="21" y2="3" />
					<polyline points="21 16 21 21 16 21" />
					<line x1="15" y1="15" x2="21" y2="21" />
					<line x1="4" y1="4" x2="9" y2="9" />
				</svg>
				<span>Surprise</span>
			</button>
		</div>

		<div class="hero-center">
			<div class="banner-frame">
				<img class="banner-img" src="/header.gif" alt="AiKart Digital AI Art Gallery" />
			</div>
		</div>

		<div class="hero-right">
			<div class="stats-pill" title="Gallery collection summary">
				<span class="stats-label">Artworks</span>
				<strong class="stats-value">
					{#if visibleCount !== totalCount}
						{visibleCount} / {totalCount}
					{:else}
						{totalCount}
					{/if}
				</strong>
				{#if sizeLabel}
					<span class="stats-sub">{sizeLabel}</span>
				{/if}
			</div>

			<button
				type="button"
				class="pill-btn icon-toggle"
				onclick={onToggleTheme}
				aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
				title={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
			>
				{#if theme === 'dark'}
					<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
						<circle cx="12" cy="12" r="4" />
						<path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
					</svg>
					<span>Light</span>
				{:else}
					<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
						<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
					</svg>
					<span>Dark</span>
				{/if}
			</button>

			<button
				type="button"
				class="pill-btn help-btn"
				onclick={onOpenShortcuts}
				aria-label="Keyboard shortcuts"
				title="Keyboard shortcuts (?)"
			>
				?
			</button>
		</div>
	</div>
</header>

<style>
	.hero-wrap {
		max-width: 1680px;
		margin: 0 auto;
		padding: 1rem 1rem 0.5rem;
	}

	.hero-card {
		display: grid;
		grid-template-columns: 1fr minmax(240px, 23.5rem) 1fr;
		align-items: center;
		gap: 0.9rem;
		padding: 0.9rem 1.15rem;
		background: var(--bg-surface);
		backdrop-filter: blur(14px);
		-webkit-backdrop-filter: blur(14px);
		border: 1px solid var(--border-subtle);
		border-radius: 1.25rem;
		box-shadow: var(--shadow-card);
	}

	.hero-left,
	.hero-right {
		display: flex;
		align-items: center;
		gap: 8px;
		flex-wrap: wrap;
	}

	.hero-left {
		justify-content: flex-start;
	}

	.hero-right {
		justify-content: flex-end;
	}

	.hero-center {
		display: flex;
		justify-content: center;
	}

	.banner-frame {
		width: 100%;
		border-radius: 14px;
		overflow: hidden;
		border: 1px solid var(--border-subtle);
		box-shadow: 0 8px 24px rgba(0, 0, 0, 0.25);
		transition: transform 0.25s ease, box-shadow 0.25s ease;
	}

	.banner-frame:hover {
		transform: translateY(-2px);
		box-shadow: var(--shadow-glow);
	}

	.banner-img {
		display: block;
		width: 100%;
		height: auto;
		object-fit: cover;
	}

	.pill-btn {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 0.45rem;
		height: 2.55rem;
		padding: 0 0.85rem;
		border-radius: 0.75rem;
		border: 1px solid var(--border-subtle);
		background: var(--bg-pill);
		color: var(--text-primary);
		text-decoration: none;
		font-weight: 500;
		font-size: 0.9rem;
		cursor: pointer;
		white-space: nowrap;
		transition: transform 0.18s ease, background-color 0.18s ease, border-color 0.18s ease;
	}

	.pill-btn:hover:not(:disabled) {
		background: var(--bg-pill-hover);
		border-color: var(--border-strong);
		transform: translateY(-1px);
	}

	.pill-btn:disabled {
		opacity: 0.45;
		cursor: not-allowed;
	}

	.pill-btn.accent {
		border-color: rgba(139, 92, 246, 0.42);
	}

	.help-btn {
		width: 2.55rem;
		padding: 0;
		font-family: 'Space Grotesk', sans-serif;
		font-weight: 700;
	}

	.pill-icon {
		width: 1.3rem;
		height: 1.3rem;
		border-radius: 0.38rem;
		background: #ffffff;
		padding: 2px;
		object-fit: contain;
	}

	.stats-pill {
		display: inline-flex;
		align-items: center;
		gap: 0.45rem;
		height: 2.55rem;
		padding: 0 0.85rem;
		border-radius: 0.75rem;
		border: 1px solid var(--border-subtle);
		background: var(--bg-pill);
		font-size: 0.86rem;
		white-space: nowrap;
	}

	.stats-label {
		color: var(--text-secondary);
	}

	.stats-value {
		font-family: 'Space Grotesk', sans-serif;
		font-size: 1rem;
		font-weight: 700;
	}

	.stats-sub {
		color: var(--text-secondary);
		font-size: 0.78rem;
	}

	@media (max-width: 1080px) {
		.hero-card {
			grid-template-columns: 1fr 1fr;
			gap: 12px;
			padding: 12px;
			border-radius: 16px;
		}

		.hero-center {
			order: 1;
			grid-column: 1 / -1;
		}

		.hero-left {
			order: 2;
			justify-content: flex-start;
		}

		.hero-right {
			order: 3;
			justify-content: flex-end;
		}
	}

	@media (max-width: 640px) {
		.hero-wrap {
			padding: 10px 10px 6px;
		}

		.hero-card {
			grid-template-columns: 1fr;
			gap: 10px;
		}

		.hero-left,
		.hero-right {
			width: 100%;
			justify-content: space-between;
		}

		.hero-left .pill-btn {
			flex: 1;
			padding: 0 8px;
			font-size: 0.82rem;
		}

		.stats-pill {
			flex: 1;
			justify-content: center;
		}

		.help-btn {
			display: none;
		}
	}
</style>
