import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import ROUGH from './roughness.json';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

export interface MatDef {
  set?: string; size?: number; color?: string; rough?: number; metal?: number; normal?: number; clearcoat?: number; ccRough?: number; sheen?: string; sheenRough?: number;
  emissive?: string; emi?: number; alpha?: 'cutout'; /** Linear RGB multiplier, may exceed 1 to lift a dark texture. */ tint?: [number, number, number]; side?: 'double'; transparent?: number; env?: number; translucent?: number; rotate?: boolean;
}
/** GLBs ship quantised; baking a transform into integer attributes would overflow, so expand them first. */
export function toFloat(src: THREE.BufferGeometry) {
  const g = src.clone();
  for (const n of ['position', 'normal', 'uv']) { const a = g.getAttribute(n); if (!a) continue; const f = new Float32Array(a.count * a.itemSize); for (let i = 0; i < a.count; i++) for (let c = 0; c < a.itemSize; c++) f[i * a.itemSize + c] = a.getComponent(i, c); g.setAttribute(n, new THREE.BufferAttribute(f, a.itemSize)); }
  return g;
}

/** Every named PBR material. GLB files only carry names; they resolve here, so looks live in one place. */
export const MATERIALS: Record<string, MatDef> = {
  // wood
  wood_walnut: { set: 'wood_dark', size: 0.55, color: '#c98f66', rough: 0.85, clearcoat: 0.35, ccRough: 0.25 }, wood_dark: { set: 'wood_dark', size: 0.7, rough: 0.95 }, wood_light: { set: 'wood_light', size: 0.8, rough: 1 },
  wood_floor: { set: 'wood_floor', size: 1.7, rough: 0.9, tint: [1.1, 1.45, 1.8] }, wood_wall: { set: 'wood_wall', size: 1.7, rough: 1, tint: [1.15, 1.65, 2.2] }, wood_beam: { set: 'wood_light', size: 1.1, color: '#8a5f3c', rough: 1.1 }, deck: { set: 'deck', size: 1.4 },
  bark: { set: 'bark', size: 0.9 }, charwood: { set: 'bark', size: 0.5, color: '#3a322c' }, palm_trunk: { set: 'bark', size: 1.2, color: '#c7b198', rotate: true }, guitar_top: { set: 'wood_light', size: 0.5, color: '#f0b56a', side: 'double', clearcoat: 0.8, ccRough: 0.12 }, guitar_side: { set: 'wood_dark', size: 0.6, color: '#d48a5a', side: 'double', clearcoat: 0.8, ccRough: 0.12 },
  // leather & plastics
  leather_cognac: { set: 'leather', size: 0.16, color: '#a06c44', rough: 1, normal: 0.55 }, leather_black: { set: 'leather', size: 0.14, color: '#23211f', rough: 1, normal: 0.5 }, dash_dark: { set: 'leather', size: 0.12, color: '#2a2725', rough: 1.35, normal: 0.45 },
  stitch: { color: '#e0b384', rough: 0.8 }, plastic_black: { color: '#141415', rough: 0.6 }, plastic_gloss: { color: '#0a0a0c', rough: 0.16 }, plastic_white: { color: '#d9d6d0', rough: 0.45 }, rubber: { color: '#101011', rough: 0.9 },
  // metal
  metal_satin: { set: 'brushed', size: 0.2, color: '#c9c7c4', metal: 1, rough: 0.9 }, metal_dark: { color: '#35363a', metal: 0.9, rough: 0.45 }, metal_mesh: { color: '#2a2a2c', metal: 0.9, rough: 0.5 }, brass: { color: '#c99a53', metal: 1, rough: 0.3 },
  lantern_metal: { color: '#1f4a43', metal: 0.35, rough: 0.35, clearcoat: 0.6, ccRough: 0.25 }, enamel: { color: '#23415a', rough: 0.28, clearcoat: 0.8, ccRough: 0.1 }, mirror: { color: '#dfe6ee', metal: 1, rough: 0.04 }, black_iron: { color: '#17171a', metal: 0.8, rough: 0.55 },
  // fabric
  headliner: { set: 'linen', size: 0.35, color: '#8d857b' }, carpet: { set: 'upholstery', size: 0.35, color: '#26221f', normal: 1.4 }, fabric_dark: { set: 'nylon', size: 0.2, color: '#1c1b1b' }, sofa: { set: 'upholstery', size: 0.42, color: '#8b6f57', sheen: '#c9a88a' }, armchair: { set: 'upholstery', size: 0.42, color: '#4f6a5c', sheen: '#92b5a3' },
  upholstery: { set: 'upholstery', size: 0.42, color: '#a89d92' }, linen_cream: { set: 'linen', size: 0.4, color: '#efe4d0' }, linen_white: { set: 'linen', size: 0.45, color: '#f4efe8' }, duvet: { set: 'linen', size: 0.5, color: '#8fa0ad', sheen: '#cfdce6', side: 'double' }, pillow: { set: 'knit', size: 0.7, color: '#d9a066' }, pillow2: { set: 'knit', size: 0.7, color: '#e9e0d2' },
  knit_rust: { set: 'knit', size: 0.75, color: '#b5562f', side: 'double', sheen: '#e59a70' }, knit_cream: { set: 'knit', size: 0.75, color: '#ece0cc', side: 'double', sheen: '#fff3de' }, train_seat: { set: 'upholstery', size: 0.3, color: '#3c5a62', sheen: '#7fa3ad' }, nylon_green: { set: 'nylon', size: 0.4, color: '#5d8268', rough: 1.5 }, nylon_orange: { set: 'nylon', size: 0.4, color: '#c56a2c', rough: 0.85 },
  canvas_ochre: { set: 'canvas', size: 0.4, color: '#b98a4a' }, rug: { set: 'rug', size: 1.9, normal: 1.4 }, rug_plain: { set: 'knit', size: 0.55, color: '#cdbfa9', normal: 1.3 }, curtain: { set: 'linen', size: 0.6, color: '#fff6e8', side: 'double', translucent: 0.55 },
  // building
  plaster: { set: 'plaster', size: 2.2 }, plaster_warm: { set: 'plaster', size: 2.2, color: '#ecd9c0' }, plaster_dark: { set: 'plaster', size: 2.2, color: '#6f6a69' }, stone: { set: 'stone', size: 1.5 }, concrete: { set: 'concrete', size: 2.6 }, stone_dark: { set: 'stone', size: 1.3, color: '#8a8480' },
  ground: { set: 'ground', size: 1.8 }, sand: { set: 'sand', size: 3.2 }, snow: { set: 'snow', size: 4, env: 1 }, soil: { set: 'ground', size: 0.3, color: '#6b5a4c' }, asphalt: { set: 'asphalt', size: 2.4 }, sidewalk: { set: 'concrete', size: 1.6, color: '#8d8a88' },
  // props
  ceramic: { color: '#e6dccb', rough: 0.32, clearcoat: 0.5, ccRough: 0.15 }, ceramic_pot: { set: 'plaster', size: 0.6, color: '#c9784f', rough: 0.95 }, ceramic_pot2: { set: 'plaster', size: 0.6, color: '#e9e4da', rough: 0.6 }, coffee: { color: '#1c0d05', rough: 0.08 }, coconut: { color: '#5a4326', rough: 0.8 }, embers: { set: 'bark', size: 0.3, color: '#4a2a1a', emissive: '#ff3c08', emi: 0.9 },
  car_paint: { color: '#1b2430', metal: 0.55, rough: 0.35, clearcoat: 1, ccRough: 0.04 }, car_glass: { color: '#05070a', rough: 0.05, metal: 0.2 }, headlight: { color: '#cfd6dd', rough: 0.1, emissive: '#ffe2b8', emi: 0 }, taillight: { color: '#4a0a08', rough: 0.15, emissive: '#ff1e10', emi: 0 },
  ambient: { color: '#000000', emissive: '#ff8a3c', emi: 3.2 }, dome_light: { color: '#ddd6cc', emissive: '#ffd2a0', emi: 0 }, glass_lamp: { color: '#fff3e0', rough: 0.05, transparent: 0.22 }, glass: { color: '#ffffff', rough: 0.03, transparent: 0.12 },
  // foliage
  leaf_monstera: { color: '#2c5a2c', rough: 0.38, side: 'double', translucent: 0.5 }, leaf_snake: { color: '#4d7042', rough: 0.42, side: 'double' }, leaf_pothos: { color: '#5f8f3c', rough: 0.4, side: 'double', translucent: 0.5 }, leaf_palm: { color: '#476a2c', rough: 0.5, side: 'double', translucent: 0.6 }, stem: { color: '#4c6a34', rough: 0.6 },
  needles: { alpha: 'cutout', set: 'needles', side: 'double', rough: 0.9, translucent: 0.35 }, foliage: { alpha: 'cutout', set: 'leaves', side: 'double', rough: 0.75, translucent: 0.6 },
};

