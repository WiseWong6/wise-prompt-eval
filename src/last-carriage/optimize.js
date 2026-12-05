/* 最后一节车厢 · 静态几何合并：把同一材质的零件并成一次 draw call */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

function signature(geo) {
  const attrs = Object.keys(geo.attributes).sort().join(',');
  return `${geo.index ? 'i' : 'n'}:${attrs}`;
}

/**
 * 把一个 Group 内不透明的静态网格按材质合并。
 * 标了 userData.noMerge 的对象（以及它们的子树）会被跳过。
 */
export function mergeStatic(root, opts = {}) {
  const { skipTransparent = true, minCount = 2 } = opts;
  root.updateWorldMatrix(true, true);
  const invRoot = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const buckets = new Map();
  const dynamicCache = new Map();

  const isDynamic = (obj) => {
    if (dynamicCache.has(obj)) return dynamicCache.get(obj);
    let p = obj;
    while (p && p !== root) {
      if (p.userData && p.userData.noMerge) {
        dynamicCache.set(obj, true);
        return true;
      }
      p = p.parent;
    }
    dynamicCache.set(obj, false);
    return false;
  };

  root.traverse((obj) => {
    if (!obj.isMesh || obj.isInstancedMesh || obj.isSprite || obj.isPoints || obj.isLine) return;
    if (!obj.material || Array.isArray(obj.material)) return;
    if (skipTransparent && obj.material.transparent) return;
    if (isDynamic(obj)) return;
    const geo = obj.geometry;
    if (!geo || !geo.attributes.position) return;
    const key = `${obj.material.uuid}|${signature(geo)}|${obj.castShadow ? 1 : 0}|${obj.receiveShadow ? 1 : 0}`;
    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = { material: obj.material, cast: obj.castShadow, receive: obj.receiveShadow, items: [] };
      buckets.set(key, bucket);
    }
    const local = new THREE.Matrix4().multiplyMatrices(invRoot, obj.matrixWorld);
    const clone = geo.clone();
    clone.applyMatrix4(local);
    for (const name of Object.keys(clone.attributes)) {
      if (!['position', 'normal', 'uv', 'color'].includes(name)) clone.deleteAttribute(name);
    }
    if (!clone.attributes.normal) clone.computeVertexNormals();
    bucket.items.push({ obj, geo: clone });
  });

  let mergedCount = 0;
  let removed = 0;
  for (const bucket of buckets.values()) {
    if (bucket.items.length < minCount) {
      for (const it of bucket.items) it.geo.dispose();
      continue;
    }
    let merged = null;
    try {
      merged = mergeGeometries(bucket.items.map((i) => i.geo), false);
    } catch (err) {
      merged = null;
    }
    if (!merged) {
      for (const it of bucket.items) it.geo.dispose();
      continue;
    }
    merged.computeBoundingSphere();
    const mesh = new THREE.Mesh(merged, bucket.material);
    mesh.castShadow = bucket.cast;
    mesh.receiveShadow = bucket.receive;
    mesh.userData.merged = true;
    root.add(mesh);
    for (const it of bucket.items) {
      if (it.obj.parent) {
        it.obj.parent.remove(it.obj);
        removed++;
      }
      it.geo.dispose();
    }
    mergedCount++;
  }
  return { mergedCount, removed, buckets: buckets.size };
}
