import * as THREE from 'three';
import { Environment, damp } from '../Environment';
import { rand, type V3 } from '../Kit';
import { mergeStatic } from '../merge';
import { Buildings, LightPoints, createSign, type BuildingSpec } from '../fx/City';
import { createCurtain } from '../fx/Nature';
import { createSteam } from '../fx/Fire';
import { keys, pointLight, shadeLamp, windowFrame, type Lit } from '../Props';

const X0 = -1.08, X1 = 1.1, ZF = -1.18, ZB = 1.18, HT = 2.25;
/** The landscape repeats every LOOP metres and slides past as one group. */
const LOOP = 640, MAST = 40;
const WARM = new THREE.Color('#ffb56b'), COOL = new THREE.Color('#bcd4ff'), RED = new THREE.Color('#ff3b2a');

/** A private compartment. The carriage stands still; the world outside is a looping strip that moves. */
export class NightTrain extends Environment {
  readonly id = 'train' as const; exposure = { day: 0.9, night: 1.7 }; dof = 1.4; interiorEnv = 1.4; outsideGain = 1.35;
  private world = new THREE.Group(); private dist = 0; private speed = 22; private speedT = 22;
  private lamps: Lit[] = []; private lampT = 0.9; private lampK = 0; private read!: THREE.SpotLight; private readT = 0; private readK = 0; private fill!: THREE.PointLight;
  private curtains: ReturnType<typeof createCurtain>[] = []; private curtT = 0.85; private sweep!: THREE.SpotLight; private door!: THREE.Group; private doorT = 0; private doorK = 0;
  private blocks: Buildings[] = []; private lights!: LightPoints; private traffic!: LightPoints; private mastLamp!: THREE.MeshStandardMaterial; private signs: THREE.Mesh[] = []; private steam!: THREE.Mesh;

  async build() {
    this.seat = { pos: new THREE.Vector3(0.24, 1.2, 0.62), yaw: 0.84, pitch: -0.15, minPitch: -1.05, maxPitch: 0.8 }; this.probe = new THREE.Vector3(0, 1.3, 0); this.exteriorEnv = 0.6;
    await Promise.all([this.compartment(), this.landscape()]); const a = this.ctx.audio;
    this.controls = [
      { id: 'lamp', label: 'Table lamp', icon: 'Lamp', group: 'Lighting', kind: 'range', min: 0, max: 1.4, value: 0.9, apply: (v, u) => { if (u && (v === 0) !== (this.lampT === 0)) a.sfx('switch', -0.4); this.lampT = v; } },
      { id: 'reading', label: 'Reading light', icon: 'LampDesk', group: 'Lighting', kind: 'toggle', value: false, apply: (v, u) => { this.readT = v ? 1 : 0; u && a.sfx('switch', 0.3); } },
      { id: 'curtains', label: 'Curtains open', icon: 'Blinds', group: 'Objects', kind: 'range', min: 0, max: 1, value: 0.85, apply: (v, u) => { if (u && Math.abs(v - this.curtT) > 0.1) a.sfx('curtain', -0.6); this.curtT = v; } },
      { id: 'door', label: 'Corridor door', icon: 'DoorOpen', group: 'Objects', kind: 'toggle', value: false, apply: (v, u) => { this.doorT = v ? 1 : 0; u && a.sfx('window', 0.8); } },
      { id: 'speed', label: 'Train speed', icon: 'TrainFront', group: 'Objects', kind: 'choice', value: 22, options: [{ value: 11, label: 'Slow' }, { value: 22, label: 'Cruise' }, { value: 36, label: 'Express' }], apply: (v, u) => { this.speedT = v; u && this.ctx.toast(v > 30 ? 'The train picks up speed' : v < 15 ? 'The train eases off' : 'Back to cruising speed'); } },
      { id: 'rain', label: 'Rain intensity', icon: 'CloudRain', group: 'Weather', kind: 'range', min: 0.2, max: 1.8, value: 1, apply: (v) => { this.ctx.atmosphere.rainScale = v; } },
    ];
    this.hot('lamp', () => (this.lampT ? 'Dim or turn off the lamp' : 'Turn on the lamp'), [-0.9, 0.95, -0.34], [0.2, 0.36, 0.2], { control: 'lamp' }); this.hot('reading', () => (this.readT ? 'Turn off reading light' : 'Turn on reading light'), [0.62, 1.62, ZF + 0.12], [0.18, 0.2, 0.2], { control: 'reading' });
    this.hot('curtain', 'Move the curtains', [X0 + 0.1, 1.35, -0.86], [0.2, 1.1, 0.24], { control: 'curtains' }); this.hot('curtain2', 'Move the curtains', [X0 + 0.1, 1.35, 0.74], [0.2, 1.1, 0.24], { control: 'curtains' });
    this.hot('door', () => (this.doorT ? 'Close the door' : 'Open the door'), [X1, 1.0, 0], [0.1, 1.9, 0.75], { control: 'door' }); this.hot('cup', 'Sip your tea', [-0.95, 0.8, 0.2], [0.13, 0.14, 0.13], { action: () => { a.sfx('clink', -0.3); this.ctx.toast('The cup hums with the rails'); } }); this.hot('book', 'Turn a page', [0.45, 0.55, -0.72], [0.3, 0.1, 0.26], { action: () => { a.sfx('page', 0.3); this.ctx.toast('One more chapter'); } });
    a.setScene({ train: new THREE.Vector3(0, 0, 0.2), rain: new THREE.Vector3(-1.3, 1.6, 0), wind: new THREE.Vector3(-1.4, 1.6, -0.8), city: new THREE.Vector3(-3, 1, 0), lofi: new THREE.Vector3(-0.6, 0.9, -0.1) }, 0.7, 0.1);
  }

