import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { SeededRNG, createOrganicBlob, createTaperedTube, createBougainvilleaGeo } from './rng';

export const PI = Math.PI;
export const TAU = Math.PI * 2;

export function box(
  w: number,
  h: number,
  d: number,
  mat: THREE.Material,
  x = 0,
  y = 0,
  z = 0
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

export function plane(
  w: number,
  h: number,
  mat: THREE.Material,
  x = 0,
  y = 0,
  z = 0
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  m.position.set(x, y, z);
  m.receiveShadow = true;
  return m;
}

export function cyl(
  rt: number,
  rb: number,
  h: number,
  mat: THREE.Material,
  radial = 8,
  open = false
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, radial, 1, open), mat);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

export function addTube(
  parent: THREE.Object3D,
  points: THREE.Vector3[],
  rStart: number,
  rEnd: number,
  mat: THREE.Material,
  tubular = 18,
  radial = 7,
  wobble = 0.08,
  rng?: SeededRNG
): THREE.Mesh {
  const geo = createTaperedTube(points, rStart, rEnd, tubular, radial, wobble, rng);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

/** Smooth catenary-like electrical wire. */
export function addWire(
  parent: THREE.Object3D,
  a: THREE.Vector3,
  b: THREE.Vector3,
  sag: number,
  radius: number,
  mat: THREE.Material,
  segments = 28
): THREE.Mesh {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const p = new THREE.Vector3().lerpVectors(a, b, t);
    p.y -= Math.sin(t * Math.PI) * sag;
    p.x += Math.sin(t * Math.PI * 2) * 0.035 * Math.sin(t * Math.PI);
    pts.push(p);
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 40, radius, 5, false), mat);
  mesh.castShadow = false;
  parent.add(mesh);
  return mesh;
}

export interface RectHole {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Extruded wall panel standing on the local X axis (width) with a jagged top edge.
 * Designed to be rotated into place.
 */
export function makeWall(
  width: number,
  height: number,
  thickness: number,
  mat: THREE.Material,
  opts: {
    holes?: RectHole[];
    jaggedTop?: number;
    jaggedBottom?: number;
    jaggedSide?: number;
    rng?: SeededRNG;
    leanTop?: number;
  } = {}
): THREE.Mesh {
  const rng = opts.rng ?? new SeededRNG(7);
  const hw = width / 2;
  const jt = opts.jaggedTop ?? 0;
  const jb = opts.jaggedBottom ?? 0;
  const shape = new THREE.Shape();
  shape.moveTo(-hw, jb * rng.range(-1, 1));
  shape.lineTo(hw, jb * rng.range(-1, 1));
  if (opts.leanTop) shape.lineTo(hw + opts.leanTop, height);
  else shape.lineTo(hw, height);
  const topPts = 12;
  for (let i = 0; i < topPts; i++) {
    const t = 1 - i / topPts;
    const x = -hw + width * t + (opts.leanTop ?? 0) * t;
    const notch =
      jt > 0
        ? -Math.abs(Math.sin(i * 2.17 + rng.range(0, 2))) * jt * rng.range(0.18, 1)
        : 0;
    shape.lineTo(x, height + notch);
  }
  shape.lineTo(-hw, height);
  if (opts.jaggedSide) {
    // collapse a ragged notch out of the left edge
    const notch = opts.jaggedSide;
    shape.lineTo(-hw + notch * 0.12, height * 0.78);
    shape.lineTo(-hw + notch * 0.92, height * 0.56);
    shape.lineTo(-hw + notch * 0.18, height * 0.34);
  }
  shape.lineTo(-hw, jb * rng.range(-1, 1));

  for (const h of opts.holes ?? []) {
    const path = new THREE.Path();
    path.moveTo(h.x - h.w / 2, h.y);
    path.lineTo(h.x - h.w / 2, h.y + h.h);
    path.lineTo(h.x + h.w / 2, h.y + h.h);
    path.lineTo(h.x + h.w / 2, h.y);
    path.closePath();
    shape.holes.push(path);
  }

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: false,
    steps: 1,
  });
  geo.translate(0, 0, -thickness / 2);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/** Horizontal irregular slab. Shape is in XZ plane, extrusion becomes thickness. */
