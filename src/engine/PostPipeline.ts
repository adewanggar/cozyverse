import * as THREE from 'three';
import type { QualitySpec } from './Quality';

const VERT = /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const tri = new THREE.BufferGeometry();
tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
tri.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2));

const pass = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>, extra: Partial<THREE.ShaderMaterialParameters> = {}) =>
  new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false, blending: THREE.NoBlending, toneMapped: false, ...extra });

/** Samples the mip-mapped exterior with a disc kernel: HDR lights open up into bokeh. */
export const BOKEH_GLSL = /* glsl */ `
  vec3 outsideDisc(sampler2D t, vec2 uv, float radius, vec2 res){
    float lod = max(0.0, log2(radius * 0.42 + 0.0001));
    vec3 c = textureLod(t, uv, 0.0).rgb * 0.0001; float w = 0.0001;
    for (int i = 0; i < TAPS; i++) {
      float f = (float(i) + 0.5) / float(TAPS), a = float(i) * 2.399963;
      vec2 o = vec2(cos(a), sin(a)) * sqrt(f) * radius / res;
      vec3 s = min(textureLod(t, uv + o, lod).rgb, vec3(24.0)); float k = 0.75 + 0.25 * f;
      c += s * k; w += k;
    }
    return c / w;
  }`;

/**
 * exterior scene -> HDR target with mips (glass refracts it, background shows it)
 * interior scene -> HDR target with alpha + depth. The YouTube screen writes alpha 0, so the
 *                   CSS3D iframe that sits *behind* the canvas shows through with correct occlusion.
 * then AO, bloom, ACES grade -> premultiplied canvas.
 */
export class PostPipeline {
  ext!: THREE.WebGLRenderTarget;
  int!: THREE.WebGLRenderTarget;
  private aoRT!: THREE.WebGLRenderTarget;
  private aoRT2!: THREE.WebGLRenderTarget;
  private down: THREE.WebGLRenderTarget[] = [];
  private up: THREE.WebGLRenderTarget[] = [];
  private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private quad = new THREE.Mesh(tri, undefined as unknown as THREE.Material);
  private scene = new THREE.Scene();
  readonly background: THREE.Mesh;
  readonly bgMat: THREE.ShaderMaterial;
  private aoMat: THREE.ShaderMaterial;
  private aoBlur: THREE.ShaderMaterial;
  private downMat: THREE.ShaderMaterial;
  private upMat: THREE.ShaderMaterial;
  private finalMat: THREE.ShaderMaterial;
  width = 1; height = 1;
  /** Fade from/to black for scene transitions, 0..1. */
  fade = 0;
  bloom = 1;
  exposure = 1;

