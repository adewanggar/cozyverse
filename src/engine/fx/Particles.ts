import * as THREE from 'three';
import type { Assets } from '../Assets';

/** Rain streaks in a box that follows the viewer. Drops nearer than `inner` metres fade so none fall indoors. */
export class RainField {
  mesh: THREE.Mesh; mat: THREE.ShaderMaterial;
  constructor(assets: Assets, count: number, private box: [number, number, number] = [26, 14, 26], inner = 1.9) {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const s = new Float32Array(count * 4); for (let i = 0; i < s.length; i++) s[i] = Math.random(); g.setAttribute('seed', new THREE.InstancedBufferAttribute(s, 4)); g.instanceCount = count; assets.own(g);
    this.mat = assets.own(new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uAmt: { value: 0 }, uC: { value: new THREE.Vector3() }, uBox: { value: new THREE.Vector3(...this.box) }, uWind: { value: 0.2 }, uCol: { value: new THREE.Color('#9fb4d6') }, uInner: { value: inner }, uDrift: { value: 0 } },
      vertexShader: /* glsl */ `attribute vec4 seed; uniform float uTime, uAmt, uWind, uInner, uDrift; uniform vec3 uC, uBox; varying float vA; varying vec2 vQ;
        void main(){ float sp = 8.5 + 3.5 * seed.w; vec3 v = normalize(vec3(uWind * 0.22 + uDrift * 0.09, -1.0, uWind * 0.10)); vec3 p = seed.xyz * uBox; p += vec3(v.x / -v.y, -1.0, v.z / -v.y) * uTime * sp;
          p = mod(p - uC + uBox * 0.5, uBox) - uBox * 0.5 + uC; float len = 0.22 + 0.32 * seed.w; vec3 q = p - v * position.y * len; vec3 side = normalize(cross(v, cameraPosition - p)); float d = distance(cameraPosition, p);
          q += side * position.x * (0.0016 + d * 0.00052); vA = step(seed.w, uAmt) * smoothstep(uInner, uInner + 1.4, d) * (1.0 - smoothstep(uBox.x * 0.3, uBox.x * 0.5, d)); vQ = vec2(position.x, position.y); gl_Position = vA > 0.0 ? projectionMatrix * viewMatrix * vec4(q, 1.0) : vec4(2.0, 2.0, 2.0, 1.0); }`,
      fragmentShader: `uniform vec3 uCol; uniform float uAmt; varying float vA; varying vec2 vQ; void main(){ gl_FragColor = vec4(uCol, vA * (1.0 - vQ.x * vQ.x) * smoothstep(0.0, 0.25, vQ.y) * smoothstep(1.0, 0.3, vQ.y) * 0.34); }`,
    }));
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 20; this.mesh.raycast = () => {};
  }
  update(t: number, amount: number, wind: number, light: THREE.Color, center: THREE.Vector3, drift = 0) {
    const u = this.mat.uniforms; u.uTime.value = t; u.uAmt.value = Math.min(1, amount); u.uWind.value = wind; u.uCol.value.copy(light); u.uC.value.copy(center); u.uDrift.value = drift; this.mesh.visible = amount > 0.01;
  }
}

