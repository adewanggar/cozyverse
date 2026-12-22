import * as THREE from 'three';
import { addWind, chain, toFloat, type Assets } from '../Assets';
import { rand } from '../Kit';

export interface WindUniforms { uTime: THREE.IUniform; uWind: THREE.IUniform }

/** Conifers with two LODs: full branches nearby, light cards in the distance. */
export async function createForest(assets: Assets, scene: THREE.Object3D, o: { spots: { x: number; y: number; z: number; s: number }[]; near: number; wind: WindUniforms; snow?: THREE.IUniform; origin?: [number, number]; tint?: string }) {
  const [hi, lo] = await Promise.all([assets.model('pine'), assets.model('pine_lod')]); const og = o.origin ?? [0, 0]; const dist = (p: { x: number; z: number }) => Math.hypot(p.x - og[0], p.z - og[1]); 
  const make = (src: THREE.Object3D, pts: typeof o.spots, cast: boolean) => {
    src.updateMatrixWorld(true);
    src.traverse((c) => {
      const m = c as THREE.Mesh; if (!m.isMesh || !pts.length) return; const orig = m.material as THREE.MeshStandardMaterial; const mat = assets.cloneMat(orig); mat.vertexColors = false; if (o.tint) mat.color.set(o.tint);
      if (o.snow) addSnowCover(mat, o.snow, orig.name === 'needles' ? 0.9 : 0.5); addWind(mat, o.wind, orig.name === 'needles' ? 0.5 : 0.4);
      const g = assets.own(toFloat(m.geometry).applyMatrix4(m.matrixWorld)); const im = new THREE.InstancedMesh(g, mat, pts.length); const t = new THREE.Object3D(); const rr = rand(5);
      pts.forEach((p, i) => { t.position.set(p.x, p.y, p.z); t.rotation.set((rr() - 0.5) * 0.06, rr() * 6.28, (rr() - 0.5) * 0.06); t.scale.setScalar(p.s); t.updateMatrix(); im.setMatrixAt(i, t.matrix); im.setColorAt(i, new THREE.Color().setHSL(0.28 + rr() * 0.05, 0.12, 0.62 + rr() * 0.3)); });
      im.castShadow = cast; im.receiveShadow = true; im.computeBoundingSphere(); im.raycast = () => {}; scene.add(im);
    });
  };
  make(hi, o.spots.filter((p) => dist(p) < o.near), true); make(lo, o.spots.filter((p) => dist(p) >= o.near), false)
}
/** Whitens upward faces. */
export function addSnowCover(m: THREE.Material, amount: THREE.IUniform, k: number) {
  chain(m, `snow${k}`, (s) => {
    s.uniforms.uSnow = amount; s.vertexShader = `varying vec3 vSnN;\n${s.vertexShader}`.replace('#include <begin_vertex>', `#include <begin_vertex>\n vSnN = mat3(modelMatrix) * normal;`);
    s.fragmentShader = `uniform float uSnow; varying vec3 vSnN;\n${s.fragmentShader}`.replace('#include <color_fragment>', `#include <color_fragment>\n diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.91, 0.98), clamp(uSnow, 0.0, 1.0) * ${k.toFixed(2)} * smoothstep(0.05, 0.75, abs(normalize(vSnN).y)));`);
  });
}
/** Rolling terrain patch; height(x, z) shared with tree placement. */
export function createTerrain(assets: Assets, size: number, seg: number, height: (x: number, z: number) => number, mat: THREE.Material, center: [number, number] = [0, 0]) {
  if (assets.lite) seg = Math.round(seg * 0.5); const g = new THREE.PlaneGeometry(size, size, seg, seg).rotateX(-Math.PI / 2); const p = g.attributes.position as THREE.BufferAttribute, uv = g.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i) + center[0], z = p.getZ(i) + center[1]; p.setXYZ(i, x, height(x, z), z); uv.setXY(i, x, z); }
  g.computeVertexNormals(); const m = new THREE.Mesh(assets.own(g), mat); m.receiveShadow = true; return m;
}
export const hills = (x: number, z: number) => Math.sin(x * 0.11 + 1.3) * Math.cos(z * 0.09) * 0.9 + Math.sin(x * 0.031 - z * 0.047) * 2.2 + Math.sin(x * 0.4 + z * 0.33) * 0.12;

