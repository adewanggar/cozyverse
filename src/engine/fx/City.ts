import * as THREE from 'three';
import { chain, type Assets } from '../Assets';
import { canvasTexture, glowTexture, rand } from '../Kit';

export interface BuildingSpec { x: number; z: number; w: number; d: number; h: number; ry?: number; y?: number }

/** Instanced facades: a world-scale shader draws window grids, lit rooms, blinds and floor bands. */
export class Buildings {
  mesh: THREE.InstancedMesh; uCity = { value: 1 }; uTime = { value: 0 };
  constructor(assets: Assets, specs: BuildingSpec[], o: { litness?: number; cell?: [number, number]; tint?: string; seed?: number; glow?: number } = {}) {
    const r = rand(o.seed ?? 3); const g = assets.own(new THREE.BoxGeometry(1, 1, 1)); g.translate(0, 0.5, 0); const seeds = new Float32Array(specs.length * 4);
    const m = assets.mat('concrete', false, { color: o.tint ?? '#8b8580' }).clone(); assets.own(m); m.map = m.normalMap = m.roughnessMap = null; m.roughness = 0.85;
    const cell = o.cell ?? [2.3, 3.3]; const tN = { value: null as THREE.Texture | null }; assets.bind('noise.png', false, (t) => (tN.value = t));
    chain(m, `facade${cell.join()}${o.litness ?? 0.4}${o.glow ?? 1}`, (s) => {
      Object.assign(s.uniforms, { uCity: this.uCity, uTime: this.uTime, tNz: tN });
      s.vertexShader = `attribute vec4 seed; varying vec4 vSeed; varying vec3 vOb, vNb;\n${s.vertexShader}`.replace('#include <begin_vertex>', `#include <begin_vertex>\n vSeed = seed; vNb = normal; vOb = position * vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));`);
      s.fragmentShader = `uniform float uCity, uTime; uniform sampler2D tNz; varying vec4 vSeed; varying vec3 vOb, vNb; vec3 gEm = vec3(0.0); float gGlass = 0.0;
        float hh(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }\n${s.fragmentShader}`
        .replace('#include <map_fragment>', `
          vec2 fu = abs(vNb.x) > 0.5 ? vec2(vOb.z * sign(vNb.x), vOb.y) : vec2(vOb.x * sign(vNb.z), vOb.y); float face = abs(vNb.x) > 0.5 ? 1.0 + vNb.x : 5.0 + vNb.z; float sty = vSeed.w;
          vec2 cs = vec2(${cell[0].toFixed(2)} * (0.75 + 0.7 * fract(sty * 7.0)), ${cell[1].toFixed(2)}); vec2 cu = fu / cs + vec2(0.5, 0.0); vec2 id = floor(cu), f = fract(cu); vec2 aa = fwidth(cu) * 0.9 + 0.004;
          vec2 m0 = sty < 0.35 ? vec2(0.05, 0.24) : sty < 0.7 ? vec2(0.16, 0.26) : vec2(0.24, 0.20); vec2 m1 = vec2(1.0 - m0.x, 0.90);
          vec2 w2 = smoothstep(m0 - aa, m0 + aa, f) * (1.0 - smoothstep(m1 - aa, m1 + aa, f)); float win = w2.x * w2.y * step(abs(vNb.y), 0.5) * step(0.5, id.y);
          float mull = smoothstep(0.012 + aa.x, 0.0, abs(f.x - 0.5)) * 0.8; win *= 1.0 - mull * step(sty, 0.6);
          vec3 wall = mix(diffuseColor.rgb, vec3(0.52, 0.42, 0.36), step(0.5, vSeed.y) * 0.5) * (0.45 + 0.7 * vSeed.x); float grime = texture2D(tNz, fu * vec2(0.05, 0.014) + vSeed.xy).g; wall *= 0.62 + 0.6 * grime; wall *= 1.0 - 0.35 * smoothstep(0.05 + aa.y, 0.0, abs(f.y - 0.06));
          float h1 = hh(id + vSeed.xy * 311.0 + face * 17.0), h2 = hh(id * 1.7 + vSeed.zy * 97.0 + face); float fl = hh(vec2(id.y, vSeed.x * 77.0)); float lit = step(1.0 - ${(o.litness ?? 0.4).toFixed(2)} * (0.35 + 0.9 * vSeed.z) * (0.6 + 0.8 * fl), h1);
          vec3 lc = h2 < 0.44 ? vec3(1.0, 0.63, 0.30) : h2 < 0.64 ? vec3(1.0, 0.80, 0.55) : h2 < 0.88 ? vec3(0.62, 0.80, 1.0) : vec3(0.35, 0.55, 1.0);
          float blind = smoothstep(h2 * 0.75 - 0.02, h2 * 0.75 + 0.02, 1.0 - f.y) ; float inner = mix(0.35, 1.0, smoothstep(0.1, 0.95, f.y)) * (0.55 + 0.75 * texture2D(tNz, f * 0.18 + vec2(h1, h2)).r) * mix(0.55, 1.0, blind);
          gEm = lc * lit * win * inner * uCity * (0.5 + 1.5 * h2 * h2) * ${(o.glow ?? 1).toFixed(2)}; gGlass = win; diffuseColor.rgb = mix(wall, vec3(0.018, 0.024, 0.034), win);`)
        .replace('#include <roughnessmap_fragment>', `float roughnessFactor = mix(0.88, 0.10, gGlass);`).replace('#include <metalnessmap_fragment>', `float metalnessFactor = 0.0;`)
        .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance += gEm;`);
    });
    this.mesh = new THREE.InstancedMesh(g, m, specs.length); const o3 = new THREE.Object3D();
    specs.forEach((b, i) => { o3.position.set(b.x, b.y ?? 0, b.z); o3.rotation.y = b.ry ?? 0; o3.scale.set(b.w, b.h, b.d); o3.updateMatrix(); this.mesh.setMatrixAt(i, o3.matrix); seeds.set([r(), r(), r(), r()], i * 4); });
    g.setAttribute('seed', new THREE.InstancedBufferAttribute(seeds, 4)); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.computeBoundingSphere();
  }
}

/** Additive light discs (lamps, traffic, distant windows). Size is in metres with a pixel floor. */
export class LightPoints {
  points: THREE.Points; mat: THREE.ShaderMaterial; pos: THREE.BufferAttribute; col: THREE.BufferAttribute;
  constructor(assets: Assets, public count: number) {
    const g = assets.own(new THREE.BufferGeometry()); this.pos = new THREE.BufferAttribute(new Float32Array(count * 3), 3); this.col = new THREE.BufferAttribute(new Float32Array(count * 4), 4); g.setAttribute('position', this.pos); g.setAttribute('lc', this.col);
    this.mat = assets.own(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending, uniforms: { uPx: { value: 900 }, uK: { value: 1 }, uFog: { value: 0.004 }, tGlow: { value: glowTexture(assets) } },
      vertexShader: `attribute vec4 lc; uniform float uPx, uFog; varying vec3 vC; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); float d = -mv.z; vC = lc.rgb * exp(-d * uFog * 0.7); gl_PointSize = clamp(lc.a * uPx / max(d, 0.1), 2.0, 220.0); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform sampler2D tGlow; uniform float uK; varying vec3 vC; void main(){ float a = texture2D(tGlow, gl_PointCoord).a; gl_FragColor = vec4(vC * a * uK, 1.0); }` }));
    this.points = new THREE.Points(g, this.mat); this.points.frustumCulled = false; this.points.renderOrder = 8; this.points.raycast = () => {};
  }
  set(i: number, x: number, y: number, z: number, c: THREE.Color, k: number, size: number) { this.pos.setXYZ(i, x, y, z); this.col.setXYZW(i, c.r * k, c.g * k, c.b * k, size); }
  flush() { this.pos.needsUpdate = true; this.col.needsUpdate = true; }
}

export interface SignSpec { text: string; color: string; bg?: string; w: number; h: number; pos: [number, number, number]; ry?: number; vertical?: boolean; font?: string; flicker?: boolean; k?: number }
export function createSign(assets: Assets, s: SignSpec) {
  const pxW = Math.round(256 * Math.min(4, Math.max(1, s.w / s.h))), pxH = Math.round(256 * Math.min(4, Math.max(1, s.h / s.w)));
  const tex = canvasTexture(assets, pxW, pxH, (g, w, h) => {
    g.fillStyle = s.bg ?? '#050507'; g.fillRect(0, 0, w, h); g.textAlign = 'center'; g.textBaseline = 'middle'; const font = s.font ?? '"Yu Gothic UI","Hiragino Sans","Noto Sans JP",Outfit,sans-serif'; const chars = [...s.text];
    const draw = (blur: number, col: string) => { g.shadowBlur = blur; g.shadowColor = s.color; g.fillStyle = col; if (s.vertical) { const step = (h * 0.92) / chars.length; const fs = Math.min(step * 0.92, w * 0.72); g.font = `700 ${fs}px ${font}`; chars.forEach((c, i) => g.fillText(c, w / 2, h * 0.04 + step * (i + 0.5))); } else { let fs = h * 0.62; g.font = `700 ${fs}px ${font}`; const tw = g.measureText(s.text).width; if (tw > w * 0.84) { fs *= (w * 0.84) / tw; g.font = `700 ${fs}px ${font}`; } g.fillText(s.text, w / 2, h * 0.53); } };
    if (s.bg) draw(0, s.color); else { draw(34, s.color); draw(14, s.color); draw(4, '#fff6ee'); } g.shadowBlur = s.bg ? 0 : 16; g.strokeStyle = s.color; g.lineWidth = 7; if (!s.bg) { g.beginPath(); g.roundRect(13, 13, w - 26, h - 26, 20); g.stroke(); }
  });
  const m = assets.own(new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, side: THREE.DoubleSide })); m.color.setScalar(s.k ?? 2.4); m.userData.k = s.k ?? 2.4;
  const o = new THREE.Mesh(assets.own(new THREE.PlaneGeometry(s.w, s.h)), m); o.position.set(...s.pos); o.rotation.y = s.ry ?? 0; o.userData.sign = s; return o;
}
