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

	const vortexParticles = Array.from({ length: 130 }, (_, i) => ({
		x: Math.random() * 1200,
		y: Math.random() * 120,
		vx: (Math.random() - 0.5) * 1.4,
		vy: (Math.random() - 0.5) * 1.4,
		hue: (i * 11) % 360,
		size: 1.8 + (i % 3) * 0.9
	}));

	const fireflies = Array.from({ length: 56 }, (_, i) => ({
		x: Math.random() * 1200,
		y: Math.random() * 120,
		vx: (Math.random() - 0.5) * 1.9,
		vy: (Math.random() - 0.5) * 1.9,
		hue: i % 2 ? 158 : 268,
		phase: Math.random() * Math.PI * 2
	}));

	const kaleidoPts = [];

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
				const spd = 6 + Math.random() * 6;
				p.vx = Math.cos(a) * spd;
				p.vy = Math.sin(a) * spd;
			}
		} else if (activeMode === 'fireflies') {
			for (const f of fireflies) {
				const a = Math.atan2(f.y - cy, f.x - cx);
				f.vx += Math.cos(a) * 6;
				f.vy += Math.sin(a) * 6;
			}
		} else if (activeMode === 'kaleido') {
			for (let i = 0; i < 12; i++) {
				const a = (i / 12) * Math.PI * 2;
				kaleidoPts.push({
					x1: cx,
					y1: cy,
					x2: cx + Math.cos(a) * 70,
					y2: cy + Math.sin(a) * 45,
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
			kaleidoPts.push({
				x1: pointer.px,
				y1: pointer.py,
				x2: pointer.x,
				y2: pointer.y,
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
						ctx.fillStyle = 'rgba(7, 8, 17, 0.24)';
						ctx.fillRect(0, 0, w, h);
						const cx = pointer.inside ? pointer.x : w / 2 + Math.cos(time * 0.8) * (w * 0.2);
						const cy = pointer.inside ? pointer.y : h / 2 + Math.sin(time * 1.1) * (h * 0.22);
						for (const p of vortexParticles) {
							const dx = cx - p.x;
							const dy = cy - p.y;
							const dist = Math.max(18, Math.hypot(dx, dy));
							const pull = pointer.inside ? 0.48 : 0.24;
							p.vx += (dx / dist) * pull - (dy / dist) * 0.34;
							p.vy += (dy / dist) * pull + (dx / dist) * 0.34;
							p.vx *= 0.96;
							p.vy *= 0.96;
							p.x += p.vx;
							p.y += p.vy;
							if (p.x < 0) p.x = w;
							if (p.x > w) p.x = 0;
							if (p.y < 0) p.y = h;
							if (p.y > h) p.y = 0;
							ctx.fillStyle = `hsl(${p.hue}, 95%, 65%)`;
							ctx.beginPath();
							ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
							ctx.fill();
						}
					} else if (activeMode === 'fireflies') {
						ctx.fillStyle = 'rgba(6, 7, 15, 0.24)';
						ctx.fillRect(0, 0, w, h);
						for (const f of fireflies) {
							f.vx += Math.cos(time + f.phase) * 0.06;
							f.vy += Math.sin(time * 1.3 + f.phase) * 0.06;
							if (pointer.inside) {
								const dx = pointer.x - f.x;
								const dy = pointer.y - f.y;
								const d = Math.max(24, Math.hypot(dx, dy));
								if (d < 150) {
									f.vx += (dx / d) * 0.15;
									f.vy += (dy / d) * 0.15;
								}
							}
							f.vx *= 0.97;
							f.vy *= 0.97;
							f.x += f.vx;
							f.y += f.vy;
							if (f.x < 0) f.x = w;
							if (f.x > w) f.x = 0;
							if (f.y < 0) f.y = h;
							if (f.y > h) f.y = 0;
							const glow = 0.55 + 0.45 * Math.sin(time * 2.5 + f.phase);
							ctx.fillStyle = `hsla(${f.hue}, 95%, 65%, ${glow})`;
							ctx.shadowColor = `hsl(${f.hue}, 95%, 60%)`;
							ctx.shadowBlur = 12;
							ctx.beginPath();
							ctx.arc(f.x, f.y, 2.7, 0, Math.PI * 2);
							ctx.fill();
						}
						ctx.shadowBlur = 0;
					} else if (activeMode === 'kaleido') {
						ctx.fillStyle = 'rgba(6, 7, 15, 0.12)';
						ctx.fillRect(0, 0, w, h);
						if (!pointer.inside) {
							const r = Math.min(w, h) * 0.36 + Math.sin(time * 2) * 16;
							const x2 = w / 2 + Math.cos(time * 2.3) * r * 1.4;
							const y2 = h / 2 + Math.sin(time * 1.7) * r * 0.8;
							const x1 = w / 2 + Math.cos((time - 0.05) * 2.3) * r * 1.4;
							const y1 = h / 2 + Math.sin((time - 0.05) * 1.7) * r * 0.8;
							kaleidoPts.push({ x1, y1, x2, y2, hue: (time * 70) % 360, life: 1 });
						}
						const slices = 8;
						ctx.save();
						ctx.translate(w / 2, h / 2);
						for (let i = kaleidoPts.length - 1; i >= 0; i--) {
							const p = kaleidoPts[i];
							p.life -= 0.018;
							if (p.life <= 0) {
								kaleidoPts.splice(i, 1);
								continue;
							}
							ctx.strokeStyle = `hsla(${p.hue}, 95%, 65%, ${p.life})`;
							ctx.lineWidth = 2.2;
							for (let s = 0; s < slices; s++) {
								ctx.save();
								ctx.rotate((s * Math.PI * 2) / slices + time * 0.25);
								ctx.beginPath();
								ctx.moveTo(p.x1 - w / 2, p.y1 - h / 2);
								ctx.lineTo(p.x2 - w / 2, p.y2 - h / 2);
								ctx.stroke();
								ctx.restore();
							}
						}
						ctx.restore();
					} else if (activeMode === 'orbitals') {
						ctx.fillStyle = 'rgba(6, 7, 15, 0.28)';
						ctx.fillRect(0, 0, w, h);
						const tilt = pointer.inside ? (pointer.y / h - 0.5) * 0.8 : Math.sin(time * 0.7) * 0.25;
						const speed = 1 + boost * 3.5;
						const scaleX = Math.max(0.85, w / 540);
						const scaleY = Math.max(0.8, h / 120);
						const rings = [
							{ rx: 165 * scaleX, ry: 34 * scaleY, rot: -0.25 + tilt, color: '#38bdf8', spd: 1.4 },
							{ rx: 135 * scaleX, ry: 28 * scaleY, rot: 0.35 - tilt, color: '#ec4899', spd: -1.9 },
							{ rx: 195 * scaleX, ry: 40 * scaleY, rot: 0.06 + tilt * 0.5, color: '#a78bfa', spd: 1.1 }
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