export function makeSlab(
  points: [number, number][],
  thickness: number,
  mat: THREE.Material,
  holes: { x?: number; z?: number; r?: number; poly?: [number, number][] }[] = []
): THREE.Mesh {
  const shape = new THREE.Shape();
  points.forEach(([x, z], i) => {
    if (i === 0) shape.moveTo(x, z);
    else shape.lineTo(x, z);
  });
  shape.closePath();
  for (const h of holes) {
    const path = new THREE.Path();
    if (h.poly) {
      h.poly.forEach(([x, z], i) => {
        if (i === 0) path.moveTo(x, z);
        else path.lineTo(x, z);
      });
      path.closePath();
    } else {
      const r = h.r ?? 1;
      path.absarc(h.x ?? 0, h.z ?? 0, r, 0, TAU, false);
    }
    shape.holes.push(path);
  }
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: false,
    steps: 1,
  });
  geo.rotateX(PI / 2);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/** Scale UVs on a generated geometry so large concrete panels keep a pleasant texture grain. */
export function scaleUV(mesh: THREE.Mesh, su: number, sv = su): THREE.Mesh {
  const uv = mesh.geometry.attributes.uv as THREE.BufferAttribute | undefined;
  if (uv) {
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv);
    }
    uv.needsUpdate = true;
  }
  return mesh;
}

export function makeCircleShape(radius: number, segments = 20, jagged = 0, rng?: SeededRNG): [number, number][] {
  const pts: [number, number][] = [];
  const r = rng ?? new SeededRNG(2);
  for (let i = 0; i < segments; i++) {
    const a = (i / segments) * TAU;
    const rr = radius * (1 + (jagged ? r.range(-jagged, jagged) : 0));
    pts.push([Math.cos(a) * rr, Math.sin(a) * rr]);
  }
  return pts;
}

/** Thin rebar with a hooked, slightly bent end. */
export function addRebar(
  parent: THREE.Object3D,
  from: THREE.Vector3,
  dir: THREE.Vector3,
  length: number,
  mat: THREE.Material,
  radius = 0.045,
  rng?: SeededRNG
): THREE.Group {
  const g = new THREE.Group();
  const d = dir.clone().normalize();
  const mid = from.clone().addScaledVector(d, length * 0.64);
  const tip = mid
    .clone()
    .addScaledVector(d, length * 0.36)
    .add(new THREE.Vector3((rng?.range(-0.18, 0.18) ?? 0), (rng?.range(-0.2, 0.2) ?? 0), (rng?.range(-0.18, 0.18) ?? 0)));
  addTube(g, [from, mid, tip], radius, radius * 0.75, mat, 8, 5, 0, rng);
  const hookDir = new THREE.Vector3(d.y, -d.x, d.z * 0.4).normalize();
  const hookEnd = tip.clone().addScaledVector(hookDir, 0.26);
  addTube(g, [tip, hookEnd], radius * 0.75, radius * 0.62, mat, 6, 5, 0, rng);
  parent.add(g);
  return g;
}

/* ------------------------------------------------------------------ */
/* Vegetation geometry                                                 */
/* ------------------------------------------------------------------ */

function leafGeometry(length = 1, width = 0.48, fold = 0.16): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.bezierCurveTo(width * 1.25, length * 0.18, width, length * 0.72, 0, length);
  shape.bezierCurveTo(-width, length * 0.72, -width * 1.25, length * 0.18, 0, 0);
  const geo = new THREE.ShapeGeometry(shape, 4);
  // give the blade a shallow V-fold so it catches anime light
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    pos.setZ(i, Math.abs(x) * fold);
  }
  geo.computeVertexNormals();
  return geo;
}

export const LEAF_GEO = leafGeometry(1, 0.46);
export const SMALL_LEAF_GEO = leafGeometry(1, 0.52, 0.1);

/** Create one leafy cluster geometry by merging leaf blades on a rough sphere. */
export function makeLeafCluster(
  count: number,
  radius: number,
  leafLength: number,
  seed = 1
): THREE.BufferGeometry {
  const rng = new SeededRNG(seed);
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < count; i++) {
    const theta = rng.range(0, TAU);
    const phi = Math.acos(rng.range(-0.5, 1));
    const rr = radius * rng.range(0.6, 1.04);
    const pos = new THREE.Vector3(
      Math.sin(phi) * Math.cos(theta) * rr,
      Math.cos(phi) * rr * 0.8,
      Math.sin(phi) * Math.sin(theta) * rr
    );
    const g = LEAF_GEO.clone();
    const s = leafLength * rng.range(0.72, 1.3);
    const quat = new THREE.Quaternion().setFromEuler(
      new THREE.Euler(rng.range(-1.5, 1.5), rng.range(0, TAU), rng.range(-1.4, 1.4))
    );
    const m = new THREE.Matrix4().compose(
      pos,
      quat,
      new THREE.Vector3(s * rng.range(0.7, 1.25), s, s)
    );
    g.applyMatrix4(m);
    parts.push(g);
  }
  const merged = mergeGeometries(parts, false)!;
  merged.computeVertexNormals();
  return merged;
}