/** Content stamps written by vite.config.ts. */
declare const __MODELS__: Record<string, string>;

/** Owns every GPU resource of one location. `dispose()` releases all of it. */
export class Assets {
  private textures = new Map<string, Promise<THREE.Texture>>();
  private owned = new Set<{ dispose(): void }>();
  private mats = new Map<string, THREE.MeshPhysicalMaterial>();
  private pending: Promise<unknown>[] = [];
  private loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  private texLoader = new THREE.TextureLoader();
  private total = 0; private done = 0; private dead = false;
  constructor(private aniso: number, public lite: boolean, private onProgress: (f: number) => void) {}

  private job<T>(p: Promise<T>): Promise<T> {
    this.total++; const q = p.finally(() => { this.done++; if (!this.dead) this.onProgress(this.done / this.total); }); this.pending.push(q); return q;
  }
  own<T extends { dispose(): void }>(x: T): T { this.owned.add(x); return x; }

  texture(url: string, srgb: boolean): Promise<THREE.Texture> {
    let p = this.textures.get(url);
    if (!p) {
      p = this.job(this.texLoader.loadAsync(`${import.meta.env.BASE_URL}textures/${this.lite ? 'lite/' : ''}${url}`).then((t) => { t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = this.aniso; if (this.dead) t.dispose(); return this.own(t); }));
      this.textures.set(url, p);
    }
    return p;
  }
  /** Assign a texture into a uniform or property as soon as it arrives. */
  bind(url: string, srgb: boolean, set: (t: THREE.Texture) => void) { const p = this.texture(url, srgb).then(set); this.pending.push(p); return p; }
  /** Independent copy of a library material that keeps its shader edits and picks up maps once loaded. */
  cloneMat(m: THREE.MeshStandardMaterial): THREE.MeshPhysicalMaterial {
    const ready = m.userData.ready as Promise<unknown> | undefined; const chained = m.userData.chained; m.userData = {}; const c = this.own(m.clone()) as THREE.MeshPhysicalMaterial; m.userData = { ready, chained };
    c.userData = { ready, chained }; c.onBeforeCompile = m.onBeforeCompile; c.customProgramCacheKey = m.customProgramCacheKey;
    if (ready) this.pending.push(ready.then(() => { c.map = m.map; c.normalMap = m.normalMap; c.roughnessMap = m.roughnessMap; c.normalScale.copy(m.normalScale); c.needsUpdate = true; }));
    return c;
  }

