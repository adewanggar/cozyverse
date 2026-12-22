import * as THREE from 'three';
import type { LocationId } from '../config/locations';
import type { QualitySpec } from './Quality';
import type { Atmosphere } from './Atmosphere';
import type { AudioEngine } from '../audio/AudioEngine';
import { Assets } from './Assets';
import { mergeStatic } from './merge';
import { Kit, type V3 } from './Kit';
import { Sky } from './fx/Sky';
import { RainField, SoftPoints } from './fx/Particles';
import { createGlassMaterial, type GlassOptions } from './fx/RainGlass';
import type { Seat, ScreenPose } from './CameraRig';
import type { PlanarReflection } from './fx/WetGround';

export type ControlValue = boolean | number | string;
export interface ControlDef {
  id: string; label: string; icon: string; group: 'Lighting' | 'Objects' | 'Weather';
  kind: 'toggle' | 'range' | 'color' | 'choice';
  value: ControlValue; min?: number; max?: number; step?: number; options?: { value: ControlValue; label: string; color?: string }[];
  /** How a click on the 3D object changes the value. Defaults: toggle flips, others step forward. */
  apply: (v: any, user: boolean) => void;
}
export interface Hotspot { id: string; label: string | (() => string); object: THREE.Object3D; anchor: THREE.Vector3; control?: string; action?: () => void }
export interface EnvContext { renderer: THREE.WebGLRenderer; quality: QualitySpec; atmosphere: Atmosphere; audio: AudioEngine; progress: (f: number) => void; toast: (m: string) => void }

/** Base class of every location: build() makes the world, update() animates it, controls + hotspots describe what can be touched. */
export abstract class Environment {
  abstract readonly id: LocationId;
  static forwardYaw = 0;
  interior = new THREE.Scene(); exterior = new THREE.Scene();
  assets: Assets; kit: Kit; ext: Kit;
  seat: Seat = { pos: new THREE.Vector3(0, 1.2, 0), yaw: 0, pitch: 0 };
  screen!: ScreenPose;
  controls: ControlDef[] = []; hotspots: Hotspot[] = [];
  reflection?: PlanarReflection;
  /** Where the ambient reflection probe sits (defaults to the seat). */
  probe?: THREE.Vector3;
  /** Set when interior lights change so the probe is re-captured. */
  dirty = true;
  exposure = { day: 0.82, night: 1.25 }; dof = 3;
  /** Night-time lift of the world seen through an opening, so it reads next to bright lamps. */
  outsideGain = 1; private frameNo = 0; interiorEnv = 1; exteriorEnv = 0.55;
  glassMats: THREE.ShaderMaterial[] = []; hideInProbe: THREE.Object3D[] = [];
  wind = { uTime: { value: 0 }, uWind: { value: 0.3 } };
  protected sky: Sky; protected sun: THREE.DirectionalLight; protected hemi: THREE.HemisphereLight; protected rainField: RainField; protected snowField: SoftPoints; protected dust?: SoftPoints;
  protected screenGlow!: THREE.RectAreaLight | THREE.PointLight; private flowTime = 0; protected rainLight = new THREE.Color('#8fa4c4');
  /** Extra head motion in metres / radians (train sway). */
  headShake = new THREE.Vector3(); headRoll = 0;
  videoActive = false; protected glow = 0; glowBoost = 1;
  protected fog = new THREE.FogExp2('#000', 0.004); sunRange = 40; sunCenter = new THREE.Vector3();

  constructor(protected ctx: EnvContext) {
    this.assets = new Assets(ctx.quality.aniso, ctx.quality.lite, ctx.progress); this.kit = new Kit(this.assets, this.interior); this.ext = new Kit(this.assets, this.exterior);
    this.sky = new Sky(this.assets); this.exterior.add(this.sky.mesh); this.exterior.fog = this.fog;
    this.sun = new THREE.DirectionalLight('#fff', 1); if (ctx.quality.shadow) { this.sun.castShadow = true; this.sun.shadow.mapSize.setScalar(ctx.quality.shadow); this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.06; }
    this.hemi = new THREE.HemisphereLight('#fff', '#000', 0.4); this.exterior.add(this.sun, this.sun.target, this.hemi);
    this.rainField = new RainField(this.assets, Math.round(5200 * ctx.quality.particles)); this.exterior.add(this.rainField.mesh);
    this.snowField = new SoftPoints(this.assets, Math.round(5200 * ctx.quality.particles), { box: [30, 16, 30], size: 0.026, fall: 0.85, sway: 0.35, color: '#e8eefc', inner: 1.8, opacity: 0.9 }); this.exterior.add(this.snowField.points);
  }
  abstract build(): Promise<void>;
  /** Location-specific animation, called every frame after the shared systems. */
  protected abstract tick(dt: number, t: number): void;