  constructor(private renderer: THREE.WebGLRenderer, private q: QualitySpec) {
    this.quad.frustumCulled = false; this.scene.add(this.quad);
    this.bgMat = pass(`#define TAPS ${q.bokehTaps}\n${BOKEH_GLSL}
      uniform sampler2D tOut; uniform vec2 uRes; uniform float uBlur, uGain; varying vec2 vUv;
      void main(){ gl_FragColor = vec4(outsideDisc(tOut, vUv, uBlur, uRes) * uGain, 1.0); }`, { uGain: { value: 1 }, tOut: { value: null }, uRes: { value: new THREE.Vector2(1, 1) }, uBlur: { value: 3 } }, { depthTest: true, vertexShader: VERT.replace('0.0, 1.0); }', '1.0, 1.0); }') });
    this.background = new THREE.Mesh(tri, this.bgMat); this.background.frustumCulled = false; this.background.renderOrder = 1e6; /* last of the opaque things, at the far plane: only pixels nothing else covers pay for the blur */ this.background.raycast = () => {};

    this.aoMat = pass(/* glsl */ `
      uniform sampler2D tDepth; uniform mat4 uInv; uniform mat4 uProj; uniform vec2 uRes; varying vec2 vUv;
      vec3 vp(vec2 uv){ float d = texture2D(tDepth, uv).x; vec4 p = uInv * vec4(vec3(uv, d) * 2.0 - 1.0, 1.0); return p.xyz / p.w; }
      void main(){
        float d0 = texture2D(tDepth, vUv).x; if (d0 >= 0.99999) { gl_FragColor = vec4(1.0); return; }
        vec3 p = vp(vUv); vec2 e = 1.0 / uRes;
        vec3 px = vp(vUv + vec2(e.x, 0.0)) - p, nx = p - vp(vUv - vec2(e.x, 0.0)), py = vp(vUv + vec2(0.0, e.y)) - p, ny = p - vp(vUv - vec2(0.0, e.y));
        vec3 n = normalize(cross(abs(px.z) < abs(nx.z) ? px : nx, abs(py.z) < abs(ny.z) ? py : ny));
        float rnd = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2831853;
        float R = 0.26, occ = 0.0; float rs = clamp(R * uProj[1][1] * 0.5 / -p.z, 0.004, 0.16);
        for (int i = 0; i < 14; i++) {
          float f = (float(i) + 0.5) / 14.0, a = rnd + float(i) * 2.399963; vec2 o = vec2(cos(a) * uRes.y / uRes.x, sin(a)) * f * rs;
          vec3 v = vp(vUv + o) - p; float l = length(v);
          occ += max(0.0, dot(n, v / max(l, 1e-4)) - 0.09) * smoothstep(R * 1.6, R * 0.25, l);
        }
        gl_FragColor = vec4(vec3(pow(clamp(1.0 - occ / 14.0 * 1.9, 0.0, 1.0), 1.25)), 1.0);
      }`, { tDepth: { value: null }, uInv: { value: new THREE.Matrix4() }, uProj: { value: new THREE.Matrix4() }, uRes: { value: new THREE.Vector2() } });
    this.aoBlur = pass(/* glsl */ `
      uniform sampler2D tAO, tDepth; uniform vec2 uRes; uniform float uNear, uFar; varying vec2 vUv;
      float lin(vec2 uv){ float z = texture2D(tDepth, uv).x * 2.0 - 1.0; return 2.0 * uNear * uFar / (uFar + uNear - z * (uFar - uNear)); }
      void main(){ float z = lin(vUv), s = 0.0, w = 0.0;
        for (int x = -2; x < 2; x++) for (int y = -2; y < 2; y++) { vec2 uv = vUv + (vec2(x, y) + 0.5) / uRes; float k = exp(-abs(lin(uv) - z) * 24.0 / z) + 1e-4; s += texture2D(tAO, uv).r * k; w += k; }
        gl_FragColor = vec4(vec3(s / w), 1.0); }`, { tAO: { value: null }, tDepth: { value: null }, uRes: { value: new THREE.Vector2() }, uNear: { value: 0.02 }, uFar: { value: 60 } });
    this.downMat = pass(/* glsl */ `
      uniform sampler2D t; uniform vec2 e; uniform float uFirst; varying vec2 vUv;
      vec3 g(vec2 o){ vec3 c = max(texture2D(t, vUv + o * e).rgb, 0.0); if (uFirst > 0.5) { float l = max(c.r, max(c.g, c.b)); c *= smoothstep(0.55, 2.2, l); c = c / (1.0 + max(c.r, max(c.g, c.b)) * 0.045); } return c; }
      void main(){ vec3 c = g(vec2(0.0)) * 0.125;
        c += (g(vec2(-1., -1.)) + g(vec2(1., -1.)) + g(vec2(-1., 1.)) + g(vec2(1., 1.))) * 0.125;
        c += (g(vec2(-2., 0.)) + g(vec2(2., 0.)) + g(vec2(0., -2.)) + g(vec2(0., 2.))) * 0.0625;
        c += (g(vec2(-2., -2.)) + g(vec2(2., -2.)) + g(vec2(-2., 2.)) + g(vec2(2., 2.))) * 0.03125;
        gl_FragColor = vec4(c, 1.0); }`, { t: { value: null }, e: { value: new THREE.Vector2() }, uFirst: { value: 0 } });
    this.upMat = pass(/* glsl */ `
      uniform sampler2D t, tAdd; uniform vec2 e; uniform float k; varying vec2 vUv;
      void main(){ vec3 c = texture2D(t, vUv).rgb * 4.0;
        c += (texture2D(t, vUv + vec2(e.x, 0.)).rgb + texture2D(t, vUv - vec2(e.x, 0.)).rgb + texture2D(t, vUv + vec2(0., e.y)).rgb + texture2D(t, vUv - vec2(0., e.y)).rgb) * 2.0;
        c += texture2D(t, vUv + e).rgb + texture2D(t, vUv - e).rgb + texture2D(t, vUv + vec2(e.x, -e.y)).rgb + texture2D(t, vUv + vec2(-e.x, e.y)).rgb;
        gl_FragColor = vec4(c / 16.0 * k + texture2D(tAdd, vUv).rgb, 1.0); }`, { t: { value: null }, tAdd: { value: null }, e: { value: new THREE.Vector2() }, k: { value: 0.85 } });
    this.finalMat = pass(/* glsl */ `
      uniform sampler2D tCol, tAO, tBloom; uniform float uExp, uFade, uBloom, uAO, uTime; uniform vec2 uRes; varying vec2 vUv;
      float gr(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      vec3 rrt(vec3 v){ vec3 a = v * (v + 0.0245786) - 0.000090537; vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081; return a / b; }
      vec3 aces(vec3 c){
        const mat3 I = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777);
        const mat3 O = mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602);
        return clamp(O * rrt(I * (c / 0.6)), 0.0, 1.0); }
      void main(){
        vec4 s = texture2D(tCol, vUv); vec3 c = max(s.rgb, 0.0);
        if (uAO > 0.5) { float ao = texture2D(tAO, vUv).r; float lum = dot(c, vec3(0.3, 0.6, 0.1)); c *= mix(ao, 1.0, smoothstep(0.7, 3.0, lum)); }
        c += texture2D(tBloom, vUv).rgb * uBloom;
        vec2 q = (vUv - 0.5) * vec2(min(1.25, uRes.x / uRes.y * 0.75), 1.0); float vig = 1.0 - smoothstep(0.32, 1.0, length(q)) * 0.42;
        c = aces(c * uExp * mix(1.0, vig, s.a) * uFade);
        c = mix(vec3(1.055) * pow(c, vec3(0.41666)) - 0.055, c * 12.92, vec3(lessThanEqual(c, vec3(0.0031308))));
        float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
        c = mix(vec3(l), c, 1.06); c += (vec3(0.012, 0.003, -0.012) * smoothstep(0.35, 0.9, l) + vec3(-0.006, 0.000, 0.012) * (1.0 - smoothstep(0.0, 0.35, l))) * s.a;
        float g = gr(gl_FragCoord.xy + floor(fract(uTime) * 24.0) * 37.0) - 0.5; c += g * 0.017 * s.a;
        gl_FragColor = vec4(clamp(c, 0.0, 1.0), max(s.a, 1.0 - uFade));
      }`, { tCol: { value: null }, tAO: { value: null }, tBloom: { value: null }, uExp: { value: 1 }, uFade: { value: 1 }, uBloom: { value: 0.1 }, uAO: { value: 0 }, uTime: { value: 0 }, uRes: { value: new THREE.Vector2() } });
  }

