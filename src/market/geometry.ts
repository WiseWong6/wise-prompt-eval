import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { UVRect } from './textures';

export type BatchKind = 'matte' | 'glossy' | 'cloth' | 'window' | 'sign' | 'neon';

interface Bucket {
  geos: THREE.BufferGeometry[];
  casts: boolean;
}

const EPS = 1e-6;

function ensureAttributes(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const count = geo.attributes.position.count;
  if (!geo.attributes.normal) geo.computeVertexNormals();
  if (!geo.attributes.uv) {
    geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
  }
  return geo;
}

function paint(
  geo: THREE.BufferGeometry,
  color: THREE.ColorRepresentation,
  brightness = 1,
  topLift = 0.035,
  bottomShade = 0.18
): THREE.BufferGeometry {
  const c = new THREE.Color(color);
  const n = geo.attributes.normal;
  const count = geo.attributes.position.count;
  const arr = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const ny = n ? n.getY(i) : 0;
    const lift = ny > 0.65 ? 1 + topLift : ny < -0.35 ? 1 - bottomShade : 1;
    arr[i * 3] = c.r * brightness * lift;
    arr[i * 3 + 1] = c.g * brightness * lift;
    arr[i * 3 + 2] = c.b * brightness * lift;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return geo;
}

/**
 * 把场景里的静态小件按材质分区合并成少数网格。
 * 顶点色承担几乎所有配色，既保留手作模型的细节，又把 draw call 压下来。
 */
export class MarketPainter {
  private buckets: Record<BatchKind, Bucket> = {
    matte: { geos: [], casts: true },
    glossy: { geos: [], casts: true },
    cloth: { geos: [], casts: true },
    window: { geos: [], casts: false },
    sign: { geos: [], casts: false },
    neon: { geos: [], casts: false }
  };

  private activeMatrix: THREE.Matrix4 | null = null;

  /** 整台餐车在局部坐标里搭好后，一次性把静态几何变换进世界坐标 */
  setWorldTransform(matrix: THREE.Matrix4 | null): void {
    this.activeMatrix = matrix;
  }

  private prep(geo: THREE.BufferGeometry): THREE.BufferGeometry {
    let out = geo;
    // 不同几何体有的带索引有的不带，统一转成非索引后再合并
    if (out.index) {
      const flat = out.toNonIndexed();
      out.dispose();
      out = flat;
    }
    ensureAttributes(out);
    out.deleteAttribute('uv2');
    out.deleteAttribute('tangent');
    out.deleteAttribute('color');
    if (this.activeMatrix) out.applyMatrix4(this.activeMatrix);
    return out;
  }

  add(
    geo: THREE.BufferGeometry,
    kind: BatchKind,
    color: THREE.ColorRepresentation,
    opts: { brightness?: number; topLift?: number; bottomShade?: number; cast?: boolean } = {}
  ): void {
    const ready = this.prep(geo);
    if (kind !== 'sign' && kind !== 'neon') {
      paint(
        ready,
        color,
        opts.brightness ?? 1,
        opts.topLift ?? 0.035,
        opts.bottomShade ?? 0.16
      );
    } else {
      paint(ready, color);
    }
    this.buckets[kind].geos.push(ready);
    if (opts.cast === false) this.buckets[kind].casts = false;
  }

  private transform(
    geo: THREE.BufferGeometry,
    x: number,
    y: number,
    z: number,
    rx = 0,
    ry = 0,
    rz = 0
  ): THREE.BufferGeometry {
    if (rx) geo.rotateX(rx);
    if (ry) geo.rotateY(ry);
    if (rz) geo.rotateZ(rz);
    geo.translate(x, y, z);
    return geo;
  }

  box(
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    color: THREE.ColorRepresentation,
    kind: BatchKind = 'matte',
    rx = 0,
    ry = 0,
    rz = 0
  ): void {
    const g = new THREE.BoxGeometry(w, h, d);
    this.add(this.transform(g, x, y, z, rx, ry, rz), kind, color);
  }

  rounded(
    w: number,
    h: number,
    d: number,
    radius: number,
    x: number,
    y: number,
    z: number,
    color: THREE.ColorRepresentation,
    kind: BatchKind = 'matte',
    rx = 0,
    ry = 0,
    rz = 0,
    segments = 2
  ): void {
    const g = new RoundedBoxGeometry(w, h, d, Math.max(1, segments), Math.min(radius, w / 2.2, h / 2.2, d / 2.2));
    this.add(this.transform(g, x, y, z, rx, ry, rz), kind, color);
  }

  cyl(
    rTop: number,
    rBottom: number,
    h: number,
    segments: number,
    x: number,
    y: number,
    z: number,
    color: THREE.ColorRepresentation,
    kind: BatchKind = 'matte',
    rx = 0,
    ry = 0,
    rz = 0
  ): void {
    const g = new THREE.CylinderGeometry(rTop, rBottom, h, segments, 1);
    this.add(this.transform(g, x, y, z, rx, ry, rz), kind, color);
  }

