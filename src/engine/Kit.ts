import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { Assets, MatDef } from './Assets';

export type V3 = [number, number, number];
/** World-scale box projection so every texture keeps a real-life density. */
export function boxUV(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const geo = g.index ? g.toNonIndexed() : g; const p = geo.attributes.position as THREE.BufferAttribute; const uv = new Float32Array(p.count * 2);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2);
    const n = b.clone().sub(a).cross(c.clone().sub(a)); const x = Math.abs(n.x), y = Math.abs(n.y), z = Math.abs(n.z);
    [a, b, c].forEach((v, k) => { const [u, w] = x >= y && x >= z ? [v.z, v.y] : y >= z ? [v.x, v.z] : [v.x, v.y]; uv[(i + k) * 2] = u; uv[(i + k) * 2 + 1] = w; });
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return geo;
}

/** Tiny modelling kit bound to one scene + asset owner. */
export class Kit {
  constructor(public assets: Assets, public scene: THREE.Object3D) {}
  mesh(g: THREE.BufferGeometry, m: string | THREE.Material, pos: V3 = [0, 0, 0], rot: V3 = [0, 0, 0], parent: THREE.Object3D = this.scene) {
    this.assets.own(g); const o = new THREE.Mesh(g, typeof m === 'string' ? this.assets.mat(m) : m); if (typeof m !== 'string') this.assets.own(m);
    o.position.set(...pos); o.rotation.set(...rot); const solid = !(o.material as THREE.Material).transparent; o.castShadow = solid; o.receiveShadow = true; parent.add(o); return o;
  }
  box(size: V3, m: string | THREE.Material, pos: V3, rot: V3 = [0, 0, 0], r = 0.008, parent?: THREE.Object3D, turnGrain = false) {
    const g = r > 0 ? new RoundedBoxGeometry(size[0], size[1], size[2], this.assets.lite ? 1 : 3, Math.min(r, Math.min(...size) * 0.49)) : new THREE.BoxGeometry(...size);
    const u = boxUV(g); if (turnGrain) { const uv = u.attributes.uv as THREE.BufferAttribute; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i), uv.getX(i)); }
    return this.mesh(u, m, pos, rot, parent);
  }
  cyl(r0: number, r1: number, h: number, m: string | THREE.Material, pos: V3, rot: V3 = [0, 0, 0], seg = 28, parent?: THREE.Object3D) { return this.mesh(new THREE.CylinderGeometry(r0, r1, h, seg), m, pos, rot, parent); }
  lathe(pts: [number, number][], m: string | THREE.Material, pos: V3, rot: V3 = [0, 0, 0], seg = 40, parent?: THREE.Object3D) { return this.mesh(new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(...p)), seg), m, pos, rot, parent); }
  tube(pts: V3[], r: number, m: string | THREE.Material, seg = 48, parent?: THREE.Object3D, closed = false) { return this.mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), closed), seg, r, 10, closed), m, [0, 0, 0], [0, 0, 0], parent); }
  plane(w: number, h: number, m: string | THREE.Material, pos: V3, rot: V3 = [0, 0, 0], sx = 1, sy = 1, parent?: THREE.Object3D) {
    const g = new THREE.PlaneGeometry(w, h, sx, sy); const uv = g.attributes.uv as THREE.BufferAttribute; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w, uv.getY(i) * h); return this.mesh(g, m, pos, rot, parent);
  }
  /** Flat plate with rectangular holes, extruded: walls with real window reveals. */
  wall(w: number, h: number, t: number, holes: { x: number; y: number; w: number; h: number }[], m: string | THREE.Material, pos: V3, rot: V3 = [0, 0, 0], over?: Partial<MatDef>) {
    const s = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(w / 2, h), new THREE.Vector2(-w / 2, h)]);
    for (const o of holes) s.holes.push(new THREE.Path([new THREE.Vector2(o.x - o.w / 2, o.y), new THREE.Vector2(o.x - o.w / 2, o.y + o.h), new THREE.Vector2(o.x + o.w / 2, o.y + o.h), new THREE.Vector2(o.x + o.w / 2, o.y)]));
    const g = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false }); g.translate(0, 0, -t / 2); return this.mesh(boxUV(g), over && typeof m === 'string' ? this.assets.mat(m, false, over) : m, pos, rot);
  }
  async model(name: string, pos: V3 = [0, 0, 0], rot: V3 = [0, 0, 0], scale = 1, swap?: Record<string, string>, parent: THREE.Object3D = this.scene) {
    const g = await this.assets.model(name, swap); g.position.set(...pos); g.rotation.set(...rot); g.scale.setScalar(scale); parent.add(g); return g;
  }
  /** Row of books with varied sizes and printed spines. */
  books(x0: number, x1: number, y: number, z: number, depth: number, seed: number, parent: THREE.Object3D = this.scene, ry = 0) {
    const r = rand(seed); const holder = new THREE.Group(); holder.rotation.y = ry; parent.add(holder); let x = x0; const pal = ['#7a2f22', '#27424f', '#c9a227', '#3c4a34', '#d8cdb8', '#8a5a34', '#4b3252', '#b5533c', '#20303f', '#a99b84'];
    while (x < x1 - 0.05) {
      if (r() < 0.07) { x += 0.05 + r() * 0.05; continue; }
      const w = 0.018 + r() * 0.03, h = 0.17 + r() * 0.1, d = depth * (0.72 + r() * 0.22); const lean = r() < 0.08 ? 0.16 : 0; const key = pal[Math.floor(r() * pal.length)];
      const b = this.box([w, h, d], this.assets.mat('linen_cream', false, { color: key, rough: 0.9 }), [x + w / 2 + lean * h * 0.5, y + h / 2, z], [0, 0, -lean], 0.003, holder);
      if (r() < 0.7) this.box([w * 1.01, 0.006 + r() * 0.02, d * 1.003], this.assets.mat('brass', false, { rough: 0.45 }), [0, h * (0.22 + r() * 0.1), 0], [0, 0, 0], 0, b);
      x += w + 0.002 + lean * h;
    }
    return holder;
  }
}
export function rand(seed: number) { let s = seed * 7919 + 13; return () => { s = (s * 16807) % 2147483647; return (s & 0xfffffff) / 0x10000000; }; }

/** Canvas helper for signage, dials and small printed surfaces. */
export function canvasTexture(assets: Assets, w: number, h: number, draw: (c: CanvasRenderingContext2D, w: number, h: number) => void) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d')!; draw(g, w, h);
  const t = assets.own(new THREE.CanvasTexture(c)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
/** Soft round sprite texture shared by glows. */
export function glowTexture(assets: Assets) {
  return canvasTexture(assets, 128, 128, (g) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.18, 'rgba(255,255,255,.55)'); r.addColorStop(0.45, 'rgba(255,255,255,.14)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });
}
