# AiKart — Digital AI Art Gallery

A fast, responsive personal AI art & wallpaper gallery built with **SvelteKit (Svelte 5)** and deployed statically on **Cloudflare Pages**, backed by a self-hosted 3-tier image pipeline on an **Orange Pi**.

## Features

- **Dark & Light Themes:** Obsidian dark default and clean light mode, persisted in `localStorage`.
- **Balanced Uncropped Masonry Grid:** Responsive 1–5 column masonry layout displaying full uncropped thumbnails, reserving exact aspect ratios with shimmer placeholders for zero layout shift.
- **Instant Search, Filtering & Sorting:**
  - Live search by artwork title/filename (`/` keyboard shortcut to focus).
  - Orientation filter pills (`All`, `Portrait`, `Landscape`, `Square`).
  - Sorting (`Newest first`, `Oldest first`, `Name (A–Z)`, `Largest file`).
- **3-Tier Image Delivery (`thumbnail` / `large` / `original`):**
  - Grid & thumbnail strip load compressed `thumbnail/*.webp`.
  - Lightbox & slideshow load full-resolution compressed `large/*.webp` with neighbor preloading.
  - Download buttons fetch untouched `original/` files via CORS Blob download.
- **Lightbox Viewer:** Metadata header (dimensions, file size, date, index), zoom toggle (`Z`), keyboard navigation (`←` / `→` / `Esc`), touch swipe, auto-scrolling thumbnail strip, and 1-click original download.
- **Fullscreen Slideshow:** Auto-hiding glass HUD, play/pause (`Space`), previous/next (`←` / `→`), `Random` vs `In Order` mode, configurable slide interval (`3s` / `5s` / `8s` / `12s`), progress bar, and direct download.
- **Offline Preview Mode:** Built-in sample gallery via `?demo=1` (or fallback button when the remote host is unreachable).

---

## Project Structure

```text
AiKart/
├── src/
│   ├── app.html                     # HTML shell, fonts, theme bootstrap
│   ├── app.css                      # Theme variables & global styles
│   ├── routes/
│   │   ├── +layout.js               # Static prerender configuration
│   │   ├── +layout.svelte           # Global stylesheet entry
│   │   └── +page.svelte             # Main gallery page & reactive state
│   └── lib/
│       ├── gallery.js               # Manifest/HTML loader, formatters & download helper
│       └── components/
│           ├── IntroCard.svelte     # Hero banner, stats, slideshow & theme controls
│           ├── SearchBox.svelte     # Search input, orientation pills & sort selector
│           ├── Gallery.svelte       # Balanced masonry grid & empty/error states
│           ├── GalleryCard.svelte   # Uncropped artwork card, shimmer & hover download
│           ├── Lightbox.svelte      # Fullscreen image viewer with zoom & thumbnail strip
│           └── Slideshow.svelte     # Fullscreen slideshow with auto-hiding HUD
├── static/                          # Static assets (header.gif, favicon.png, icons, error.jpg)
├── package.json
└── vite.config.js                   # SvelteKit + @sveltejs/adapter-static config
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

To override the image host during development or builds, set `VITE_IMAGE_HOST` in a `.env` file or environment variables:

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
    "date": 1739382180575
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

- Shareable deep-links (`?art=<slug>`) that open directly in the Lightbox
- Extracting embedded AI generation metadata (prompt, model, seed) into `images.json`
- Dominant color extraction for ambient Lightbox glow and color-swatch filtering
- Ken Burns motion in Slideshow & favorites collection (`localStorage`)
- Interactive 3D tilt / holographic card effects

## License

This project is open-source and available under the **MIT License**. See [LICENSE](LICENSE).