  sphere(
    r: number,
    x: number,
    y: number,
    z: number,
    color: THREE.ColorRepresentation,
    kind: BatchKind = 'matte',
    widthSeg = 10,
    heightSeg = 7
  ): void {
    const g = new THREE.SphereGeometry(r, widthSeg, heightSeg);
    this.add(this.transform(g, x, y, z), kind, color);
  }

  cone(
    r: number,
    h: number,
    segments: number,
    x: number,
    y: number,
    z: number,
    color: THREE.ColorRepresentation,
    kind: BatchKind = 'matte',
    rx = 0,
    ry = 0,
    rz = 0
  ): void {
    const g = new THREE.ConeGeometry(r, h, segments, 1);
    this.add(this.transform(g, x, y, z, rx, ry, rz), kind, color);
  }

  torus(
    radius: number,
    tube: number,
    radialSeg: number,
    tubularSeg: number,
    x: number,
    y: number,
    z: number,
    color: THREE.ColorRepresentation,
    kind: BatchKind = 'matte',
    rx = 0,
    ry = 0,
    rz = 0
  ): void {
    const g = new THREE.TorusGeometry(radius, tube, radialSeg, tubularSeg);
    this.add(this.transform(g, x, y, z, rx, ry, rz), kind, color);
  }

  /** 盘、碗、锅等旋转体；支持扁圆的碟子 */
  disc(
    r: number,
    h: number,
    x: number,
    y: number,
    z: number,
    color: THREE.ColorRepresentation,
    kind: BatchKind = 'matte',
    segments = 14
  ): void {
    this.cyl(r, r * 0.88, h, segments, x, y, z, color, kind);
  }

  /** 竹签、树枝一类的倾斜细杆 */
  stick(
    a: THREE.Vector3,
    b: THREE.Vector3,
    radius: number,
    color: THREE.ColorRepresentation,
    kind: BatchKind = 'matte',
    sides = 4
  ): void {
    const dir = new THREE.Vector3().subVectors(b, a);
    const len = dir.length();
    if (len < EPS) return;
    const g = new THREE.CylinderGeometry(radius, radius, len, sides, 1);
    const quat = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      dir.clone().normalize()
    );
    g.applyQuaternion(quat);
    g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
    this.add(g, kind, color);
  }

  /** 电线、灯笼绳：二次贝塞尔曲线管子 */
  wire(
    a: THREE.Vector3,
    b: THREE.Vector3,
    sag: number,
    radius: number,
    color: THREE.ColorRepresentation,
    segments = 22
  ): void {
    const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
    mid.y -= sag;
    const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
    const g = new THREE.TubeGeometry(curve, segments, radius, 3, false);
    this.add(g, 'matte', color);
  }

  /** 带 UV 的招牌面片。默认面朝 +Z，再由 rx/ry 转向。 */
  signQuad(
    rect: UVRect,
    w: number,
    h: number,
    x: number,
    y: number,
    z: number,
    rx = 0,
    ry = 0,
    rz = 0,
    color: THREE.ColorRepresentation = 0xffffff,
    kind: BatchKind = 'sign'
  ): void {
    const g = new THREE.PlaneGeometry(w, h, 1, 1);
    const uv = g.attributes.uv as THREE.BufferAttribute;
    const su = rect.u1 - rect.u0;
    const sv = rect.v1 - rect.v0;
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, rect.u0 + uv.getX(i) * su, rect.v0 + uv.getY(i) * sv);
    }
    uv.needsUpdate = true;
    const ready = this.prep(g);
    paint(ready, color);
    this.buckets[kind].geos.push(this.transform(ready, x, y, z, rx, ry, rz));
  }

  has(kind: BatchKind): boolean {
    return this.buckets[kind].geos.length > 0;
  }

  build(
    kind: BatchKind,
    material: THREE.Material,
    opts: { receiveShadow?: boolean; castShadow?: boolean } = {}
  ): THREE.Mesh | null {
    const bucket = this.buckets[kind];
    if (!bucket.geos.length) return null;
    const merged = mergeGeometries(bucket.geos, false);
    if (!merged) {
      console.warn(`[market] merge failed for ${kind}`);
      return null;
    }
    merged.computeBoundingSphere();
    const mesh = new THREE.Mesh(merged, material);
    mesh.castShadow = opts.castShadow ?? bucket.casts;
    mesh.receiveShadow = opts.receiveShadow ?? true;
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    mesh.name = `batch:${kind}`;
    return mesh;
  }

  dispose(): void {
    for (const kind of Object.keys(this.buckets) as BatchKind[]) {
      this.buckets[kind].geos.forEach((g) => g.dispose());
      this.buckets[kind].geos.length = 0;
    }
  }
}

/** 一个可复用的低多边形碗：返回合并后的几何体，便于顶点色批量放置 */
export function bowlGeo(
  r: number,
  h: number,
  segments = 14
): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r, r * 0.62, h, segments, 1, false);
  return g;
}

export function shadeColor(hex: number, factor: number): number {
  const color = new THREE.Color(hex);
  color.multiplyScalar(factor);
  return color.getHex();
}