  private async compartment() {
    const k = this.kit, A = this.assets, q = this.ctx.quality, wal = A.mat('wood_walnut', false, { color: '#ffffff', tint: [1.5, 1.5, 1.45] }), D = ZB - ZF, W = X1 - X0, cx = (X0 + X1) / 2;
    k.box([W, 0.05, D], 'carpet', [cx, -0.025, 0], [0, 0, 0], 0); k.box([W, 0.04, D], 'headliner', [cx, HT, 0], [0, 0, 0], 0);
    // curved ceiling coves
    for (const s of [-1, 1]) { const pts: THREE.Vector2[] = []; for (let i = 0; i <= 8; i++) { const a = (i / 8) * Math.PI * 0.5; pts.push(new THREE.Vector2(Math.cos(a) * 0.3, Math.sin(a) * 0.3)); } const sh = new THREE.Shape([...pts, new THREE.Vector2(0.32, 0.32)]); const g = new THREE.ExtrudeGeometry(sh, { depth: D, bevelEnabled: false }); g.translate(0, 0, -D / 2); const m = k.mesh(g, 'headliner', [s < 0 ? X0 + 0.3 : X1 - 0.3, HT - 0.32, 0]); if (s < 0) m.rotation.y = Math.PI; }
    // bulkheads behind both benches: raised walnut panels, brass line, linen above
    for (const [z, s] of [[ZF, 1], [ZB, -1]] as const) {
      k.box([W, HT, 0.05], wal, [cx, HT / 2, z - s * 0.025], [0, 0, 0], 0); for (const x of [-0.53, 0.55]) { k.box([0.98, 0.52, 0.018], wal, [x, 1.54, z + s * 0.008], [0, 0, 0], 0.008, undefined, true); k.box([0.86, 0.4, 0.012], wal, [x, 1.54, z + s * 0.02], [0, 0, 0], 0.006); } k.box([W, 0.012, 0.012], 'brass', [cx, 1.235, z + s * 0.012], [0, 0, 0], 0.003); k.box([W, 0.012, 0.012], 'brass', [cx, 1.845, z + s * 0.012], [0, 0, 0], 0.003);
      // luggage rack
      for (let i = 0; i < 5; i++) k.cyl(0.006, 0.006, W, 'brass', [cx, 1.9, z + s * (0.05 + i * 0.075)], [0, 0, Math.PI / 2], 8); k.cyl(0.011, 0.011, W, 'brass', [cx, 1.93, z + s * 0.37], [0, 0, Math.PI / 2], 10); for (const x of [X0 + 0.1, cx, X1 - 0.1]) k.tube([[x, 1.93, z + s * 0.37], [x, 1.88, z + s * 0.2], [x, 1.8, z + s * 0.02]], 0.007, 'brass', 10);
    }
    // window wall
    k.wall(D, HT, 0.07, [{ x: 0.04, y: 0.84, w: 1.62, h: 0.98 }], wal, [X0 - 0.035, 0, 0], [0, Math.PI / 2, 0]); const wf = new THREE.Group(); wf.position.set(X0 - 0.03, 0.84, -0.04); wf.rotation.y = Math.PI / 2; this.interior.add(wf);
    const gl = this.glass({ size: [1.62, 0.98], mist: 0.05, reflect: 1.0, dropScale: 0.95, flowTilt: 1.1 }); this.hideInProbe.push(windowFrame(k, wf, 1.62, 0.98, 1, 1, 'brass', gl, 0.035)); k.box([0.07, 0.03, 1.8], wal, [X0 + 0.03, 0.8, -0.04], [0, 0, 0], 0.008); k.cyl(0.009, 0.009, 2.1, 'brass', [X0 + 0.07, 1.9, 0], [Math.PI / 2, 0, 0], 10); k.box([0.05, 0.16, D], wal, [X0 + 0.02, 0.1, 0], [0, 0, 0], 0.01);
    const cm = A.mat('curtain', false, { color: '#8a4a3a', translucent: 0.3 }); for (const s of [1, -1] as const) { const c = createCurtain(A, 0.96, 1.08, this.wind, s, cm, 6); c.mesh.position.set(X0 + 0.075, 1.895, s > 0 ? 0.88 : 0.0); c.mesh.rotation.y = Math.PI / 2; this.interior.add(c.mesh); this.curtains.push(c); }
    // corridor side with a sliding glazed door
    for (const [z, w] of [[-0.8, 0.76], [0.8, 0.76]] as const) k.box([0.05, HT, w], wal, [X1 + 0.025, HT / 2, z], [0, 0, 0], 0); k.box([0.05, 0.28, 0.9], wal, [X1 + 0.025, HT - 0.14, 0], [0, 0, 0], 0); const d = (this.door = this.dyn(new THREE.Group())); d.position.set(X1 + 0.01, 0, 0); this.interior.add(d);
    for (const z of [-0.36, 0.36]) k.box([0.035, 1.97, 0.09], wal, [0, 0.985, z], [0, 0, 0], 0.006, d); for (const [y, h] of [[0.35, 0.7], [1.92, 0.1]] as const) k.box([0.034, h, 0.66], wal, [0, y, 0], [0, 0, 0], 0.006, d); k.box([0.008, 1.18, 0.64], A.mat('glass', false, { color: '#ffd9a8', transparent: 0.16, rough: 0.5 }), [0, 1.28, 0], [0, 0, 0], 0, d); k.box([0.02, 0.22, 0.02], 'brass', [-0.035, 1.05, 0.31], [0, 0, 0], 0.006, d);
    k.box([0.05, HT, 2.4], A.mat('plaster_warm', false, { color: '#c89a68' }), [X1 + 0.85, HT / 2, 0], [0, 0, 0], 0); const cor = pointLight(k, '#ffb870', [X1 + 0.45, 1.9, 0], 0.5, 2.6); void cor;
    // furniture
    await Promise.all([
      k.model('bench', [0.1, 0, 0.78], [0, 0, 0], 1), k.model('bench', [0.1, 0, -0.78], [0, Math.PI, 0], 1), k.model('blanket', [0.72, 0.5, -0.66], [0, 0.7, 0], 0.36, { knit_rust: 'knit_cream' }), k.model('pillow', [-0.5, 0.68, -0.86], [1.2, 0.3, 0], 0.74, { pillow: 'pillow2' }), k.model('backpack', [0.62, 1.94, ZF + 0.24], [0, 0.2, 0], 0.62), k.model('mug', [-0.95, 0.762, 0.2], [0, 1.4, 0], 0.92),
    ]);
    // folding table under the window
    const table = k.box([0.62, 0.028, 0.72], 'wood_walnut', [X0 + 0.32, 0.745, -0.06], [0, 0, 0], 0.012); table.receiveShadow = true; k.box([0.635, 0.012, 0.735], 'brass', [X0 + 0.32, 0.737, -0.06], [0, 0, 0], 0.005); k.cyl(0.02, 0.03, 0.72, 'brass', [X0 + 0.36, 0.37, -0.06]); k.cyl(0.13, 0.14, 0.02, 'brass', [X0 + 0.36, 0.012, -0.06]);
    // tablet on its folio, with a slim keyboard
    const g = new THREE.Group(); g.position.set(-0.68, 0.76, -0.04); g.rotation.y = 0.84; this.interior.add(g); const w = 0.33, h = (w * 9) / 16, tilt = 0.17; const lid = new THREE.Group(); lid.position.set(0, 0.012, -0.06); lid.rotation.x = -tilt; g.add(lid); k.box([w + 0.022, h + 0.026, 0.008], 'metal_satin', [0, h / 2 + 0.012, -0.005], [0, 0, 0], 0.004, lid); k.box([w + 0.016, h + 0.02, 0.002], 'plastic_gloss', [0, h / 2 + 0.012, 0], [0, 0, 0], 0.0009, lid); k.box([w * 0.72, h * 0.62, 0.004], 'leather_cognac', [0, h * 0.28, -0.05], [0.55, 0, 0], 0.002, lid); k.box([w + 0.02, 0.008, 0.13], 'leather_cognac', [0, 0.003, 0.02], [0, 0, 0], 0.004, g); keys(k, g, [0, 0.0085, 0.02], w * 0.94, 0.09, 13, 5);
    g.updateMatrixWorld(true); const c = lid.localToWorld(new THREE.Vector3(0, h / 2 + 0.012, 0.0022)); this.addScreen(c.toArray() as V3, [-tilt, 0.84, 0], w, { glow: 0.4, distance: 2.4 });
    this.steam = createSteam(A, 0.07, 0.2); this.steam.position.set(-0.95, 0.84, 0.2); this.interior.add(this.steam); const bk = new THREE.Group(); bk.position.set(0.45, 0.5, -0.72); bk.rotation.y = 0.4; this.interior.add(bk); k.box([0.13, 0.02, 0.19], A.mat('linen_cream', false, { color: '#27424f' }), [0, 0.01, 0], [0, 0, 0], 0.004, bk); k.box([0.122, 0.014, 0.182], A.mat('linen_cream'), [0.002, 0.011, 0], [0, 0, 0], 0.002, bk);
    // light
    this.lamps = [shadeLamp(k, [-0.9, 0.76, -0.34], { h: 0.32, r: 0.085, k: 0.85, base: 'brass', shadow: q.detail > 1 ? 512 : 0 })]; this.fill = pointLight(k, '#ffcb98', [0.25, 1.95, 0.1], 1.7, 4, 0, 1.3);
    k.cyl(0.02, 0.028, 0.03, 'brass', [0.62, 1.62, ZF + 0.03], [Math.PI / 2, 0, 0], 18); k.tube([[0.62, 1.62, ZF + 0.04], [0.62, 1.68, ZF + 0.1], [0.6, 1.66, ZF + 0.16]], 0.006, 'brass', 12); k.lathe([[0.014, 0.05], [0.03, 0.02], [0.036, 0]], 'brass', [0.6, 1.61, ZF + 0.18], [0.25, 0, 0], 20); this.read = new THREE.SpotLight('#ffdcae', 0, 3.2, 0.62, 0.8, 1.4); this.read.position.set(0.6, 1.6, ZF + 0.19); this.read.target.position.set(0.45, 0.4, -0.45); this.interior.add(this.read, this.read.target);
    this.sweep = new THREE.SpotLight('#ffbe80', 0, 8, 0.7, 0.9, 1); this.sweep.target.position.set(0.5, 0.9, 0); this.interior.add(this.sweep, this.sweep.target); this.skyFill([-3.2, 2.0, -0.04], [0.3, 0.6, 0], 2.6, { angle: 0.5, shadow: q.detail > 1, distance: 9 }); this.addInteriorSun(2.2, [0, 1, 0]); this.addDust(50, [2, 2, 2.2]);
  }

