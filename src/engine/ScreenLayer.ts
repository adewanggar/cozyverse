import * as THREE from 'three';
import { CSS3DRenderer, CSS3DObject } from 'three/examples/jsm/renderers/CSS3DRenderer.js';

const MM = 1000; // CSS world is in millimetres: keeps matrix3d well away from sub-pixel precision
export { SCREEN_PX } from '../youtube/size';
import { SCREEN_PX } from '../youtube/size';

/**
 * One persistent CSS3DObject holds the YouTube iframe for the whole session. Moving to another
 * location only changes its transform; the element is never re-parented, so playback never restarts.
 */
export class ScreenLayer {
  readonly renderer = new CSS3DRenderer();
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera();
  readonly object: CSS3DObject;
  constructor(element: HTMLElement) {
    element.style.width = `${SCREEN_PX.w}px`; element.style.height = `${SCREEN_PX.h}px`; element.style.backfaceVisibility = 'hidden';
    this.object = new CSS3DObject(element); this.scene.add(this.object);
    this.renderer.domElement.className = 'cozy-css3d';
    this.object.element.style.pointerEvents = 'none';
  }
  setSize(w: number, h: number) { this.renderer.setSize(w, h); }
  place(pos: THREE.Vector3, quat: THREE.Quaternion, width: number) {
    this.object.position.copy(pos).multiplyScalar(MM); this.object.quaternion.copy(quat); this.object.scale.setScalar((width * MM) / SCREEN_PX.w);
  }
  /** Let the pointer reach the iframe (focus mode) or keep it on the 3D world. */
  setInteractive(on: boolean) { this.object.element.style.pointerEvents = on ? 'auto' : 'none'; }
  render(cam: THREE.PerspectiveCamera) {
    this.camera.position.setFromMatrixPosition(cam.matrixWorld).multiplyScalar(MM); this.camera.quaternion.copy(cam.quaternion);
    this.camera.projectionMatrix.copy(cam.projectionMatrix); this.camera.projectionMatrixInverse.copy(cam.projectionMatrixInverse); this.camera.updateMatrixWorld();
    this.renderer.render(this.scene, this.camera);
  }
}