  mat(name: string, vc = false, over?: Partial<MatDef>): THREE.MeshPhysicalMaterial {
    const key = `${name}|${vc}|${over ? JSON.stringify(over) : ''}`; const hit = this.mats.get(key); if (hit) return hit;
    const base = MATERIALS[name]; if (!base) console.warn(`[cozy] unknown material "${name}"`);
    const d: MatDef = { ...(base ?? { color: '#ff00ff' }), ...over };
    const phys = !this.lite && !!(d.clearcoat || d.sheen); const jobs: Promise<unknown>[] = [];
    const m = (phys ? new THREE.MeshPhysicalMaterial() : new THREE.MeshStandardMaterial()) as THREE.MeshPhysicalMaterial;
    m.name = name; m.color.set(d.color ?? '#ffffff'); if (d.tint) m.color.multiply(new THREE.Color(...d.tint)); m.roughness = d.rough ?? 1; m.metalness = d.metal ?? 0; m.vertexColors = vc;
    if (this.lite) { if (d.set && !d.alpha) m.roughness = Math.min(1, m.roughness * ((ROUGH as Record<string, number>)[d.set] ?? 0.8)); if (d.clearcoat) m.roughness *= 0.7; } else if (d.clearcoat) { m.clearcoat = d.clearcoat; m.clearcoatRoughness = d.ccRough ?? 0.1; }
    if (d.sheen && phys) { m.sheen = 0.5; m.sheenColor.set(d.sheen); m.sheenRoughness = d.sheenRough ?? 0.6; }
    if (d.emissive) { m.emissive.set(d.emissive); m.emissiveIntensity = d.emi ?? 1; }
    if (d.side) m.side = THREE.DoubleSide; if (d.env) m.envMapIntensity = d.env;
    if (d.transparent) { m.transparent = true; m.opacity = d.transparent; m.depthWrite = false; }
    if (d.set && d.alpha) { m.alphaTest = d.set === 'needles' ? 0.16 : 0.3; jobs.push(this.bind(`${d.set}.webp`, true, (t) => { m.map = t; m.needsUpdate = true; })); }
    else if (d.set) {
      const rep = 1 / (d.size ?? 1); const use = (t: THREE.Texture) => { const c = this.own(t.clone()); c.repeat.set(rep, rep); if (d.rotate) c.rotation = Math.PI / 2; return c; };
      jobs.push(this.bind(`${d.set}_c.webp`, true, (t) => { m.map = use(t); m.needsUpdate = true; }));
      jobs.push(this.bind(`${d.set}_n.webp`, false, (t) => { m.normalMap = use(t); m.normalScale.setScalar(d.normal ?? 1); m.needsUpdate = true; }));
      if (!this.lite) jobs.push(this.bind(`${d.set}_r.webp`, false, (t) => { m.roughnessMap = use(t); m.needsUpdate = true; }));
    }
    if (jobs.length) m.userData.ready = Promise.all(jobs);
    if (d.translucent) addTranslucency(m, d.translucent);
    this.mats.set(key, m); return this.own(m);
  }

