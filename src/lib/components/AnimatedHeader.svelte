<script>
	import { onMount } from 'svelte';

	export const MODES = [
		{ id: 'plasma', label: 'Plasma', accent: '#f472b6' },
		{ id: 'vortex', label: 'Vortex', accent: '#fbbf24' },
		{ id: 'fireflies', label: 'Swarm', accent: '#34d399' },
		{ id: 'kaleido', label: 'Kaleido', accent: '#facc15' },
		{ id: 'orbitals', label: 'Orbitals', accent: '#38bdf8' }
	];

	const BLOB_COLORS = ['#ec4899', '#8b5cf6', '#06b6d4', '#facc15', '#f43f5e', '#38bdf8'];

	let { currentMeta = $bindable(MODES[0]) } = $props();

	let activeMode = $state('plasma');
	let bgEl = $state(null);
	let canvasEl = $state(null);
	let blobEls = $state([]);

	$effect(() => {
		currentMeta = MODES.find((m) => m.id === activeMode) || MODES[0];
	});

	let pointer = { x: 0, y: 0, px: 0, py: 0, inside: false };
	let boost = 0;
	let time = 0;

	const blobs = BLOB_COLORS.map((color, i) => ({
		color,
		size: 62 + (i % 3) * 24,
		x: 60 + i * 160,
		y: 16 + (i % 2) * 32,
		vx: (Math.random() - 0.5) * 2.3,
		vy: (Math.random() - 0.5) * 2.3
	}));

	const vortexCount = 75 + Math.floor(Math.random() * 55);
	const vortexParticles = Array.from({ length: vortexCount }, (_, i) => ({
		x: Math.random() * 1800,
		y: Math.random() * 160,
		vx: (Math.random() - 0.5) * 0.45,
		vy: (Math.random() - 0.5) * 0.45,
		hue: (i * 13) % 360,
		size: 1.4 + Math.random() * 2.5,
		alpha: 0.45 + Math.random() * 0.55,
		orbitR: 65 + Math.random() * 380
	}));

	const fireflies = Array.from({ length: 48 }, (_, i) => ({
		x: Math.random() * 1200,
		y: Math.random() * 140,
		vx: (Math.random() - 0.5) * 0.9,
		vy: (Math.random() - 0.5) * 0.9,
		hue: i % 2 ? 158 : 268,
		phase: Math.random() * Math.PI * 2,
		keepAway: 52 + (i % 5) * 16
	}));

	const kaleidoPts = [];
	let orbitalTilt = 0;

	function pushKaleidoStreams(simT, life) {
		const streams = [
			{
				r1: 0.14 + 0.34 * (0.5 + 0.5 * Math.sin((simT - 0.04) * 0.65)),
				a1: (simT - 0.04) * 0.85 + Math.sin((simT - 0.04) * 0.41) * 0.9,
				r2: 0.14 + 0.34 * (0.5 + 0.5 * Math.sin(simT * 0.65)),
				a2: simT * 0.85 + Math.sin(simT * 0.41) * 0.9,
				hueOffset: 0
			},
			{
				r1: 0.42 + 0.34 * (0.5 + 0.5 * Math.cos((simT - 0.04) * 0.48)),
				a1: -(simT - 0.04) * 0.62 + Math.cos((simT - 0.04) * 0.47) * 1.1,
				r2: 0.42 + 0.34 * (0.5 + 0.5 * Math.cos(simT * 0.48)),
				a2: -simT * 0.62 + Math.cos(simT * 0.47) * 1.1,
				hueOffset: 120
			},
			{
				r1: 0.68 + 0.34 * (0.5 + 0.5 * Math.sin((simT - 0.04) * 0.37 + 1.4)),
				a1: (simT - 0.04) * 0.44 + Math.cos((simT - 0.04) * 0.31) * 0.85,
				r2: 0.68 + 0.34 * (0.5 + 0.5 * Math.sin(simT * 0.37 + 1.4)),
				a2: simT * 0.44 + Math.cos(simT * 0.31) * 0.85,
				hueOffset: 240
			}
		];

		for (const s of streams) {
			kaleidoPts.push({
				ux1: Math.cos(s.a1) * s.r1,
				uy1: Math.sin(s.a1) * s.r1,
				ux2: Math.cos(s.a2) * s.r2,
				uy2: Math.sin(s.a2) * s.r2,
				hue: (simT * 42 + s.hueOffset) % 360,
				life
			});
		}
	}

	function seedKaleido() {
		for (let step = 0; step < 38; step++) {
			const simT = time + step * 0.045;
			pushKaleidoStreams(simT, 0.25 + (step / 38) * 0.75);
		}
	}

	function pickInitialMode() {
		let last = '';
		try {
			last = sessionStorage.getItem('aikart-header-mode') || '';
		} catch {}
		const pool = MODES.filter((m) => m.id !== last);
		const chosen = pool[Math.floor(Math.random() * pool.length)] || MODES[0];
		activeMode = chosen.id;
		try {
			sessionStorage.setItem('aikart-header-mode', chosen.id);
		} catch {}
	}

	export function cycleMode() {
		const idx = MODES.findIndex((m) => m.id === activeMode);
		const next = MODES[(idx + 1) % MODES.length];
		activeMode = next.id;
		kaleidoPts.length = 0;
		if (next.id === 'kaleido') {
			seedKaleido();
		}
		if (canvasEl) {
			const ctx = canvasEl.getContext('2d');
			ctx?.clearRect(0, 0, canvasEl.width, canvasEl.height);
		}
		try {
			sessionStorage.setItem('aikart-header-mode', next.id);
		} catch {}
	}

	export function triggerBoost() {
		boost = 1;
		const w = bgEl?.clientWidth || 1000;
		const h = bgEl?.clientHeight || 110;
		const cx = pointer.inside ? pointer.x : w / 2;
		const cy = pointer.inside ? pointer.y : h / 2;

		if (activeMode === 'plasma') {
			for (const b of blobs) {
				b.vx += (Math.random() - 0.5) * 10;
				b.vy += (Math.random() - 0.5) * 10;
			}
		} else if (activeMode === 'vortex') {
			for (const p of vortexParticles) {
				const a = Math.atan2(p.y - cy, p.x - cx);
				const spd = 1.4 + Math.random() * 1.4;
				p.vx = Math.cos(a) * spd;
				p.vy = Math.sin(a) * spd;
			}
		} else if (activeMode === 'fireflies') {
			for (const f of fireflies) {
				const a = Math.atan2(f.y - cy, f.x - cx);
				f.vx += Math.cos(a) * 2.5;
				f.vy += Math.sin(a) * 2.5;
			}
		} else if (activeMode === 'kaleido') {
			const radius = Math.max(w * 0.52, h * 1.4);
			const ux = (cx - w / 2) / radius;
			const uy = (cy - h / 2) / radius;
			for (let i = 0; i < 12; i++) {
				const a = (i / 12) * Math.PI * 2;
				kaleidoPts.push({
					ux1: ux,
					uy1: uy,
					ux2: ux + Math.cos(a) * 0.22,
					uy2: uy + Math.sin(a) * 0.22,
					hue: (i * 30 + time * 60) % 360,
					life: 1
				});
			}
		}
	}

	export function handlePointerMove(event) {
		if (!bgEl) return;
		const rect = bgEl.getBoundingClientRect();
		pointer.px = pointer.inside ? pointer.x : event.clientX - rect.left;
		pointer.py = pointer.inside ? pointer.y : event.clientY - rect.top;
		pointer.x = event.clientX - rect.left;
		pointer.y = event.clientY - rect.top;
		pointer.inside = true;

		if (activeMode === 'kaleido') {
			const w = rect.width || 1000;
			const h = rect.height || 110;
			const radius = Math.max(w * 0.52, h * 1.4);
			kaleidoPts.push({
				ux1: (pointer.px - w / 2) / radius,
				uy1: (pointer.py - h / 2) / radius,
				ux2: (pointer.x - w / 2) / radius,
				uy2: (pointer.y - h / 2) / radius,
				hue: (time * 65) % 360,
				life: 1
			});
		}
	}

	export function handlePointerLeave() {
		pointer.inside = false;
	}

	onMount(() => {
		pickInitialMode();
		if (activeMode === 'kaleido') {
			seedKaleido();
		}

		const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		let rafId = 0;

		function frame() {
			if (!bgEl) {
				rafId = requestAnimationFrame(frame);
				return;
			}

			const w = bgEl.clientWidth || 1000;
			const h = bgEl.clientHeight || 110;
			time += 0.03;
			boost *= 0.93;

			if (activeMode === 'plasma') {
				blobs.forEach((b, idx) => {
					if (pointer.inside) {
						const dx = b.x + b.size / 2 - pointer.x;
						const dy = b.y + b.size / 2 - pointer.y;
						const dist = Math.hypot(dx, dy);
						if (dist < 130 && dist > 1) {
							b.vx += (dx / dist) * 0.58;
							b.vy += (dy / dist) * 0.58;
						}
					}
					b.vx = Math.max(-5.2, Math.min(5.2, b.vx * 0.992));
					b.vy = Math.max(-5.2, Math.min(5.2, b.vy * 0.992));
					b.x += b.vx;
					b.y += b.vy;
					if (b.x < 0 || b.x > w - b.size) {
						b.vx *= -1;
						b.x = Math.max(0, Math.min(w - b.size, b.x));
					}
					if (b.y < 0 || b.y > h - b.size) {
						b.vy *= -1;
						b.y = Math.max(0, Math.min(h - b.size, b.y));
					}
					const el = blobEls[idx];
					if (el) {
						el.style.transform = `translate3d(${b.x.toFixed(1)}px, ${b.y.toFixed(1)}px, 0)`;
					}
				});
			} else if (canvasEl) {
				const dpr = Math.min(window.devicePixelRatio || 1, 2);
				const targetW = Math.round(w * dpr);
				const targetH = Math.round(h * dpr);
				if (canvasEl.width !== targetW || canvasEl.height !== targetH) {
					canvasEl.width = targetW;
					canvasEl.height = targetH;
				}
				const ctx = canvasEl.getContext('2d');
				if (ctx) {
					ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

					if (activeMode === 'vortex') {
						ctx.fillStyle = 'rgba(7, 8, 17, 0.2)';
						ctx.fillRect(0, 0, w, h);
						const cx = pointer.inside ? pointer.x : w / 2 + Math.cos(time * 0.16) * (w * 0.28);
						const cy = pointer.inside ? pointer.y : h / 2 + Math.sin(time * 0.22) * (h * 0.22);
						for (const p of vortexParticles) {
							const dx = cx - p.x;
							const dy = cy - p.y;
							const dist = Math.max(16, Math.hypot(dx, dy));
							const nx = dx / dist;
							const ny = dy / dist;

							// Wide, calm galaxy band across the full hero card
							const radial = dist < p.orbitR ? -(p.orbitR - dist) * 0.0022 : (dist - p.orbitR) * 0.00065;
							const swirl = pointer.inside ? 0.042 : 0.024;

							p.vx += nx * radial - ny * swirl;
							p.vy += ny * radial + nx * swirl;
							p.vx *= 0.97;
							p.vy *= 0.97;
							const spd = Math.hypot(p.vx, p.vy);
							if (spd > 1.15) {
								p.vx = (p.vx / spd) * 1.15;
								p.vy = (p.vy / spd) * 1.15;
							}
							p.x += p.vx;
							p.y += p.vy;
							if (p.x < 0) p.x = w;
							if (p.x > w) p.x = 0;
							if (p.y < 0) p.y = h;
							if (p.y > h) p.y = 0;
							ctx.fillStyle = `hsla(${p.hue}, 92%, 66%, ${p.alpha})`;
							ctx.beginPath();
							ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
							ctx.fill();
						}
					} else if (activeMode === 'fireflies') {
						ctx.fillStyle = 'rgba(6, 7, 15, 0.2)';
						ctx.fillRect(0, 0, w, h);
						for (const f of fireflies) {
							f.vx += Math.cos(time * 0.45 + f.phase) * 0.022;
							f.vy += Math.sin(time * 0.55 + f.phase) * 0.022;
							if (pointer.inside) {
								const dx = pointer.x - f.x;
								const dy = pointer.y - f.y;
								const d = Math.max(14, Math.hypot(dx, dy));
								if (d < f.keepAway) {
									// Gentle comfort bubble so fireflies never stack into a tight dot on the pointer.
									f.vx -= (dx / d) * 0.08;
									f.vy -= (dy / d) * 0.08;
								} else if (d < 175) {
									f.vx += (dx / d) * 0.025 - (dy / d) * 0.03;
									f.vy += (dy / d) * 0.025 + (dx / d) * 0.03;
								}
							}
							f.vx *= 0.97;
							f.vy *= 0.97;
							const spd = Math.hypot(f.vx, f.vy);
							if (spd > 1.55) {
								f.vx = (f.vx / spd) * 1.55;
								f.vy = (f.vy / spd) * 1.55;
							}
							f.x += f.vx;
							f.y += f.vy;
							if (f.x < 0) f.x = w;
							if (f.x > w) f.x = 0;
							if (f.y < 0) f.y = h;
							if (f.y > h) f.y = 0;
							const glow = 0.5 + 0.45 * Math.sin(time * 1.5 + f.phase);
							ctx.fillStyle = `hsla(${f.hue}, 95%, 65%, ${glow})`;
							ctx.shadowColor = `hsl(${f.hue}, 95%, 60%)`;
							ctx.shadowBlur = 12;
							ctx.beginPath();
							ctx.arc(f.x, f.y, 2.6, 0, Math.PI * 2);
							ctx.fill();
						}
						ctx.shadowBlur = 0;
					} else if (activeMode === 'kaleido') {
						ctx.fillStyle = 'rgba(6, 7, 15, 0.11)';
						ctx.fillRect(0, 0, w, h);

						pushKaleidoStreams(time, 1);
						if (kaleidoPts.length > 220) {
							kaleidoPts.splice(0, kaleidoPts.length - 220);
						}

						// True 1:1 circular kaleidoscope spanning full width and naturally overflowing top/bottom bounds
						const folds = 6;
						const radius = Math.max(w * 0.52, h * 1.4);
						ctx.save();
						ctx.translate(w / 2, h / 2);
						for (let i = kaleidoPts.length - 1; i >= 0; i--) {
							const p = kaleidoPts[i];
							p.life -= 0.009;
							if (p.life <= 0) {
								kaleidoPts.splice(i, 1);
								continue;
							}
							ctx.strokeStyle = `hsla(${p.hue}, 95%, 65%, ${p.life * 0.72})`;
							ctx.lineWidth = 2;

							for (let f = 0; f < folds; f++) {
								const rot = (f * Math.PI * 2) / folds + time * 0.1;
								const cosR = Math.cos(rot);
								const sinR = Math.sin(rot);

								for (const mirror of [1, -1]) {
									const y1m = p.uy1 * mirror;
									const y2m = p.uy2 * mirror;
									const x1 = (p.ux1 * cosR - y1m * sinR) * radius;
									const y1 = (p.ux1 * sinR + y1m * cosR) * radius;
									const x2 = (p.ux2 * cosR - y2m * sinR) * radius;
									const y2 = (p.ux2 * sinR + y2m * cosR) * radius;
									ctx.beginPath();
									ctx.moveTo(x1, y1);
									ctx.lineTo(x2, y2);
									ctx.stroke();
								}
							}
						}
						ctx.restore();
					} else if (activeMode === 'orbitals') {
						ctx.fillStyle = 'rgba(6, 7, 15, 0.25)';
						ctx.fillRect(0, 0, w, h);
						const targetTilt = pointer.inside
							? (pointer.y / h - 0.5) * 0.65
							: Math.sin(time * 0.35) * 0.22;
						orbitalTilt += (targetTilt - orbitalTilt) * 0.08;
						const speed = 1 + boost * 1.8;
						const scaleX = Math.max(0.85, w / 540);
						const scaleY = Math.max(0.8, h / 120);
						const rings = [
							{ rx: 165 * scaleX, ry: 34 * scaleY, rot: -0.25 + orbitalTilt, color: '#38bdf8', spd: 0.44 },
							{ rx: 135 * scaleX, ry: 28 * scaleY, rot: 0.35 - orbitalTilt, color: '#ec4899', spd: -0.58 },
							{ rx: 195 * scaleX, ry: 40 * scaleY, rot: 0.06 + orbitalTilt * 0.5, color: '#a78bfa', spd: 0.34 }
						];
						ctx.save();
						ctx.translate(w / 2, h / 2);
						for (const ring of rings) {
							ctx.save();
							ctx.rotate(ring.rot);
							ctx.strokeStyle = `${ring.color}55`;
							ctx.lineWidth = 1.8;
							ctx.beginPath();
							ctx.ellipse(0, 0, ring.rx, ring.ry, 0, 0, Math.PI * 2);
							ctx.stroke();

							for (let b = 0; b < 2; b++) {
								const ang = time * ring.spd * speed + b * Math.PI;
								const bx = Math.cos(ang) * ring.rx;
								const by = Math.sin(ang) * ring.ry;
								ctx.fillStyle = ring.color;
								ctx.shadowColor = ring.color;
								ctx.shadowBlur = 14;
								ctx.beginPath();
								ctx.arc(bx, by, 4, 0, Math.PI * 2);
								ctx.fill();
								ctx.shadowBlur = 0;
							}
							ctx.restore();
						}
						ctx.restore();
					}
				}
			}

			if (!reducedMotion) {
				rafId = requestAnimationFrame(frame);
			}
		}

		rafId = requestAnimationFrame(frame);
		return () => cancelAnimationFrame(rafId);
	});
