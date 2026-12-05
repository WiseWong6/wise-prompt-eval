// Small shared helpers: seeded randomness, periodic noise, canvas textures.
import * as THREE from 'three';

export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
export const damp = (cur, target, lambda, dt) => lerp(cur, target, 1 - Math.exp(-lambda * dt));
export const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const TAU = Math.PI * 2;

/** Deterministic PRNG so the swamp is identical on every visit. */
export function makeRng(seed) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  next.range = (lo, hi) => lo + (hi - lo) * next();
  next.int = (n) => Math.floor(next() * n);
  next.pick = (list) => list[Math.floor(next() * list.length)];
  next.sign = () => (next() < 0.5 ? -1 : 1);
  return next;
}

/** Stateless hash in [0,1) from two numbers, handy for per-position jitter. */
export function hash2(x, y) {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Smooth non-repeating value noise in [-1, 1], for scattering things over the map. */
export function noise2(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  return lerp(
    lerp(hash2(ix, iy), hash2(ix + 1, iy), u),
    lerp(hash2(ix, iy + 1), hash2(ix + 1, iy + 1), u), v,
  ) * 2 - 1;
}

/** A flat grid for "what is near this point" questions. */
export class Grid {
  constructor(cell) {
    this.cell = cell;
    this.map = new Map();
  }
  key(x, z) {
    return `${Math.floor(x / this.cell)},${Math.floor(z / this.cell)}`;
  }
  add(x, z, item) {
    const k = this.key(x, z);
    let list = this.map.get(k);
    if (!list) this.map.set(k, (list = []));
    list.push(item);
  }
  /** Call fn(item) for everything stored within `radius` metres of (x, z). */
  query(x, z, radius, fn) {
    const c = this.cell;
    const x0 = Math.floor((x - radius) / c), x1 = Math.floor((x + radius) / c);
    const z0 = Math.floor((z - radius) / c), z1 = Math.floor((z + radius) / c);
    for (let i = x0; i <= x1; i++) {
      for (let j = z0; j <= z1; j++) {
        const list = this.map.get(`${i},${j}`);
        if (list) for (const it of list) fn(it);
      }
    }
  }
}

/**
 * Tileable 2D gradient (Perlin) noise in [-1, 1].
 * Coordinates are in lattice units and wrap every `period` cells, so a texture
 * sampled from it repeats without a seam.
 */
export function periodicNoise(seed, period) {
  const grad = new Float32Array(period * period * 2);
  const rng = makeRng(seed);
  for (let i = 0; i < period * period; i++) {
    const a = rng() * TAU;
    grad[i * 2] = Math.cos(a);
    grad[i * 2 + 1] = Math.sin(a);
  }
  const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  const g = (ix, iy, dx, dy) => {
    const j = ((iy % period) + period) % period;
    const i = ((ix % period) + period) % period;
    const k = (j * period + i) * 2;
    return grad[k] * dx + grad[k + 1] * dy;
  };
  return (x, y) => {
    const ix = Math.floor(x), iy = Math.floor(y);
    const fx = x - ix, fy = y - iy;
    const u = fade(fx), v = fade(fy);
    const n00 = g(ix, iy, fx, fy), n10 = g(ix + 1, iy, fx - 1, fy);
    const n01 = g(ix, iy + 1, fx, fy - 1), n11 = g(ix + 1, iy + 1, fx - 1, fy - 1);
    return lerp(lerp(n00, n10, u), lerp(n01, n11, u), v) * 1.42;
  };
}

export function makeCanvas(w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return { canvas, ctx: canvas.getContext('2d', { willReadFrequently: true }) };
}

export function canvasTexture(canvas, { srgb = true, repeat = true, aniso = 8 } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  if (repeat) tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = aniso;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  return tex;
}

/**
 * Alpha-tested foliage thins out in the distance because box-filtered mipmaps
 * average sparse strokes below the alpha-test threshold. Rebuild the mip chain
 * by hand and boost each level's alpha back toward the coverage of level 0, so
 * a canopy keeps its silhouette far from the camera.
 */
export function coverageTexture(canvas, { boost = 2.4, srgb = true } = {}) {
  const w = canvas.width, h = canvas.height;
  const src = canvas.getContext('2d').getImageData(0, 0, w, h).data;
  const flip = (data, ww, hh) => {
    const out = new Uint8Array(data.length);
    const row = ww * 4;
    for (let y = 0; y < hh; y++) out.set(data.subarray((hh - 1 - y) * row, (hh - y) * row), y * row);
    return out;
  };
  const levels = [{ data: flip(src, w, h), width: w, height: h }];
  let ref = 0;
  for (let i = 3; i < src.length; i += 4) ref += src[i];
  ref /= w * h;
  let cw = w, ch = h, cur = src;
  while (cw > 1 && ch > 1) {
    const nw = Math.max(1, cw >> 1), nh = Math.max(1, ch >> 1);
    const next = new Uint8Array(nw * nh * 4);
    let sum = 0;
    for (let y = 0; y < nh; y++) {
      for (let x = 0; x < nw; x++) {
        let r = 0, g = 0, b = 0, a = 0, n = 0;
        for (let dy = 0; dy < 2; dy++) {
          const sy = Math.min(ch - 1, y * 2 + dy);
          for (let dx = 0; dx < 2; dx++) {
            const sx = Math.min(cw - 1, x * 2 + dx);
            const k = (sy * cw + sx) * 4, pa = cur[k + 3] / 255;
            r += cur[k] * pa; g += cur[k + 1] * pa; b += cur[k + 2] * pa; a += cur[k + 3];
            n++;
          }
        }
        a /= n;
        const scale = a > 0 ? 255 / a : 0; // un-premultiply
        const o = (y * nw + x) * 4;
        next[o] = Math.min(255, (r / n) * scale);
        next[o + 1] = Math.min(255, (g / n) * scale);
        next[o + 2] = Math.min(255, (b / n) * scale);
        next[o + 3] = a;
        sum += a;
      }
    }
    const mean = sum / (nw * nh * 255);
    const k = mean > 0 ? clamp(ref / mean, 1, boost) : 1;
    for (let i = 3; i < next.length; i += 4) next[i] = Math.min(255, next[i] * k);
    cur = next;
    cw = nw; ch = nh;
    levels.push({ data: flip(next, cw, ch), width: cw, height: ch });
  }
  const tex = new THREE.DataTexture(levels[0].data, w, h, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.mipmaps = levels.slice(1);
  tex.generateMipmaps = false;
  tex.flipY = false;
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

/** Thin slab swept along a polyline: gunwales, rails, rub strakes. */
export function sweepBar(points, width, height) {
  const pos = [], nrm = [], uv = [], idx = [];
  const up = new THREE.Vector3(0, 1, 0);
  const tan = new THREE.Vector3(), side = new THREE.Vector3();
  const corners = [[-1, 1], [1, 1], [1, -1], [-1, -1]];
  const faceN = [[0, 1], [1, 0], [0, -1], [-1, 0]]; // outward normal per face, in (side, up) units
  const n = points.length;
  for (let i = 0; i < n; i++) {
    const p = points[i];
    tan.subVectors(points[Math.min(i + 1, n - 1)], points[Math.max(i - 1, 0)]).normalize();
    side.crossVectors(tan, up).normalize();
    for (let f = 0; f < 4; f++) {
      for (const k of [f, (f + 1) % 4]) {
        const [sx, sy] = corners[k];
        pos.push(p.x + side.x * sx * width * 0.5, p.y + sy * height * 0.5, p.z + side.z * sx * width * 0.5);
        nrm.push(side.x * faceN[f][0], faceN[f][1], side.z * faceN[f][0]);
        uv.push(i / (n - 1), k === f ? 0 : 1);
      }
    }
  }
  for (let i = 0; i < n - 1; i++) {
    for (let f = 0; f < 4; f++) {
      const a = (i * 4 + f) * 2, b = ((i + 1) * 4 + f) * 2;
      idx.push(a, b + 1, b, a, a + 1, b + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  return geo;
}

/**
 * Collapse every static mesh in a group into one mesh per material, transforms baked in.
 * A model built from seventy handy little boxes costs seventy draws; after this it costs
 * as many as it has materials.
 */
export function mergeByMaterial(group) {
  group.updateMatrixWorld(true);
  const inverse = group.matrixWorld.clone().invert();
  const buckets = new Map();
  for (const child of group.children) {
    if (!child.isMesh) continue;
    const g = child.geometry.index ? child.geometry.toNonIndexed() : child.geometry.clone();
    g.applyMatrix4(inverse.clone().multiply(child.matrixWorld));
    for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    if (!g.attributes.normal) g.computeVertexNormals();
    let bucket = buckets.get(child.material);
    if (!bucket) buckets.set(child.material, (bucket = { list: [], cast: false, receive: false }));
    bucket.list.push(g);
    bucket.cast ||= child.castShadow;
    bucket.receive ||= child.receiveShadow;
    group.remove(child);
  }
  for (const [material, { list, cast, receive }] of buckets) {
    const merged = new THREE.BufferGeometry();
    for (const name of ['position', 'normal', 'uv']) {
      const size = list[0].attributes[name].itemSize;
      const total = list.reduce((n, g) => n + g.attributes[name].array.length, 0);
      const array = new Float32Array(total);
      let offset = 0;
      for (const g of list) {
        array.set(g.attributes[name].array, offset);
        offset += g.attributes[name].array.length;
      }
      merged.setAttribute(name, new THREE.BufferAttribute(array, size));
    }
    const mesh = new THREE.Mesh(merged, material);
    mesh.castShadow = cast;
    mesh.receiveShadow = receive;
    group.add(mesh);
  }
  return group;
}

/** Compose a TRS matrix from position, Y rotation and scale, written into a Float32Array. */
const _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
const _m = new THREE.Matrix4();
export function writeMatrix(out, o, x, y, z, rx, ry, rz, sx, sy, sz) {
  _p.set(x, y, z);
  _e.set(rx, ry, rz, 'YXZ');
  _q.setFromEuler(_e);
  _s.set(sx, sy, sz);
  _m.compose(_p, _q, _s);
  _m.toArray(out, o);
}
