import * as THREE from 'three';
import type { SoundId } from '../config/locations';
import { LOOPS, thunderBuffer } from './synth';
import { Lofi } from './Lofi';

export type SfxId = 'switch' | 'soft' | 'window' | 'wiper' | 'zip' | 'ignite' | 'curtain' | 'clink' | 'page' | 'thud' | 'radio' | 'beep';
interface Layer { loop: string; gain: number; when?: (e: AudioEngine) => number }
interface Channel { user: GainNode; panner?: PannerNode; entry: AudioNode; layers: { def: Layer; gain: GainNode; src?: AudioBufferSourceNode }[]; level: number }
/** Outside sounds pass a shared low-pass that opens when a window or door opens. */
const OUTSIDE: SoundId[] = ['rain', 'thunder', 'wind', 'forest', 'ocean', 'city'];
const CHANNELS: Record<SoundId, { gain: number; layers: Layer[] }> = {
  rain: { gain: 0.8, layers: [{ loop: 'rainSoft', gain: 0.75, when: (e) => 1 - 0.5 * e.heavy }, { loop: 'rainHeavy', gain: 0.8, when: (e) => e.heavy }, { loop: 'rainRoof', gain: 0.8, when: (e) => e.roof }] },
  thunder: { gain: 1, layers: [] }, wind: { gain: 0.65, layers: [{ loop: 'wind', gain: 1 }] }, fire: { gain: 0.85, layers: [{ loop: 'fire', gain: 1, when: (e) => e.fire }] },
  forest: { gain: 0.6, layers: [{ loop: 'leaves', gain: 0.8 }, { loop: 'crickets', gain: 0.35, when: (e) => 1 - e.day }, { loop: 'birds', gain: 0.6, when: (e) => e.day }] },
  ocean: { gain: 0.85, layers: [{ loop: 'ocean', gain: 1 }] }, city: { gain: 0.6, layers: [{ loop: 'city', gain: 1 }] }, engine: { gain: 0.6, layers: [{ loop: 'engine', gain: 1 }] }, train: { gain: 0.75, layers: [{ loop: 'train', gain: 1 }] }, lofi: { gain: 0.8, layers: [] },
};

export class AudioEngine {
  ctx: AudioContext | null = null; private master!: GainNode; private sfxBus!: GainNode; private outside!: BiquadFilterNode; private ch = new Map<SoundId, Channel>(); private buffers = new Map<string, AudioBuffer>(); private lofi?: Lofi; private lofiTimer = 0;
  private levels: Partial<Record<SoundId, number>> = {}; private vol = 0.8; private positions: Partial<Record<SoundId, THREE.Vector3>> = {}; private muted = false; private thunderAt = 0; private f = new THREE.Vector3(); private u = new THREE.Vector3(); private last = 0;
  /** Live scene state that shapes the layers. */
  heavy = 0; roof = 0.5; day = 0; fire = 1; openness = 0.2;

