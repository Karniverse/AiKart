<script>
	import { formatBytes } from '#lib/gallery.js';
	import AnimatedHeader from '#lib/components/AnimatedHeader.svelte';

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

	let headerRef = $state(null);
	let currentMeta = $state({ id: 'plasma', label: 'Plasma', accent: '#f472b6' });

	let sizeLabel = $derived(formatBytes(totalBytes));

	function stop(event, fn) {
		event.stopPropagation();
		fn();
	}
</script>

<header class="hero-wrap">
	<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
	<div
		class="hero-card"
		role="region"
		aria-label="AiKart Header"
		onpointermove={(e) => headerRef?.handlePointerMove(e)}
		onpointerleave={() => headerRef?.handlePointerLeave()}
		onclick={() => headerRef?.triggerBoost()}
		onkeydown={(e) => {
			if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
				e.preventDefault();
				headerRef?.triggerBoost();
			}
		}}
	>
		<AnimatedHeader bind:this={headerRef} bind:currentMeta />

		<div class="hero-left">
			<a class="pill-btn" href="https://www.karmukil.in" onclick={(e) => e.stopPropagation()}>
				<img class="pill-icon" src="/home.png" alt="" />
				<span>Home</span>
			</a>
			<button
				type="button"
				class="pill-btn accent"
				onclick={(e) => stop(e, onStartSlideshow)}
				disabled={totalCount === 0}
			>
				<img class="pill-icon" src="/play.png" alt="" />
				<span>Slideshow</span>
			</button>
			<button
				type="button"
				class="pill-btn"
				onclick={(e) => stop(e, onSurpriseMe)}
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
			<h1 class="brand-title">
				Ai<span style={`color:${currentMeta.accent};`}>K</span>art
			</h1>
			<span class="brand-sub">Digital AI Art Gallery</span>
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
				class="pill-btn"
				onclick={(e) => stop(e, () => headerRef?.cycleMode())}
				aria-label={`Header animation: ${currentMeta.label}. Click to switch`}
				title="Switch header animation"
			>
				<span class="mode-dot" style={`background:${currentMeta.accent};`}></span>
				<span>{currentMeta.label}</span>
			</button>

			<button
				type="button"
				class="pill-btn icon-toggle"
				onclick={(e) => stop(e, onToggleTheme)}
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
				onclick={(e) => stop(e, onOpenShortcuts)}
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
		max-width: 1840px;
		margin: 0 auto;
		padding: 0.9rem 1rem 0.5rem;
	}

	.hero-card {
		position: relative;
		overflow: hidden;
		display: grid;
		grid-template-columns: 1fr auto 1fr;
		align-items: center;
		gap: 1rem;
		min-height: 5.5rem;
		padding: 1rem 1.25rem;
		border: 1px solid var(--border-subtle);
		border-radius: 1.25rem;
		box-shadow: var(--shadow-card);
		cursor: pointer;
	}

	.hero-left,
	.hero-right,
	.hero-center {
		position: relative;
		z-index: 1;
	}

	.hero-left,
	.hero-right {
		display: flex;
		align-items: center;
		gap: 0.45rem;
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
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.2rem;
		text-align: center;
		pointer-events: none;
		padding: 0 0.5rem;
	}

	.brand-title {
		margin: 0;
		font-family: 'Space Grotesk', sans-serif;
		font-size: 2.15rem;
		font-weight: 700;
		line-height: 1;
		letter-spacing: -0.02em;
		color: #ffffff;
		text-shadow: 0 4px 22px rgba(0, 0, 0, 0.85);
	}

	.brand-sub {
		font-size: 0.68rem;
		font-weight: 600;
		letter-spacing: 0.14em;
		text-transform: uppercase;
		color: rgba(241, 245, 249, 0.92);
		background: rgba(6, 8, 15, 0.55);
		padding: 0.16rem 0.65rem;
		border-radius: 999px;
		border: 1px solid rgba(255, 255, 255, 0.16);
	}

	.pill-btn,
	.stats-pill {
		background: rgba(10, 14, 26, 0.62);
		backdrop-filter: blur(12px);
		-webkit-backdrop-filter: blur(12px);
		border: 1px solid rgba(255, 255, 255, 0.2);
		color: #f8fafc;
	}

	.pill-btn {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 0.42rem;
		height: 2.35rem;
		padding: 0 0.78rem;
		border-radius: 0.72rem;
		text-decoration: none;
		font-weight: 500;
		font-size: 0.85rem;
		cursor: pointer;
		white-space: nowrap;
		transition: transform 0.18s ease, background-color 0.18s ease, border-color 0.18s ease;
	}

	.pill-btn:hover:not(:disabled) {
		background: rgba(24, 30, 52, 0.82);
		border-color: rgba(255, 255, 255, 0.42);
		transform: translateY(-1px);
	}

	.pill-btn:disabled {
		opacity: 0.45;
		cursor: not-allowed;
	}

	.pill-btn.accent {
		border-color: rgba(167, 139, 250, 0.55);
	}

	.help-btn {
		width: 2.35rem;
		padding: 0;
		font-family: 'Space Grotesk', sans-serif;
		font-weight: 700;
	}

	.pill-icon {
		width: 1.25rem;
		height: 1.25rem;
		border-radius: 0.35rem;
		background: #ffffff;
		padding: 2px;
		object-fit: contain;
	}

	.mode-dot {
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 999px;
		flex-shrink: 0;
	}

	.stats-pill {
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
		height: 2.35rem;
		padding: 0 0.78rem;
		border-radius: 0.72rem;
		font-size: 0.82rem;
		white-space: nowrap;
	}

	.stats-label,
	.stats-sub {
		color: #cbd5e1;
	}

	.stats-value {
		font-family: 'Space Grotesk', sans-serif;
		font-size: 0.96rem;
		font-weight: 700;
		color: #ffffff;
	}

	.stats-sub {
		font-size: 0.76rem;
	}

	@media (max-width: 1180px) {
		.hero-card {
			grid-template-columns: 1fr 1fr;
			gap: 0.85rem;
			padding: 0.95rem 1rem;
		}

		.hero-center {
			order: 1;
			grid-column: 1 / -1;
			padding: 0.35rem 0;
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
			padding: 14px 12px 12px;
			border-radius: 16px;
		}

		.brand-title {
			font-size: 2rem;
		}

		.hero-left,
		.hero-right {
			width: 100%;
			justify-content: space-between;
			gap: 8px;
		}

		.hero-left .pill-btn {
			flex: 1;
			padding: 0 8px;
			font-size: 0.82rem;
		}

		.stats-pill {
			flex: 1 1 100%;
			justify-content: center;
		}

		.hero-right .pill-btn {
			flex: 1;
		}

		.help-btn {
			display: none;
		}
	}
</style>