  private async landscape() {
    const A = this.assets, r = rand(31), q = this.ctx.quality, W = this.world, k = this.ext; this.exterior.add(W); k.scene = W; const copies = [-1, 0, 1];
    k.plane(420, LOOP * 3, A.mat('ground', false, { size: 6, color: '#7f858c' }), [-212, -2.1, 0], [-Math.PI / 2, 0, 0], 2, 12); k.box([5.4, 0.7, LOOP * 3], 'stone_dark', [-3.6, -1.95, 0], [0, 0, 0], 0); k.plane(9, LOOP * 3, 'asphalt', [-17, -2.05, 0], [-Math.PI / 2, 0, 0], 1, 8); for (const x of [-4.4, -2.9]) k.box([0.08, 0.14, LOOP * 3], 'metal_dark', [x, -1.5, 0], [0, 0, 0], 0);
    // the city: a low street front, mid blocks and a far skyline
    const ring = (n: number, x0: number, x1: number, w: number, hMin: number, hVar: number, pow: number) => { const s: BuildingSpec[] = []; for (let i = 0; i < n; i++) { const z = (i / n) * LOOP - LOOP / 2 + (r() - 0.5) * 6, x = x0 + r() * (x1 - x0), ww = w * (0.7 + r() * 0.7), h = hMin + Math.pow(r(), pow) * hVar, d = w * (0.7 + r() * 0.6); if (i % 11 === 4 && x0 > -40) continue; for (const c of copies) s.push({ x, z: z + c * LOOP, w: d, d: ww, h, y: -2.1 }); } return s; };
    this.blocks = [new Buildings(A, ring(q.lite ? 34 : 46, -44, -50, 13, 6, 16, 1.4), { litness: 0.4, seed: 4, cell: [2.4, 3.1], tint: '#8a7f78' }), new Buildings(A, [...ring(q.lite ? 40 : 60, -72, -130, 20, 14, 46, 2), ...ring(q.lite ? 46 : 70, -170, -390, 34, 26, 120, 2.6)], { litness: 0.38, seed: 9, tint: '#7d828c' })]; this.blocks.forEach((b) => { b.mesh.castShadow = false; W.add(b.mesh); });
    // catenary masts with lamps right next to the line
    this.mastLamp = A.own(new THREE.MeshStandardMaterial({ color: '#2a2018', emissive: '#ffbe80', emissiveIntensity: 8 })); for (let z = -LOOP * 1.5 + MAST / 2; z < LOOP * 1.5; z += MAST) { k.box([0.16, 7.4, 0.16], 'metal_dark', [-6.1, 1.6, z], [0, 0, 0], 0); k.box([2.6, 0.08, 0.08], 'metal_dark', [-4.9, 4.6, z], [0, 0, 0], 0); k.box([0.5, 0.07, 0.2], this.mastLamp, [-5.7, 3.3, z], [0, 0, 0], 0); } for (const [y, x] of [[4.4, -3.7], [5.2, -3.7]] as const) k.box([0.02, 0.02, LOOP * 3], 'plastic_black', [x, y, 0], [0, 0, 0], 0); for (let z = -LOOP * 1.5; z < LOOP * 1.5; z += 4) if (z % 160 < 96) k.box([0.06, 1.1, 0.06], 'metal_dark', [-7.4, -1.55, z], [0, 0, 0], 0);
    const words = [['ホテル', '#ff6f91'], ['COFFEE', '#ffb45e'], ['旅館', '#ff9d5c'], ['24H', '#6fd3ff'], ['MOTEL', '#7fa6ff'], ['居酒屋', '#ff5a4a'], ['CINEMA', '#ffd36b'], ['花', '#ff8fc0']]; words.forEach(([text, color], i) => { const z = -LOOP / 2 + (i + 0.5) * (LOOP / 8), v = i % 2 === 0; for (const c of copies) { const s = createSign(A, { text, color, w: v ? 2.3 : 7, h: v ? 8 : 1.9, vertical: v, pos: [-36 - (i % 3), v ? 5 : 3.4, z + c * LOOP], ry: Math.PI / 2, k: 3 }); W.add(s); this.signs.push(s); } });
    // street lamps, windows and beacons as light discs; road traffic keeps its own speed
    const n = (q.lite ? 130 : 220); this.lights = new LightPoints(A, n * 3); const pal = [WARM, WARM, COOL, new THREE.Color('#ffe0b0'), RED]; for (let i = 0; i < n; i++) { const street = i % 3 === 0, z = street ? (i / n) * LOOP - LOOP / 2 : (r() - 0.5) * LOOP, x = street ? -21.6 : -45 - r() * 300, y = street ? 3.2 : r() * r() * 60, c = street ? WARM : pal[Math.floor(r() * 5)]; for (const j of copies) this.lights.set(i * 3 + j + 1, x, y, z + j * LOOP, c, street ? 2.6 : 1.3, street ? 1.1 : 1.6 + r()); } this.lights.flush(); W.add(this.lights.points); this.traffic = new LightPoints(A, 40); this.exterior.add(this.traffic.points); this.sunRange = 60; this.sunCenter.set(-40, 0, 0);
  }
  bake() { mergeStatic(this.world as unknown as THREE.Scene).forEach((g) => this.assets.own(g)); this.dyn(this.world); super.bake(); }

