// Confetti.js: a confetti burst drawn on a canvas. Skipped when the player prefers reduced motion.

const COLOURS = ["#ff5d73", "#2fd27a", "#ffcf33", "#4aa8ff", "#ffffff"];
const RECYCLE_MS = 3800;
const MAX_MS = 7000;

let raf = 0;

export function stopConfetti(canvas) {
    cancelAnimationFrame(raf);
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, canvas.width, canvas.height);
}

export function startConfetti(canvas) {
    stopConfetti(canvas);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = window.innerWidth;
    const height = window.innerHeight;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    const ctx = canvas.getContext("2d");
    ctx.scale(dpr, dpr);

    const pieces = Array.from({ length: 170 }, () => ({
        x: Math.random() * width,
        y: -Math.random() * height * 0.7,
        vx: (Math.random() - 0.5) * 2,
        vy: 2 + Math.random() * 4,
        size: 6 + Math.random() * 7,
        rot: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 0.3,
        swing: Math.random() * Math.PI * 2,
        colour: COLOURS[Math.floor(Math.random() * COLOURS.length)],
    }));

    const began = performance.now();
    function frame(now) {
        const elapsed = now - began;
        ctx.clearRect(0, 0, width, height);
        let alive = 0;
        for (const p of pieces) {
            p.swing += 0.05;
            p.x += p.vx + Math.sin(p.swing) * 1.2;
            p.y += p.vy;
            p.rot += p.spin;
            if (p.y > height + 20 && elapsed < RECYCLE_MS) p.y = -20;
            if (p.y <= height + 20) alive++;
            ctx.save();
            ctx.translate(p.x, p.y);
            ctx.rotate(p.rot);
            ctx.fillStyle = p.colour;
            ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
            ctx.restore();
        }
        if (alive > 0 && elapsed < MAX_MS) raf = requestAnimationFrame(frame);
        else ctx.clearRect(0, 0, width, height);
    }
    raf = requestAnimationFrame(frame);
}