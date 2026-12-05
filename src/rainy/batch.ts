import * as THREE from 'three';

/** 把成百上千个小商品合并成单一几何体，靠顶点色区分，保证帧率 */
export class GeoBatch {
  private parts: THREE.BufferGeometry[] = [];

  private paint(geo: THREE.BufferGeometry, color: THREE.ColorRepresentation): THREE.BufferGeometry {
    const c = new THREE.Color(color);
    const count = geo.attributes.position.count;
    const nrm = geo.attributes.normal;
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      // 顶面压暗、正面提亮，让成排商品有体积感而不是纯色块
      const ny = nrm ? nrm.getY(i) : 0;
      const shade = ny > 0.5 ? 0.72 : ny < -0.5 ? 0.55 : 1.0;
      arr[i * 3] = c.r * shade;
      arr[i * 3 + 1] = c.g * shade;
      arr[i * 3 + 2] = c.b * shade;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    return geo;
  }

  addBox(
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    color: THREE.ColorRepresentation,
    rotY = 0,
    rotZ = 0
  ): void {
    const g = new THREE.BoxGeometry(w, h, d);
    if (rotZ) g.rotateZ(rotZ);
    if (rotY) g.rotateY(rotY);
    g.translate(x, y, z);
    this.parts.push(this.paint(g, color));
  }

  addCyl(
    r: number,
    h: number,
    x: number,
    y: number,
    z: number,
    color: THREE.ColorRepresentation,
    seg = 8
  ): void {
    const g = new THREE.CylinderGeometry(r, r, h, seg, 1);
    g.translate(x, y, z);
    this.parts.push(this.paint(g, color));
  }

  isEmpty(): boolean {
    return this.parts.length === 0;
  }

  build(mat: THREE.Material): THREE.Mesh {
    const merged = mergeGeos(this.parts);
    const mesh = new THREE.Mesh(merged, mat);
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    return mesh;
  }
}

import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

function mergeGeos(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const cleaned = parts.map((p) => {
    // 统一属性集合，避免 merge 失败
    const g = p.clone();
    if (!g.attributes.uv) {
      const n = g.attributes.position.count;
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    }
    return g;
  });
  return mergeGeometries(cleaned, false)!;
}

/** 便利店商品配色（避开高饱和橙，偏珊瑚 / 芥末 / 薄荷） */
export const PRODUCT_COLORS = [
  0xff8371, 0xf6a1a8, 0xffd166, 0xe8b04a, 0x8fe4d2, 0x4fb3a8,
  0x2f7f7a, 0x9ec3f0, 0x6a7fb5, 0xfff3d8, 0xf3ede0, 0xcfe8d8,
  0xe05d5d, 0x7fb2e8, 0xf2c14e, 0xb7df6b, 0xf7c9d8, 0x7a6f9b,
];