/** Snow-capped ridge line on the horizon. */
export function createMountains(assets: Assets, radius: number, h: number, a0: number, a1: number, seed: number, snowline: number, color: string) {
  const n = assets.lite ? 120 : 220, rows = assets.lite ? 14 : 26, g = new THREE.PlaneGeometry(1, 1, n, rows); const p = g.attributes.position as THREE.BufferAttribute; const r = rand(seed); const ph = Array.from({ length: 9 }, () => r() * 6.28);
  const ridge = (a: number, d: number) => { let v = 0, amp = 1, f = 3.1; for (let i = 0; i < 7; i++) { v += amp * (1 - Math.abs(Math.sin(a * f + ph[i] + d * (i + 1) * 0.35))); amp *= 0.52; f *= 2.13; } return v / 2; };
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= n; i++) { const a = a0 + ((a1 - a0) * i) / n, t = j / rows; const R = radius * (1 + t * 0.55); const y = Math.pow(1 - Math.abs(t * 1.25 - 0.62) / 0.76, 1.15) * h * ridge(a, t * 3); p.setXYZ(j * (n + 1) + i, Math.sin(a) * R, Math.max(-30, y - h * 0.12), -Math.cos(a) * R); }
  g.computeVertexNormals(); assets.own(g); const m = assets.own(new THREE.MeshStandardMaterial({ color, roughness: 1, side: THREE.DoubleSide }));
  chain(m, `mtn${snowline}`, (s) => { s.vertexShader = `varying vec3 vMp, vMn;\n${s.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\n vMp = position; vMn = normal;'); s.fragmentShader = `varying vec3 vMp, vMn;\n${s.fragmentShader}`.replace('#include <color_fragment>', `#include <color_fragment>\n float sl = smoothstep(${(snowline * 0.6).toFixed(1)}, ${(snowline * 1.25).toFixed(1)}, vMp.y + sin(vMp.x * 0.05) * 9.0) * smoothstep(0.25, 0.62, abs(normalize(vMn).y) + 0.12 * sin(vMp.x * 0.23 + vMp.z * 0.19)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.85, 0.90, 0.97), sl);`); });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; return o;
}

/** Open sea with Gerstner swell, sky-coloured fresnel, sun glitter and surf that runs up the beach. shoreZ: waterline; sea toward -z. */
export class Ocean {
  mesh: THREE.Mesh; mat: THREE.ShaderMaterial;
  constructor(assets: Assets, shoreZ: number, y: number) {
    const g = new THREE.PlaneGeometry(1, 1, assets.lite ? 90 : 220, assets.lite ? 120 : 260); const p = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) { const u = p.getX(i) * 2, v = 0.5 - p.getY(i); const d = Math.pow(v, 3.2); p.setXYZ(i, u * (55 + d * 2400), 0, 11 - d * 3000 - v * 34); } assets.own(g);
    this.mat = assets.own(new THREE.ShaderMaterial({ transparent: true, toneMapped: false, uniforms: { uTime: { value: 0 }, tN: { value: null }, tNz: { value: null }, zenith: { value: new THREE.Color() }, horizon: { value: new THREE.Color() }, sunCol: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3() }, fogCol: { value: new THREE.Color() }, uFog: { value: 0.001 }, uDay: { value: 1 }, uSun: { value: 1 }, uGlow: { value: 1 }, uWind: { value: 0.3 }, uShore: { value: shoreZ }, uFlash: { value: 0 }, uAmb: { value: new THREE.Color() } },
      vertexShader: /* glsl */ `uniform float uTime, uWind, uShore; varying vec3 vW; varying vec3 vNn; varying float vH, vDepth;
        void wave(inout vec3 p, inout vec3 n, vec2 d, float L, float a, float sp){ float k = 6.2832 / L; float f = k * dot(d, p.xz) - uTime * sp * sqrt(9.8 / k) * k * 0.55; p.y += a * sin(f); p.xz -= d * a * 0.6 * cos(f); n.xz -= d * k * a * cos(f); }
        void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vec3 p = w.xyz; vDepth = clamp((uShore - p.z) / 26.0, -0.3, 1.0); float am = (0.65 + uWind) * smoothstep(-0.05, 0.7, vDepth) * smoothstep(900.0, 120.0, length(p.xz)); vec3 n = vec3(0.0, 1.0, 0.0);
          wave(p, n, normalize(vec2(0.12, 1.0)), 19.0, 0.24 * am, 1.0); wave(p, n, normalize(vec2(-0.35, 1.0)), 11.0, 0.12 * am, 1.0); wave(p, n, normalize(vec2(0.6, 0.8)), 6.2, 0.05 * am, 1.0); wave(p, n, normalize(vec2(-0.7, 0.5)), 3.7, 0.025 * am, 1.0);
          vH = p.y - w.y; vW = p; vNn = n; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
      fragmentShader: /* glsl */ `uniform sampler2D tN, tNz; uniform vec3 zenith, horizon, sunCol, sunDir, fogCol, uAmb; uniform float uTime, uFog, uDay, uSun, uGlow, uWind, uShore, uFlash; varying vec3 vW, vNn; varying float vH, vDepth;
        void main(){ vec3 V = cameraPosition - vW; float dist = length(V); V /= dist; vec2 q = vW.xz;
          vec3 a = texture2D(tN, q * 0.090 + vec2(0.010, 0.030) * uTime).xyz * 2.0 - 1.0, b = texture2D(tN, q * 0.031 - vec2(0.008, -0.012) * uTime).xyz * 2.0 - 1.0, c = texture2D(tN, q * 0.27 + vec2(-0.03, 0.05) * uTime).xyz * 2.0 - 1.0;
          float ds = 1.0 / (1.0 + dist * 0.006); vec3 N = normalize(normalize(vNn) + vec3(a.x + b.x + c.x * 0.6, 0.0, a.y + b.y + c.y * 0.6) * (0.16 + 0.12 * uWind) * mix(0.55, 1.0, ds));
          float fr = 0.02 + 0.98 * pow(1.0 - max(dot(N, V), 0.0), 5.0); fr = mix(fr, min(fr, 0.62), smoothstep(40.0, 500.0, dist)); vec3 R = reflect(-V, N); R.y = abs(R.y); vec3 sky = mix(zenith, horizon, pow(1.0 - R.y, 3.4)); float sd = max(dot(R, sunDir), 0.0); sky += sunCol * (pow(sd, 6.0) * 0.16 + pow(sd, 40.0) * 0.4) * uGlow;
          float shallow = 1.0 - smoothstep(0.0, 0.62, vDepth); vec3 deep = mix(vec3(0.005, 0.030, 0.050), vec3(0.030, 0.200, 0.200), shallow * 0.9) * (uAmb * 2.6 + sunCol * uSun * 0.16); deep += vec3(0.02, 0.16, 0.13) * smoothstep(0.05, 0.40, vH) * (sunCol * uSun * 0.22 + uAmb * 0.4);
          vec3 col = mix(deep, sky, fr); vec3 H = normalize(sunDir + V); col += sunCol * uSun * (pow(max(dot(N, H), 0.0), 420.0) * 10.0 + pow(max(dot(N, H), 0.0), 70.0) * 0.34);
          // surf: sets roll in, break near the shore and thin into lace
          float n1 = texture2D(tNz, q * 0.045 + vec2(uTime * 0.004, 0.0)).g, n2 = texture2D(tNz, q * 0.22 + vec2(0.0, uTime * 0.02)).r, n3 = texture2D(tNz, q * 0.75 - vec2(0.0, uTime * 0.03)).r;
          float z = (uShore - vW.z) + (n1 - 0.5) * 7.0; float ph = fract(z * 0.105 + uTime * 0.105); float band = smoothstep(0.0, 0.05, ph) * (1.0 - smoothstep(0.05, 0.50, ph)); float zone = smoothstep(20.0, 9.0, z) * smoothstep(-6.0, 0.5, z);
          float foam = band * zone * smoothstep(0.28, 0.66, n2 * 0.6 + n3 * 0.55 + band * 0.32); float runup = 1.6 + 2.6 * sin(uTime * 0.42 + n1 * 5.0); float edge = z + runup; foam += smoothstep(1.3, 0.0, abs(edge)) * smoothstep(0.32, 0.6, n2 + n3 * 0.35) * 0.95; foam += smoothstep(0.30, 0.55, vH) * smoothstep(0.52, 0.72, n3) * 0.35 * smoothstep(260.0, 30.0, dist);
          col = mix(col, (uAmb * 1.9 + sunCol * uSun * 0.28) * 0.95, clamp(foam, 0.0, 0.95)); col += uFlash * vec3(0.30, 0.36, 0.5) * (fr + 0.1);
          float fg = 1.0 - exp(-dist * uFog * 0.85); col = mix(col, fogCol, fg); float alpha = smoothstep(-0.25, 0.8, edge) * mix(0.72, 1.0, smoothstep(0.0, 9.0, edge)); gl_FragColor = vec4(max(col, 0.0), clamp(alpha + foam * smoothstep(-0.5, 0.2, edge), 0.0, 1.0)); }` }));
    assets.bind('water_n.webp', false, (t) => (this.mat.uniforms.tN.value = t)); assets.bind('noise.png', false, (t) => (this.mat.uniforms.tNz.value = t));
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.position.set(0, y, shoreZ); this.mesh.frustumCulled = false; this.mesh.raycast = () => {}; this.mesh.renderOrder = 2;
  }
}

/** Hanging fabric with pleats; `open` gathers it to one side, wind lifts the hem. */
export function createCurtain(assets: Assets, w: number, h: number, wind: WindUniforms, side: 1 | -1, mat: THREE.MeshPhysicalMaterial, pleats = 13) {
  const u = { uOpen: { value: 0.0 }, uW: { value: w }, uSide: { value: side } }; const m = assets.cloneMat(mat);
  chain(m, `curtain${pleats}`, (s) => {
    Object.assign(s.uniforms, u, { uTime: wind.uTime, uWind: wind.uWind }); s.vertexShader = `uniform float uOpen, uW, uSide, uTime, uWind;
      vec3 cur(vec3 p){ float a = p.x / uW; float g = mix(1.0, 0.24, uOpen); float dn = -p.y; float amp = mix(0.045, 0.085, uOpen) * (0.55 + 0.45 * smoothstep(0.0, 1.2, dn)); float ph = a * ${pleats.toFixed(1)} * 6.2832; float lift = smoothstep(0.2, 2.6, dn); float gust = sin(uTime * 0.85 + a * 2.2) * 0.55 + sin(uTime * 1.53 + a * 4.0 + dn * 0.8) * 0.30 + 0.45;
        float x = uSide > 0.0 ? p.x * g : uW - (uW - p.x) * g; return vec3(x + sin(ph * 0.5 + dn) * 0.012, p.y + lift * lift * abs(gust) * uWind * 0.05, p.z + sin(ph + sin(dn * 0.9 + a * 6.0) * 0.35) * amp + lift * lift * gust * uWind * mix(0.62, 0.24, uOpen)); }\n${s.vertexShader}`
      .replace('#include <beginnormal_vertex>', `vec3 cp = cur(position); vec3 objectNormal = normalize(cross(cur(position + vec3(0.01, 0.0, 0.0)) - cp, cur(position + vec3(0.0, 0.01, 0.0)) - cp));\n#ifdef USE_TANGENT\n vec3 objectTangent = vec3(tangent.xyz);\n#endif`).replace('#include <begin_vertex>', `vec3 transformed = cp;`);
  });
  const g = new THREE.PlaneGeometry(w, h, pleats * (assets.lite ? 6 : 9), assets.lite ? 12 : 26); g.translate(w / 2, -h / 2, 0); const uv = g.attributes.uv as THREE.BufferAttribute; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w * 1.5, uv.getY(i) * h);
  const o = new THREE.Mesh(assets.own(g), m); o.frustumCulled = false; o.castShadow = false; o.receiveShadow = true; return { mesh: o, uniforms: u };
}
