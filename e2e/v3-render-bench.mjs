// Run against the Vite dev server. A fixed synthetic scene isolates Canvas
// cost from AI, replay speed and the browser's refresh rate. Compare on the
// same browser/hardware. Read one pixel to flush deferred raster work.
import { chromium } from 'playwright-core';

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
try {
  const page = await browser.newPage({ viewport: { width: 844, height: 390 } });
  await page.goto((process.env.BASE_URL ?? 'http://localhost:5173') + '/v3.html', { waitUntil: 'networkidle' });
  const rows = await page.evaluate(async () => {
    window.__v3.clock(true);
    const { drawFrame } = await import('/src/v3/ui/render.ts');
    const { quietGame, calm } = await import('/src/v3/ui/thumbs.ts');
    const { step } = await import('/src/v3/sim/game.ts');
    const g = quietGame('strait');
    for (let i = 0; i < 840; i++) step(g, 1 / 60);
    calm(g);
    const c = document.createElement('canvas');
    c.width = 1386;
    c.height = 780;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.scale(c.width / 1600, c.height / 900);
    const rows = [];
    for (const count of [0, 96]) {
      for (let i = 0; i < count; i++) {
        const x = 50 + (i * 373) % 1500, y = 145 + (i * 127) % 610;
        g.threats.push({ kind: 'drone', x, y, id: i + 300, vx: Math.sin(i), vy: 1, hp: 1 });
        g.fx.push({ kind: ['boom', 'burst', 'flak'][i % 3], x: 1600 - x, y, r: 30, age: 0, life: 1 });
        g.interceptors.push({ x, y: 900 - y, tx: x - 60, ty: y, life: 1 });
      }
      for (const shake of [0, 6]) {
        const times = [];
        for (let frame = 0; frame < 220; frame++) {
          g.t += 1 / 60;
          g.fx.forEach((f, i) => { f.age = ((i + frame) % 60) / 60; });
          const t = performance.now();
          drawFrame(ctx, g, [], shake);
          ctx.getImageData(0, 0, 1, 1);
          if (frame >= 40) times.push(performance.now() - t);
        }
        times.sort((a, b) => a - b);
        rows.push({ count, shake, medianMs: times[90].toFixed(2), p95Ms: times[171].toFixed(2) });
      }
    }
    return rows;
  });
  console.table(rows);
} finally {
  await browser.close();
}
