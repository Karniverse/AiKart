# AiKart — Digital AI Art Gallery

A fast, responsive personal AI art & wallpaper gallery built with **SvelteKit (Svelte 5)** and deployed statically on **Cloudflare Pages**, backed by a self-hosted 3-tier image pipeline on an **Orange Pi**.

## Features

- **Interactive Kinetic Header (`AnimatedHeader`):** Full-card live background replacing the static GIF with 5 lightweight GPU/Canvas/SVG effects (**Plasma** liquid metaballs, **Vortex** gravity swirl, **Swarm** bioluminescent fireflies, **Kaleido** 8-fold symmetry, and **Orbitals** 3D gyro rings) that randomize on page reload and can be switched manually.
- **Dark & Light Themes + Installable PWA:** Obsidian dark default and clean light mode (`localStorage`), plus `manifest.webmanifest` and SvelteKit service worker shell caching for home-screen installation.
- **Balanced Uncropped Masonry Grid:** Responsive masonry layout with **Grid Density** selection (`Compact`, `Cozy`, `Large` default), exact aspect ratios with shimmer placeholders, and progressive batching (`48` cards per batch via `IntersectionObserver`).
- **Clean Display Titles:** Automatically formats noisy AI filenames/timestamps into readable titles on cards and headers while keeping raw filenames searchable, intact in downloads, and visible in the Lightbox Info drawer.
- **3D Tilt & Holographic Foil Cards:** Pointer-tracked subtle 3D tilt and specular sheen on desktop hover, plus quick **Favorite (`♥`)** and **Download Original** buttons.
- **Search, Favorites, Color Palette, Filtering & Sorting:**
  - Live search by artwork name, AI prompt, or model (`/` shortcut to focus).
  - Orientation pills (`All`, `Portrait`, `Landscape`, `Square`), **Favorites (`♥`)** filter persisted in `localStorage`, and perceptual **Dominant Color Palette** swatches.
  - Sorting (`Newest first`, `Oldest first`, `Name (A–Z)`, `Largest file`).
- **3-Tier Image Delivery (`thumbnail` / `large` / `original`):**
  - Grid & thumbnail strip load compressed `thumbnail/*.webp`.
  - Lightbox & slideshow load full-resolution compressed `large/*.webp` with neighbor preloading.
  - Download buttons fetch untouched `original/` files via CORS Blob download.
- **Upgraded Lightbox Viewer:**
  - **Details & AI Recipe Sidebar (`I`):** Hidden behind a top-bar **Info** button; displays file metadata, clickable dominant hex palette chips, plus embedded AI generation recipe (`Model`, `Sampler`, `Steps`, `CFG`, `Seed`, `Prompt` with 1-click Copy, and `Negative Prompt`) when present.
  - **Ambient Glow (`Glow`):** Dynamically tints the Lightbox and Slideshow backdrop using the active artwork's extracted palette colors.
  - **Wallpaper Framing Preview (`Frame`):** Preview how an artwork looks cropped inside a **Phone Lockscreen** or **Desktop** mockup before downloading.
  - **Shareable Deep-Links (`Share`) & Dynamic `og:image`:** Copies a direct `?art=<name>` URL; Cloudflare Pages middleware (`functions/_middleware.js`) injects dynamic Open Graph `og:image` / `og:title` tags for rich chat link previews.
  - **Zoom (`Z`), Favorites (`F`), Keyboard (`←`/`→`/`Esc`), Touch Swipe, and Auto-Scrolling Strip.**
- **Fullscreen Slideshow (`Slideshow`), Random Jump (`Surprise` / `S`), & Back to Top:**
  - Auto-hiding glass HUD, play/pause (`Space`), previous/next (`←`/`→`), `Random` vs `In Order`, **Ken Burns Motion (`On`/`Off`)**, **All vs Favorites** toggle, configurable duration (`3s`–`12s`), progress bar, and original download, plus a floating **Back to Top** progress button on scroll.
- **Keyboard Shortcuts Modal (`?`):** Quick reference modal accessible anytime.
- **Offline Preview Mode:** Built-in sample gallery via `?demo=1` (or fallback button when the remote host is unreachable).

---

## Project Structure

```text
AiKart/
├── src/
│   ├── app.html                        # HTML shell, fonts, theme bootstrap
│   ├── app.css                         # Theme variables & global styles
│   ├── routes/
│   │   ├── +layout.js                  # Static prerender configuration
│   │   ├── +layout.svelte              # Global stylesheet entry
│   │   └── +page.svelte                # Main gallery state, deep-links & shortcuts
│   └── lib/
│       ├── gallery.js                  # Manifest/HTML loader, favorites, share & download helpers
│       └── components/
│           ├── IntroCard.svelte        # Hero bar, stats, Surprise, Slideshow, Theme & Help
│           ├── AnimatedHeader.svelte   # Full-card Plasma/Vortex/Swarm/Kaleido/Orbitals hero background
│           ├── SearchBox.svelte        # Search input, orientation pills, Favs filter & sort
│           ├── Gallery.svelte          # Balanced masonry grid, progressive batching & states
│           ├── GalleryCard.svelte      # Uncropped card, shimmer, 3D tilt, fav & download
│           ├── Lightbox.svelte         # Full viewer, Info recipe sidebar, Frame mockup & zoom
│           ├── Slideshow.svelte        # Fullscreen slideshow with Ken Burns & auto-hiding HUD
│           └── ShortcutsModal.svelte   # Keyboard shortcuts reference dialog
├── static/                             # Static assets (header.gif, favicon.png, icons, error.jpg)
├── package.json
└── vite.config.js                      # SvelteKit + @sveltejs/adapter-static config
```

---

## Local Development

**Requirements:** Node.js `>= 22.17`

```sh
npm install
npm run dev
```

- Open `http://localhost:5173/` to load from the configured image host.
- Open `http://localhost:5173/?demo=1` to test the UI offline with bundled sample assets.

### Build & Preview Production Output

```sh
npm run build
npm run preview
```

Static output is generated in `build/`.

---

## Image Provider Configuration

By default, [src/lib/gallery.js](src/lib/gallery.js) fetches `https://images.karmukil.in/images.json` (falling back to HTML directory listing parsing if `images.json` returns `404`).

To override the image host during development or builds, set `VITE_IMAGE_HOST` in `.env` or Cloudflare Pages environment variables:

```env
VITE_IMAGE_HOST=https://images.karmukil.in/
```

### Expected `images.json` Entry Schema

```json
[
  {
    "name": "artwork_title",
    "thumb": "thumbnail/artwork_title.png.webp",
    "large": "large/artwork_title.png.webp",
    "original": "original/artwork_title.png",
    "width": 1440,
    "height": 2560,
    "size": 2249069,
    "date": 1739382180575,
    "colors": ["#8b5cf6", "#38bdf8", "#1e1b4b"],
    "meta": {
      "prompt": "...",
      "negative": "...",
      "model": "animaPencilXL_v500",
      "seed": "475840262",
      "steps": "28",
      "sampler": "DPM++ 2M Karras",
      "cfg": "7.0"
    }
  }
]
```

*(Served with CORS enabled, e.g. `simple-http-server --cors`, so browsers can fetch `images.json` and download original files cleanly.)*

---

## Cloudflare Pages Deployment

- **Build system version:** `Version 3` (Node `22+`)
- **Build command:** `npm run build`
- **Build output directory:** `build`
- **Optional environment variable:** `VITE_IMAGE_HOST`

---

## Future Ideas

- Model filter pills auto-generated from `meta.model`

## License

This project is open-source and available under the **MIT License**. See [LICENSE](LICENSE).
