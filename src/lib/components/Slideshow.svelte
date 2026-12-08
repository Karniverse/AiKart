<script>
	let { images = [], active = false, onClose = () => {} } = $props();

	let currentIndex = $state(0);

	function pickRandomIndex(length, previous) {
		if (length <= 1) return 0;
		let next;
		do {
			next = Math.floor(Math.random() * length);
		} while (next === previous);
		return next;
	}

	$effect(() => {
		if (!active || images.length === 0) return;

		currentIndex = pickRandomIndex(images.length, -1);

		const timer = setInterval(() => {
			currentIndex = pickRandomIndex(images.length, currentIndex);
		}, 4000);

		return () => clearInterval(timer);
	});

	function handleKeyDown(event) {
		if (active && event.key === 'Escape') {
			onClose();
		}
	}

	let currentImage = $derived(images[currentIndex] || null);
</script>

<svelte:window onkeydown={handleKeyDown} />

{#if active && currentImage}
	<div
		class="fullscreen-slideshow"
		role="dialog"
		aria-modal="true"
		aria-label="Fullscreen slideshow"
		tabindex="-1"
		onclick={onClose}
		onkeydown={handleKeyDown}
	>
		<img src={currentImage.full} alt={currentImage.name} />
	</div>
{/if}

<style>
	.fullscreen-slideshow {
		position: fixed;
		inset: 0;
		background: rgba(0, 0, 0, 0.92);
		display: flex;
		justify-content: center;
		align-items: center;
		z-index: 1100;
		cursor: pointer;
	}

	.fullscreen-slideshow img {
		max-width: 92%;
		max-height: 92%;
		object-fit: contain;
		border-radius: 10px;
	}
</style>
