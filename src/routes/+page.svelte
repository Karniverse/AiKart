<script>
	import { onMount } from 'svelte';
	import IntroCard from '#lib/components/IntroCard.svelte';
	import SearchBox from '#lib/components/SearchBox.svelte';
	import Gallery from '#lib/components/Gallery.svelte';
	import Slideshow from '#lib/components/Slideshow.svelte';
	import ShortcutsModal from '#lib/components/ShortcutsModal.svelte';
	import BackToTop from '#lib/components/BackToTop.svelte';
	import {
		fetchGalleryImages,
		getSampleImages,
		getOrientation,
		matchesColorBucket,
		matchesScreenAspect,
		loadFavoriteNames,
		saveFavoriteNames,
		DEFAULT_HOST_URL
	} from '#lib/gallery.js';

	let images = $state([]);
	let loading = $state(true);
	let errorMessage = $state('');
	let searchQuery = $state('');
	let orientation = $state('all');
	let sortBy = $state('newest');
	let density = $state('large');
	let favoritesOnly = $state(false);
	let fitsScreen = $state(false);
	let screenRatio = $state(16 / 9);
	let screenLabel = $state('');
	let colorFilter = $state('all');
	let ambientGlow = $state(true);
	let favoriteList = $state([]);
	let selectedIndex = $state(null);
	let slideshowActive = $state(false);
	let shortcutsOpen = $state(false);
	let theme = $state('dark');
	let initializedUrl = $state(false);

	let favoriteNames = $derived(new Set(favoriteList));
	let favoriteImages = $derived(images.filter((img) => favoriteNames.has(img.name)));
	let hasColors = $derived(images.some((img) => img.colors?.length > 0));
	let totalBytes = $derived(images.reduce((sum, img) => sum + (img.size || 0), 0));

	let filteredImages = $derived.by(() => {
		const term = searchQuery.trim().toLowerCase();

		const list = images.filter((img) => {
			if (favoritesOnly && !favoriteNames.has(img.name)) return false;
			if (fitsScreen && !matchesScreenAspect(img.width, img.height, screenRatio)) return false;
			if (!matchesColorBucket(img.colors, colorFilter)) return false;
			if (orientation !== 'all') {
				const orient = getOrientation(img.width, img.height);
				if (orient !== orientation) return false;
			}
			if (!term) return true;
			const metaPrompt = img.meta?.prompt?.toLowerCase() || '';
			const metaModel = img.meta?.model?.toLowerCase() || '';
			return (
				img.name.toLowerCase().includes(term) ||
				img.full.toLowerCase().includes(term) ||
				metaPrompt.includes(term) ||
				metaModel.includes(term)
			);
		});

		const sorted = [...list];
		if (sortBy === 'newest') {
			sorted.sort(
				(a, b) => (b.created || b.date) - (a.created || a.date) || a.name.localeCompare(b.name)
			);
		} else if (sortBy === 'oldest') {
			sorted.sort(
				(a, b) => (a.created || a.date) - (b.created || b.date) || a.name.localeCompare(b.name)
			);
		} else if (sortBy === 'added') {
			sorted.sort(
				(a, b) => (b.added || b.date) - (a.added || a.date) || a.name.localeCompare(b.name)
			);
		} else if (sortBy === 'name') {
			sorted.sort((a, b) => a.name.localeCompare(b.name));
		} else if (sortBy === 'largest') {
			sorted.sort((a, b) => (b.size || 0) - (a.size || 0) || (b.created || b.date) - (a.created || a.date));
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

	function toggleFavorite(image) {
		if (!image?.name) return;
		if (favoriteNames.has(image.name)) {
			favoriteList = favoriteList.filter((name) => name !== image.name);
		} else {
			favoriteList = [...favoriteList, image.name];
		}
		saveFavoriteNames(favoriteList);
	}

	function surpriseMe() {
		if (filteredImages.length === 0) return;
		selectedIndex = Math.floor(Math.random() * filteredImages.length);
	}

	function resetFilters() {
		searchQuery = '';
		orientation = 'all';
		favoritesOnly = false;
		fitsScreen = false;
		colorFilter = 'all';
		sortBy = 'newest';
	}

	function setDensity(next) {
		density = next;
		try {
			localStorage.setItem('aikart-density', next);
		} catch {
			// Ignore storage failures.
		}
	}

	function toggleAmbient() {
		ambientGlow = !ambientGlow;
		try {
			localStorage.setItem('aikart-ambient-glow', ambientGlow ? '1' : '0');
		} catch {
			// Ignore storage failures.
		}
	}

	function loadSampleImages() {
		images = getSampleImages();
		errorMessage = '';
		loading = false;
	}

	function handleGlobalKeyDown(event) {
		if (event.ctrlKey || event.metaKey || event.altKey) return;

		const target = event.target;
		if (
			target instanceof HTMLElement &&
			(target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')
		) {
			return;
		}

		if (event.key === '?') {
			event.preventDefault();
			shortcutsOpen = !shortcutsOpen;
			return;
		}

		if (document.querySelector('[role="dialog"]')) return;

		if (event.key === 's' || event.key === 'S') {
			event.preventDefault();
			surpriseMe();
		}
	}

	// Keep ?art=<name> in sync when opening/closing the Lightbox.
	$effect(() => {
		if (!initializedUrl) return;
		const url = new URL(window.location.href);
		const current = selectedIndex !== null ? filteredImages[selectedIndex] : null;
		if (current) {
			url.searchParams.set('art', current.name);
		} else {
			url.searchParams.delete('art');
		}
		window.history.replaceState({}, '', url.toString());
	});

	onMount(async () => {
		theme = document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
		favoriteList = loadFavoriteNames();
		if (window.screen?.width && window.screen?.height) {
			screenRatio = window.screen.width / window.screen.height;
			screenLabel = `${window.screen.width}×${window.screen.height}`;
		} else {
			screenRatio = window.innerWidth / Math.max(1, window.innerHeight);
			screenLabel = `${window.innerWidth}×${window.innerHeight}`;
		}
		try {
			const savedGlow = localStorage.getItem('aikart-ambient-glow');
			if (savedGlow === '0') ambientGlow = false;
			const savedDensity = localStorage.getItem('aikart-density');
			if (savedDensity === 'compact' || savedDensity === 'cozy' || savedDensity === 'large') {
				density = savedDensity;
			}
		} catch {}

		const params = new URLSearchParams(window.location.search);
		const requestedArt = params.get('art');

		if (params.get('demo') === '1') {
			loadSampleImages();
		} else {
			try {
				images = await fetchGalleryImages(DEFAULT_HOST_URL);
			} catch (err) {
				images = [];
				errorMessage = `Unable to load images from ${DEFAULT_HOST_URL} (${err.message})`;
			} finally {
				loading = false;
			}
		}

		if (requestedArt && images.length > 0) {
			const matchIndex = filteredImages.findIndex(
				(img) => img.name.toLowerCase() === requestedArt.toLowerCase()
			);
			if (matchIndex >= 0) {
				selectedIndex = matchIndex;
			}
		}

		initializedUrl = true;
	});
</script>

<svelte:window onkeydown={handleGlobalKeyDown} />

<main>
	<IntroCard
		totalCount={images.length}
		visibleCount={filteredImages.length}
		{totalBytes}
		{theme}
		onToggleTheme={toggleTheme}
		onStartSlideshow={() => (slideshowActive = true)}
		onSurpriseMe={surpriseMe}
		onOpenShortcuts={() => (shortcutsOpen = true)}
	/>

	<SearchBox
		bind:query={searchQuery}
		bind:orientation
		bind:sortBy
		bind:density={() => density, setDensity}
		bind:favoritesOnly
		bind:fitsScreen
		{screenLabel}
		bind:colorFilter
		favoriteCount={favoriteImages.length}
		{hasColors}
	/>

	<Gallery
		images={filteredImages}
		bind:selectedIndex
		{favoriteNames}
		{ambientGlow}
		{density}
		{loading}
		{errorMessage}
		onLoadSamples={loadSampleImages}
		onResetFilters={resetFilters}
		onToggleFavorite={toggleFavorite}
		onToggleAmbient={toggleAmbient}
	/>

	<Slideshow
		images={filteredImages.length > 0 ? filteredImages : images}
		{favoriteImages}
		active={slideshowActive}
		{ambientGlow}
		onClose={() => (slideshowActive = false)}
		onToggleAmbient={toggleAmbient}
	/>

	<ShortcutsModal open={shortcutsOpen} onClose={() => (shortcutsOpen = false)} />

	<BackToTop hidden={selectedIndex !== null || slideshowActive || shortcutsOpen} />
</main>
