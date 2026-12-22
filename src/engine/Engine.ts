import * as THREE from 'three';
import { Atmosphere } from './Atmosphere';
import { CameraRig } from './CameraRig';
import { PostPipeline } from './PostPipeline';
import { QUALITY, type QualitySpec } from './Quality';
import { ScreenLayer } from './ScreenLayer';
import type { Environment, Hotspot, ControlValue } from './Environment';
import { ENVIRONMENTS, FORWARD } from './env/registry';
import { AudioEngine } from '../audio/AudioEngine';
import { youtube } from '../youtube/YouTubeController';
import type { LocationId } from '../config/locations';
import { mixOf, sceneOf, useStore } from '../store/useStore';

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const nextFrame = () => new Promise<void>((r) => { const t = setTimeout(r, 120); requestAnimationFrame(() => { clearTimeout(t); r(); }); });

/** Ties renderer, camera, screen layer, audio and the active location together and mirrors user state from the store. */
export class Engine {
  renderer: THREE.WebGLRenderer; rig = new CameraRig(); audio = new AudioEngine(); screen: ScreenLayer; env: Environment | null = null; atmosphere: Atmosphere | null = null;
  private post!: PostPipeline; private q!: QualitySpec; private raf = 0; private last = 0; private time = 0; private running = false; private token = 0; private unsub: (() => void)[] = []; private ro: ResizeObserver;
  private pmrem: THREE.PMREMGenerator; private probe: { cubeExt: THREE.WebGLCubeRenderTarget; cubeInt: THREE.WebGLCubeRenderTarget; ext?: THREE.WebGLRenderTarget; int?: THREE.WebGLRenderTarget } | null = null; private probeAt = 0; private probeLeft = 0;
  private ray = new THREE.Raycaster(); private pointer = { x: 0, y: 0, inside: false, touch: false }; private drag: { id: number; x: number; y: number; sx: number; sy: number; moved: boolean; t: number } | null = null; private pinch = 0; private touches = new Map<number, { x: number; y: number }>(); private lastTap = 0;
  private fadeTarget = 0; private scale = 1; private frames = { n: 0, t: 0, bad: 0, good: 0 }; private lost = false; private tapTimer = 0; private tick = 0; private lastTick = 0; private refresh = 16.7; private skipped = 0; private busy = true;