  protected tick(dt: number, t: number) {
    const atm = this.ctx.atmosphere, v = atm.v, city = Math.max(0.04, v.city); this.speed = damp(this.speed, this.speedT, 0.5, dt); this.dist += this.speed * dt; const off = ((this.dist + LOOP / 2) % LOOP) - LOOP / 2; this.world.position.z = off;
    const ks = this.speed / 22; this.rainField.update(t, atm.rain, v.wind, this.rainLight, this.seat.pos, 5 * ks); this.headShake.set(Math.sin(t * 1.7) * 0.0022 + Math.sin(t * 4.3) * 0.0007, Math.sin(t * 5.9) * 0.0011 + Math.sin(t * 2.3 + 1) * 0.0013, 0).multiplyScalar(0.6 + 0.4 * ks); this.headRoll = Math.sin(t * 0.8) * 0.0022 * ks;
    // a lamp drifts by: its light crosses the compartment front to back
    const ph = (((off + MAST / 2) % MAST) + MAST) % MAST - MAST / 2; this.sweep.position.set(-4.4, 2.6, THREE.MathUtils.clamp(ph, -8, 8) - 0.04); this.sweep.intensity = 7 * city * Math.exp(-((ph / 5.5) ** 2)) * (0.25 + 0.75 * this.curtains[0].uniforms.uOpen.value);
    for (let i = 0; i < 20; i++) { const dir = i % 2 ? 1 : -1, z = ((((i * 53.7 + (dir * 13 + this.speed) * t) % 420) + 420) % 420) - 210; const x = dir > 0 ? -15.2 : -18.6, c = dir > 0 ? RED : HEAD; for (const s of [0, 1]) this.traffic.set(i * 2 + s, x + s * 0.2, -1.4, z + s * 1.3, c, 3 * city, 0.75); } this.traffic.flush(); const H = this.ctx.renderer.domElement.height; for (const l of [this.lights, this.traffic]) { l.mat.uniforms.uK.value = city; l.mat.uniforms.uFog.value = v.fogDensity; l.mat.uniforms.uPx.value = H; }
    this.blocks.forEach((b) => (b.uCity.value = 0.12 + city * 1.35)); this.mastLamp.emissiveIntensity = 0.2 + 9 * city; this.signs.forEach((s) => (s.material as THREE.MeshBasicMaterial).color.setScalar(3 * (0.3 + 0.7 * city)));
    const l0 = this.lampK; this.lampK = damp(this.lampK, this.lampT, 5, dt); this.readK = damp(this.readK, this.readT, 7, dt); if (Math.abs(l0 - this.lampK) > 0.002 || Math.abs(this.readK - this.readT) > 0.02) this.dirty = true; this.lamps.forEach((l) => l.set(this.lampK * (1 - v.day * 0.4))); this.read.intensity = this.readK * 3; this.fill.intensity = this.fill.userData.i * (0.35 + 0.65 * Math.min(1, this.lampK));
    for (const c of this.curtains) { const o = c.uniforms.uOpen.value; c.uniforms.uOpen.value = damp(o, this.curtT, 2.4, dt); if (Math.abs(o - c.uniforms.uOpen.value) > 0.001) this.dirty = true; } const op = 0.12 + 0.88 * this.curtains[0].uniforms.uOpen.value; for (const l of this.fills) l.intensity *= op; if (this.inSun) this.inSun.intensity *= op; this.doorK = damp(this.doorK, this.doorT, 3, dt); this.door.position.z = this.doorK * 0.66; this.ctx.audio.openness = 0.08 + 0.06 * this.doorK; (this.steam.material as THREE.ShaderMaterial).uniforms.uTime.value = t;
  }
}
const HEAD = new THREE.Color('#ffe9c8');
