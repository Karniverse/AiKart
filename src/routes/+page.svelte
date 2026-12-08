<script>
	import { onMount } from 'svelte';
	import IntroCard from '#lib/components/IntroCard.svelte';
	import SearchBox from '#lib/components/SearchBox.svelte';
	import Gallery from '#lib/components/Gallery.svelte';
	import Slideshow from '#lib/components/Slideshow.svelte';
	import {
		fetchGalleryImages,
		getSampleImages,
		getOrientation,
		DEFAULT_HOST_URL
	} from '#lib/gallery.js';

	let images = $state([]);
	let loading = $state(true);
	let errorMessage = $state('');
	let searchQuery = $state('');
	let orientation = $state('all');
	let sortBy = $state('newest');
	let slideshowActive = $state(false);
	let theme = $state('dark');

	let totalBytes = $derived(images.reduce((sum, img) => sum + (img.size || 0), 0));

	let filteredImages = $derived.by(() => {
		const term = searchQuery.trim().toLowerCase();

		const list = images.filter((img) => {
			if (orientation !== 'all') {
				const orient = getOrientation(img.width, img.height);
				if (orient !== orientation) return false;
			}
			if (!term) return true;
			return img.name.toLowerCase().includes(term) || img.full.toLowerCase().includes(term);
		});

		const sorted = [...list];
		if (sortBy === 'newest') {
			sorted.sort((a, b) => b.date - a.date || a.name.localeCompare(b.name));
		} else if (sortBy === 'oldest') {
			sorted.sort((a, b) => a.date - b.date || a.name.localeCompare(b.name));
		} else if (sortBy === 'name') {
			sorted.sort((a, b) => a.name.localeCompare(b.name));
		} else if (sortBy === 'largest') {
			sorted.sort((a, b) => (b.size || 0) - (a.size || 0) || b.date - a.date);
		}
		return sorted;
	});

	function toggleTheme() {
		theme = theme === 'dark' ? 'light' : 'dark';
		document.documentElement.dataset.theme = theme;
		try {
			localStorage.setItem('aikart-theme', theme);
		} catch {
			// Ignore storage failures in restricted contexts.
		}
	}

	function resetFilters() {
		searchQuery = '';
		orientation = 'all';
		sortBy = 'newest';
	}

	function loadSampleImages() {
		images = getSampleImages();
		errorMessage = '';
		loading = false;
	}

	onMount(async () => {
		theme = document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';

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
		{totalBytes}
		{theme}
		onToggleTheme={toggleTheme}
		onStartSlideshow={() => (slideshowActive = true)}
	/>

	<SearchBox bind:query={searchQuery} bind:orientation bind:sortBy />

	<Gallery
		images={filteredImages}
		{loading}
		{errorMessage}
		onLoadSamples={loadSampleImages}
		onResetFilters={resetFilters}
	/>

	<Slideshow
		images={filteredImages.length > 0 ? filteredImages : images}
		active={slideshowActive}
		onClose={() => (slideshowActive = false)}
	/>
</main>