/** Soft drifting flakes / dust motes / embers, all one GPU points shader. */
export class SoftPoints {
  points: THREE.Points; mat: THREE.ShaderMaterial;
  constructor(assets: Assets, count: number, o: { box: [number, number, number]; size: number; fall: number; sway: number; color: string; inner?: number; additive?: boolean; opacity?: number }) {
    const g = new THREE.BufferGeometry(); const p = new Float32Array(count * 3), s = new Float32Array(count * 2); for (let i = 0; i < p.length; i++) p[i] = Math.random(); for (let i = 0; i < s.length; i++) s[i] = Math.random();
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('seed', new THREE.BufferAttribute(s, 2)); assets.own(g);
    this.mat = assets.own(new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, toneMapped: false, blending: o.additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      uniforms: { uTime: { value: 0 }, uAmt: { value: 1 }, uC: { value: new THREE.Vector3() }, uBox: { value: new THREE.Vector3(...o.box) }, uSize: { value: o.size }, uFall: { value: o.fall }, uSway: { value: o.sway }, uCol: { value: new THREE.Color(o.color) }, uInner: { value: o.inner ?? 0 }, uPx: { value: 900 }, uOp: { value: o.opacity ?? 1 }, uDrift: { value: new THREE.Vector2() } },
      vertexShader: /* glsl */ `attribute vec2 seed; uniform float uTime, uAmt, uSize, uFall, uSway, uInner, uPx; uniform vec3 uC, uBox; uniform vec2 uDrift; varying float vA;
        void main(){ vec3 p = position * uBox; p.y -= uTime * uFall * (0.6 + 0.8 * seed.x); p.x += sin(uTime * (0.5 + seed.y) + seed.x * 40.0) * uSway + uDrift.x * uTime * (0.7 + 0.6 * seed.y); p.z += cos(uTime * (0.4 + seed.x) + seed.y * 40.0) * uSway + uDrift.y * uTime;
          p = mod(p - uC + uBox * 0.5, uBox) - uBox * 0.5 + uC; vec4 mv = viewMatrix * vec4(p, 1.0); float d = -mv.z; vec3 e = abs(p - uC) / (uBox * 0.5); float edge = 1.0 - smoothstep(0.75, 1.0, max(e.x, max(e.y, e.z)));
          vA = step(seed.x, uAmt) * edge * smoothstep(uInner, uInner + 0.8, d) * (0.45 + 0.55 * seed.y); gl_PointSize = clamp(uSize * (0.5 + seed.y) * uPx / max(d, 0.05), 1.0, 90.0); gl_Position = vA > 0.0 ? projectionMatrix * mv : vec4(2.0, 2.0, 2.0, 1.0); }`,
      fragmentShader: `uniform vec3 uCol; uniform float uOp; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(uCol, vA * uOp * smoothstep(1.0, 0.15, r)); }`,
    }));
    this.points = new THREE.Points(g, this.mat); this.points.frustumCulled = false; this.points.renderOrder = 21; this.points.raycast = () => {};
  }
  update(t: number, amount: number, center: THREE.Vector3, px: number) { const u = this.mat.uniforms; u.uTime.value = t; u.uAmt.value = amount; u.uC.value.copy(center); u.uPx.value = px; this.points.visible = amount > 0.005; }
}

/** Expanding splash rings on wet ground. */
export class Splashes {
  mesh: THREE.InstancedMesh; mat: THREE.ShaderMaterial;
  constructor(assets: Assets, count: number, area: [number, number], y: number, center: [number, number], hole?: (x: number, z: number) => boolean) {
    const g = assets.own(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)); const s = new Float32Array(count); for (let i = 0; i < count; i++) s[i] = Math.random(); g.setAttribute('seed', new THREE.InstancedBufferAttribute(s, 1));
    this.mat = assets.own(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending, uniforms: { uTime: { value: 0 }, uAmt: { value: 0 }, uCol: { value: new THREE.Color() } },
      vertexShader: `attribute float seed; uniform float uTime, uAmt; varying vec2 vU; varying float vL; void main(){ float t = uTime * 1.9 + seed * 17.0; vL = fract(t); float c = floor(t); vec2 j = fract(sin(vec2(c + seed * 91.0, c * 1.7 + seed * 47.0)) * 4375.5) - 0.5; vU = uv * 2.0 - 1.0; vec4 w = instanceMatrix * vec4(position * (0.03 + 0.16 * vL) * (0.6 + seed), 1.0); w.xz += j * 1.4; gl_Position = seed < uAmt ? projectionMatrix * viewMatrix * w : vec4(2.0, 2.0, 2.0, 1.0); }`,
      fragmentShader: `uniform vec3 uCol; varying vec2 vU; varying float vL; void main(){ float r = length(vU); float k = smoothstep(0.62, 0.84, r) * smoothstep(1.0, 0.86, r) + 0.5 * smoothstep(0.3, 0.0, r) * (1.0 - vL * 3.0); gl_FragColor = vec4(uCol, max(k, 0.0) * (1.0 - vL) * 0.5); }` }));
    this.mesh = new THREE.InstancedMesh(g, this.mat, count); const m = new THREE.Matrix4();
    for (let i = 0; i < count; i++) { let x = 0, z = 0, n = 0; do { x = center[0] + (Math.random() - 0.5) * area[0]; z = center[1] + (Math.random() - 0.5) * area[1]; } while (hole?.(x, z) && n++ < 20); m.makeTranslation(x, y, z); this.mesh.setMatrixAt(i, m); }
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; this.mesh.raycast = () => {};
  }
  update(t: number, amt: number, col: THREE.Color) { this.mat.uniforms.uTime.value = t; this.mat.uniforms.uAmt.value = amt; this.mat.uniforms.uCol.value.copy(col); this.mesh.visible = amt > 0.01; }
}
