import * as THREE from 'three';

/** Home direction. Keep yaw and pitch equal to the video screen's own, so the picture is level (see tests/screen.mjs). */
export interface Seat { pos: THREE.Vector3; yaw: number; pitch: number; minPitch?: number; maxPitch?: number; /** Slides the frame sideways without turning the head (tangent; [upright phone, wide]), so an off-centre screen is whole and still level. */ shift?: [number, number] }
export interface ScreenPose { pos: THREE.Vector3; quat: THREE.Quaternion; width: number }
const ease = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** Seated head: damped look, gentle zoom, and a blend to a pose squarely in front of the screen. */
export class CameraRig {
  camera = new THREE.PerspectiveCamera(60, 1, 0.02, 80);
  /** Same pose with its own clip range for the outside world. */
  extCamera = new THREE.PerspectiveCamera(60, 1, 0.25, 4000);
  seat: Seat = { pos: new THREE.Vector3(), yaw: 0, pitch: 0 };
  sensitivity = 1;
  reduceMotion = false;
  /** Extra head motion supplied by the location (e.g. train sway), metres. */
  shake = new THREE.Vector3();
  roll = 0;
  private yaw = 0; private pitch = 0; private ty = 0; private tp = 0;
  private zoom = 1; private tz = 1;
  private focus = 0; private focusTarget = 0;
  private focusPose: ScreenPose | null = null;
  private fx = 0; private fy = 0; private tfx = 0; private tfy = 0;
  private aspect = 1; private vw = 1; private vh = 1;
  /** Pixels of the viewport covered by the video panel, so the screen can be centred in what is left. */
  panel = { right: 0, bottom: 0 };
  intro = 1;
  private q1 = new THREE.Quaternion(); private q2 = new THREE.Quaternion(); private e = new THREE.Euler(0, 0, 0, 'YXZ'); private p1 = new THREE.Vector3(); private p2 = new THREE.Vector3();

  setSize(w: number, h: number) { this.vw = w; this.vh = h; this.aspect = w / h; }
  setSeat(s: Seat) { this.seat = s; this.yaw = this.ty = s.yaw; this.pitch = this.tp = s.pitch; this.tz = this.zoom = 1; this.focus = this.focusTarget = 0; this.intro = 0; }
  /** True while the view itself is changing, so the frame rate matters. */
  get moving() { return Math.abs(this.ty - this.yaw) + Math.abs(this.tp - this.pitch) + Math.abs(this.tz - this.zoom) + Math.abs(this.tfx - this.fx) + Math.abs(this.tfy - this.fy) > 0.002 || this.focus !== this.focusTarget || this.intro < 1; }
  get isFocused() { return this.focusTarget > 0; }
  get focusAmount() { return this.focus; }
  get baseFov() { return this.aspect < 0.8 ? 78 : this.aspect < 1.2 ? 68 : 60; }

  drag(dx: number, dy: number) {
    const k = ((this.camera.fov * Math.PI) / 180 / this.vh) * 1.15 * this.sensitivity;
    if (this.focusTarget > 0) { this.tfx = THREE.MathUtils.clamp(this.tfx + dx * k, -0.35, 0.35); this.tfy = THREE.MathUtils.clamp(this.tfy + dy * k, -0.2, 0.2); return; }
    this.ty += dx * k; this.tp = THREE.MathUtils.clamp(this.tp + dy * k, this.seat.minPitch ?? -0.95, this.seat.maxPitch ?? 0.85);
  }
  wheel(d: number) { if (this.focusTarget > 0) return; this.tz = THREE.MathUtils.clamp(this.tz * Math.exp(d * 0.0009), 0.55, 1.18); }
  recenter() { this.ty = this.yaw + wrap(this.seat.yaw - this.yaw); this.tp = this.seat.pitch; this.tz = 1; this.tfx = this.tfy = 0; }
  look(yaw: number, pitch: number, snap = false) { this.ty = snap ? yaw : this.yaw + wrap(yaw - this.yaw); this.tp = pitch; if (snap) { this.yaw = yaw; this.pitch = pitch; } }
  angles() { return { yaw: this.yaw, pitch: this.pitch, zoom: this.zoom, focus: this.focus }; }
  focusOn(p: ScreenPose) { this.focusPose = p; this.focusTarget = 1; this.tfx = this.tfy = this.fx = this.fy = 0; }
  /** Leave focus for the home view, where the screen is in sight and level. */
  unfocus() {
    if (this.focusPose && this.focusTarget > 0) {
      this.ty = this.yaw = this.seat.yaw; this.tp = this.pitch = this.seat.pitch; this.tz = this.zoom = 1;
    }
    this.focusTarget = 0; this.tfx = this.tfy = 0;
  }

  update(dt: number, t: number) {
    const k = 1 - Math.exp(-dt * 7.5);
    this.yaw += (this.ty - this.yaw) * k; this.pitch += (this.tp - this.pitch) * k; this.zoom += (this.tz - this.zoom) * (1 - Math.exp(-dt * 6));
    this.fx += (this.tfx - this.fx) * k; this.fy += (this.tfy - this.fy) * k;
    const sp = dt / (this.reduceMotion ? 0.5 : 1.5);
    this.focus = THREE.MathUtils.clamp(this.focus + Math.sign(this.focusTarget - this.focus) * Math.min(sp, Math.abs(this.focusTarget - this.focus)), 0, 1);
    this.intro = Math.min(1, this.intro + dt / 3.2);
    const f = ease(this.focus), calm = this.reduceMotion ? 0 : 1, i = (1 - ease(this.intro)) * calm;
    // breathing: millimetres, far below anything that causes discomfort
    this.p1.copy(this.seat.pos); this.p1.y += Math.sin(t * 0.9) * 0.0016 * calm + i * 0.05; this.p1.x += Math.sin(t * 0.43) * 0.001 * calm;
    this.p1.addScaledVector(this.shake, calm * (1 - f * 0.75));
    this.e.set(this.pitch - i * 0.06, this.yaw, this.roll * calm * (1 - f)); this.q1.setFromEuler(this.e);
    let fov = this.baseFov * this.zoom + i * 7;
    if (this.focusPose && f > 0) {
      const s = this.focusPose, ff = this.aspect < 0.8 ? 60 : 42, th = Math.tan((ff * Math.PI) / 360);
      const aw = Math.max(200, this.vw - this.panel.right), ah = Math.max(160, this.vh - this.panel.bottom), hgt = (s.width * 9) / 16;
      const worldPerPx = Math.max(s.width / (aw * 0.9), hgt / (ah * 0.80)); const dist = (worldPerPx * this.vh) / (2 * th);
      this.p2.set((this.panel.right / 2) * worldPerPx, (-this.panel.bottom / 2) * worldPerPx, dist).applyQuaternion(s.quat).add(s.pos);
      this.e.set(this.fy, this.fx, 0); this.q2.setFromEuler(this.e).premultiply(s.quat);
      this.p1.lerp(this.p2, f); this.q1.slerp(this.q2, f); fov += (ff - fov) * f;
    }
    const sh = (this.seat.shift?.[this.aspect < 1.2 ? 0 : 1] ?? 0) * (1 - f), ox = (sh * this.vh) / 2 / Math.tan((fov * Math.PI) / 360);
    for (const c of [this.camera, this.extCamera]) { if (this.seat.shift) c.setViewOffset(this.vw, this.vh, ox, 0, this.vw, this.vh); else c.view = null; c.position.copy(this.p1); c.quaternion.copy(this.q1); c.fov = fov; c.aspect = this.aspect; c.updateProjectionMatrix(); c.updateMatrixWorld(); }
  }
}
