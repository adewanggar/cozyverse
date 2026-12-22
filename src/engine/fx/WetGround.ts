import * as THREE from 'three';
import { chain, type Assets } from '../Assets';

/** Mirrors the exterior about y = height into a mip-mapped target (blurred lookups = rough wet reflections). */
export class PlanarReflection {
  target: THREE.WebGLRenderTarget; matrix = new THREE.Matrix4(); private cam = new THREE.PerspectiveCamera(); hidden: THREE.Object3D[] = []; enabled = true;
  private n = new THREE.Vector3(0, 1, 0); private p = new THREE.Vector3(); private look = new THREE.Vector3(); private clip = new THREE.Vector4(); private q = new THREE.Vector4(); private pl = new THREE.Plane();
  constructor(assets: Assets, public height: number, private scale: number) { this.target = assets.own(new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter })); }
  setSize(w: number, h: number) { this.target.setSize(Math.max(4, Math.floor(w * this.scale)), Math.max(4, Math.floor(h * this.scale))); }
  render(r: THREE.WebGLRenderer, scene: THREE.Scene, cam: THREE.PerspectiveCamera) {
    if (!this.enabled) return; const c = this.cam; this.p.setFromMatrixPosition(cam.matrixWorld);
    if (this.p.y <= this.height) return;
    c.position.set(this.p.x, 2 * this.height - this.p.y, this.p.z); cam.getWorldDirection(this.look); this.look.y *= -1; c.up.set(0, 1, 0).applyQuaternion(cam.quaternion).reflect(this.n); c.lookAt(this.look.add(c.position)); c.near = cam.near; c.far = cam.far; c.updateMatrixWorld(); c.matrixWorldInverse.copy(c.matrixWorld).invert(); c.projectionMatrix.copy(cam.projectionMatrix); c.projectionMatrix.elements[8] *= -1; /* the mirrored head has left and right swapped */
    this.matrix.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    // oblique near plane at the water line
    this.pl.setFromNormalAndCoplanarPoint(this.n, this.look.set(0, this.height, 0)).applyMatrix4(c.matrixWorldInverse); this.clip.set(this.pl.normal.x, this.pl.normal.y, this.pl.normal.z, this.pl.constant); const m = c.projectionMatrix.elements;
    this.q.set((Math.sign(this.clip.x) + m[8]) / m[0], (Math.sign(this.clip.y) + m[9]) / m[5], -1, (1 + m[10]) / m[14]); this.clip.multiplyScalar(2 / this.clip.dot(this.q)); m[2] = this.clip.x; m[6] = this.clip.y; m[10] = this.clip.z + 1; m[14] = this.clip.w; c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    const vis = this.hidden.map((o) => o.visible); this.hidden.forEach((o) => (o.visible = false)); const au = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; r.setRenderTarget(this.target); r.clear(); r.render(scene, c); r.shadowMap.autoUpdate = au; this.hidden.forEach((o, i) => (o.visible = vis[i]));
  }
}

export interface WetUniforms { uWet: THREE.IUniform; uRainK: THREE.IUniform; uTime: THREE.IUniform }
/** Adds puddles, ripples and stretched reflections to any standard ground material. */
export function makeWet(assets: Assets, m: THREE.Material, refl: PlanarReflection, u: WetUniforms, puddle = 0.07) {
  const tN = { value: null as THREE.Texture | null }; assets.bind('noise.png', false, (t) => (tN.value = t));
  chain(m, `wet${puddle}`, (s) => {
    Object.assign(s.uniforms, u, { tRefl: { value: refl.target.texture }, uReflM: { value: refl.matrix }, tNz: tN });
    s.vertexShader = `uniform mat4 uReflM; varying vec4 vRefl; varying vec3 vWp;\n${s.vertexShader}`.replace('#include <fog_vertex>', `#include <fog_vertex>\n vec4 wpR = modelMatrix * vec4(transformed, 1.0); vWp = wpR.xyz; vRefl = uReflM * wpR;`);
    s.fragmentShader = `uniform sampler2D tRefl, tNz; uniform float uWet, uRainK, uTime; varying vec4 vRefl; varying vec3 vWp; float gPud = 0.0;
      vec2 ripple(vec2 p, float t, float seed){ vec2 id = floor(p); vec2 f = fract(p) - 0.5; vec2 h = fract(sin(vec2(dot(id, vec2(127.1, 311.7)) + seed, dot(id, vec2(269.5, 183.3)) + seed)) * 43758.5); float l = fract(t * (0.7 + 0.5 * h.x) + h.y); f -= (h - 0.5) * 0.5; float r = length(f); float w = sin((r - l * 0.46) * 62.0) * smoothstep(0.09, 0.0, abs(r - l * 0.46)) * (1.0 - l); return f / max(r, 0.001) * w; }
      ${s.fragmentShader}`
      .replace('#include <map_fragment>', `#include <map_fragment>\n gPud = smoothstep(0.50, 0.66, texture2D(tNz, vWp.xz * ${puddle.toFixed(3)}).g) * uWet; diffuseColor.rgb *= 1.0 - 0.45 * uWet;`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, mix(0.42, 0.06, gPud), uWet * 0.85);`)
      .replace('#include <normal_fragment_maps>', `vec3 baseN = normal;\n#include <normal_fragment_maps>\n normal = normalize(mix(normal, baseN, clamp(gPud * 0.92 + uWet * 0.3, 0.0, 1.0)));`)
      .replace('#include <opaque_fragment>', `{ vec3 vd = normalize(cameraPosition - vWp); float dist = length(cameraPosition - vWp); vec2 nz = (texture2D(tNz, vWp.xz * 0.9).rg - 0.5) * mix(1.0, 0.15, gPud); vec2 rp = (ripple(vWp.xz * 4.5, uTime, 0.0) + ripple(vWp.xz * 7.0 + 3.7, uTime, 5.0)) * uRainK * smoothstep(16.0, 3.0, dist);
          vec2 ruv = vRefl.xy / vRefl.w; float spread = mix(0.055, 0.006, gPud); vec3 rc = vec3(0.0); float wt = 0.0;
          for (int i = 0; i < 7; i++) { float k = (float(i) - 2.0) / 5.0; float g = exp(-k * k * 2.2); rc += min(textureLod(tRefl, clamp(ruv + nz * vec2(0.022, 0.05) + rp * 0.016 + vec2(0.0, k * spread), 0.002, 0.998), mix(2.6, 0.4, gPud)).rgb, vec3(18.0)) * g; wt += g; }
          float fr = 0.045 + 0.955 * pow(1.0 - clamp(vd.y, 0.0, 1.0), 4.0); outgoingLight = mix(outgoingLight, outgoingLight * 0.65 + rc / wt, clamp(fr * mix(0.62, 1.0, gPud) * uWet, 0.0, 1.0)); }
        #include <opaque_fragment>`);
  });
}
