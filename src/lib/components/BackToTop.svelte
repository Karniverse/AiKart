<script>
	import { fade } from 'svelte/transition';

	let { hidden = false } = $props();

	let scrollY = $state(0);
	let docHeight = $state(0);
	let innerHeight = $state(0);

	let visible = $derived(!hidden && scrollY > 420);

	let progress = $derived.by(() => {
		const maxScroll = Math.max(1, docHeight - innerHeight);
		return Math.min(1, Math.max(0, scrollY / maxScroll));
	});

	const RADIUS = 20;
	const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
	let dashOffset = $derived(CIRCUMFERENCE * (1 - progress));

	function updateDocHeight() {
		docHeight = document.documentElement.scrollHeight;
	}

	function scrollToTop() {
		window.scrollTo({ top: 0, behavior: 'smooth' });
	}
</script>

<svelte:window bind:scrollY bind:innerHeight onscroll={updateDocHeight} onresize={updateDocHeight} />

{#if visible}
	<button
		type="button"
		class="back-to-top"
		onclick={scrollToTop}
		aria-label="Back to top"
		title="Back to top"
		transition:fade={{ duration: 150 }}
	>
		<svg class="ring" viewBox="0 0 48 48" aria-hidden="true">
			<circle class="ring-track" cx="24" cy="24" r={RADIUS} />
			<circle
				class="ring-fill"
				cx="24"
				cy="24"
				r={RADIUS}
				stroke-dasharray={CIRCUMFERENCE}
				stroke-dashoffset={dashOffset}
			/>
		</svg>
		<svg class="arrow" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
			<polyline points="18 15 12 9 6 15" />
		</svg>
	</button>
{/if}

<style>
	.back-to-top {
		position: fixed;
		right: max(18px, env(safe-area-inset-right));
		bottom: max(18px, env(safe-area-inset-bottom));
		width: 48px;
		height: 48px;
		padding: 0;
		border: none;
		border-radius: 999px;
		background: var(--bg-surface);
		backdrop-filter: blur(12px);
		-webkit-backdrop-filter: blur(12px);
		color: var(--text-primary);
		box-shadow: var(--shadow-card);
		display: inline-flex;
		align-items: center;
		justify-content: center;
		cursor: pointer;
		z-index: 800;
		transition: transform 0.18s ease, box-shadow 0.18s ease;
	}

	.back-to-top:hover {
		transform: translateY(-2px);
		box-shadow: var(--shadow-glow);
	}

	.ring {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		transform: rotate(-90deg);
		pointer-events: none;
	}

	.ring-track {
		fill: none;
		stroke: var(--border-subtle);
		stroke-width: 2.5;
	}

	.ring-fill {
		fill: none;
		stroke: var(--accent-strong);
		stroke-width: 2.5;
		stroke-linecap: round;
	}

	.arrow {
		position: relative;
		z-index: 1;
	}
</style>
