import * as THREE from 'three';
import { CSS3DRenderer, CSS3DObject } from 'three/examples/jsm/renderers/CSS3DRenderer.js';

const MM = 1000; // CSS world is in millimetres: keeps matrix3d well away from sub-pixel precision
export { SCREEN_PX } from '../youtube/size';
import { SCREEN_PX, TOUCH } from '../youtube/size';

/**
 * Safari and every iPhone browser can draw a <video> black (sound and controls keep working) once it sits
 * inside a CSS 3D transform. Those browsers get a plain 2D matrix instead. The hole in the canvas still
 * gives the screen its exact perspective outline, and in focus mode the camera is square on, so 2D is exact.
 */
export const FLAT = TOUCH || (/AppleWebKit/.test(navigator.userAgent) && !/Chrome|Chromium|Edg|Android/.test(navigator.userAgent));

/**
 * One persistent element holds the YouTube iframe for the whole session. Moving to another
 * location only changes its transform; the element is never re-parented, so playback never restarts.
 */
export class ScreenLayer {
  readonly domElement: HTMLElement;
  private renderer: CSS3DRenderer | null = null; private object: CSS3DObject | null = null;
  private scene = new THREE.Scene(); private camera = new THREE.PerspectiveCamera();
  private w = 1; private h = 1; private last = '';
  private corners = [0, 1, 2, 3].map(() => new THREE.Vector3()); private p = [0, 1, 2, 3].map(() => new THREE.Vector4()); private vp = new THREE.Matrix4();

  constructor(private element: HTMLElement) {
    element.style.width = `${SCREEN_PX.w}px`; element.style.height = `${SCREEN_PX.h}px`;
    if (FLAT) {
      this.domElement = document.createElement('div'); this.domElement.append(element); this.domElement.style.overflow = 'hidden';
      Object.assign(element.style, { position: 'absolute', left: '0', top: '0', transformOrigin: '0 0', pointerEvents: 'none' }); element.dataset.flat = '1';
    } else {
      this.renderer = new CSS3DRenderer(); this.domElement = this.renderer.domElement; element.style.backfaceVisibility = 'hidden';
      this.object = new CSS3DObject(element); this.scene.add(this.object); element.style.pointerEvents = 'none';
    }
    this.domElement.className = 'cozy-css3d';
  }
  setSize(w: number, h: number) { this.w = w; this.h = h; this.last = ''; if (this.renderer) this.renderer.setSize(w, h); else { this.domElement.style.width = `${w}px`; this.domElement.style.height = `${h}px`; } }
  place(pos: THREE.Vector3, quat: THREE.Quaternion, width: number) {
    const x = width / 2, y = (width * SCREEN_PX.h) / SCREEN_PX.w / 2; ([[-x, y], [x, y], [x, -y], [-x, -y]] as const).forEach(([a, b], i) => this.corners[i].set(a, b, 0).applyQuaternion(quat).add(pos));
    this.object?.position.copy(pos).multiplyScalar(MM); this.object?.quaternion.copy(quat); this.object?.scale.setScalar((width * MM) / SCREEN_PX.w);
  }
  /** Let the pointer reach the iframe (focus mode) or keep it on the 3D world. */
  setInteractive(on: boolean) { this.element.style.pointerEvents = on ? 'auto' : 'none'; }
  render(cam: THREE.PerspectiveCamera) {
    if (!this.renderer) { this.renderFlat(cam); return; }
    this.camera.position.setFromMatrixPosition(cam.matrixWorld).multiplyScalar(MM); this.camera.quaternion.copy(cam.quaternion);
    this.camera.projectionMatrix.copy(cam.projectionMatrix); this.camera.projectionMatrixInverse.copy(cam.projectionMatrixInverse); this.camera.view = cam.view; this.camera.updateMatrixWorld();
    this.renderer.render(this.scene, this.camera);
  }
  /** Closest 2D parallelogram to the projected screen, grown just enough to cover the hole in the canvas. */
  private renderFlat(cam: THREE.PerspectiveCamera) {
    this.vp.copy(cam.matrixWorld).invert().premultiply(cam.projectionMatrix); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (let i = 0; i < 4; i++) {
      const p = this.p[i].set(this.corners[i].x, this.corners[i].y, this.corners[i].z, 1).applyMatrix4(this.vp); if (p.w < 0.01) return;
      p.x = (p.x / p.w / 2 + 0.5) * this.w; p.y = (0.5 - p.y / p.w / 2) * this.h; x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y);
    }
    // Out of view: stay where it was, hidden behind the opaque canvas. Moving a playing video off screen makes some browsers stop drawing it.
    if (x1 < 0 || y1 < 0 || x0 > this.w || y0 > this.h) return;
    const [a, b, c, d] = this.p, cx = (a.x + b.x + c.x + d.x) / 4, cy = (a.y + b.y + c.y + d.y) / 4;
    let ux = (b.x - a.x + c.x - d.x) / 4, uy = (b.y - a.y + c.y - d.y) / 4, vx = (d.x - a.x + c.x - b.x) / 4, vy = (d.y - a.y + c.y - b.y) / 4; const det = ux * vy - uy * vx; if (Math.abs(det) < 1) return;
    let su = 1, sv = 1; for (const q of this.p) { const x = q.x - cx, y = q.y - cy; su = Math.max(su, Math.abs((x * vy - y * vx) / det)); sv = Math.max(sv, Math.abs((ux * y - uy * x) / det)); }
    ux *= su; uy *= su; vx *= sv; vy *= sv; const W = SCREEN_PX.w / 2, H = SCREEN_PX.h / 2, n = (v: number) => (Math.abs(v) < 5e-5 ? 0 : +v.toFixed(4));
    const m = `matrix(${n(ux / W)},${n(uy / W)},${n(vx / H)},${n(vy / H)},${+(cx - ux - vx).toFixed(2)},${+(cy - uy - vy).toFixed(2)})`; if (m !== this.last) { this.last = m; this.element.style.transform = m; }
  }
}
