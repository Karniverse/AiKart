<script>
	let { totalCount = 0, visibleCount = 0, onStartSlideshow = () => {} } = $props();
</script>

<header class="card">
	<div class="actions">
		<a class="action-btn" href="https://www.karmukil.in">
			<img class="action-icon" src="/home.png" alt="Home" />
			<span>Home</span>
		</a>
		<button
			type="button"
			class="action-btn"
			onclick={onStartSlideshow}
			disabled={totalCount === 0}
		>
			<img class="action-icon" src="/play.png" alt="Start slideshow" />
			<span>SlideShow</span>
		</button>
	</div>

	<div class="introimage">
		<img class="headerimg" src="/header.gif" alt="AiKart Digital AI Art Gallery" />
	</div>

	<div class="count">
		<span>Total Images</span>
		<strong>
			{#if visibleCount !== totalCount}
				{visibleCount} / {totalCount}
			{:else}
				{totalCount}
			{/if}
		</strong>
	</div>
</header>

<style>
	.card {
		display: grid;
		grid-template-columns: 1fr 2fr 1fr;
		justify-content: center;
		align-items: center;
		gap: 20px;
		padding: 12px 16px;
	}

	.actions {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 32px;
	}

	.action-btn {
		display: inline-flex;
		flex-direction: column;
		align-items: center;
		gap: 6px;
		border: none;
		background-color: transparent;
		color: inherit;
		text-decoration: none;
		font-family: 'Lucida Sans', Geneva, Verdana, sans-serif;
		font-size: 0.9rem;
		cursor: pointer;
		padding: 6px 10px;
		transition: transform 0.2s ease-in-out, opacity 0.2s ease-in-out;
	}

	.action-btn:hover:not(:disabled) {
		transform: scale(1.15);
	}

	.action-btn:disabled {
		opacity: 0.45;
		cursor: not-allowed;
	}

	.action-icon {
		width: 50px;
		height: 50px;
		border-radius: 12px;
		background-color: white;
		object-fit: contain;
	}

	.introimage {
		max-width: 100%;
		border-radius: 12px;
		overflow: hidden;
		box-shadow: 0 4px 10px rgba(0, 0, 0, 0.2);
		transition: transform 0.2s ease-in-out;
	}

	.introimage:hover {
		transform: scale(1.03);
	}

	.headerimg {
		display: block;
		width: 100%;
		height: auto;
		object-fit: cover;
	}

	.count {
		display: flex;
		flex-direction: column;
		justify-content: center;
		align-items: center;
		gap: 4px;
		font-family: 'Lucida Sans', Geneva, Verdana, sans-serif;
		font-size: 1.15rem;
		font-weight: bold;
		padding: 10px;
		text-align: center;
	}

	@media (max-width: 768px) {
		.card {
			grid-template-columns: 1fr 1fr;
			gap: 16px;
		}

		.introimage {
			order: 1;
			grid-column: span 2;
		}

		.actions {
			order: 2;
			gap: 16px;
		}

		.count {
			order: 3;
			border: 1px solid rgba(0, 0, 0, 0.45);
			border-radius: 6px;
			box-shadow: 2px 2px 1px rgba(0, 0, 0, 0.25);
		}

		.action-btn {
			border: 1px solid rgba(0, 0, 0, 0.45);
			border-radius: 6px;
			box-shadow: 2px 2px 1px rgba(0, 0, 0, 0.25);
		}
	}
</style>
