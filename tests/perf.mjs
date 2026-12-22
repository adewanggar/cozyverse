// GPU cost per location at phone size: node tests/perf.mjs <quality> [seconds] (dev server or BASE). One place at a time, so numbers stay comparable.
import { chromium } from 'playwright-core';
const Q = process.argv[2] ?? 'low', S = Number(process.argv[3] ?? 1.5), ids = (process.env.IDS ?? 'drive,camping,cabin,train,tokyo,ocean').split(',');
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--force_high_performance_gpu', '--mute-audio'] });
const c = await b.newContext({ viewport: { width: 393, height: 720 }, screen: { width: 393, height: 852 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
const p = await c.newPage(); await p.addInitScript(([q, v]) => { localStorage.cozyverse = JSON.stringify({ state: { prefs: { quality: q, master: 0.5, ytVolume: 60, sensitivity: 1, reduceMotion: false, autoHide: 0, adaptive: false, fps: false }, hint: false }, version: v }); }, [Q, Number(process.env.V ?? 2)]);
await p.goto(`${process.env.BASE ?? 'http://localhost:5173/'}?debug`); await p.locator(`[data-loc="${ids[0]}"]`).tap();
for (const id of ids) {
  await p.waitForFunction((id) => { const s = window.__cozy?.store.getState(); return s?.phase === 'ready' && s.location === id; }, id, { timeout: 45000 }); await p.waitForTimeout(1900);
  const r = await p.evaluate(async ([S, Q]) => {
    const e = window.__cozy.engine, r = e.renderer; if (window.__cozy.store.getState().prefs.quality !== Q) throw new Error('preset not applied'); const gl = r.getContext(), x = gl.getExtension('EXT_disjoint_timer_query_webgl2'); if (!x) return 'no timer'; const orig = r.render, frame = e.frame.bind(e), qs = []; let frames = 0, cpu = 0;
    r.render = function (s, cam) { const t = r.getRenderTarget(), k = t === e.post.ext ? 'exterior' : t === e.post.int ? 'interior' : t === null ? 'grade' : e.post.down?.includes(t) || e.post.up?.includes(t) ? 'bloom' : 'other'; const q = gl.createQuery(); gl.beginQuery(x.TIME_ELAPSED_EXT, q); orig.call(r, s, cam); gl.endQuery(x.TIME_ELAPSED_EXT); qs.push([k, q]); };
    e.frame = (...a) => { const t = performance.now(); frame(...a); cpu += performance.now() - t; frames++; }; const t0 = performance.now(); while (performance.now() - t0 < S * 1000) { await new Promise(requestAnimationFrame); for (let i = 0; i < 5; i++) e.frame(performance.now()); } /* extra frames keep the GPU at full clock, so runs compare */ const el = (performance.now() - t0) / 1000; delete e.frame; r.render = orig; await new Promise((f) => setTimeout(f, 300));
    const o = {}; let sum = 0; for (const [k, q] of qs) { if (!gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) continue; const v = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6; o[k] = (o[k] ?? 0) + v; sum += v; }
    const f = (v) => (v / frames).toFixed(2); return `gpu ${f(sum)} ms/frame | ${Object.entries(o).map(([k, v]) => `${k} ${f(v)}`).join(', ')} | cpu ${f(cpu)} | ${r.info.render.calls} calls ${r.info.render.triangles} tris ${e.post.width}x${e.post.height}`;
  }, [S, Q]); console.log(Q.padEnd(7), id.padEnd(8), r);
  const n = ids[ids.indexOf(id) + 1]; if (n) await p.evaluate((n) => void window.__cozy.engine.load(n), n);
} await b.close();