  protected glass(o: GlassOptions = {}) { const m = createGlassMaterial(this.assets, this.ctx.quality.bokehTaps, o); this.glassMats.push(m); return m; }
  protected addDust(count: number, box: V3, color = '#ffd9ad', opacity = 0.32) { this.dust = new SoftPoints(this.assets, count, { box, size: 0.0022, fall: 0.006, sway: 0.05, color, additive: true, opacity, inner: 0.25 }); this.interior.add(this.dust.points); }

  /** Mask that cuts the screen out of the WebGL image so the CSS3D iframe behind it is visible. */
  protected addScreen(pos: V3, rot: V3, width: number, o: { glow?: number; distance?: number; bezel?: number } = {}) {
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot, 'YXZ')); this.screen = { pos: new THREE.Vector3(...pos), quat: q, width }; const h = (width * 9) / 16;
    const hole = new THREE.Mesh(this.assets.own(new THREE.PlaneGeometry(width, h)), this.assets.own(new THREE.MeshBasicMaterial({ color: 0x000000, opacity: 0, transparent: false, blending: THREE.NoBlending, toneMapped: false }))); hole.position.copy(this.screen.pos); hole.quaternion.copy(q); hole.renderOrder = -10; hole.name = 'screen-hole'; this.interior.add(hole); this.hideInProbe.push(hole);
    const l = new THREE.PointLight('#a9c4ff', 0, o.distance ?? 3.2, 1.8); l.position.copy(this.screen.pos).add(new THREE.Vector3(0, 0, width * 0.32).applyQuaternion(q)); l.userData.i = o.glow ?? 0.5; this.screenGlow = l; this.interior.add(l); return hole;
  }
  /** Invisible pick volume. */
  protected hot(id: string, label: Hotspot['label'], pos: V3, size: V3, o: { control?: string; action?: () => void; rot?: V3; anchor?: V3 } = {}) {
    const m = new THREE.Mesh(this.assets.own(new THREE.BoxGeometry(...size)), this.assets.own(new THREE.MeshBasicMaterial())); m.position.set(...pos); if (o.rot) m.rotation.set(...o.rot); m.visible = false; m.updateMatrixWorld(); this.interior.add(m);
    this.hotspots.push({ id, label, object: m, anchor: new THREE.Vector3(...(o.anchor ?? pos)), control: o.control, action: o.action });
  }
  /** Soft light that enters through an opening, tinted by the live sky. */
  protected skyFill(pos: V3, target: V3, k: number, o: { angle?: number; shadow?: boolean; distance?: number } = {}) {
    const l = new THREE.SpotLight('#fff', 0, o.distance ?? 14, o.angle ?? 1.05, 1, 1.1); l.position.set(...pos); l.target.position.set(...target); l.userData.k = k; if (o.shadow && this.ctx.quality.shadow) { l.castShadow = true; l.shadow.mapSize.setScalar(Math.min(2048, this.ctx.quality.shadow)); l.shadow.bias = -0.0006; l.shadow.normalBias = 0.03; l.shadow.radius = 7; l.shadow.camera.near = 0.2; } this.interior.add(l, l.target); this.fills.push(l); return l;
  }
  protected fills: THREE.SpotLight[] = [];
  /** Direct sun/moon through the windows. */
  protected addInteriorSun(range = 5, center: V3 = [0, 1, 0]) {
    const l = new THREE.DirectionalLight('#fff', 0); l.target.position.set(...center); if (this.ctx.quality.shadow) { l.castShadow = true; l.shadow.mapSize.setScalar(this.ctx.quality.shadow); const c = l.shadow.camera; c.left = c.bottom = -range; c.right = c.top = range; c.near = 0.5; c.far = 40; l.shadow.bias = -0.0004; l.shadow.normalBias = 0.025; l.shadow.radius = 4; } this.interior.add(l, l.target); this.inSun = l; return l;
  }
  protected inSun?: THREE.DirectionalLight;

  update(dt: number, t: number, cam: THREE.PerspectiveCamera, pxPerRad: number) {
    const a = this.ctx.atmosphere, v = a.v; this.wind.uTime.value = t; this.wind.uWind.value = v.wind;
    this.sky.update(a, t, cam.position); const f = a.flash; if (this.sun.castShadow) { this.sun.shadow.autoUpdate = false; this.sun.shadow.needsUpdate = this.frameNo++ % 4 === 0; }
    this.sun.color.copy(v.sunColor); this.sun.intensity = v.sunIntensity * (1 - v.cloud * 0.25) + f * 1.5; if (f > 0.05) this.sun.color.lerp(FLASH, Math.min(1, f)); this.sun.position.copy(this.sunCenter).addScaledVector(v.sunDir.y > 0.05 ? v.sunDir : TMP.copy(v.sunDir).setY(0.05), 70); this.sun.target.position.copy(this.sunCenter);
    const sc = this.sun.shadow.camera; if (sc.right !== this.sunRange) { sc.left = sc.bottom = -this.sunRange; sc.right = sc.top = this.sunRange; sc.near = 1; sc.far = 180; sc.updateProjectionMatrix(); }
    this.hemi.color.copy(v.hemiSky); this.hemi.groundColor.copy(v.hemiGround); this.hemi.intensity = v.hemiIntensity * 1.4 + f * 2.2; this.fog.color.copy(v.fogColor).lerp(FLASH, f * 0.3); this.fog.density = v.fogDensity;
    this.flowTime += dt * (0.35 + a.rain * 0.9);
    this.rainLight.copy(v.horizon).lerp(v.hemiSky, 0.5).multiplyScalar(1.1).addScalar(0.10 + v.city * 0.10 + f * 0.6);
    this.rainField.update(t, a.rain, v.wind, this.rainLight, cam.position); this.snowField.mat.uniforms.uCol.value.copy(v.hemiSky).multiplyScalar(0.7 + v.day * 0.5).addScalar(0.28); this.snowField.update(t, v.snow, cam.position, pxPerRad);
    this.dust?.update(t, 1, cam.position, pxPerRad);
    for (const m of this.glassMats) { const u = m.uniforms; u.uTime.value = t; u.uFlow.value = this.flowTime; u.uRain.value = a.rain; u.uBlur.value = this.dof; }
    for (const l of this.fills) { l.color.copy(v.hemiSky).lerp(v.sunColor, 0.25 * v.day); l.intensity = l.userData.k * (v.hemiIntensity * 1.5 + v.day * 0.9 + f * 4); }
    if (this.inSun) { const l = this.inSun; l.color.copy(v.sunColor); l.intensity = v.sunIntensity * (1 - v.cloud * 0.4); l.position.copy(l.target.position).addScaledVector(v.sunDir, 14); }
    // light spilling from the screen
    const target = this.videoActive ? 0.72 + 0.28 * Math.sin(t * 0.7) * Math.sin(t * 1.9 + 2) + 0.12 * Math.sin(t * 5.1) : 0.34; this.glow += (target - this.glow) * (1 - Math.exp(-dt * 3)); this.screenGlow.intensity = this.screenGlow.userData.i * this.glow * this.glowBoost; if (this.videoActive) this.screenGlow.color.setHSL(0.6 + 0.07 * Math.sin(t * 0.31) + 0.03 * Math.sin(t * 1.3), 0.4, 0.74); else this.screenGlow.color.set('#ffc99a');
    this.tick(dt, t);
  }
  /** Tag something that will be animated so it is not baked into a static batch. */
  protected dyn<T extends THREE.Object3D>(o: T): T { o.userData.dyn = true; return o; }
  /** Called once after build(): collapses the still parts of both scenes into a few draw calls. */
  bake() { const keep = [...this.hideInProbe, ...(this.reflection?.hidden ?? [])]; for (const s of [this.interior, this.exterior]) mergeStatic(s, keep).forEach((g) => this.assets.own(g)); }
  control(id: string) { return this.controls.find((c) => c.id === id); }
  dispose() {
    for (const s of [this.interior, this.exterior]) { s.traverse((o) => { const l = o as THREE.Light & { shadow?: THREE.LightShadow }; if (l.isLight) { l.shadow?.map?.dispose(); l.dispose?.(); } const i = o as THREE.InstancedMesh; if (i.isInstancedMesh) i.dispose(); }); s.environment = null; s.background = null; s.clear(); }
    this.assets.dispose();
  }
}
const FLASH = new THREE.Color(0.72, 0.8, 1); const TMP = new THREE.Vector3();
/** Smoothly chase a value: spring-free, framerate independent. */
export const damp = (a: number, b: number, k: number, dt: number) => a + (b - a) * (1 - Math.exp(-dt * k));
