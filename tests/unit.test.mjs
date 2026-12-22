import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { parseYouTube, parseTime } from '../src/youtube/parse.ts';
import { LOCATIONS, WEATHERS, TIMES } from '../src/config/locations.ts';
import { computeAtmosphere } from '../src/engine/Atmosphere.ts';
const ID = 'dQw4w9WgXcQ';
test('accepts every supported link shape', () => {
  for (const u of [`https://www.youtube.com/watch?v=${ID}`, `youtube.com/watch?v=${ID}&list=PL1`, `https://m.youtube.com/watch?feature=share&v=${ID}`, `https://youtu.be/${ID}`, `https://youtu.be/${ID}?si=abc`, `https://www.youtube.com/shorts/${ID}`, `youtube.com/shorts/${ID}?feature=share`, `https://www.youtube.com/live/${ID}`, `https://www.youtube.com/embed/${ID}`, `https://music.youtube.com/watch?v=${ID}`, `  ${ID} `]) assert.equal(parseYouTube(u)?.id, ID, u);
});
test('rejects anything that is not a YouTube video', () => { for (const u of ['', 'hello', 'https://vimeo.com/12345', `https://youtube.com.evil.io/watch?v=${ID}`, 'https://www.youtube.com/@channel', 'https://youtu.be/short', 'javascript:alert(1)']) assert.equal(parseYouTube(u), null, u); });
test('the page does not pass notch insets on to the YouTube frame', () => { const tag = fs.readFileSync('index.html', 'utf8').match(/<meta name="viewport"[^>]*>/)[0]; assert.ok(!tag.includes('viewport-fit'), tag); });
test('reads start times', () => { assert.equal(parseTime('90'), 90); assert.equal(parseTime('1m30s'), 90); assert.equal(parseTime('1h2m3s'), 3723); assert.equal(parseTime('x'), 0); assert.equal(parseYouTube(`https://youtu.be/${ID}?t=42`).start, 42); });
test('every location is complete', () => { assert.equal(LOCATIONS.length, 6); for (const l of LOCATIONS) { assert.ok(l.weathers.includes(l.defaults.weather), l.id); assert.ok(fs.existsSync(`public/previews/${l.id}.webp`), `${l.id} preview`); } });
test('atmosphere is valid for every weather and time', () => { for (const w of Object.keys(WEATHERS)) for (const t of Object.keys(TIMES)) { const a = computeAtmosphere(t, w); for (const [k, v] of Object.entries(a)) if (typeof v === 'number') assert.ok(Number.isFinite(v) && v >= 0, `${w}/${t}/${k}`); assert.ok(Math.abs(a.sunDir.length() - 1) < 1e-6); } });
test('the phone tier has a light copy of every model and texture', () => { for (const f of fs.readdirSync('public/models').filter((f) => f.endsWith('.glb'))) assert.ok(fs.statSync(`public/models/lite/${f}`).size <= fs.statSync(`public/models/${f}`).size, f); for (const f of fs.readdirSync('public/textures').filter((f) => /\.(webp|png)$/.test(f) && !f.endsWith('_r.webp'))) assert.ok(fs.existsSync(`public/textures/lite/${f}`), f); });