  /** Must run inside a user gesture. */
  unlock() {
    if (!this.ctx) {
      const C = window.AudioContext ?? (window as any).webkitAudioContext; if (!C) return; const c = (this.ctx = new C({ latencyHint: 'playback' }) as AudioContext);
      const lim = c.createDynamicsCompressor(); lim.threshold.value = -6; lim.ratio.value = 8; lim.connect(c.destination); this.master = c.createGain(); this.master.gain.value = 0; this.master.connect(lim); this.sfxBus = c.createGain(); this.sfxBus.gain.value = 0.55; this.sfxBus.connect(this.master);
      this.outside = c.createBiquadFilter(); this.outside.type = 'lowpass'; this.outside.frequency.value = 3000; this.outside.Q.value = 0.3; this.outside.connect(this.master); this.setMaster(this.vol); for (const [k, v] of Object.entries(this.levels)) this.setLevel(k as SoundId, v!);
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }
  private buf(id: string) { let b = this.buffers.get(id); if (!b) { b = LOOPS[id](this.ctx!); this.buffers.set(id, b); } return b; }
  private channel(id: SoundId): Channel {
    let k = this.ch.get(id); if (k) return k; const c = this.ctx!, def = CHANNELS[id]; const user = c.createGain(); user.gain.value = 0; const out = OUTSIDE.includes(id) ? this.outside : this.master; let entry: AudioNode = user; let panner: PannerNode | undefined; const p = this.positions[id];
    if (p) { panner = new PannerNode(c, { panningModel: 'HRTF', distanceModel: 'inverse', refDistance: 1.6, rolloffFactor: 0.6, positionX: p.x, positionY: p.y, positionZ: p.z }); const wide = c.createGain(); wide.gain.value = 0.35; user.connect(panner).connect(out); user.connect(wide).connect(out); } else user.connect(out);
    k = { user, panner, entry, level: 0, layers: def.layers.map((d) => { const g = c.createGain(); g.gain.value = 0; g.connect(entry); return { def: d, gain: g }; }) }; this.ch.set(id, k); return k;
  }
  setMaster(v: number) { this.vol = v; if (this.ctx) this.master.gain.setTargetAtTime(this.muted ? 0 : v * v * 1.2, this.ctx.currentTime, 0.25); }
  setMuted(m: boolean) { this.muted = m; this.setMaster(this.vol); }
  setLevel(id: SoundId, v: number) {
    this.levels[id] = v; if (!this.ctx) return; if (v <= 0 && !this.ch.has(id)) return; const k = this.channel(id), t = this.ctx.currentTime; k.level = v; k.user.gain.cancelScheduledValues(t); k.user.gain.setTargetAtTime(v ** 1.6 * CHANNELS[id].gain, t, 0.55);
    if (v > 0) for (const l of k.layers) if (!l.src) { const s = this.ctx.createBufferSource(); s.buffer = this.buf(l.def.loop); s.loop = true; s.connect(l.gain); s.start(t, Math.random() * s.buffer.duration); l.src = s; l.gain.gain.value = l.def.gain * (l.def.when?.(this) ?? 1); }
    if (id === 'lofi') { clearTimeout(this.lofiTimer); if (v > 0) { this.lofi ??= new Lofi(this.ctx, k.entry, this.buf('vinyl')); this.lofi.start(); } else this.lofiTimer = window.setTimeout(() => this.lofi?.stop(), 1500); }
  }
  /** New location: fade everything, free old nodes, install new sound positions. */
  setScene(pos: Partial<Record<SoundId, THREE.Vector3>>, roof: number, openness: number) {
    this.positions = pos; this.roof = roof; this.openness = openness; if (!this.ctx) return; const old = [...this.ch.values()], lf = this.lofi, t = this.ctx.currentTime; this.ch.clear(); this.lofi = undefined; clearTimeout(this.lofiTimer);
    old.forEach((k) => k.user.gain.setTargetAtTime(0, t, 0.3)); lf?.stop(); setTimeout(() => { old.forEach((k) => { k.layers.forEach((l) => { l.src?.stop(); l.src?.disconnect(); l.gain.disconnect(); }); k.user.disconnect(); k.panner?.disconnect(); }); lf?.dispose(); }, 1800);
    for (const [id, v] of Object.entries(this.levels)) if (v! > 0) this.setLevel(id as SoundId, v!);
  }
  update(cam: THREE.Camera, storm: number, now: number) {
    const c = this.ctx; if (!c || now - this.last < 0.05) return; this.last = now; const t = c.currentTime, L = c.listener; cam.getWorldDirection(this.f); this.u.set(0, 1, 0).applyQuaternion(cam.quaternion); const p = cam.position;
    if (L.positionX) { L.positionX.setTargetAtTime(p.x, t, 0.05); L.positionY.setTargetAtTime(p.y, t, 0.05); L.positionZ.setTargetAtTime(p.z, t, 0.05); L.forwardX.setTargetAtTime(this.f.x, t, 0.05); L.forwardY.setTargetAtTime(this.f.y, t, 0.05); L.forwardZ.setTargetAtTime(this.f.z, t, 0.05); L.upX.setTargetAtTime(this.u.x, t, 0.05); L.upY.setTargetAtTime(this.u.y, t, 0.05); L.upZ.setTargetAtTime(this.u.z, t, 0.05); } else { (L as any).setPosition(p.x, p.y, p.z); (L as any).setOrientation(this.f.x, this.f.y, this.f.z, this.u.x, this.u.y, this.u.z); }
    this.outside.frequency.setTargetAtTime(1500 * Math.pow(11, this.openness), t, 0.25); for (const k of this.ch.values()) for (const l of k.layers) if (l.def.when) l.gain.gain.setTargetAtTime(l.def.gain * l.def.when(this), t, 0.5);
    if ((this.levels.thunder ?? 0) > 0 && storm < 0.5 && now > this.thunderAt) { if (this.thunderAt > 0) this.thunder(0.75 + Math.random() * 0.25); this.thunderAt = now + 14 + Math.random() * 22; }
  }
  thunder(far: number) { const c = this.ctx; if (!c || !(this.levels.thunder ?? 0)) return; const s = c.createBufferSource(); s.buffer = thunderBuffer(c, far); const g = c.createGain(); g.gain.value = 1 - far * 0.55; s.connect(g).connect(this.channel('thunder').entry); s.start(c.currentTime + 0.25 + far * 2.6); s.onended = () => g.disconnect(); }

  sfx(id: SfxId, pan = 0) {
    const c = this.ctx; if (!c) return; const t = c.currentTime + 0.005, out = c.createStereoPanner(); out.pan.value = pan; out.connect(this.sfxBus); setTimeout(() => out.disconnect(), 4000);
    const nz = (f0: number, f1: number, d: number, v: number, at = 0, q = 0.8, type: BiquadFilterType = 'bandpass') => { const s = c.createBufferSource(); s.buffer = this.buf('rainHeavy'); const b = c.createBiquadFilter(); b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f0, t + at); b.frequency.exponentialRampToValueAtTime(f1, t + at + d); const g = c.createGain(); g.gain.setValueAtTime(0.0001, t + at); g.gain.linearRampToValueAtTime(v, t + at + Math.min(0.06, d * 0.25)); g.gain.exponentialRampToValueAtTime(0.0004, t + at + d); s.connect(b).connect(g).connect(out); s.start(t + at, Math.random() * 5, d + 0.05); };
    const tone = (f0: number, f1: number, d: number, v: number, at = 0, type: OscillatorType = 'sine') => { const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t + at); o.frequency.exponentialRampToValueAtTime(f1, t + at + d); g.gain.setValueAtTime(0.0001, t + at); g.gain.linearRampToValueAtTime(v, t + at + 0.004); g.gain.exponentialRampToValueAtTime(0.0004, t + at + d); o.connect(g).connect(out); o.start(t + at); o.stop(t + at + d + 0.02); };
    switch (id) {
      case 'switch': nz(3200, 1800, 0.022, 0.9, 0, 2); tone(190, 120, 0.05, 0.35); nz(2300, 1500, 0.018, 0.5, 0.055, 2); break; case 'soft': tone(620, 540, 0.09, 0.09); nz(2200, 1200, 0.03, 0.2); break;
      case 'window': tone(92, 104, 0.95, 0.10, 0, 'sawtooth'); nz(320, 420, 1.0, 0.45, 0, 3); nz(1200, 700, 0.06, 0.4, 0.95); break; case 'wiper': nz(420, 900, 0.5, 0.20, 0, 1.2); break;
      case 'zip': for (let i = 0; i < 26; i++) nz(1700 + i * 75, 2300 + i * 75, 0.022, 0.24, i * 0.026 + Math.random() * 0.005, 3); break; case 'ignite': nz(500, 1500, 0.25, 0.4, 0, 1); nz(180, 620, 1.3, 0.85, 0.14, 0.6); break;
      case 'curtain': nz(2600, 1500, 0.8, 0.28, 0, 0.6); for (let i = 0; i < 8; i++) tone(2400 + Math.random() * 900, 2300, 0.03, 0.025, i * 0.085); break; case 'clink': tone(2350, 2330, 0.42, 0.09); tone(3890, 3880, 0.25, 0.05); tone(210, 160, 0.05, 0.16); break;
      case 'page': nz(3500, 1800, 0.22, 0.24, 0, 0.5); nz(2600, 4200, 0.14, 0.15, 0.13, 0.6); break; case 'thud': tone(130, 62, 0.18, 0.5); nz(500, 200, 0.12, 0.4); break; case 'radio': nz(900, 3300, 0.22, 0.45, 0, 4); nz(2600, 1300, 0.18, 0.32, 0.18, 6); tone(1250, 1900, 0.12, 0.03, 0.1); break; case 'beep': tone(880, 880, 0.08, 0.06); tone(1318, 1318, 0.12, 0.05, 0.08); break;
    }
  }
}