  constructor(private host: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true, premultipliedAlpha: true, powerPreference: 'high-performance', stencil: false });
    const r = this.renderer; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.setClearColor(0x000000, 1); r.info.autoReset = false; r.domElement.className = 'cozy-canvas'; r.toneMapping = THREE.NoToneMapping; r.debug.checkShaderErrors = import.meta.env.DEV;
    this.screen = new ScreenLayer(youtube.element); host.append(this.screen.domElement, r.domElement); this.pmrem = new THREE.PMREMGenerator(r); this.applyQuality();
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(host); this.bindInput();
    r.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; useStore.getState().set({ phase: 'error', error: 'The graphics driver reset. Reload the page to continue, or lower the graphics quality first.' }); });
    this.unsub.push(useStore.subscribe((s, p) => {
      if (s.prefs !== p.prefs) { if (s.prefs.quality !== p.prefs.quality) void this.changeQuality(); this.applyPrefs(); }
      const l = s.location; if (!l || !this.env || this.env.id !== l) return; const a = sceneOf(s, l), b = sceneOf(p, l); if (a.time !== b.time || a.weather !== b.weather) this.atmosphere?.set(a.time, a.weather); if (mixOf(s, l) !== mixOf(p, l)) this.applyMix();
    }), youtube.subscribe((s) => { if (this.env) this.env.videoActive = s.status === 'playing' || s.status === 'buffering'; }));
    this.applyPrefs();
  }
  private applyQuality() { this.q = QUALITY[useStore.getState().prefs.quality]; this.post?.dispose(); this.post = new PostPipeline(this.renderer, this.q); this.post.width = 0; this.probe?.cubeExt.dispose(); this.probe?.cubeInt.dispose(); this.probe?.ext?.dispose(); this.probe?.int?.dispose(); const o = { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }; this.probe = { cubeExt: new THREE.WebGLCubeRenderTarget(this.q.env, o), cubeInt: new THREE.WebGLCubeRenderTarget(this.q.env * 2, o) }; this.scale = 1; this.resize(); }
  private async changeQuality() { const l = useStore.getState().location; if (l) await this.load(l, true); }
  private applyPrefs() { const p = useStore.getState().prefs; this.rig.sensitivity = p.sensitivity; this.rig.reduceMotion = p.reduceMotion; this.audio.setMaster(p.master); if (youtube.state.volume !== p.ytVolume) youtube.setVolume(p.ytVolume); if (!p.adaptive && this.scale !== 1) { this.scale = 1; this.resize(); } }
  private applyMix() { const s = useStore.getState(); if (!s.location) return; const m = mixOf(s, s.location); for (const id of ['rain', 'thunder', 'wind', 'fire', 'forest', 'ocean', 'city', 'engine', 'train', 'lofi'] as const) this.audio.setLevel(id, m[id] ?? 0); }

  /** Fade out, free the old world, build the new one, warm it up behind the loading screen, fade in. */
  async load(id: LocationId, keepView = false) {
    const token = ++this.token, st = useStore.getState(); const view = keepView ? this.rig.angles() : null; const t0 = performance.now(); this.setFocus(false); st.set({ phase: 'loading', location: id, progress: 0, error: null, panel: null, hover: null, controls: [] });
    this.fadeTarget = 0; if (this.env) await wait(650); if (token !== this.token) return; this.unload(); if (keepView) this.applyQuality();
    try {
      const sc = sceneOf(useStore.getState(), id); const atm = (this.atmosphere = new Atmosphere(sc.time, sc.weather, 0, FORWARD[id])); const progress = (f: number) => { if (token === this.token) useStore.setState((s) => ({ progress: Math.max(s.progress, 0.04 + f * 0.8) })); };
      const Env = await ENVIRONMENTS[id](); if (token !== this.token) return; const env = new Env({ renderer: this.renderer, quality: this.q, atmosphere: atm, audio: this.audio, progress, toast: (m) => useStore.getState().say(m) });
      await env.build(); await env.assets.settle(); if (token !== this.token) { env.dispose(); return; } env.bake();
      this.env = env; const saved = useStore.getState().objects[id] ?? {}; for (const c of env.controls) { if (saved[c.id] !== undefined) c.value = saved[c.id]; c.apply(c.value, false); } this.syncControls();
      this.screen.place(env.screen.pos, env.screen.quat, env.screen.width); this.rig.setSeat(env.seat, env.screen); if (view) { this.rig.look(view.yaw, view.pitch, true); this.rig.intro = 1; } atm.onLightning = (far) => this.audio.thunder(far); env.videoActive = youtube.state.status === 'playing'; env.reflection?.setSize(this.post.width, this.post.height); this.applyMix();
      // warm-up: compile every program and upload every texture while the loading screen is still opaque
      this.post.fade = 0; this.fadeTarget = 0; this.start(); this.probeLeft = 3; for (let i = 0; i < 6; i++) { this.frame(performance.now(), true); useStore.getState().set({ progress: 0.86 + i * 0.024 }); await nextFrame(); if (token !== this.token) return; }
      const el = performance.now() - t0; if (el < 1500 && !keepView) await wait(1500 - el); if (token !== this.token) return; if (!keepView) this.rig.intro = 0; this.fadeTarget = 1; useStore.getState().set({ progress: 1, phase: 'ready' });
    } catch (e) { console.error(e); if (token === this.token) useStore.getState().set({ phase: 'error', error: 'This place could not be loaded. Check your connection and try again.' }); }
  }
  leave() { this.token++; this.setFocus(false); youtube.pause(); this.fadeTarget = 0; useStore.getState().set({ phase: 'landing', location: null, panel: null, hover: null, zen: false, controls: [] }); this.audio.setScene({}, 0, 0); (['rain', 'thunder', 'wind', 'fire', 'forest', 'ocean', 'city', 'engine', 'train', 'lofi'] as const).forEach((k) => this.audio.setLevel(k, 0)); setTimeout(() => { if (!useStore.getState().location) { this.unload(); this.stop(); } }, 900); }
  private unload() { if (!this.env) return; this.post.background.removeFromParent(); this.env.dispose(); this.env = null; this.renderer.renderLists.dispose(); }

  resize() { const w = this.host.clientWidth || 1, h = this.host.clientHeight || 1; const dpr = Math.min(window.devicePixelRatio || 1, this.q.dpr) * this.scale; this.renderer.setPixelRatio(dpr); this.renderer.setSize(w, h); this.screen.setSize(w, h); this.rig.setSize(w, h); this.post.setSize(w * dpr, h * dpr); this.env?.reflection?.setSize(w * dpr, h * dpr); }

  // ---- interactions -------------------------------------------------------------------------
  syncControls() { useStore.getState().set({ controls: (this.env?.controls ?? []).map(({ apply: _a, ...c }) => ({ ...c })) }); }
  setControl(id: string, v: ControlValue) { const e = this.env, c = e?.control(id); if (!e || !c) return; c.value = v; c.apply(v, true); e.dirty = true; useStore.setState((s) => ({ objects: { ...s.objects, [e.id]: { ...s.objects[e.id], [id]: v } } })); this.syncControls(); }
  /** What a click on the object does: flip, step to the next option, or advance a range by a third. */
  activate(h: Hotspot) {
    if (h.action) h.action(); const c = h.control ? this.env?.control(h.control) : undefined; if (!c) return; let v: ControlValue = c.value;
    if (c.kind === 'toggle') v = !c.value; else if (c.options) v = c.options[(c.options.findIndex((o) => o.value === c.value) + 1) % c.options.length].value; else { const st = (c.max! - c.min!) / 3; v = (c.value as number) + st > c.max! + 0.01 ? c.min! : Math.min(c.max!, (c.value as number) + st); }
    this.setControl(c.id, v); const name = c.options?.find((o) => o.value === v)?.label ?? (typeof v === 'boolean' ? (v ? 'on' : 'off') : `${Math.round((((v as number) - c.min!) / (c.max! - c.min!)) * 100)}%`); useStore.getState().say(`${c.label}: ${name}`);
  }
  setFocus(on: boolean) {
    if (on && this.env) { this.panelSpace(); this.rig.focusOn(this.env.screen); this.audio.sfx('soft'); } else { this.rig.unfocus(); (document.activeElement as HTMLElement | null)?.blur?.(); }
    const f = on && !!this.env; this.host.dataset.focus = f ? '1' : '0'; this.screen.setInteractive(f); if (useStore.getState().focused !== f) useStore.getState().set({ focused: f, hover: null, ...(f ? { panel: null, zen: false } : {}) });
  }
  panelSpace() { const w = this.host.clientWidth, h = this.host.clientHeight; this.rig.panel = w > h && h <= 500 ? { right: 316, bottom: 0 } : w >= 900 ? { right: 388, bottom: 0 } : { right: 0, bottom: Math.round(h * 0.54) }; }

  private pick(x: number, y: number): Hotspot | 'screen' | null {
    if (!this.env) return null; const b = this.host.getBoundingClientRect(); this.ray.setFromCamera(new THREE.Vector2(((x - b.left) / b.width) * 2 - 1, -((y - b.top) / b.height) * 2 + 1), this.rig.camera); let best: Hotspot | 'screen' | null = null, d = 1e9;
    const hole = this.env.interior.getObjectByName('screen-hole'); const sh = hole && this.ray.intersectObject(hole, false)[0]; if (sh) { d = sh.distance; best = 'screen'; }
    for (const h of this.env.hotspots) { const i = this.ray.intersectObject(h.object, true)[0]; if (i && i.distance < d) { d = i.distance; best = h; } } return best;
  }
  private bindInput() {
    const h = this.host, on = (t: EventTarget, e: string, f: (ev: any) => void, o?: AddEventListenerOptions) => { t.addEventListener(e, f, o); this.unsub.push(() => t.removeEventListener(e, f, o)); }; const ready = () => useStore.getState().phase === 'ready';
    on(h, 'pointerdown', (e: PointerEvent) => { if (!ready() || e.button > 0) return; this.audio.unlock(); if (document.activeElement instanceof HTMLElement) document.activeElement.blur(); this.touches.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (this.touches.size === 2) { const [a, b] = [...this.touches.values()]; this.pinch = Math.hypot(a.x - b.x, a.y - b.y); this.drag = null; return; } h.setPointerCapture(e.pointerId); this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, moved: false, t: performance.now() }; h.dataset.drag = '1'; });
    on(h, 'pointermove', (e: PointerEvent) => {
      this.pointer.x = e.clientX; this.pointer.y = e.clientY; this.pointer.inside = true; this.pointer.touch = e.pointerType === 'touch'; if (this.touches.has(e.pointerId)) this.touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.touches.size === 2) { const [a, b] = [...this.touches.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y); this.rig.wheel((this.pinch - d) * 2.2); this.pinch = d; return; }
      const g = this.drag; if (!g || g.id !== e.pointerId) return; if (Math.hypot(e.clientX - g.sx, e.clientY - g.sy) > 5) g.moved = true; if (g.moved) this.rig.drag(e.clientX - g.x, e.clientY - g.y); g.x = e.clientX; g.y = e.clientY;
    });
    const up = (e: PointerEvent) => {
      this.touches.delete(e.pointerId); h.dataset.drag = '0'; const g = this.drag; if (!g || g.id !== e.pointerId) return; this.drag = null; if (g.moved || e.type === 'pointercancel' || !ready() || performance.now() - g.t > 600) return;
      const now = performance.now(), hit = this.pick(e.clientX, e.clientY); clearTimeout(this.tapTimer);
      if (this.rig.isFocused) { if (hit !== 'screen') this.setFocus(false); return; }
      if (hit === 'screen') { this.setFocus(true); return; } if (hit) { this.activate(hit); this.lastTap = 0; return; }
      if (now - this.lastTap < 340) { this.rig.recenter(); this.lastTap = 0; } else { this.lastTap = now; if (useStore.getState().panel) useStore.getState().set({ panel: null }); }
    };
    on(h, 'pointerup', up); on(h, 'pointercancel', up); on(h, 'pointerleave', () => { this.pointer.inside = false; }); on(h, 'wheel', (e: WheelEvent) => { if (!ready()) return; e.preventDefault(); this.rig.wheel(e.deltaMode === 1 ? e.deltaY * 30 : e.deltaY); }, { passive: false });
    on(document, 'visibilitychange', () => { this.last = performance.now(); });
    // An iframe swallows key presses once clicked. Take focus back as soon as the pointer leaves it, so ESC / H / F keep working.
    on(youtube.element, 'pointerleave', () => { if (document.activeElement instanceof HTMLIFrameElement) { document.activeElement.blur(); window.focus(); } });
  }
  private updateHover() {
    const st = useStore.getState(); let next: Hotspot | 'screen' | null = null; if (this.pointer.inside && !this.pointer.touch && !this.drag && !this.rig.isFocused && st.phase === 'ready' && !st.zen) next = this.pick(this.pointer.x, this.pointer.y);
    this.host.style.cursor = this.drag?.moved ? 'grabbing' : next ? 'pointer' : 'grab'; if (!next) { if (st.hover) st.set({ hover: null }); return; }
    const p = (next === 'screen' ? this.env!.screen.pos : next.anchor).clone().project(this.rig.camera); const x = Math.round((p.x * 0.5 + 0.5) * this.host.clientWidth), y = Math.round((-p.y * 0.5 + 0.5) * this.host.clientHeight); const label = next === 'screen' ? 'Watch YouTube' : typeof next.label === 'function' ? next.label() : next.label;
    if (!st.hover || st.hover.label !== label || Math.abs(st.hover.x - x) > 1 || Math.abs(st.hover.y - y) > 1) st.set({ hover: { label, x, y } });
  }

  // ---- frame ---------------------------------------------------------------------------------
  start() { if (this.running) return; this.running = true; this.last = performance.now(); const f = (t: number) => { if (!this.running) return; this.raf = requestAnimationFrame(f); if (!this.due(t)) return; this.frame(t); }; this.raf = requestAnimationFrame(f); }
  /** Phones draw about 60 fps while the view moves and about 30 while it rests, whatever the display's refresh rate. */
  private due(t: number) {
    const gap = t - this.lastTick; this.lastTick = t; if (document.fullscreenElement instanceof HTMLIFrameElement) return false; if (gap > 3 && gap < 60) this.refresh = Math.min(this.refresh * 1.01, gap); if (!this.q.lite) return true;
    const busy = !!this.drag || this.touches.size > 0 || this.rig.moving || this.fadeTarget - this.post.fade > 0.02; if (busy !== this.busy) { this.busy = busy; this.frames.n = this.frames.t = 0; }
    const budget = busy ? 16.7 : 33.4, every = Math.max(1, Math.floor(budget / this.refresh + 0.35)); if (++this.skipped < every && t - this.last < budget - 2) return false; /* never skip when the phone is already behind */ this.skipped = 0; return true;
  }
  stop() { this.running = false; cancelAnimationFrame(this.raf); this.renderer.setRenderTarget(null); this.renderer.clear(); }
  private capture() {
    const env = this.env!, p = this.probe!, r = this.renderer; const at = env.probe ?? env.seat.pos; const vis = env.hideInProbe.map((o) => o.visible); env.hideInProbe.forEach((o) => (o.visible = false)); this.post.background.visible = false; const old = [p.ext, p.int]; const gm = env.glassMats.map((m) => m.visible); env.glassMats.forEach((m) => (m.visible = false));
    const a = new THREE.CubeCamera(0.3, 3000, p.cubeExt); a.position.copy(at); a.update(r, env.exterior); p.ext = this.pmrem.fromCubemap(p.cubeExt.texture); env.exterior.environment = p.ext.texture; env.exterior.environmentIntensity = env.exteriorEnv;
    const b = new THREE.CubeCamera(0.05, 60, p.cubeInt); b.position.copy(at); env.interior.background = p.cubeExt.texture; b.update(r, env.interior); env.interior.background = null; p.int = this.pmrem.fromCubemap(p.cubeInt.texture); env.interior.environment = p.int.texture; env.interior.environmentIntensity = env.interiorEnv; env.glassMats.forEach((m, i) => { m.visible = gm[i]; m.uniforms.tRefl.value = p.cubeInt.texture; });
    env.hideInProbe.forEach((o, i) => (o.visible = vis[i])); this.post.background.visible = true; old.forEach((o) => o?.dispose());
  }
  private frame(now: number, warm = false) {
    const env = this.env, atm = this.atmosphere; if (!env || !atm || this.lost) return; const raw = (now - this.last) / 1000; this.last = now; const dt = Math.min(0.05, Math.max(0.0001, warm ? 0.016 : raw)); this.time += dt; const t = this.time; this.renderer.info.reset();
    atm.update(dt); this.rig.update(dt, t); const px = this.post.height / ((this.rig.camera.fov * Math.PI) / 180); env.update(dt, t, this.rig.camera, px); this.rig.shake.copy(env.headShake); this.rig.roll = env.headRoll; this.post.fade += (this.fadeTarget - this.post.fade) * (1 - Math.exp(-dt * (this.fadeTarget ? 1.6 : 6))); if (warm) this.post.fade = 0;
    const d = Math.max(atm.v.day, 0); this.post.exposure = env.exposure.night + (env.exposure.day - env.exposure.night) * Math.min(1, d * 1.25); this.post.bgMat.uniforms.uBlur.value = env.dof; this.post.bgMat.uniforms.uGain.value = env.outsideGain + (1 - env.outsideGain) * Math.min(1, d * 1.25);
    if (env.dirty || atm.changing) { this.probeLeft = Math.max(this.probeLeft, 2); env.dirty = false; } if (this.probeLeft > 0 && (warm || t - this.probeAt > 0.35)) { this.capture(); this.probeAt = t; this.probeLeft--; }
    if (this.tick++ % 2 === 0 || !this.q.lite) env.reflection?.render(this.renderer, env.exterior, this.rig.extCamera); for (const m of env.glassMats) { m.uniforms.tOut.value = this.post.ext.texture; m.uniforms.uRes.value.set(this.post.ext.width, this.post.ext.height); }
    const rest = this.q.lite && !warm && !this.busy && this.rig.isFocused && env.id !== 'train' && this.tick % 2 === 0; /* watching: the blurred view outside needs half the updates */ this.post.render(env.exterior, env.interior, this.rig.extCamera, this.rig.camera, t, rest); this.screen.render(this.rig.camera); const a = this.audio; a.heavy = THREE.MathUtils.clamp((atm.rain - 0.4) / 0.6, 0, 1); a.day = atm.v.day; a.update(this.rig.camera, atm.v.storm, t); if (!warm) { this.updateHover(); this.measure(raw); }
  }
  /** Dynamic resolution keeps the frame rate up before anything looks slow. */
  private measure(raw: number) {
    const f = this.frames; if (raw > 0.5) { f.n = f.t = 0; return; } f.n++; f.t += raw; if (f.t < 1) return; const fps = f.n / f.t; f.n = f.t = 0; const s = useStore.getState(); if (s.prefs.fps) s.set({ stats: { fps: Math.round(fps), scale: this.scale } }); else if (s.stats) s.set({ stats: null }); if (!s.prefs.adaptive || document.hidden || (!this.q.lite && !document.hasFocus())) return;
    // Phones: judge resting frames against 30. While moving, a steady 30 is the iPhone low power mode, not a slow GPU.
    const slow = !this.q.lite ? fps < 47 : this.busy ? fps < 42 && Math.abs(fps - 30) > 1.5 : fps < 25, fast = fps > (this.q.lite ? 55 : 57);
    if (slow) { f.bad++; f.good = 0; } else if (fast) { f.good++; f.bad = 0; } else f.bad = f.good = 0; if (f.bad >= 3 && this.scale > 0.56) { this.scale = Math.max(0.55, this.scale - 0.12); f.bad = 0; this.resize(); } else if (f.good >= 14 && this.scale < 1) { this.scale = Math.min(1, this.scale + 0.08); f.good = 0; this.resize(); }
  }
  dispose() { this.token++; this.stop(); this.unload(); this.unsub.forEach((u) => u()); this.ro.disconnect(); this.post.dispose(); this.pmrem.dispose(); this.probe?.cubeExt.dispose(); this.probe?.cubeInt.dispose(); this.renderer.dispose(); this.host.replaceChildren(); }
}
