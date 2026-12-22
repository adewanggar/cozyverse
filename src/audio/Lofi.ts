/** Endless generative lo-fi: soft FM keys, round bass, brushed drums with swing, tape wobble. */
const CHORDS = [[50, 57, 60, 64, 65], [43, 53, 59, 62, 64], [48, 55, 59, 62, 64], [45, 55, 60, 61, 64], [53, 57, 60, 64, 67], [52, 55, 59, 62, 66], [50, 57, 60, 64, 69], [43, 53, 57, 59, 64]];
const SCALE = [72, 74, 76, 79, 81, 84]; const hz = (m: number) => 440 * 2 ** ((m - 69) / 12);
export class Lofi {
  private timer = 0; private next = 0; private step = 0; private noise: AudioBuffer; private bus: GainNode; private wob: OscillatorNode;
  constructor(private ctx: AudioContext, out: AudioNode, vinyl: AudioBuffer) {
    this.bus = ctx.createGain(); this.bus.gain.value = 0.55; const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3600; const d = ctx.createDelay(0.1); d.delayTime.value = 0.02; this.wob = ctx.createOscillator(); this.wob.frequency.value = 0.55; const wg = ctx.createGain(); wg.gain.value = 0.0011; this.wob.connect(wg).connect(d.delayTime); this.wob.start(); const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -20; comp.ratio.value = 3; this.bus.connect(lp).connect(d).connect(comp).connect(out);
    const v = ctx.createBufferSource(); v.buffer = vinyl; v.loop = true; const vg = ctx.createGain(); vg.gain.value = 0.10; v.connect(vg).connect(out); v.start();
    this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const n = this.noise.getChannelData(0); for (let i = 0; i < n.length; i++) n[i] = Math.random() * 2 - 1;
  }
  start() { if (this.timer) return; this.next = this.ctx.currentTime + 0.15; this.timer = window.setInterval(() => this.pump(), 200); this.pump(); }
  stop() { clearInterval(this.timer); this.timer = 0; }
  private pump() { const s = 60 / 74 / 4; if (this.next < this.ctx.currentTime) this.next = this.ctx.currentTime + 0.1; while (this.next < this.ctx.currentTime + 1.8) { this.play(this.step, this.next + (this.step % 2 ? s * 0.24 : 0), s); this.next += s; this.step++; } }
  private key(m: number, t: number, d: number, v: number) { const c = this.ctx, o = c.createOscillator(), mo = c.createOscillator(), mg = c.createGain(), g = c.createGain(), p = c.createStereoPanner(); o.frequency.value = hz(m); mo.frequency.value = hz(m) * 2; mg.gain.setValueAtTime(hz(m) * 0.9 * v * 3, t); mg.gain.exponentialRampToValueAtTime(1, t + 0.7); mo.connect(mg).connect(o.frequency); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.012); g.gain.exponentialRampToValueAtTime(v * 0.35, t + 0.6); g.gain.exponentialRampToValueAtTime(0.0006, t + d); p.pan.value = (m - 62) / 40; o.connect(g).connect(p).connect(this.bus); o.detune.value = (Math.random() - 0.5) * 7; o.start(t); mo.start(t); o.stop(t + d); mo.stop(t + d); }
  private hit(t: number, f: number, q: number, v: number, d: number, type: BiquadFilterType = 'bandpass') { const c = this.ctx, s = c.createBufferSource(); s.buffer = this.noise; const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; const g = c.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0005, t + d); s.connect(b).connect(g).connect(this.bus); s.start(t, Math.random() * 0.5, d); }
  private play(i: number, t: number, s: number) {
    const bar = Math.floor(i / 16), k = i % 16, ch = CHORDS[bar % CHORDS.length], sec = Math.floor(bar / 8) % 4, r = Math.random;
    if (k === 0) ch.slice(1).forEach((m, j) => this.key(m, t + j * 0.018, s * 15, 0.11)); if (k === 10 && r() < 0.6) ch.slice(2).forEach((m) => this.key(m, t, s * 5, 0.055));
    if (k === 0 || (k === 10 && r() < 0.7) || (k === 7 && r() < 0.3)) { const o = this.ctx.createOscillator(), g = this.ctx.createGain(); o.type = 'triangle'; o.frequency.value = hz(ch[0] - 12); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.30, t + 0.02); g.gain.exponentialRampToValueAtTime(0.001, t + s * 6); o.connect(g).connect(this.bus); o.start(t); o.stop(t + s * 6.2); }
    if (sec !== 0) { if (k === 0 || k === 7 || (k === 10 && bar % 2)) { const o = this.ctx.createOscillator(), g = this.ctx.createGain(); o.frequency.setValueAtTime(108, t); o.frequency.exponentialRampToValueAtTime(43, t + 0.1); g.gain.setValueAtTime(0.5, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.26); o.connect(g).connect(this.bus); o.start(t); o.stop(t + 0.3); } if (k === 4 || k === 12) { this.hit(t, 1700, 0.7, 0.19, 0.16); this.hit(t, 260, 1.4, 0.16, 0.09); } if (k % 2 === 0) this.hit(t, 7600, 0.8, 0.035 + 0.03 * r(), 0.045, 'highpass'); }
    if (sec >= 2 && k % 4 === 2 && r() < 0.36) this.key(SCALE[Math.floor(r() * SCALE.length)], t, s * 6, 0.05);
  }
  dispose() { this.stop(); this.wob.stop(); this.bus.disconnect(); }
}
