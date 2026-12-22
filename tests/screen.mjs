// How well the video follows the in-world screen on a phone: node tests/screen.mjs <outDir> [ids] . Uses a numbered grid instead of YouTube.
import { chromium } from 'playwright-core';
const out = process.argv[2], ids = (process.argv[3] ?? 'drive').split(','), BASE = process.env.BASE ?? 'http://localhost:5173/';
const GRID = `<body style="margin:0;background:#1d6b5a;overflow:hidden"><svg width="100%" height="100%" viewBox="0 0 480 270" preserveAspectRatio="none"><g stroke="#fff" fill="none"><rect x="3" y="3" width="474" height="264" stroke-width="6" stroke="#ff3"/>${[1, 2, 3, 4, 5, 6, 7].map((i) => `<path d="M${i * 60} 0V270"/>`).join('')}${[1, 2, 3].map((i) => `<path d="M0 ${i * 67.5}H480"/>`).join('')}<circle cx="240" cy="135" r="50" stroke-width="4"/></g><text x="240" y="250" fill="#fff" font-size="16" text-anchor="middle">Subtitle line near the bottom</text></svg></body>`;
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--force_high_performance_gpu', '--mute-audio'] });
await Promise.all(ids.map(async (id) => {
  const c = await b.newContext({ viewport: { width: 390, height: 700 }, screen: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/143.0 Mobile/15E148 Safari/604.1' });
  const p = await c.newPage(); p.on('pageerror', (e) => console.log('ERR', e.message)); await p.goto(`${BASE}?debug`); await p.locator(`[data-loc="${id}"]`).tap(); await p.waitForFunction(() => window.__cozy?.store.getState().phase === 'ready', null, { timeout: 45000 });
  await p.evaluate((g) => { const f = document.createElement('iframe'); f.srcdoc = g; document.querySelector('.cozy-player').append(f); document.querySelector('.cozy-screen').dataset.has = '1'; window.__cozy.store.getState().set({ hint: false }); }, GRID);
  // tilt = steepest edge of the screen outline in degrees; off = furthest distance in px between the video's corners and the outline's
  const m = () => p.evaluate(() => {
    const e = window.__cozy.engine, s = e.env.screen, r = document.querySelector('.cozy-screen'), M = new DOMMatrix(getComputedStyle(r).transform), C = [[-0.5, 0.5], [0.5, 0.5], [0.5, -0.5], [-0.5, -0.5]];
    const q = C.map(([u, v]) => { const a = s.pos.clone().set(u * s.width, (v * s.width * 9) / 16, 0).applyQuaternion(s.quat).add(s.pos).project(e.rig.camera); return [(a.x / 2 + 0.5) * innerWidth, (-a.y / 2 + 0.5) * innerHeight]; });
    const f = C.map(([u, v]) => { const a = M.transformPoint(new DOMPoint((u + 0.5) * r.offsetWidth, (0.5 - v) * r.offsetHeight)); return [a.x, a.y]; });
    const deg = (a, b, up) => Math.abs(Math.atan2(up ? b[0] - a[0] : b[1] - a[1], up ? b[1] - a[1] : b[0] - a[0]) * 57.3), xs = q.map((a) => a[0]), ys = q.map((a) => a[1]);
    return { tilt: +Math.max(deg(q[0], q[1]), deg(q[3], q[2]), deg(q[0], q[3], 1), deg(q[1], q[2], 1)).toFixed(2), off: +Math.max(...q.map((a, i) => Math.hypot(a[0] - f[i][0], a[1] - f[i][1]))).toFixed(1), x: [Math.min(...xs), Math.max(...xs)].map(Math.round), y: [Math.min(...ys), Math.max(...ys)].map(Math.round), of: [innerWidth, innerHeight] };
  });
  const shot = async (n) => { const r = await m(); if (r.tilt > 1 || r.off > 1.5) process.exitCode = 1; console.log(r.tilt > 1 || r.off > 1.5 ? 'CROOKED' : 'ok     ', id.padEnd(8), n.padEnd(8), JSON.stringify(r)); await p.screenshot({ path: `${out}/s_${id}_${n}.png` }); };
  await p.waitForTimeout(3600); await shot('portrait');
  await p.setViewportSize({ width: 728, height: 328 }); await p.waitForTimeout(1500); await shot('rotated');
  await p.evaluate(() => { const e = window.__cozy.engine; e.rig.setSeat(e.env.seat); e.rig.intro = 1; }); await p.waitForTimeout(500); await shot('land');
  await p.evaluate(() => { const e = window.__cozy.engine; e.rig.focusOn(e.env.screen); }); await p.waitForTimeout(2200); await shot('focus');
  await p.evaluate(() => window.__cozy.engine.rig.unfocus()); await p.waitForTimeout(2200); await shot('after');
})); await b.close();
