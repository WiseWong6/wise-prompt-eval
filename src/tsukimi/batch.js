import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Bake the static pieces into world space. Keep glass, moving hierarchies and
// custom render callbacks intact so transparent sorting and reflections stay valid.
export function batchStatic(scene) {
  const buckets=new Map();
  scene.updateMatrixWorld(true);
  function visit(node) {
    if (!node.visible || node.userData.dynamic) return;
    if (node.isMesh && !node.isInstancedMesh && !node.isSkinnedMesh && !Array.isArray(node.material) &&
        !node.material.transparent && !node.material.isShaderMaterial && !node.material.isRawShaderMaterial) {
      const g=node.geometry;
      const attrs=Object.keys(g.attributes).sort().join(',');
      const key=[node.material.uuid,attrs,!!g.index,node.castShadow,node.receiveShadow,node.renderOrder,node.layers.mask].join('/');
      if (!buckets.has(key)) buckets.set(key,[]);
      buckets.get(key).push(node);
    }
    for(const child of node.children)visit(child);
  }
  visit(scene);
  for(const meshes of buckets.values()){
    if(meshes.length<2)continue;
    const parts=meshes.map(m=>m.geometry.clone().applyMatrix4(m.matrixWorld));
    const merged=mergeGeometries(parts);
    for(const p of parts)p.dispose();
    if(!merged)continue;
    const first=meshes[0], combined=new THREE.Mesh(merged,first.material);
    combined.castShadow=first.castShadow;combined.receiveShadow=first.receiveShadow;
    combined.renderOrder=first.renderOrder;combined.layers.mask=first.layers.mask;
    for(const m of meshes)m.removeFromParent();
    scene.add(combined);
  }
}