  /** Load a GLB and give each mesh its named material (with baked vertex AO when present). */
  async model(name: string, swap: Record<string, string> = {}): Promise<THREE.Group> {
    const f = `${this.lite ? 'lite/' : ''}${name}`; const g = await this.job(this.loader.loadAsync(`${import.meta.env.BASE_URL}models/${f}.glb?v=${__MODELS__[f] ?? 0}`));
    g.scene.traverse((o) => {
      const m = o as THREE.Mesh; if (!m.isMesh) return; if (o.parent && o.parent !== g.scene && !(o.parent as THREE.Mesh).isMesh && o.parent.name && o.parent.children.length === 1) o.name = o.parent.name; const old = m.material as THREE.Material; const id = swap[old.name] ?? old.name; old.dispose();
      // wind shaders work in metres, so swaying foliage must not stay in packed integer units
      if (id === 'foliage' || id === 'leaf_palm') { m.updateMatrix(); const f = toFloat(m.geometry).applyMatrix4(m.matrix); m.geometry.dispose(); m.geometry = f; m.position.set(0, 0, 0); m.quaternion.identity(); m.scale.set(1, 1, 1); }
      const vc = !!m.geometry.getAttribute('color'); m.material = MATERIALS[id] ? this.mat(id, vc) : new THREE.MeshBasicMaterial(); m.material.name = id; m.userData.mat = id;
      m.castShadow = !id.startsWith('glass'); m.receiveShadow = true; this.own(m.geometry);
    });
    return g.scene as unknown as THREE.Group;
  }
  async settle() { let n = -1; while (n !== this.pending.length) { n = this.pending.length; await Promise.all(this.pending); } }
  dispose() { this.dead = true; this.owned.forEach((o) => o.dispose()); this.owned.clear(); this.mats.clear(); this.textures.clear(); }
}

