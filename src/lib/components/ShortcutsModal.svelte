<script>
	import { fade } from 'svelte/transition';

	let { open = false, onClose = () => {} } = $props();

	const shortcuts = [
		{ keys: '/', desc: 'Focus search bar' },
		{ keys: 'S', desc: 'Surprise Me (open random artwork)' },
		{ keys: '?', desc: 'Toggle keyboard shortcuts guide' },
		{ keys: '← / →', desc: 'Previous or next artwork (Lightbox & Slideshow)' },
		{ keys: 'Z', desc: 'Toggle zoom (Lightbox)' },
		{ keys: 'I', desc: 'Toggle AI generation recipe & info (Lightbox)' },
		{ keys: 'F', desc: 'Toggle Fullscreen Art-Frame (Lightbox & Slideshow)' },
		{ keys: 'L', desc: 'Toggle favorite (Lightbox)' },
		{ keys: 'Space', desc: 'Play or pause (Slideshow)' },
		{ keys: 'Esc', desc: 'Close active viewer or modal' }
	];

	function handleKeyDown(event) {
		if (open && event.key === 'Escape') {
			event.stopPropagation();
			onClose();
		}
	}
</script>

{#if open}
	<div
		class="modal-backdrop"
		role="dialog"
		aria-modal="true"
		aria-label="Keyboard shortcuts"
		tabindex="-1"
		onclick={(event) => event.target === event.currentTarget && onClose()}
		onkeydown={handleKeyDown}
		transition:fade={{ duration: 140 }}
	>
		<div class="modal-card">
			<div class="modal-head">
				<h2>Keyboard Shortcuts</h2>
				<button type="button" class="close-btn" onclick={onClose} aria-label="Close shortcuts">
					&times;
				</button>
			</div>

			<ul class="shortcut-list">
				{#each shortcuts as item (item.keys)}
					<li>
						<span class="desc">{item.desc}</span>
						<kbd class="key">{item.keys}</kbd>
					</li>
				{/each}
			</ul>
		</div>
	</div>
{/if}

<style>
	.modal-backdrop {
		position: fixed;
		inset: 0;
		background: rgba(6, 8, 14, 0.72);
		backdrop-filter: blur(10px);
		-webkit-backdrop-filter: blur(10px);
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 16px;
		z-index: 1200;
	}

	.modal-card {
		width: min(100%, 30rem);
		background: var(--bg-surface-solid);
		border: 1px solid var(--border-strong);
		border-radius: 1.15rem;
		padding: 1.15rem 1.25rem;
		box-shadow: var(--shadow-card);
		color: var(--text-primary);
	}

	.modal-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		margin-bottom: 14px;
	}

	.modal-head h2 {
		margin: 0;
		font-family: 'Space Grotesk', sans-serif;
		font-size: 1.15rem;
	}

	.close-btn {
		width: 32px;
		height: 32px;
		border-radius: 9px;
		border: 1px solid var(--border-subtle);
		background: var(--bg-pill);
		color: var(--text-primary);
		font-size: 1.25rem;
		line-height: 1;
		cursor: pointer;
	}

	.shortcut-list {
		margin: 0;
		padding: 0;
		list-style: none;
		display: flex;
		flex-direction: column;
		gap: 8px;
	}

	.shortcut-list li {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		padding: 8px 10px;
		border-radius: 10px;
		background: var(--bg-pill);
		font-size: 0.86rem;
	}

	.desc {
		color: var(--text-secondary);
	}

	.key {
		flex-shrink: 0;
		padding: 3px 8px;
		border-radius: 6px;
		border: 1px solid var(--border-strong);
		background: var(--bg-input);
		color: var(--text-primary);
		font-family: 'Space Grotesk', sans-serif;
		font-size: 0.8rem;
		font-weight: 600;
	}
</style>
