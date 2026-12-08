<script>
	let { query = $bindable('') } = $props();
</script>

<div class="search">
	<input
		type="search"
		class="search-box"
		bind:value={query}
		placeholder="Search images..."
		aria-label="Search images"
	/>
</div>

<style>
	.search {
		display: flex;
		justify-content: center;
		align-items: center;
		padding: 8px 16px 16px;
	}

	.search-box {
		width: 100%;
		max-width: 460px;
		padding: 9px 14px;
		font-size: 1.1rem;
		border: 1px solid #492d2d;
		border-radius: 6px;
	}
</style>
