import * as THREE from 'three';
import type { Assets } from '../Assets';
import { BOKEH_GLSL } from '../PostPipeline';

export interface GlassOptions { size?: [number, number]; mist?: number; dropScale?: number; reflect?: number; flowTilt?: number; frost?: number; wiper?: boolean; tint?: string }

/**
 * Window glass that shows the rendered exterior, defocused, through procedural water:
 * condensation beads, running drops that leave cleared trails, thin film in heavy rain,
 * frost at the edges, interior reflections, and analytically wiped arcs for a windscreen.
 */
export function createGlassMaterial(assets: Assets, taps: number, o: GlassOptions = {}) {
  const m = assets.own(new THREE.ShaderMaterial({
    side: THREE.DoubleSide, toneMapped: false, defines: { TAPS: Math.max(6, Math.round(taps * 0.75)), ...(o.wiper ? { WIPER: 1 } : {}), ...(assets.lite ? { LITE: 1 } : {}) },
    uniforms: {
      tOut: { value: null }, uRes: { value: new THREE.Vector2(1, 1) }, tRefl: { value: null }, uTime: { value: 0 }, uFlow: { value: 0 }, uRain: { value: 0 }, uBlur: { value: 3 }, uMist: { value: o.mist ?? 0.35 }, uScale: { value: o.dropScale ?? 1 },
      uReflect: { value: o.reflect ?? 1 }, uSize: { value: new THREE.Vector2(...(o.size ?? [1.4, 0.8])) }, uFrost: { value: o.frost ?? 0 }, uTilt: { value: o.flowTilt ?? 0 }, uTint: { value: new THREE.Color(o.tint ?? '#ffffff') },
      uWipe: { value: [new THREE.Vector4(), new THREE.Vector4()] }, uWipePhase: { value: 0 }, uWipeOn: { value: 0 }, tNoise: { value: null },
    },
    vertexShader: `varying vec2 vUv; varying vec3 vN, vW; varying vec4 vC;
      void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; vC = gl_Position; }`,
    fragmentShader: /* glsl */ `
      ${BOKEH_GLSL}
      uniform sampler2D tOut, tNoise; uniform samplerCube tRefl; uniform vec2 uRes, uSize; uniform float uTime, uFlow, uRain, uBlur, uMist, uScale, uReflect, uFrost, uTilt, uWipePhase, uWipeOn; uniform vec4 uWipe[2]; uniform vec3 uTint;
      varying vec2 vUv; varying vec3 vN, vW; varying vec4 vC;
      vec3 h32(vec2 p){ vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yxz + 33.33); return fract((q.xxy + q.yzz) * q.zyx); }
      // xy = lens normal, z = coverage
      vec3 beads(vec2 uv, float s, float amt, float seed){
        vec2 p = uv / s; vec3 acc = vec3(0.0); vec2 id = floor(p); vec2 f = fract(p) - 0.5; vec3 h = h32(id + seed);
        float life = fract(h.z * 11.0 + uTime * (0.018 + 0.03 * h.x)); float r = (0.10 + 0.30 * h.z * h.z) * smoothstep(0.0, 0.16, life) * smoothstep(1.0, 0.86, life) * step(h.y, amt);
        vec2 d = f - (h.xy - 0.5) * 0.46; float a = atan(d.y, d.x); float l = length(d * vec2(1.0, 0.86)) * (1.0 + 0.14 * sin(a * 2.0 + h.x * 20.0) + 0.07 * sin(a * 5.0 + h.z * 40.0));
        float k = smoothstep(r, r * 0.72, l); if (r > 0.01) acc = vec3(d / r * k, k); return acc;
      }
      // running drop per tall cell + the trail it leaves; w = trail (cleared mist)
      vec4 runs(vec2 uv, float s, float amt, float seed){
        vec2 cs = vec2(s, s * 6.0); float col = floor(uv.x / cs.x); vec3 hc = h32(vec2(col, seed)); float v = 0.35 + 0.9 * hc.y;
        float yy = uv.y / cs.y + uFlow * v * 0.22 + hc.x * 7.0; float row = floor(yy); vec3 h = h32(vec2(col + seed * 3.1, row)); vec2 f = vec2(fract(uv.x / cs.x) - 0.5, fract(yy));
        float on = step(h.x, amt); float t = fract(uFlow * v * 0.35 + h.z); float slip = t * 0.55 + 0.45 * smoothstep(0.15, 0.95, t + 0.10 * sin(t * 18.0));
        float cy = 0.92 - 0.0 * slip; cy = 0.18 + 0.64 * (0.5 + 0.5 * sin(t * 6.2831 + sin(t * 6.2831) * 0.5));
        float wig = (h.y - 0.5) * 0.5 + 0.10 * sin(uv.y / s * 1.7 + h.z * 30.0) + 0.05 * sin(uv.y / s * 4.1);
        vec2 d = vec2(f.x - wig, (f.y - cy) * 6.0); float r = 0.13 + 0.12 * h.z; float l = length(d * vec2(1.0, d.y > 0.0 ? 0.62 : 1.0)); float k = smoothstep(r, r * 0.66, l) * on;
        float above = smoothstep(cy, cy + 0.03, f.y); float tr = smoothstep(r * 0.86, r * 0.35, abs(f.x - wig)) * above * smoothstep(1.0, 0.55, f.y) * on;
        vec2 bp = vec2((f.x - wig) * 1.0, (fract(f.y * 13.0 + h.y) - 0.5) * 0.46); float br = r * 0.34 * (0.4 + h32(vec2(floor(f.y * 13.0), col)).x); float b = smoothstep(br, br * 0.6, length(bp)) * tr;
        return vec4(d / r * k + bp / max(br, 0.01) * b, max(k, b), tr);
      }
      void main(){
        vec2 suv = vC.xy / vC.w * 0.5 + 0.5; vec3 V = normalize(cameraPosition - vW); vec3 N = normalize(vN); if (dot(N, V) < 0.0) N = -N;
        vec2 uv = vUv; uv.x += uv.y * uTilt; float amt = clamp(uRain, 0.0, 1.0); float dry = 0.0, mistK = 1.0;
        #ifdef WIPER
          // blade sweeps 0..1..0; time since it last passed this angle decides how wet the glass is again
          for (int i = 0; i < 2; i++) {
            vec2 q = vUv - uWipe[i].xy; float rr = length(q); float ang = atan(q.y, -q.x) / 1.85; float inA = smoothstep(uWipe[i].z, uWipe[i].z + 0.012, rr) * smoothstep(uWipe[i].w, uWipe[i].w - 0.012, rr) * smoothstep(-0.01, 0.01, ang) * smoothstep(1.02, 1.0, ang);
            float ph = uWipePhase; float since = ph < 0.5 ? (ph * 2.0 > ang ? ph - ang * 0.5 : ph + ang * 0.5) : ((2.0 - ph * 2.0) < ang ? ph - (1.0 - ang * 0.5) : ph - ang * 0.5);
            dry = max(dry, inA * uWipeOn * (1.0 - smoothstep(0.0, 0.95, since)));
          }
        #endif
        float wet = amt * (1.0 - dry * 0.93); vec3 n = vec3(0.0); float trail = 0.0;
        if (amt > 0.003) {
          vec3 a = beads(uv, 0.0115 * uScale, wet * 1.05, 1.0), b = beads(uv + 0.37, 0.022 * uScale, wet * 0.85, 7.0);
          vec4 r1 = runs(uv, 0.030 * uScale, wet * 0.85, 3.0);
          #ifdef LITE
            vec3 c = vec3(0.0); vec4 r2 = vec4(0.0); // the finest beads are about a pixel wide on a phone
          #else
            vec3 c = beads(uv + 0.71, 0.0052 * uScale, wet * 0.9, 13.0); vec4 r2 = runs(uv + 0.13, 0.019 * uScale, wet * 0.7, 9.0);
          #endif
          trail = clamp(r1.w + r2.w * 0.8, 0.0, 1.0); n = c * (1.0 - trail) * 0.8; n = mix(n, a, a.z * (1.0 - trail)); n = mix(n, b, b.z * (1.0 - trail)); n = mix(n, r2.xyz, r2.z); n = mix(n, r1.xyz, r1.z);
        }
        float film = smoothstep(0.55, 1.2, uRain) * (1.0 - dry); vec2 fl = (texture2D(tNoise, uv * vec2(1.3, 0.5) + vec2(0.0, uFlow * 0.05)).rg - 0.5) * film * 0.035;
        vec2 e = uSize * 0.5 - abs(vUv - vec2(0.0, uSize.y * 0.5)); float edge = min(e.x, e.y); float nz = texture2D(tNoise, vUv * 1.4).r * 0.6 + texture2D(tNoise, vUv * 5.0).b * 0.4;
        float mist = uMist * (0.45 + 0.55 * smoothstep(0.30, 0.0, edge + (nz - 0.5) * 0.12)) * (1.0 - trail * 0.9) * mix(1.0, 0.25, dry);
        float frost = uFrost * smoothstep(0.26, 0.0, edge + (nz - 0.5) * 0.24);
        float k = n.z; vec2 asp = vec2(uRes.y / uRes.x, 1.0); vec3 bg = outsideDisc(tOut, clamp(suv + fl, 0.002, 0.998), uBlur + mist * 26.0 + frost * 40.0, uRes);
        vec3 col = mix(bg, bg * 0.92 + vec3(dot(bg, vec3(0.33))) * 0.10, mist);
        float rim = clamp(length(n.xy), 0.0, 1.0); vec2 lens = -n.xy * (0.055 + 0.16 * rim * rim) * asp;
        vec3 dr = min(textureLod(tOut, clamp(suv + lens, 0.003, 0.997), 2.0).rgb, vec3(14.0)); dr *= 1.12 - 0.72 * smoothstep(0.62, 1.0, rim) * smoothstep(-0.9, 0.5, n.y); dr += pow(max(0.0, dot(normalize(vec3(n.xy, 0.55)), normalize(vec3(-0.35, 0.72, 0.5)))), 26.0) * (dot(bg, vec3(0.33)) * 1.6 + 0.015);
        col = mix(col, dr, k * 0.96); col = mix(col, (bg + 0.03) * 1.15 + vec3(0.02, 0.025, 0.035), frost * 0.75);
        vec3 RN = normalize(N + vec3(n.xy, 0.0) * 0.25 * k); float fr = 0.035 + 0.75 * pow(1.0 - max(dot(V, N), 0.0), 5.0);
        vec3 R = reflect(-V, RN); col = col * (1.0 - fr * uReflect * 0.8) * uTint + textureLod(tRefl, R, 1.6).rgb * fr * uReflect;
        gl_FragColor = vec4(max(col, 0.0), 1.0);
      }`,
  }));
  assets.bind('noise.png', false, (t) => { m.uniforms.tNoise.value = t; });
  return m;
}
