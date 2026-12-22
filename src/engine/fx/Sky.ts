import * as THREE from 'three';
import type { Atmosphere } from '../Atmosphere';
import type { Assets } from '../Assets';

/** Gradient sky with sun/moon, drifting clouds, stars and lightning glow. */
export class Sky {
  mesh: THREE.Mesh; mat: THREE.ShaderMaterial;
  constructor(assets: Assets) {
    this.mat = assets.own(new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false,
      uniforms: { zenith: { value: new THREE.Color() }, horizon: { value: new THREE.Color() }, cloudCol: { value: new THREE.Color() }, sunCol: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3(0, 1, 0) }, uCloud: { value: 0 }, uStars: { value: 0 }, uDay: { value: 0 }, uGlow: { value: 0 }, uSun: { value: 1 }, uTime: { value: 0 }, uFlash: { value: 0 }, uFlashDir: { value: new THREE.Vector3() }, uCity: { value: 0 }, uHaze: { value: 0 }, tNoise: { value: null } },
      vertexShader: `varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position * 500.0, 1.0); gl_Position = p.xyww; }`,
      fragmentShader: /* glsl */ `
        uniform vec3 zenith, horizon, cloudCol, sunCol, sunDir, uFlashDir; uniform float uCloud, uStars, uDay, uGlow, uSun, uTime, uFlash, uCity, uHaze; uniform sampler2D tNoise; varying vec3 vD;
        float h3(vec3 p){ p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
        void main(){
          vec3 d = normalize(vD); float y = max(d.y, 0.0); float g = pow(1.0 - y, 3.4);
          vec3 c = mix(zenith, horizon, g); float sd = max(dot(d, sunDir), 0.0);
          c += sunCol * (pow(sd, 6.0) * 0.16 + pow(sd, 48.0) * 0.5) * uGlow;
          float night = 1.0 - smoothstep(0.02, 0.3, uDay);
          vec3 cell = floor(d * 170.0); float st = h3(cell); vec3 q = fract(d * 170.0) - 0.5;
          c += vec3(0.8, 0.88, 1.0) * step(0.9965, st) * smoothstep(0.32, 0.0, length(q)) * uStars * (0.6 + 0.4 * sin(uTime * 1.7 + st * 900.0)) * smoothstep(0.02, 0.2, d.y) * 1.6;
          vec2 uv = d.xz / (y + 0.22) * 0.085; float t = uTime * 0.0012;
          float n = texture2D(tNoise, uv + t).g * 0.6 + texture2D(tNoise, uv * 2.7 - t * 1.6).r * 0.28 + texture2D(tNoise, uv * 6.0 + t * 2.0).r * 0.12;
          float dens = smoothstep(0.86 - uCloud * 0.72, 1.06 - uCloud * 0.42, n) * smoothstep(-0.02, 0.10, d.y);
          float disc = mix(smoothstep(0.99945, 0.9996, sd) * 14.0, smoothstep(0.99972, 0.99982, sd) * 3.0, night);
          c += mix(sunCol, vec3(0.9, 0.95, 1.0), night) * disc * uSun * (1.0 - dens * 0.96);
          float lit = 0.62 + 0.55 * (n - 0.45) + pow(sd, 5.0) * uGlow * 1.7;
          vec3 cc = mix(cloudCol, sunCol * 0.9, pow(sd, 4.0) * uGlow * 0.65) * lit; c = mix(c, cc, dens * (0.45 + 0.5 * uCloud));
          c += vec3(0.32, 0.19, 0.10) * uCity * night * pow(1.0 - y, 9.0) * (0.35 + uHaze);
          c += vec3(0.62, 0.72, 1.0) * uFlash * (0.35 + 1.5 * pow(max(dot(d, uFlashDir), 0.0), 5.0) * (0.4 + n));
          gl_FragColor = vec4(max(c, 0.0), 1.0);
        }`,
    }));
    assets.bind('noise.png', false, (t) => { this.mat.uniforms.tNoise.value = t; });
    this.mesh = new THREE.Mesh(assets.own(new THREE.SphereGeometry(1, 48, 24)), this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = -1000; this.mesh.raycast = () => {};
  }
  update(a: Atmosphere, t: number, cam: THREE.Vector3) {
    const u = this.mat.uniforms, v = a.v; this.mesh.position.copy(cam);
    u.zenith.value.copy(v.zenith); u.horizon.value.copy(v.horizon); u.cloudCol.value.copy(v.cloudColor); u.sunCol.value.copy(v.sunColor); u.sunDir.value.copy(v.sunDir);
    u.uCloud.value = v.cloud; u.uStars.value = Math.max(0, v.stars); u.uDay.value = v.day; u.uGlow.value = v.glow; u.uSun.value = Math.min(1, v.sunIntensity * 2.2); u.uTime.value = t; u.uFlash.value = a.flash; u.uFlashDir.value.copy(a.flashDir); u.uCity.value = v.city; u.uHaze.value = v.cloud * 0.6;
  }
}