export function makeIvyCardCluster(seed = 5): THREE.BufferGeometry {
  const rng = new SeededRNG(seed);
  const parts: THREE.BufferGeometry[] = [];
  const n = 8;
  for (let i = 0; i < n; i++) {
    const g = SMALL_LEAF_GEO.clone();
    const s = rng.range(0.11, 0.22);
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(rng.range(-0.2, 0.2), rng.range(-0.15, 0.15), rng.range(-0.02, 0.1)),
      new THREE.Quaternion().setFromEuler(
        new THREE.Euler(rng.range(-0.45, 0.45), rng.range(0, TAU), rng.range(-0.5, 0.5))
      ),
      new THREE.Vector3(s, s, s)
    );
    g.applyMatrix4(m);
    parts.push(g);
  }
  return mergeGeometries(parts, false)!;
}

/** A fan of fern fronds. */
export function makeFernGeometry(seed = 4): THREE.BufferGeometry {
  const rng = new SeededRNG(seed);
  const parts: THREE.BufferGeometry[] = [];
  for (let f = 0; f < 7; f++) {
    const ang = rng.range(0, TAU);
    const len = rng.range(0.55, 1.15);
    const lean = rng.range(0.35, 0.95);
    const dx = Math.cos(ang);
    const dz = Math.sin(ang);
    // stem strip
    const stem = new THREE.BufferGeometry();
    const sw = 0.014;
    const verts = new Float32Array([
      -sw, 0, 0, sw, 0, 0, sw, len, 0, -sw, len, 0,
    ]);
    stem.setAttribute('position', new THREE.BufferAttribute(verts, 3));
    stem.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2));
    stem.setIndex([0, 1, 2, 0, 2, 3]);
    stem.computeVertexNormals();
    const tilt = new THREE.Matrix4().makeRotationX(-lean);
    const yaw = new THREE.Matrix4().makeRotationY(ang);
    stem.applyMatrix4(tilt);
    stem.applyMatrix4(yaw);
    parts.push(stem);

    const pairs = 8;
    for (let i = 1; i < pairs; i++) {
      const t = i / pairs;
      const y = len * t;
      const x = 0;
      for (const side of [-1, 1]) {
        const lg = SMALL_LEAF_GEO.clone();
        const s = (0.18 + t * 0.13) * rng.range(0.75, 1.05);
        const m = new THREE.Matrix4().compose(
          new THREE.Vector3(x, y, 0),
          new THREE.Quaternion().setFromEuler(
            new THREE.Euler(-1.25, side * 0.95 + ang, side * 0.12)
          ),
          new THREE.Vector3(s * 0.7, s, s)
        );
        lg.applyMatrix4(m);
        lg.applyMatrix4(tilt);
        lg.applyMatrix4(yaw);
        parts.push(lg);
      }
    }
  }
  return mergeGeometries(parts, false)!;
}

