<script>
	import { onMount } from 'svelte';
	import IntroCard from '#lib/components/IntroCard.svelte';
	import SearchBox from '#lib/components/SearchBox.svelte';
	import Gallery from '#lib/components/Gallery.svelte';
	import Slideshow from '#lib/components/Slideshow.svelte';
	import { fetchGalleryImages, getSampleImages, DEFAULT_HOST_URL } from '#lib/gallery.js';

	let images = $state([]);
	let loading = $state(true);
	let errorMessage = $state('');
	let searchQuery = $state('');
	let slideshowActive = $state(false);

	let filteredImages = $derived.by(() => {
		const term = searchQuery.trim().toLowerCase();
		if (!term) return images;
		return images.filter(
			(img) =>
				img.name.toLowerCase().includes(term) || img.full.toLowerCase().includes(term)
		);
	});

	function loadSampleImages() {
		images = getSampleImages();
		errorMessage = '';
		loading = false;
	}

	onMount(async () => {
		const params = new URLSearchParams(window.location.search);
		if (params.get('demo') === '1') {
			loadSampleImages();
			return;
		}

		try {
			images = await fetchGalleryImages(DEFAULT_HOST_URL);
		} catch (err) {
			images = [];
			errorMessage = `Unable to load images from ${DEFAULT_HOST_URL} (${err.message})`;
		} finally {
			loading = false;
		}
	});
</script>

<main>
	<IntroCard
		totalCount={images.length}
		visibleCount={filteredImages.length}
		onStartSlideshow={() => (slideshowActive = true)}
	/>

	<SearchBox bind:query={searchQuery} />

	<Gallery
		images={filteredImages}
		{loading}
		{errorMessage}
		onLoadSamples={loadSampleImages}
	/>

	<Slideshow
		images={filteredImages.length > 0 ? filteredImages : images}
		active={slideshowActive}
		onClose={() => (slideshowActive = false)}
	/>
</main>
