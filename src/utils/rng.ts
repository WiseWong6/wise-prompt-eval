import * as THREE from 'three';

export class SeededRNG {
  private s: number;
  constructor(seed = 1337) {
    this.s = seed >>> 0;
  }
  next(): number {
    let t = (this.s += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  range(min: number, max: number): number {
    return min + (max - min) * this.next();
  }
  int(min: number, max: number): number {
    return Math.floor(this.range(min, max + 1));
  }
  pick<T>(arr: readonly T[]): T {
    return arr[Math.floor(this.next() * arr.length)];
  }
  chance(p: number): boolean {
    return this.next() < p;
  }
}

export function hash2D(x: number, y: number): number {
  const h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return h - Math.floor(h);
}

export function noise2D(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2D(ix, iy);
  const b = hash2D(ix + 1, iy);
  const c = hash2D(ix, iy + 1);
  const d = hash2D(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

export function fbm2D(x: number, y: number, octaves = 4): number {
  let val = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    val += amp * noise2D(x * freq, y * freq);
    freq *= 2.02;
    amp *= 0.5;
  }
  return val;
}

export function enableShadows(obj: THREE.Object3D, cast = true, receive = true): void {
  obj.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      child.castShadow = cast;
      child.receiveShadow = receive;
    }
  });
}

export function setLayerRecursive(obj: THREE.Object3D, layer: number): void {
  obj.traverse((child) => {
    child.layers.set(layer);
  });
}

/**
 * Create a tube geometry with tapering radius along a CatmullRomCurve3.
 */
export function createTaperedTube(
  points: THREE.Vector3[],
  rStart: number,
  rEnd: number,
  tubularSegments = 16,
  radialSegments = 7,
  wobbleAmp = 0,
  rng?: SeededRNG
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points);
  const frames = curve.computeFrenetFrames(tubularSegments, false);
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments;
    const p = curve.getPointAt(t);
    const N = frames.normals[i];
    const B = frames.binormals[i];
    const baseR = THREE.MathUtils.lerp(rStart, rEnd, t);

    for (let j = 0; j <= radialSegments; j++) {
      const v = (j / radialSegments) * Math.PI * 2;
      const sin = Math.sin(v);
      const cos = -Math.cos(v);
      const wobble =
        wobbleAmp > 0
          ? 1 + wobbleAmp * Math.sin(v * 3 + t * 8 + (rng ? rng.range(0, 0.4) : 0))
          : 1;
      const r = baseR * wobble;

      const nx = cos * N.x + sin * B.x;
      const ny = cos * N.y + sin * B.y;
      const nz = cos * N.z + sin * B.z;

      positions.push(p.x + r * nx, p.y + r * ny, p.z + r * nz);
      normals.push(nx, ny, nz);
      uvs.push(j / radialSegments, t);
    }
  }

  const stride = radialSegments + 1;
  for (let i = 0; i < tubularSegments; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Create a gently organic displaced rounded rock / moss cushion geometry.
 */
export function createOrganicBlob(
  rx: number,
  ry: number,
  rz: number,
  detail = 2,
  roughness = 0.2,
  seed = 1
): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(1, detail);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const n =
      fbm2D(x * 1.9 + seed * 3.1, z * 1.9 + y * 1.4 - seed * 2.3, 3) * 2 - 1;
    const scale = 1 + n * roughness;
    pos.setXYZ(i, x * rx * scale, y * ry * scale, z * rz * scale);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Graceful curved stylized Japanese anime leaf blade (teardrop/heart silhouette, smooth normals)
 */
export function createAnimeLeafGeo(size = 0.18): THREE.BufferGeometry {
  const s = size;
  const positions = new Float32Array([
    0, 0, 0,                        // 0: stem base
    -s * 0.62, s * 0.08, s * 0.42,  // 1: left mid-base
    s * 0.62, s * 0.08, s * 0.42,   // 2: right mid-base
    0, s * 0.14, s * 0.56,          // 3: center spine ridge
    -s * 0.48, s * 0.05, s * 0.98,  // 4: left upper
    s * 0.48, s * 0.05, s * 0.98,   // 5: right upper
    0, -s * 0.04, s * 1.48,         // 6: gently drooping pointed leaf tip
  ]);
  const indices = [
    0, 1, 3,
    0, 3, 2,
    1, 4, 3,
    3, 5, 2,
    4, 6, 3,
    3, 6, 5,
  ];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setIndex(indices);
  // Smooth upward-cupped anime normals (prevents dark center fold line!)
  const normals = new Float32Array([
    0, 1, -0.1,
    -0.22, 0.95, 0.05,
    0.22, 0.95, 0.05,
    0, 1, 0.05,
    -0.18, 0.95, 0.15,
    0.18, 0.95, 0.15,
    0, 0.9, 0.35,
  ]);
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  return geo;
}

/**
 * Delicate 3-petal papery bougainvillea blossom rosette with soft smooth normals
 */
export function createBougainvilleaGeo(size = 0.16): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  let offset = 0;

  for (let p = 0; p < 3; p++) {
    const a = (p / 3) * Math.PI * 2;
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    const rot = (x: number, y: number, z: number): [number, number, number] => [
      x * cos - z * sin,
      y,
      x * sin + z * cos,
    ];
    const pts: [number, number, number][] = [
      rot(0, 0, 0),
      rot(-size * 0.45, size * 0.12, size * 0.42),
      rot(0, size * 0.18, size * 0.95),
      rot(size * 0.45, size * 0.12, size * 0.42),
    ];
    for (const [px, py, pz] of pts) {
      positions.push(px, py, pz);
      normals.push(px * 0.4, 0.92, pz * 0.4);
    }
    indices.push(offset, offset + 1, offset + 2, offset, offset + 2, offset + 3);
    offset += 4;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setIndex(indices);
  return geo;
}
