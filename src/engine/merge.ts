import * as THREE from 'three';

/** Shader edits that work on object-local coordinates or per-object data cannot survive baking. */
const LOCAL_SHADER = /wind|curtain|mtn|facade/;

/**
 * Bakes every still mesh that shares a material into one draw call. Phones pay per draw call, not per triangle.
 * Anything that moves must be tagged with `userData.dyn = true` (the tag covers its children) or passed in `keep`.
 */
export function mergeStatic(scene: THREE.Scene, keep: Iterable<THREE.Object3D> = []) {
  const skip = new Set(keep), groups = new Map<string, THREE.Mesh[]>(); scene.updateMatrixWorld(true);
  const visit = (o: THREE.Object3D) => {
    if (skip.has(o) || o.userData.dyn || !o.visible) return;
    const m = o as THREE.Mesh;
    if (m.isMesh && !(m as THREE.InstancedMesh).isInstancedMesh && !Array.isArray(m.material) && m.frustumCulled && m.renderOrder === 0 && !m.geometry.morphAttributes.position) {
      const mat = m.material as THREE.MeshStandardMaterial;
      if ((mat.isMeshStandardMaterial || (mat as unknown as THREE.MeshBasicMaterial).isMeshBasicMaterial) && !mat.transparent && !LOCAL_SHADER.test(mat.userData.chained ?? '')) {
        const key = `${mat.uuid}|${m.castShadow}|${m.receiveShadow}`; const g = groups.get(key); if (g) g.push(m); else groups.set(key, [m]);
      }
    }
    o.children.forEach(visit);
  };
  visit(scene); const made: THREE.BufferGeometry[] = []; const v = new THREE.Vector3(), nm = new THREE.Matrix3();
  for (const list of groups.values()) {
    if (list.length < 2) continue; let nv = 0, ni = 0; for (const m of list) { nv += m.geometry.attributes.position.count; ni += m.geometry.index?.count ?? m.geometry.attributes.position.count; }
    const mat = list[0].material as THREE.MeshStandardMaterial; const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), U = new Float32Array(nv * 2), C = mat.vertexColors ? new Float32Array(nv * 3).fill(1) : null, I = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni); let a = 0, b = 0;
    for (const m of list) {
      const { position: p, normal: n, uv, color } = m.geometry.attributes, w = m.matrixWorld; nm.getNormalMatrix(w); const flip = w.determinant() < 0;
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i).applyMatrix4(w).toArray(P, (a + i) * 3); if (n) v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize().toArray(N, (a + i) * 3);
        if (uv) { U[(a + i) * 2] = uv.getX(i); U[(a + i) * 2 + 1] = uv.getY(i); } if (C && color) { C[(a + i) * 3] = color.getX(i); C[(a + i) * 3 + 1] = color.getY(i); C[(a + i) * 3 + 2] = color.getZ(i); }
      }
      const ix = m.geometry.index, c = ix?.count ?? p.count; for (let i = 0; i < c; i++) { const j = flip ? i - (i % 3) + (2 - (i % 3)) : i; I[b + i] = a + (ix ? ix.getX(j) : j); } a += p.count; b += c;
      if (m.children.length) m.layers.disableAll(); else m.removeFromParent();
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); if (C) g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setIndex(new THREE.BufferAttribute(I, 1));
    const o = new THREE.Mesh(g, mat); o.name = `merged:${mat.name}`; o.castShadow = list[0].castShadow; o.receiveShadow = list[0].receiveShadow; o.raycast = () => {}; scene.add(o); made.push(g);
  }
  return made;
}
