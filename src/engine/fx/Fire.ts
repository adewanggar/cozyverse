import * as THREE from 'three';
import type { Assets } from '../Assets';

/** Layered procedural flames + embers + smoke + a flickering light. */
export class Fire {
  group = new THREE.Group(); light: THREE.PointLight; level = 1; private lv = 1;
  private flames: THREE.ShaderMaterial; private emberMat: THREE.ShaderMaterial; private smokeMat?: THREE.ShaderMaterial; private base = new THREE.Vector3();
  constructor(assets: Assets, o: { w: number; h: number; intensity: number; distance: number; smoke?: boolean; shadow?: number; layers?: number }) {
    const n = o.layers ?? 5; const g = new THREE.InstancedBufferGeometry(); g.index = new THREE.PlaneGeometry(1, 1).index; g.setAttribute('position', new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0).attributes.position); g.setAttribute('uv', new THREE.PlaneGeometry(1, 1).attributes.uv);
    const s = new Float32Array(n * 4); for (let i = 0; i < n; i++) { s[i * 4] = (i / Math.max(1, n - 1) - 0.5) * 0.72 + (Math.random() - 0.5) * 0.1; s[i * 4 + 1] = (Math.random() - 0.5) * 0.4; s[i * 4 + 2] = Math.random() * 10; s[i * 4 + 3] = 0.6 + 0.4 * (1 - Math.abs(i / Math.max(1, n - 1) - 0.5) * 2) + Math.random() * 0.12; }
    g.setAttribute('seed', new THREE.InstancedBufferAttribute(s, 4)); g.instanceCount = n; assets.own(g);
    this.flames = assets.own(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false, uniforms: { uTime: { value: 0 }, uLv: { value: 1 }, uSize: { value: new THREE.Vector2(o.w, o.h) }, tNoise: { value: null } },
      vertexShader: /* glsl */ `attribute vec4 seed; uniform vec2 uSize; uniform float uLv; varying vec2 vU; varying float vS;
        void main(){ vU = uv; vS = seed.z; vec3 c = (modelMatrix * vec4(seed.x * uSize.x, 0.0, seed.y * uSize.x, 1.0)).xyz; vec3 r = normalize(cross(vec3(0.0, 1.0, 0.0), cameraPosition - c)); vec3 p = c + r * position.x * uSize.x * 0.74 * seed.w + vec3(0.0, position.y * uSize.y * seed.w * (0.35 + 0.65 * uLv), 0.0); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
      fragmentShader: /* glsl */ `uniform float uTime, uLv; uniform sampler2D tNoise; varying vec2 vU; varying float vS;
        void main(){ vec2 u = vU; float t = uTime * 0.62 + vS; float y = u.y; float bend = (texture2D(tNoise, vec2(vS * 0.13, y * 0.22 - t * 0.55)).g - 0.5) * 0.62 * y; float x = (u.x - 0.5 + bend) * 2.0;
          float n = texture2D(tNoise, vec2(x * 0.16 + vS, y * 0.26 - t * 0.85)).r * 0.65 + texture2D(tNoise, vec2(x * 0.42 - vS, y * 0.55 - t * 1.5)).r * 0.35;
          float w = 0.80 * pow(1.0 - y, 0.62) * smoothstep(-0.03, 0.13, y); float body = smoothstep(w, w * 0.12, abs(x)); float f = body * (1.16 - y * 0.82) - (1.0 - n) * (0.30 + y * 1.18) * 1.12; f = clamp(f * 2.1, 0.0, 1.0);
          vec3 c = mix(vec3(0.85, 0.07, 0.01), vec3(1.0, 0.36, 0.04), smoothstep(0.08, 0.46, f)); c = mix(c, vec3(1.0, 0.76, 0.32), smoothstep(0.45, 0.95, f)); c += vec3(0.05, 0.10, 0.5) * smoothstep(0.16, 0.0, y) * body * 0.4;
          gl_FragColor = vec4(c * (0.9 + 3.4 * f * f) * uLv, smoothstep(0.02, 0.30, f)); }` }));
    assets.bind('noise.png', false, (t) => { this.flames.uniforms.tNoise.value = t; if (this.smokeMat) this.smokeMat.uniforms.tNoise.value = t; });
    const fm = new THREE.Mesh(g, this.flames); fm.frustumCulled = false; fm.renderOrder = 12; fm.raycast = () => {}; this.group.add(fm);
    const eg = new THREE.BufferGeometry(); const c = 46; const es = new Float32Array(c * 3); for (let i = 0; i < c * 3; i++) es[i] = Math.random(); eg.setAttribute('position', new THREE.BufferAttribute(es, 3)); assets.own(eg);
    this.emberMat = assets.own(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending, uniforms: { uTime: { value: 0 }, uLv: { value: 1 }, uSize: { value: new THREE.Vector2(o.w, o.h) } },
      vertexShader: `uniform float uTime, uLv; uniform vec2 uSize; varying float vA; void main(){ float l = fract(uTime * (0.16 + 0.22 * position.x) + position.y); vec3 p = vec3((position.x - 0.5) * uSize.x + sin(l * 9.0 + position.z * 30.0) * 0.12 * l * uSize.x, l * uSize.y * (1.1 + position.z), (position.z - 0.5) * uSize.x * 0.6 + cos(l * 7.0 + position.y * 20.0) * 0.08 * l); vA = smoothstep(0.0, 0.1, l) * (1.0 - l) * step(position.z, 0.75 * uLv); vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_PointSize = clamp(5.5 / -mv.z, 1.0, 6.0); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(vec3(5.0, 1.5, 0.25), vA * smoothstep(1.0, 0.2, r)); }` }));
    const em = new THREE.Points(eg, this.emberMat); em.frustumCulled = false; em.renderOrder = 13; em.raycast = () => {}; this.group.add(em);
    if (o.smoke) {
      const sg = new THREE.InstancedBufferGeometry(); const pg = new THREE.PlaneGeometry(1, 1); sg.index = pg.index; sg.setAttribute('position', pg.attributes.position); sg.setAttribute('uv', pg.attributes.uv); const k = 14; const ss = new Float32Array(k * 2); for (let i = 0; i < k; i++) { ss[i * 2] = i / k; ss[i * 2 + 1] = Math.random(); } sg.setAttribute('seed', new THREE.InstancedBufferAttribute(ss, 2)); sg.instanceCount = k; assets.own(sg);
      this.smokeMat = assets.own(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, uniforms: { uTime: { value: 0 }, uLv: { value: 1 }, tNoise: { value: null }, uWind: { value: 0.3 }, uCol: { value: new THREE.Color('#2a2c33') } },
        vertexShader: `attribute vec2 seed; uniform float uTime, uWind; varying vec2 vU; varying float vL; varying float vS; void main(){ vU = uv; vS = seed.y; float l = fract(seed.x + uTime * 0.07); vL = l; vec3 c = (modelMatrix * vec4(0.0, 0.45 + l * 3.6, 0.0, 1.0)).xyz + vec3(l * l * 2.2 * (0.3 + uWind) + sin(l * 5.0 + seed.y * 9.0) * 0.16, 0.0, 0.0); vec4 mv = viewMatrix * vec4(c, 1.0); mv.xy += position.xy * (0.35 + l * 1.9); gl_Position = projectionMatrix * mv; }`,
        fragmentShader: `uniform sampler2D tNoise; uniform float uTime, uLv; uniform vec3 uCol; varying vec2 vU; varying float vL, vS; void main(){ vec2 p = vU - 0.5; float n = texture2D(tNoise, vU * 0.35 + vec2(vS, vS * 0.7 - uTime * 0.03)).r; float a = smoothstep(0.5, 0.08, length(p) + (n - 0.5) * 0.3) * smoothstep(0.0, 0.12, vL) * (1.0 - vL) * 0.20 * uLv; gl_FragColor = vec4(uCol + vec3(0.30, 0.10, 0.03) * (1.0 - vL) * (1.0 - vL) * uLv, a); }` }));
      const sm = new THREE.Mesh(sg, this.smokeMat); sm.frustumCulled = false; sm.renderOrder = 11; sm.raycast = () => {}; this.group.add(sm);
    }
    this.light = new THREE.PointLight('#ff9650', o.intensity, o.distance, 1.7); this.light.position.set(0, o.h * 0.62, 0); this.base.copy(this.light.position); this.light.userData.i = o.intensity;
    if (o.shadow) { this.light.castShadow = true; this.light.shadow.mapSize.set(o.shadow, o.shadow); this.light.shadow.bias = -0.002; this.light.shadow.normalBias = 0.03; this.light.shadow.radius = 5; this.light.shadow.camera.near = 0.05; }
    this.group.add(this.light);
  }
  update(dt: number, t: number, wind = 0.3) {
    this.lv += (this.level - this.lv) * (1 - Math.exp(-dt * 1.6)); const l = this.lv; const fl = 0.84 + 0.10 * Math.sin(t * 9.3) * Math.sin(t * 4.1 + 1) + 0.08 * Math.sin(t * 17.7 + Math.sin(t * 3)) + 0.05 * Math.sin(t * 27);
    this.light.intensity = this.light.userData.i * l * fl; this.light.position.set(this.base.x + Math.sin(t * 7.1) * 0.012, this.base.y + Math.sin(t * 5.3) * 0.018, this.base.z + Math.cos(t * 6.3) * 0.012);
    this.flames.uniforms.uTime.value = t; this.flames.uniforms.uLv.value = l; this.emberMat.uniforms.uTime.value = t; this.emberMat.uniforms.uLv.value = l; if (this.smokeMat) { this.smokeMat.uniforms.uTime.value = t; this.smokeMat.uniforms.uLv.value = l; this.smokeMat.uniforms.uWind.value = wind; }
    this.group.children.forEach((c) => { if (!(c as THREE.PointLight).isLight) c.visible = l > 0.02; });
  }
}

/** Curling steam above a hot cup. */
export function createSteam(assets: Assets, w = 0.09, h = 0.24) {
  const m = assets.own(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, uniforms: { uTime: { value: 0 }, uCol: { value: new THREE.Color(0.5, 0.45, 0.4) }, tNoise: { value: null } },
    vertexShader: `varying vec2 vU; uniform float uTime; void main(){ vU = uv; vec4 c = modelMatrix * vec4(0.0, 0.0, 0.0, 1.0); vec3 r = normalize(cross(vec3(0.0, 1.0, 0.0), cameraPosition - c.xyz)); vec3 p = c.xyz + r * (position.x * (0.55 + uv.y * 0.9) + sin(uv.y * 7.0 - uTime * 1.1) * 0.012 * uv.y) + vec3(0.0, position.y, 0.0); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
    fragmentShader: `uniform sampler2D tNoise; uniform float uTime; uniform vec3 uCol; varying vec2 vU; void main(){ float n = texture2D(tNoise, vec2(vU.x * 0.07 + sin(vU.y * 5.0 - uTime * 0.6) * 0.012, vU.y * 0.11 - uTime * 0.03)).g; float a = smoothstep(0.40, 0.85, n) * smoothstep(0.5, 0.12, abs(vU.x - 0.5)) * smoothstep(0.0, 0.10, vU.y) * smoothstep(1.0, 0.35, vU.y); gl_FragColor = vec4(uCol, a * 0.30); }` }));
  assets.bind('noise.png', false, (t) => { m.uniforms.tNoise.value = t; });
  const o = new THREE.Mesh(assets.own(new THREE.PlaneGeometry(w, h, 1, 12).translate(0, h / 2, 0)), m); o.renderOrder = 14; o.raycast = () => {}; o.frustumCulled = false; return o;
}