/** Cheap wrap/back lighting so leaves, curtains and tent canvas glow when lit from behind. */
export function addTranslucency(m: THREE.Material, amount: number) {
  chain(m, `trans${amount}`, (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      #if NUM_DIR_LIGHTS > 0
        { vec3 L = directionalLights[0].direction; reflectedLight.directDiffuse += diffuseColor.rgb * directionalLights[0].color * max(0.0, dot(-normal, L)) * ${(amount * 0.32).toFixed(3)}; }
      #endif
      #if NUM_POINT_LIGHTS > 0
        { vec3 lv = pointLights[0].position - geometryPosition; float ld = length(lv); reflectedLight.directDiffuse += diffuseColor.rgb * pointLights[0].color * max(0.0, dot(-normal, lv / ld)) * getDistanceAttenuation(ld, pointLights[0].distance, pointLights[0].decay) * ${(amount * 0.32).toFixed(3)}; }
      #endif`);
  });
}
type Shader = Parameters<THREE.Material['onBeforeCompile']>[0];
/** Stack several onBeforeCompile edits on one material without cache collisions. */
export function chain(m: THREE.Material, key: string, fn: (s: Shader) => void) {
  const prev = m.onBeforeCompile, pk = m.customProgramCacheKey.bind(m); const has = m.userData.chained as string | undefined;
  m.onBeforeCompile = function (s, r) { if (has) prev.call(this, s, r); fn(s); };
  const k = has ? `${has}+${key}` : key; m.userData.chained = k; void pk; m.customProgramCacheKey = () => k; m.needsUpdate = true;
}
/** Vertex wind: sways by height (world y) with per-instance phase. */
export function addWind(m: THREE.Material, uniforms: { uTime: THREE.IUniform; uWind: THREE.IUniform }, strength: number, mode: 'tree' | 'leaf' = 'tree') {
  chain(m, `wind${mode}${strength}`, (s) => {
    s.uniforms.uTime = uniforms.uTime; s.uniforms.uWind = uniforms.uWind;
    s.vertexShader = `uniform float uTime, uWind;\n${s.vertexShader}`.replace('#include <begin_vertex>', `#include <begin_vertex>
      { vec3 wo = vec3(0.0);
        #ifdef USE_INSTANCING
          wo = instanceMatrix[3].xyz;
        #endif
        float ph = wo.x * 0.37 + wo.z * 0.53; float h = ${mode === 'tree' ? 'max(0.0, transformed.y) * 0.1' : '1.0'};
        float g = (sin(uTime * 0.9 + ph) + 0.5 * sin(uTime * 2.1 + ph * 1.7)) * h * h;
        float fl = sin(uTime * 4.2 + transformed.x * 3.1 + transformed.y * 2.3 + ph) * length(transformed.xz) * ${mode === 'tree' ? '0.016' : '0.05'};
        transformed.x += (g * 0.55 + fl) * uWind * ${strength.toFixed(3)}; transformed.z += (g * 0.3 + fl * 0.7) * uWind * ${strength.toFixed(3)}; transformed.y += fl * uWind * ${strength.toFixed(3)}; }`);
  });
}