export function makeGrassTuft(seed = 6): THREE.BufferGeometry {
  const rng = new SeededRNG(seed);
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 9; i++) {
    const g = new THREE.BufferGeometry();
    const h = rng.range(0.22, 0.7);
    const w = rng.range(0.018, 0.038);
    const bend = rng.range(-0.2, 0.2);
    const z = rng.range(-0.08, 0.08);
    const verts = new Float32Array([
      -w, 0, z, w, 0, z, w * 0.35 + bend, h, z + bend * 0.4, -w * 0.35 + bend, h, z + bend * 0.4,
    ]);
    g.setAttribute('position', new THREE.BufferAttribute(verts, 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.rotateY(rng.range(0, TAU));
    g.translate(rng.range(-0.18, 0.18), 0, rng.range(-0.18, 0.18));
    g.computeVertexNormals();
    parts.push(g);
  }
  return mergeGeometries(parts, false)!;
}

export function makeFlowerGeometry(seed = 8): THREE.BufferGeometry {
  const rng = new SeededRNG(seed);
  const parts: THREE.BufferGeometry[] = [];
  // simple 5-petal blossom merged with a short stem
  for (let b = 0; b < 3; b++) {
    const ox = rng.range(-0.16, 0.16);
    const oz = rng.range(-0.16, 0.16);
    const oy = rng.range(0.25, 0.55);
    for (let p = 0; p < 5; p++) {
      const petal = new THREE.CircleGeometry(0.075, 5);
      const a = (p / 5) * TAU;
      petal.translate(0.0, 0.06, 0);
      petal.rotateZ(a);
      petal.translate(ox, oy, oz);
      petal.rotateX(-0.9);
      parts.push(petal);
    }
    const stem = new THREE.BufferGeometry();
    const w = 0.012;
    stem.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array([-w, 0, oz, w, 0, oz, w, oy, oz, -w, oy, oz]), 3)
    );
    stem.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2));
    stem.setIndex([0, 1, 2, 0, 2, 3]);
    stem.computeVertexNormals();
    parts.push(stem);
  }
  return mergeGeometries(parts, false)!;
}

export function makeBougainvilleaCluster(seed = 9): THREE.BufferGeometry {
  const rng = new SeededRNG(seed);
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 15; i++) {
    const petal = new THREE.CircleGeometry(0.09, 3);
    petal.scale(1.2, 1.0, 1);
    const ang = rng.range(0, TAU);
    petal.rotateZ(ang);
    petal.rotateY(rng.range(-0.8, 0.8));
    petal.rotateX(rng.range(-1.2, 1.2));
    petal.translate(rng.range(-0.3, 0.3), rng.range(-0.3, 0.3), rng.range(-0.3, 0.3));
    parts.push(petal);
    if (i % 3 === 0) {
      const leaf = SMALL_LEAF_GEO.clone();
      leaf.scale(0.18, 0.2, 0.18);
      leaf.rotateY(rng.range(0, TAU));
      leaf.rotateX(rng.range(-1, 1));
      leaf.translate(rng.range(-0.35, 0.35), rng.range(-0.3, 0.2), rng.range(-0.35, 0.35));
      parts.push(leaf);
    }
  }
  return mergeGeometries(parts, false)!;
}


/** Cluster of papery bougainvillea bracts, merged for instanced cascades. */
export function makeBougainvilleaBractCluster(
  bracts = 7,
  spread = 0.38,
  size = 0.2,
  seed = 1
): THREE.BufferGeometry {
  const rng = new SeededRNG(seed);
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < bracts; i++) {
    const g = createBougainvilleaGeo(size * rng.range(0.75, 1.25));
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(
        rng.range(-spread, spread),
        rng.range(-spread, spread) * 0.65,
        rng.range(-spread, spread)
      ),
      new THREE.Quaternion().setFromEuler(
        new THREE.Euler(rng.range(-1.2, 1.2), rng.range(0, TAU), rng.range(-1.2, 1.2))
      ),
      new THREE.Vector3(1, 1, 1)
    );
    g.applyMatrix4(m);
    parts.push(g);
  }
  const merged = mergeGeometries(parts, false)!;
  merged.computeVertexNormals();
  return merged;
}

/** Thin metal strip with a curve, used for bicycle frames and railings. */
export function rodMesh(
  a: THREE.Vector3,
  b: THREE.Vector3,
  r: number,
  mat: THREE.Material
): THREE.Mesh {
  const len = a.distanceTo(b);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 6), mat);
  m.castShadow = true;
  m.receiveShadow = true;
  m.position.copy(a).lerp(b, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  return m;
}

export function addRod(
  parent: THREE.Object3D,
  a: THREE.Vector3,
  b: THREE.Vector3,
  r: number,
  mat: THREE.Material
): THREE.Mesh {
  const m = rodMesh(a, b, r, mat);
  parent.add(m);
  return m;
}

export interface DecalSheet {
  texture: THREE.Texture;
  aspect: number;
}

