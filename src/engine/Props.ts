import * as THREE from 'three';
import type { Kit, V3 } from './Kit';
import { rand } from './Kit';

/** Reusable furnishings built from the kit. Anything returned with `set` can be switched or dimmed. */
export interface Lit { set(k: number): void; light?: THREE.PointLight | THREE.SpotLight }
const emissive = (kit: Kit, color: string, base = '#e9dcc8') => kit.assets.own(new THREE.MeshStandardMaterial({ color: base, emissive: color, emissiveIntensity: 0, roughness: 0.8, side: THREE.DoubleSide }));

export function pointLight(kit: Kit, color: string, pos: V3, intensity: number, distance: number, shadow = 0, decay = 1.7) {
  const l = new THREE.PointLight(color, intensity, distance, decay); l.position.set(...pos); l.userData.i = intensity;
  if (shadow) { l.castShadow = true; l.shadow.mapSize.setScalar(Math.min(1024, shadow)); l.shadow.bias = -0.002; l.shadow.normalBias = 0.02; l.shadow.radius = 5; l.shadow.camera.near = 0.06; } kit.scene.add(l); return l;
}
export function shadeLamp(kit: Kit, pos: V3, o: { h: number; r: number; floor?: boolean; color?: string; k?: number; shadow?: number; base?: string }): Lit {
  const c = o.color ?? '#ffb46b', m = emissive(kit, c), g = new THREE.Group(); g.position.set(...pos); kit.scene.add(g); const sh = o.r * 1.25;
  if (o.floor) { kit.lathe([[0, 0], [0.14, 0], [0.15, 0.012], [0.05, 0.024], [0.012, 0.03], [0.011, o.h - sh * 0.4]], o.base ?? 'brass', [0, 0, 0], [0, 0, 0], 32, g); } else kit.lathe([[0, 0], [0.055, 0], [0.075, 0.02], [0.08, o.h * 0.22], [0.045, o.h * 0.42], [0.014, o.h * 0.5], [0.012, o.h - sh * 0.5]], o.base ?? 'ceramic', [0, 0, 0], [0, 0, 0], 40, g);
  const s = kit.lathe([[o.r * 0.72, sh], [o.r, 0]], m, [0, o.h - sh, 0], [0, 0, 0], 48, g); s.castShadow = false; const l = new THREE.PointLight(c, 0, 6, 1.7); l.position.set(0, o.h - sh * 0.45, 0); if (o.shadow) { l.castShadow = true; l.shadow.mapSize.setScalar(Math.min(1024, o.shadow)); l.shadow.bias = -0.002; l.shadow.radius = 6; l.shadow.normalBias = 0.02; } g.add(l);
  return { light: l, set(k) { m.emissiveIntensity = k * 1.15; l.intensity = k * (o.k ?? 2.2); } };
}
export function candle(kit: Kit, pos: V3, h = 0.09, r = 0.032) {
  const wax = kit.assets.own(new THREE.MeshStandardMaterial({ color: '#f1e2c4', emissive: '#ff9a45', emissiveIntensity: 0.3, roughness: 0.55 })); kit.lathe([[0, 0], [r, 0], [r, h - 0.004], [r * 0.9, h], [r * 0.55, h - 0.006], [0, h - 0.008]], wax, pos, [0, 0, 0], 28);
  const m = kit.assets.own(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, uniforms: { t: { value: 0 }, k: { value: 1 }, s: { value: Math.random() * 9 } }, vertexShader: `uniform float t, s; varying vec2 v; void main(){ v = uv; vec4 c = modelMatrix * vec4(0., 0., 0., 1.); vec3 r = normalize(cross(vec3(0., 1., 0.), cameraPosition - c.xyz)); float f = sin(t * 7. + s) * sin(t * 3.1 + s * 2.); gl_Position = projectionMatrix * viewMatrix * vec4(c.xyz + r * (position.x + f * .0035 * uv.y * uv.y) + vec3(0., position.y * (1. + f * .08), 0.), 1.); }`, fragmentShader: `uniform float k; varying vec2 v; void main(){ float w = .34 * pow(v.y + .02, .4) * pow(1. - v.y, .75) * 1.5; float x = abs(v.x - .5); float b = smoothstep(w, w * .15, x); vec3 c = mix(vec3(1., .35, .06), vec3(1., .85, .5), b); gl_FragColor = vec4(c * 4.2 * k, b * smoothstep(0., .1, v.y) * k); }` }));
  const f = new THREE.Mesh(kit.assets.own(new THREE.PlaneGeometry(0.03, 0.048).translate(0, 0.024, 0)), m); f.position.set(pos[0], pos[1] + h - 0.004, pos[2]); f.raycast = () => {}; f.frustumCulled = false; kit.scene.add(f);
  return { set(k: number) { m.uniforms.k.value = k; f.visible = k > 0.02; wax.emissiveIntensity = 0.35 * k; }, update(t: number) { m.uniforms.t.value = t; } };
}
/** Warm fairy lights on a sagging wire. */
export function stringLights(kit: Kit, pts: V3[], n: number, color = '#ffb45e') {
  const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))); kit.mesh(new THREE.TubeGeometry(c, n * 3, 0.0022, 5), 'plastic_black'); const m = kit.assets.own(new THREE.MeshStandardMaterial({ color: '#ffe8c8', emissive: color, emissiveIntensity: 4, roughness: 0.3 })); const im = new THREE.InstancedMesh(kit.assets.own(new THREE.SphereGeometry(0.0095, 10, 8)), m, n), o = new THREE.Object3D();
  for (let i = 0; i < n; i++) { c.getPointAt((i + 0.5) / n, o.position); o.position.y -= 0.016; o.scale.set(1, 1.35, 1); o.updateMatrix(); im.setMatrixAt(i, o.matrix); } im.raycast = () => {}; kit.scene.add(im); return { set(k: number) { m.emissiveIntensity = 5 * k; } };
}
/** Window frame with mullions around a glass pane, in the wall's local x/y. */
export function windowFrame(kit: Kit, parent: THREE.Object3D, w: number, h: number, cols: number, rows: number, mat: string, glass: THREE.Material, t = 0.07) {
  for (const s of [-1, 1]) { kit.box([t, h + t, 0.1], mat, [(s * w) / 2, h / 2, 0], [0, 0, 0], 0.01, parent); kit.box([w + t, t, 0.1], mat, [0, s < 0 ? 0 : h, 0], [0, 0, 0], 0.01, parent, true); }
  for (let i = 1; i < cols; i++) kit.box([t * 0.6, h, 0.06], mat, [-w / 2 + (w * i) / cols, h / 2, 0], [0, 0, 0], 0.008, parent); for (let i = 1; i < rows; i++) kit.box([w, t * 0.6, 0.06], mat, [0, (h * i) / rows, 0], [0, 0, 0], 0.008, parent);
  const g = new THREE.PlaneGeometry(w, h); const uv = g.attributes.uv as THREE.BufferAttribute; for (let i = 0; i < 4; i++) uv.setXY(i, (uv.getX(i) - 0.5) * w, uv.getY(i) * h); const p = new THREE.Mesh(kit.assets.own(g), glass); p.position.set(0, h / 2, 0); p.raycast = () => {}; parent.add(p); return p;
}
export function picture(kit: Kit, w: number, h: number, pos: V3, rot: V3, tex: THREE.Texture, frame = 'wood_dark') { const g = new THREE.Group(); g.position.set(...pos); g.rotation.set(...rot); kit.scene.add(g); kit.box([w + 0.05, h + 0.05, 0.025], frame, [0, 0, 0], [0, 0, 0], 0.006, g); kit.mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7 }), [0, 0, 0.0135], [0, 0, 0], g); return g; }
export function logPile(kit: Kit, pos: V3, w: number, h: number, len: number, seed: number, ry = 0) {
  const r = rand(seed), g = new THREE.Group(); g.position.set(...pos); g.rotation.y = ry; kit.scene.add(g); const end = kit.assets.mat('wood_light', false, { size: 0.3, color: '#d8ab78' }); let y = 0, row = 0; while (y < h) { let x = -w / 2 + (row % 2) * 0.05; while (x < w / 2 - 0.05) { const rr = 0.045 + r() * 0.022; const c = kit.cyl(rr, rr * (0.94 + r() * 0.1), len * (0.92 + r() * 0.1), 'bark', [x + rr, y + rr, (r() - 0.5) * 0.05], [Math.PI / 2, r() * 6, 0], 12, g); for (const s of [-1, 1]) { const e = kit.mesh(new THREE.CircleGeometry(rr * 0.985, 14), end, [0, s * (len * 0.462 + 0.012), 0], [(-s * Math.PI) / 2, 0, 0], c); e.castShadow = false; } x += rr * 2 + 0.004; } y += 0.098; row++; } return g;
}
export function laptop(kit: Kit, pos: V3, ry: number, tilt: number, w = 0.34) {
  const g = new THREE.Group(); g.position.set(...pos); g.rotation.y = ry; kit.scene.add(g); const d = w * 0.7, sh = (w * 9) / 16, bw = w + 0.018, bh = sh + 0.026;
  kit.box([bw, 0.012, d], 'metal_satin', [0, 0.006, 0], [0, 0, 0], 0.005, g); kit.box([bw * 0.36, 0.001, d * 0.36], 'metal_dark', [0, 0.0122, d * 0.27], [0, 0, 0], 0, g); keys(kit, g, [0, 0.0128, -d * 0.12], bw * 0.88, d * 0.42, 13, 5);
  const lid = new THREE.Group(); lid.position.set(0, 0.012, -d / 2 + 0.004); lid.rotation.x = -tilt; g.add(lid); kit.box([bw, bh, 0.007], 'metal_satin', [0, bh / 2, -0.0045], [0, 0, 0], 0.003, lid); kit.box([bw - 0.004, bh - 0.004, 0.002], 'plastic_gloss', [0, bh / 2, 0], [0, 0, 0], 0.0009, lid);
  g.updateMatrixWorld(true); return { group: g, center: lid.localToWorld(new THREE.Vector3(0, bh / 2 + 0.003, 0.0022)), rot: [-tilt, ry, 0] as V3, width: w };
}
export function keys(kit: Kit, parent: THREE.Object3D, pos: V3, w: number, d: number, nx: number, ny: number, mat = 'plastic_black') {
  const px = w / nx, pz = d / ny; const g = kit.assets.own(new THREE.BoxGeometry(px * 0.86, 0.004, pz * 0.84)); const im = new THREE.InstancedMesh(g, kit.assets.mat(mat), nx * ny), o = new THREE.Object3D(); let i = 0; for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { const bar = y === ny - 1 && x > 3 && x < 9; o.position.set(-w / 2 + px * (x + 0.5), 0, -d / 2 + pz * (y + 0.5)); o.scale.set(bar && x !== 6 ? 0.001 : bar ? 5.8 : 1, 1, 1); o.updateMatrix(); im.setMatrixAt(i++, o.matrix); } im.position.set(...pos); im.receiveShadow = true; parent.add(im); return im;
}
/** The guitar model lies on its back; this stands it up, facing `yaw` and leaning on whatever is behind it. */
export async function standGuitar(kit: Kit, x: number, z: number, yaw: number) { const g = await kit.model('guitar', [x, 0.27, z]); g.rotation.order = 'YXZ'; g.rotation.set(Math.PI / 2 - 0.17, yaw, 0); return g; }
/** Painted artwork for walls: layered hills under a disc. */
export function paintLandscape(g: CanvasRenderingContext2D, w: number, h: number, pal: string[], seed: number) { const r = rand(seed); const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, pal[0]); s.addColorStop(1, pal[1]); g.fillStyle = s; g.fillRect(0, 0, w, h); g.fillStyle = pal[2]; g.beginPath(); g.arc(w * (0.3 + r() * 0.4), h * 0.34, w * 0.12, 0, 7); g.fill(); for (let k = 0; k < 4; k++) { g.fillStyle = pal[3 + k] ?? pal[pal.length - 1]; g.beginPath(); g.moveTo(0, h); const a = r() * 6, b = r() * 6; for (let x = 0; x <= w; x += 6) g.lineTo(x, h * (0.5 + k * 0.12) + Math.sin(x * 0.011 + a) * h * 0.05 + Math.sin(x * 0.027 + b) * h * 0.022); g.lineTo(w, h); g.fill(); } }