  setSize(w: number, h: number) {
    w = Math.max(2, Math.floor(w)); h = Math.max(2, Math.floor(h));
    if (w === this.width && h === this.height && this.ext) return;
    this.width = w; this.height = h; this.disposeTargets();
    const hf = { type: THREE.HalfFloatType, format: THREE.RGBAFormat } as const;
    const ew = Math.floor(w * this.q.extScale), eh = Math.floor(h * this.q.extScale);
    this.ext = new THREE.WebGLRenderTarget(ew, eh, { ...hf, samples: this.q.msaa, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, resolveDepthBuffer: false });
    this.int = new THREE.WebGLRenderTarget(w, h, { ...hf, samples: this.q.msaa, ...(this.q.ao ? { depthTexture: new THREE.DepthTexture(w, h, THREE.UnsignedIntType) } : { resolveDepthBuffer: false }) });
    const aw = this.q.ao ? w >> 1 : 1, ah = this.q.ao ? h >> 1 : 1, a = () => new THREE.WebGLRenderTarget(aw, ah, { depthBuffer: false });
    this.aoRT = a(); this.aoRT2 = a();
    const first = this.q.lite ? 2 : 1; let bw = w >> first, bh = h >> first;
    for (let i = 0; i < (this.q.lite ? 5 : 6) && Math.min(bw, bh) > 4; i++) { const o = { ...hf, depthBuffer: false }; this.down.push(new THREE.WebGLRenderTarget(bw, bh, o)); this.up.push(new THREE.WebGLRenderTarget(bw, bh, o)); bw >>= 1; bh >>= 1; }
    this.bgMat.uniforms.tOut.value = this.ext.texture; this.bgMat.uniforms.uRes.value.set(ew, eh);
  }
  private blit(m: THREE.ShaderMaterial, rt: THREE.WebGLRenderTarget | null) { this.quad.material = m; this.renderer.setRenderTarget(rt); this.renderer.render(this.scene, this.cam); }