export function makeSoftShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 63);
  g.addColorStop(0, 'rgba(16,36,30,0.65)');
  g.addColorStop(0.55, 'rgba(16,36,30,0.28)');
  g.addColorStop(1, 'rgba(16,36,30,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

export function makeDappleTexture(seed = 12): THREE.CanvasTexture {
  const rng = new SeededRNG(seed);
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 512);

  // Build crisp little leaf-shaped sun patches, grouped into dappled clusters.
  const drawLeafPatch = (cx: number, cy: number, size: number, alpha: number, rot: number) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.beginPath();
    ctx.moveTo(0, -size);
    ctx.bezierCurveTo(size * 0.62, -size * 0.35, size * 0.5, size * 0.45, 0, size);
    ctx.bezierCurveTo(-size * 0.5, size * 0.45, -size * 0.62, -size * 0.35, 0, -size);
    ctx.fillStyle = `rgba(255, 242, 192, ${alpha})`;
    ctx.fill();
    ctx.restore();
  };

  for (let cluster = 0; cluster < 46; cluster++) {
    const cx = rng.range(20, 492);
    const cy = rng.range(20, 492);
    const n = rng.int(3, 8);
    for (let i = 0; i < n; i++) {
      const a = rng.range(0, TAU);
      const d = rng.range(0, 44);
      drawLeafPatch(
        cx + Math.cos(a) * d,
        cy + Math.sin(a) * d,
        rng.range(7, 26),
        rng.range(0.18, 0.42),
        rng.range(0, TAU)
      );
    }
    // a couple of glinting cores
    const core = ctx.createRadialGradient(cx, cy, 0, cx, cy, rng.range(10, 22));
    core.addColorStop(0, 'rgba(255, 247, 214, 0.5)');
    core.addColorStop(0.7, 'rgba(255, 230, 165, 0.22)');
    core.addColorStop(1, 'rgba(255, 230, 165, 0)');
    ctx.fillStyle = core;
    ctx.fillRect(cx - 30, cy - 30, 60, 60);
  }
  // A few stray razor-thin slivers of light
  for (let i = 0; i < 16; i++) {
    ctx.save();
    ctx.translate(rng.range(0, 512), rng.range(0, 512));
    ctx.rotate(rng.range(0, TAU));
    ctx.fillStyle = `rgba(255, 246, 212, ${rng.range(0.16, 0.32)})`;
    ctx.beginPath();
    ctx.ellipse(0, 0, rng.range(1.5, 4), rng.range(12, 30), 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function makeParticleTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,250,222,1)');
  g.addColorStop(0.25, 'rgba(255,245,200,0.85)');
  g.addColorStop(0.7, 'rgba(255,240,180,0.22)');
  g.addColorStop(1, 'rgba(255,240,180,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function makeWaterEdgePebble(
  rng: SeededRNG,
  mat: THREE.Material,
  scale = 1
): THREE.Mesh {
  const geo = new THREE.IcosahedronGeometry(rng.range(0.12, 0.35) * scale, 1);
  const m = new THREE.Mesh(geo, mat);
  m.scale.y = rng.range(0.4, 0.65);
  m.rotation.set(rng.range(0, TAU), rng.range(0, TAU), rng.range(0, TAU));
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

export function mossCushion(
  rng: SeededRNG,
  mat: THREE.Material,
  scale = 1,
  seed = 3
): THREE.Mesh {
  const geo = createOrganicBlob(
    rng.range(0.35, 1.0) * scale,
    rng.range(0.10, 0.26) * scale,
    rng.range(0.35, 1.0) * scale,
    1,
    0.3,
    seed + rng.range(0, 5)
  );
  const m = new THREE.Mesh(geo, mat);
  m.rotation.y = rng.range(0, TAU);
  m.receiveShadow = true;
  m.castShadow = true;
  return m;
}

/** Create a simple glass shard geometry in local XY. */
export function glassShard(w: number, h: number, seed = 1): THREE.BufferGeometry {
  const rng = new SeededRNG(seed);
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(w * rng.range(0.5, 1), rng.range(-0.12, 0.12) * h);
  shape.lineTo(w * rng.range(0.15, 0.75), h * rng.range(0.5, 1));
  shape.closePath();
  return new THREE.ShapeGeometry(shape);
}

export function textPlane(
  w: number,
  h: number,
  mat: THREE.Material,
  x = 0,
  y = 0,
  z = 0
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  m.position.set(x, y, z);
  return m;
}

/** merge helper for generated geometry */
export function merge(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  return mergeGeometries(parts, false)!;
}