</script>

<div class="hero-bg" bind:this={bgEl} aria-hidden="true">
	{#if activeMode === 'plasma'}
		<svg class="svg-defs">
			<defs>
				<filter id="aikart-goo">
					<feGaussianBlur in="SourceGraphic" stdDeviation="12" result="blur" />
					<feColorMatrix
						in="blur"
						mode="matrix"
						values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -9"
						result="goo"
					/>
				</filter>
			</defs>
		</svg>
		<div class="blobs-layer">
			{#each blobs as blob, i (blob.color)}
				<div
					class="blob"
					bind:this={blobEls[i]}
					style={`width:${blob.size}px;height:${blob.size}px;background:${blob.color};`}
				></div>
			{/each}
		</div>
	{:else}
		<canvas class="fx-canvas" bind:this={canvasEl}></canvas>
	{/if}
</div>

<style>
	.hero-bg {
		position: absolute;
		inset: 0;
		z-index: 0;
		background: radial-gradient(circle at 50% 50%, #150e2b 0%, #070811 100%);
		pointer-events: none;
		overflow: hidden;
	}

	.svg-defs {
		position: absolute;
		width: 0;
		height: 0;
	}

	.blobs-layer {
		position: absolute;
		inset: 0;
		filter: url(#aikart-goo);
	}

	.blob {
		position: absolute;
		border-radius: 999px;
		will-change: transform;
	}

	.fx-canvas {
		display: block;
		width: 100%;
		height: 100%;
	}
</style>