  render(exterior: THREE.Scene, interior: THREE.Scene, extCam: THREE.PerspectiveCamera, cam: THREE.PerspectiveCamera, time: number, keepExterior = false) {
    const r = this.renderer; r.autoClear = true;
    if (!keepExterior) { r.setRenderTarget(this.ext); r.render(exterior, extCam); }
    if (this.background.parent !== interior) interior.add(this.background);
    r.setRenderTarget(this.int); r.render(interior, cam);
    const f = this.finalMat.uniforms;
    if (this.q.ao) {
      const u = this.aoMat.uniforms; u.tDepth.value = this.int.depthTexture; u.uInv.value = cam.projectionMatrixInverse; u.uProj.value = cam.projectionMatrix; u.uRes.value.set(this.aoRT.width, this.aoRT.height);
      this.blit(this.aoMat, this.aoRT);
      const b = this.aoBlur.uniforms; b.tAO.value = this.aoRT.texture; b.tDepth.value = this.int.depthTexture; b.uRes.value.set(this.aoRT.width, this.aoRT.height); b.uNear.value = cam.near; b.uFar.value = cam.far;
      this.blit(this.aoBlur, this.aoRT2); f.tAO.value = this.aoRT2.texture;
    }
    f.uAO.value = this.q.ao ? 1 : 0;
    let src: THREE.WebGLRenderTarget = this.int; const d = this.downMat.uniforms;
    this.down.forEach((rt, i) => { d.t.value = src.texture; const wide = i === 0 && this.q.lite ? 2 : 1; d.e.value.set(wide / src.width, wide / src.height); d.uFirst.value = i === 0 ? 1 : 0; this.blit(this.downMat, rt); src = rt; });
    const u = this.upMat.uniforms;
    for (let i = this.down.length - 2; i >= 0; i--) { const s = i === this.down.length - 2 ? this.down[i + 1] : this.up[i + 1]; u.t.value = s.texture; u.tAdd.value = this.down[i].texture; u.e.value.set(1 / s.width, 1 / s.height); this.blit(this.upMat, this.up[i]); }
    f.tCol.value = this.int.texture; f.tBloom.value = this.up[0].texture; f.uExp.value = this.exposure; f.uFade.value = this.fade; f.uBloom.value = 0.085 * this.bloom; f.uTime.value = time; f.uRes.value.set(this.width, this.height);
    this.blit(this.finalMat, null);
  }
  private disposeTargets() {
    [this.ext, this.int, this.aoRT, this.aoRT2, ...this.down, ...this.up].forEach((t) => { t?.depthTexture?.dispose(); t?.dispose(); }); this.down = []; this.up = [];
  }
  dispose() { this.disposeTargets(); [this.bgMat, this.aoMat, this.aoBlur, this.downMat, this.upMat, this.finalMat].forEach((m) => m.dispose()); this.background.removeFromParent(); }
}
