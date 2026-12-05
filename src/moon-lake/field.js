import * as THREE from 'three';
import {
  SPEC,
  SHORE_CONTROLS,
  CRATERS,
  HABITAT,
  clamp,
  lerp,
  smoothstep,
  mulberry32,
} from './constants.js';

/* ------------------------------------------------------------------ */
/* Small deterministic noise field                                     */
/* ------------------------------------------------------------------ */

function hash2(x, y) {
  const n = Math.sin(x * 127.1 + y * 311.7 + 0.618) * 43758.5453123;
  return n - Math.floor(n);
}

function vnoise(x, y) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy);
  const b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1);
  const d = hash2(ix + 1, iy + 1);
  return lerp(lerp(a, b, ux), lerp(c, d, ux), uy);
}

export function fbm(x, y, octaves = 4, lac = 2.02, gain = 0.5) {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += amp * vnoise(x, y);
    norm += amp;
    x = x * lac + 17.31;
    y = y * lac - 9.73;
    amp *= gain;
  }
  return sum / norm;
}

function ridged(x, y) {
  return 1 - Math.abs(vnoise(x, y) * 2 - 1);
}

/* ------------------------------------------------------------------ */
/* Shoreline                                                           */
/* ------------------------------------------------------------------ */

function buildShoreSamples() {
  const points = SHORE_CONTROLS.map(([x, z]) => new THREE.Vector3(x, 0, z));
  const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal', 0.5);
  const segments = 190;
  const samples = [];
  for (let i = 0; i <= segments; i++) {
    const p = curve.getPoint(i / segments);
    p.x = clamp(p.x, -SPEC.innerX + 0.12, SPEC.innerX - 0.12);
    p.z = Math.min(SPEC.innerZ - 0.002, p.z);
    if (i > 0) {
      const prev = samples[i - 1];
      if (Math.hypot(p.x - prev.x, p.z - prev.z) < 1e-5) continue;
    }
    samples.push(new THREE.Vector2(p.x, p.z));
  }
  // Re-pin the front cut endpoints: the water must meet the cut exactly.
  samples[0].set(SHORE_CONTROLS[0][0], SPEC.innerZ);
  samples[samples.length - 1].set(
    SHORE_CONTROLS[SHORE_CONTROLS.length - 1][0],
    SPEC.innerZ
  );
  return samples;
}

function signedDistanceToShore(px, pz, samples) {
  let best = Number.POSITIVE_INFINITY;
  for (let i = 0; i < samples.length - 1; i++) {
    const a = samples[i];
    const b = samples[i + 1];
    const abx = b.x - a.x;
    const abz = b.y - a.y;
    const apx = px - a.x;
    const apz = pz - a.y;
    const len2 = abx * abx + abz * abz;
    let t = len2 > 1e-9 ? (apx * abx + apz * abz) / len2 : 0;
    t = clamp(t, 0, 1);
    const dx = apx - abx * t;
    const dz = apz - abz * t;
    const d2 = dx * dx + dz * dz;
    if (d2 < best) best = d2;
  }
  return Math.sqrt(best);
}

function pointInPolygon(px, pz, polygon) {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].x;
    const zi = polygon[i].y;
    const xj = polygon[j].x;
    const zj = polygon[j].y;
    if (zi > pz !== zj > pz) {
      const xCross = ((xj - xi) * (pz - zi)) / (zj - zi) + xi;
      if (px < xCross) inside = !inside;
    }
  }
  return inside;
}

/* ------------------------------------------------------------------ */
/* Field                                                               */
/* ------------------------------------------------------------------ */

// The stepped headland reaches from the west bank into the lake along this
// axis. The field only provides a low shelf under it; the visible steps are
// built as solid rock slabs.
export class MoonField {
  constructor() {
    this.shore = buildShoreSamples();
    // The open coast runs from one end of the front cut to the other. Closing
    // this loop directly along the front cut gives the lake its diagonal,
    // trough-like footprint and guarantees that it reaches the display edge.
    this.waterPolygon = this.shore.slice();
    this.shoreA = this.shore[0];
    this.shoreB = this.shore[this.shore.length - 1];
    this.nx = 300;
    this.nz = 230;
    this.xs = new Float32Array(this.nx + 1);
    this.zs = new Float32Array(this.nz + 1);
    this.heights = new Float32Array((this.nx + 1) * (this.nz + 1));
    this.underwater = new Float32Array((this.nx + 1) * (this.nz + 1));
    this.buildGrid();
  }

  insideWater(x, z) {
    // The lake is cut off by the display face. Points lying exactly on that
    // front edge still belong to the water body, otherwise the last terrain
    // and wall row turns into a dry lip that hides the water's thickness.
    if (z >= SPEC.innerZ - 0.0008) {
      const lo = Math.min(this.shoreA.x, this.shoreB.x);
      const hi = Math.max(this.shoreA.x, this.shoreB.x);
      if (x >= lo && x <= hi) return true;
    }
    return pointInPolygon(x, z, this.waterPolygon);
  }

  coastDistance(x, z) {
    return signedDistanceToShore(x, z, this.shore);
  }

  habitatFlatten(x, z) {
    const dx = (x + 3.28) / 2.78;
    const dz = (z + 2.88) / 1.92;
    const d = Math.sqrt(dx * dx + dz * dz);
    return 1 - smoothstep(0.5, 1.16, d);
  }

  craterDisplacement(x, z) {
    let delta = 0;
    for (const c of CRATERS) {
      const dx = x - c.x;
      const dz = z - c.z;
      const d = Math.sqrt(dx * dx + dz * dz) / c.r;
      if (d > 2.2) continue;
      const angle = Math.atan2(dz, dx);
      const irregular = 1 + (fbm(angle * 2.1 + c.seed, c.seed, 2) - 0.5) * 0.12;
      const t = d / irregular;
      const bowl = 1 - smoothstep(0.0, 0.83, t);
      const rim = Math.exp(-Math.pow((t - 0.92) / 0.155, 2));
      const ejecta = t > 1.0 ? Math.exp(-Math.pow((t - 1.32) / 0.55, 2)) * 0.28 : 0;
      delta += -c.depth * bowl + c.rim * rim + c.rim * ejecta;
    }
    return delta;
  }

  heightAt(x, z) {
    if (this.insideWater(x, z)) return this.basinHeight(x, z);
    return this.landHeight(x, z);
  }

  basinHeight(x, z) {
    const d = this.coastDistance(x, z);
    const macro = fbm(x * 0.185 + 3.7, z * 0.185 - 8.2, 4);
    const frontDeepening = smoothstep(2.4, 4.4, z) * 0.035;
    const basinNoise =
      (fbm(x * 0.30 + 1.2, z * 0.30 - 6.3, 2) - 0.5) * 0.075 +
      (fbm(x * 0.95 - 7.0, z * 0.95 + 2.4, 2) - 0.5) * 0.016;
    // The basin drops away quickly at the waterline. A very shallow shelf
    // would leave a contour band of bed almost at the surface, which reads as
    // a bright drawn line across the lake.
    // A short, steep shelf keeps the pale shallow band narrow; the body of
    // the lagoon then falls away quickly to its deep blue.
    const depth =
      0.145 +
      smoothstep(0.0, 0.55, d) * 0.20 +
      smoothstep(0.35, 1.85, d) * (0.62 + macro * 0.08 + frontDeepening) +
      basinNoise * 0.45;
    return clamp(SPEC.waterY - depth, 2.2, SPEC.waterY - 0.016);
  }

  landHeight(x, z) {
    const d = this.coastDistance(x, z);
    const macro = fbm(x * 0.185 + 3.7, z * 0.185 - 8.2, 4);
    const detail = fbm(x * 0.93 - 2.6, z * 0.93 + 5.9, 3);
    const grit = fbm(x * 3.7 + 12.0, z * 3.7 - 1.4, 2);

    let h =
      SPEC.waterY +
      0.105 +
      smoothstep(0.0, 1.0, d) * 0.19 +
      smoothstep(0.35, 2.55, d) * (macro * 0.34 + detail * 0.06 - 0.06) +
      (detail - 0.5) * 0.035 +
      (grit - 0.5) * 0.012;

    // A broad, quiet rise below the habitat. The habitat pad sits on this.
    const rearHill =
      Math.exp(
        -Math.pow((x + 4.4) / 2.9, 2) - Math.pow((z + 2.55) / 2.0, 2)
      ) * 0.22;
    h += rearHill;

    // A low bench under the stepped headland so its slabs are bedded into the
    // bank rather than resting on top of it.
    const bench = Math.exp(
      -Math.pow((x + 3.55) / 1.85, 2) - Math.pow((z - 1.35) / 1.45, 2)
    ) * 0.20;
    h += bench;

    // Impact craters never cross the shore; the lake is younger than them.
    const craterMask = smoothstep(0.38, 1.2, d);
    h += this.craterDisplacement(x, z) * craterMask;

    const flatten = this.habitatFlatten(x, z);
    if (flatten > 0.001) {
      const pad = SPEC.plateauY + (fbm(x * 1.6, z * 1.6, 2) - 0.5) * 0.016;
      h = lerp(h, pad, flatten);
    }

    return Math.max(h, SPEC.waterY + 0.048);
  }


  buildGrid() {
    const { nx, nz } = this;
    for (let ix = 0; ix <= nx; ix++) {
      this.xs[ix] = -SPEC.innerX + (ix / nx) * SPEC.innerW;
    }
    for (let iz = 0; iz <= nz; iz++) {
      this.zs[iz] = -SPEC.innerZ + (iz / nz) * SPEC.innerD;
    }
    for (let iz = 0; iz <= nz; iz++) {
      const z = this.zs[iz];
      for (let ix = 0; ix <= nx; ix++) {
        const x = this.xs[ix];
        const i = iz * (nx + 1) + ix;
        const h = this.heightAt(x, z);
        this.heights[i] = h;
        this.underwater[i] =
          this.insideWater(x, z) && h < SPEC.waterY - 0.008 ? 1 : 0;
      }
    }
  }

  index(ix, iz) {
    return iz * (this.nx + 1) + ix;
  }

  sampleHeight(x, z) {
    const fx = clamp((x + SPEC.innerX) / SPEC.innerW, 0, 1) * this.nx;
    const fz = clamp((z + SPEC.innerZ) / SPEC.innerD, 0, 1) * this.nz;
    const ix = Math.min(this.nx - 1, Math.floor(fx));
    const iz = Math.min(this.nz - 1, Math.floor(fz));
    const tx = fx - ix;
    const tz = fz - iz;
    const h00 = this.heights[this.index(ix, iz)];
    const h10 = this.heights[this.index(ix + 1, iz)];
    const h01 = this.heights[this.index(ix, iz + 1)];
    const h11 = this.heights[this.index(ix + 1, iz + 1)];
    return lerp(lerp(h00, h10, tx), lerp(h01, h11, tx), tz);
  }

  sampleUnderwater(x, z) {
    const fx = clamp((x + SPEC.innerX) / SPEC.innerW, 0, 1) * this.nx;
    const fz = clamp((z + SPEC.innerZ) / SPEC.innerD, 0, 1) * this.nz;
    const ix = Math.min(this.nx - 1, Math.floor(fx));
    const iz = Math.min(this.nz - 1, Math.floor(fz));
    const tx = fx - ix;
    const tz = fz - iz;
    const a = this.underwater[this.index(ix, iz)];
    const b = this.underwater[this.index(ix + 1, iz)];
    const c = this.underwater[this.index(ix, iz + 1)];
    const d = this.underwater[this.index(ix + 1, iz + 1)];
    return lerp(lerp(a, b, tx), lerp(c, d, tx), tz);
  }

  sampleSlope(x, z, e = 0.06) {
    const hx1 = this.sampleHeight(x + e, z);
    const hx0 = this.sampleHeight(x - e, z);
    const hz1 = this.sampleHeight(x, z + e);
    const hz0 = this.sampleHeight(x, z - e);
    return Math.hypot((hx1 - hx0) / (2 * e), (hz1 - hz0) / (2 * e));
  }

  sampleNormal(x, z, e = 0.06) {
    const hx1 = this.sampleHeight(x + e, z);
    const hx0 = this.sampleHeight(x - e, z);
    const hz1 = this.sampleHeight(x, z + e);
    const hz0 = this.sampleHeight(x, z - e);
    return new THREE.Vector3(
      -(hx1 - hx0) / (2 * e),
      1,
      -(hz1 - hz0) / (2 * e)
    ).normalize();
  }

  /* Depth normalised to 1.15 world units, plus a soft alpha mask. */
  makeWaterFieldTexture(width = 768, height = 540) {
    const mask = document.createElement('canvas');
    mask.width = width;
    mask.height = height;
    const ctx = mask.getContext('2d');
    ctx.clearRect(0, 0, width, height);
    ctx.beginPath();
    const sx = (x) => ((x + SPEC.innerX) / SPEC.innerW) * width;
    const sy = (z) => ((z + SPEC.innerZ) / SPEC.innerD) * height;
    this.shore.forEach((p, i) => {
      if (i === 0) ctx.moveTo(sx(p.x), sy(p.y));
      else ctx.lineTo(sx(p.x), sy(p.y));
    });
    ctx.closePath();
    ctx.filter = 'blur(1.15px)';
    ctx.fillStyle = '#fff';
    ctx.fill();
    ctx.filter = 'none';
    let image = ctx.getImageData(0, 0, width, height).data;
    // Anything that pokes above the waterline is dry, even if it lies inside
    // the lake's plan outline. This is what lets the stepped headland and the
    // far shore stand clear of the water surface.
    for (let y = 0; y < height; y++) {
      const z = -SPEC.innerZ + ((y + 0.5) / height) * SPEC.innerD;
      for (let x = 0; x < width; x++) {
        const wx = -SPEC.innerX + ((x + 0.5) / width) * SPEC.innerW;
        const i = (y * width + x) * 4;
        if (image[i + 3] === 0) continue;
        // Keep the water plane a comfortable distance below the dry bank.
        // Ending it at the waterline leaves a thin sheet of water drawn over
        // near-dry ground, which reads as a bright contour line along the shore.
        const ground = this.sampleHeight(wx, z);
        if (ground > SPEC.waterY - 0.085) image[i + 3] = 0;
      }
    }
    const data = new Uint8Array(width * height * 4);
    let maxDepth = 0.0001;
    const depthCache = new Float32Array(width * height);
    for (let y = 0; y < height; y++) {
      const z = -SPEC.innerZ + ((y + 0.5) / height) * SPEC.innerD;
      for (let x = 0; x < width; x++) {
        const wx = -SPEC.innerX + ((x + 0.5) / width) * SPEC.innerW;
        const i = y * width + x;
        const alpha = image[i * 4 + 3] / 255;
        let depth = 0;
        if (alpha > 0.01) {
          depth = Math.max(0, SPEC.waterY - this.sampleHeight(wx, z));
          maxDepth = Math.max(maxDepth, depth);
        }
        depthCache[i] = depth;
      }
    }
    // A soft, five-tap blur of the water mask. Without this the shoreline is
    // quantised to the texture grid and shows tiny stair-steps where a gentle
    // bank crosses the water level.
    {
      const mask = new Float32Array(width * height);
      for (let i = 0; i < width * height; i++) mask[i] = image[i * 4 + 3] / 255;
      const tmp = new Float32Array(width * height);
      const blur1d = (src, dst, horizontal) => {
        for (let y = 0; y < height; y++) {
          for (let x = 0; x < width; x++) {
            let sum = 0;
            for (let k = -3; k <= 3; k++) {
              const xx = horizontal ? Math.min(width - 1, Math.max(0, x + k)) : x;
              const yy = horizontal ? y : Math.min(height - 1, Math.max(0, y + k));
              sum += src[yy * width + xx];
            }
            dst[y * width + x] = sum / 7;
          }
        }
      };
      blur1d(mask, tmp, true);
      blur1d(tmp, mask, false);
      blur1d(mask, tmp, true);
      blur1d(tmp, mask, false);
      for (let i = 0; i < width * height; i++) {
        image[i * 4 + 3] = Math.round(clamp(mask[i], 0, 1) * 255);
      }
    }

    // Two light separable blurs remove the mid-frequency wobble in the bed and
    // leave one broad, gentle depth gradient across the lagoon.
    const tmp = new Float32Array(width * height);
    for (let pass = 0; pass < 2; pass++) {
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          let sum = 0;
          let cnt = 0;
          for (let k = -5; k <= 5; k++) {
            const xx = Math.min(width - 1, Math.max(0, x + k));
            sum += depthCache[y * width + xx];
            cnt++;
          }
          tmp[y * width + x] = sum / cnt;
        }
      }
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          let sum = 0;
          let cnt = 0;
          for (let k = -5; k <= 5; k++) {
            const yy = Math.min(height - 1, Math.max(0, y + k));
            sum += tmp[yy * width + x];
            cnt++;
          }
          depthCache[y * width + x] = sum / cnt;
        }
      }
    }
    maxDepth = Math.max(0.78, maxDepth);
    for (let i = 0; i < width * height; i++) {
      const x = i % width;
      const y = Math.floor(i / width);
      const alpha = image[i * 4 + 3];
      data[i * 4 + 0] = alpha;
      data[i * 4 + 1] = Math.round(clamp(depthCache[i] / maxDepth, 0, 1) * 255);
      data[i * 4 + 2] = 0;
      data[i * 4 + 3] = 255;
    }
    const texture = new THREE.DataTexture(data, width, height, THREE.RGBAFormat);
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.wrapS = THREE.ClampToEdgeWrapping;
    texture.wrapT = THREE.ClampToEdgeWrapping;
    texture.needsUpdate = true;
    texture.userData.maxDepth = maxDepth;
    return texture;
  }

  waterFieldUv() {
    return {
      minX: -SPEC.innerX,
      minZ: -SPEC.innerZ,
      width: SPEC.innerW,
      depth: SPEC.innerD,
    };
  }

  frontWaterSpan() {
    return {
      x0: this.shoreA.x,
      x1: this.shoreB.x,
      z: SPEC.innerZ,
    };
  }

  waterlinePoints(n = 190) {
    // The plan polygon is the lake's broad outline, but the ground rises
    // gradually, so the real waterline sits a little inside it. March from the
    // outline toward the lake centre and keep the point where the ground
    // crosses the water level. This is the line the water and the wet shore
    // actually share.
    const cx = 1.55;
    const cz = 0.35;
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const a = this.shore[Math.min(this.shore.length - 1, Math.round((i / n) * (this.shore.length - 1)))];
      let lo = 0;
      let hi = 1;
      const dryAtOutline = this.sampleHeight(a.x, a.y) > SPEC.waterY - 0.004;
      if (!dryAtOutline) {
        pts.push(new THREE.Vector2(a.x, a.y));
        continue;
      }
      // binary search for the crossing along outline -> centre
      for (let k = 0; k < 18; k++) {
        const mid = (lo + hi) * 0.5;
        const x = a.x + (cx - a.x) * mid;
        const z = a.y + (cz - a.y) * mid;
        if (this.sampleHeight(x, z) > SPEC.waterY - 0.004) lo = mid;
        else hi = mid;
      }
      const t = hi;
      pts.push(
        new THREE.Vector2(a.x + (cx - a.x) * t, a.y + (cz - a.y) * t)
      );
    }
    return pts;
  }

  coastlinePoints(step = 2) {
    const pts = [];
    for (let i = 0; i < this.shore.length; i += step) pts.push(this.shore[i]);
    if (pts[pts.length - 1] !== this.shore[this.shore.length - 1]) {
      pts.push(this.shore[this.shore.length - 1]);
    }
    return pts;
  }

  randomDryPoint(rng, { margin = 0.5, minSlope = 0, avoid = [], waterGap = 0.35 } = {}) {
    for (let attempts = 0; attempts < 220; attempts++) {
      const x = (rng() * 2 - 1) * (SPEC.innerX - margin);
      const z = (rng() * 2 - 1) * (SPEC.innerZ - margin);
      if (this.insideWater(x, z)) continue;
      if (this.coastDistance(x, z) < waterGap) continue;
      const h = this.sampleHeight(x, z);
      if (h < SPEC.waterY + 0.08) continue;
      if (this.habitatFlatten(x, z) > 0.2) continue;
      if (this.sampleSlope(x, z) > 1.35) continue;
      let blocked = false;
      for (const a of avoid) {
        if (Math.hypot(x - a.x, z - a.z) < a.r) {
          blocked = true;
          break;
        }
      }
      if (blocked) continue;
      return { x, z, h };
    }
    return null;
  }
}

export function buildTerrainGeometry(field) {
  const { nx, nz, xs, zs, heights } = field;
  const vertexCount = (nx + 1) * (nz + 1);
  const positions = new Float32Array(vertexCount * 3);
  const uvs = new Float32Array(vertexCount * 2);
  const colors = new Float32Array(vertexCount * 3);
  const underwater = new Float32Array(vertexCount);
  const colorsObj = {
    dust: new THREE.Color('#a4a7a2'),
    pale: new THREE.Color('#b8bab4'),
    shadow: new THREE.Color('#696d6c'),
    basalt: new THREE.Color('#5e6669'),
    warm: new THREE.Color('#8a8276'),
    wet: new THREE.Color('#7d7b6f'),
    shore: new THREE.Color('#7c796c'),
    lagoon: new THREE.Color('#65716c'),
    deep: new THREE.Color('#4c5b59'),
  };

  for (let iz = 0; iz <= nz; iz++) {
    for (let ix = 0; ix <= nx; ix++) {
      const i = iz * (nx + 1) + ix;
      const x = xs[ix];
      const z = zs[iz];
      const h = heights[i];
      positions[i * 3 + 0] = x;
      positions[i * 3 + 1] = h;
      positions[i * 3 + 2] = z;
      uvs[i * 2 + 0] = (x + SPEC.innerX) / SPEC.innerW;
      uvs[i * 2 + 1] = (z + SPEC.innerZ) / SPEC.innerD;
      const uw = field.underwater[i];
      underwater[i] = uw;

      const slope = field.sampleSlope(x, z, 0.055);
      const n1 = fbm(x * 0.56 + 1.5, z * 0.56 - 3.0, 3);
      const n2 = fbm(x * 2.15 - 6.4, z * 2.15 + 1.2, 2);
      const crater = field.craterDisplacement(x, z);
      const coast = field.coastDistance(x, z);

      const c = new THREE.Color();
      if (uw > 0.5) {
        const deepMix = smoothstep(SPEC.waterY - 0.16, SPEC.waterY - 0.82, h);
        c.copy(colorsObj.lagoon).lerp(colorsObj.deep, deepMix * 0.55);
        c.offsetHSL(0.0, -0.03, (n2 - 0.5) * 0.055 + (n1 - 0.5) * 0.035);
        c.lerp(colorsObj.wet, (1 - smoothstep(0, 0.55, SPEC.waterY - h)) * 0.32);
      } else {
        const dust = colorsObj.dust.clone();
        dust.offsetHSL(0.0, 0.0, (n1 - 0.5) * 0.12 + (n2 - 0.5) * 0.035);
        dust.lerp(colorsObj.warm, smoothstep(0.48, 0.76, n1) * 0.24);
        const steep = smoothstep(0.35, 1.15, slope);
        dust.lerp(colorsObj.basalt, steep * 0.62);
        if (crater < -0.02) dust.multiplyScalar(0.91);
        if (crater > 0.035) dust.lerp(colorsObj.pale, 0.12);
        c.copy(dust);
      }
      colors[i * 3 + 0] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }
  }

  const indices = [];
  for (let iz = 0; iz < nz; iz++) {
    for (let ix = 0; ix < nx; ix++) {
      const a = iz * (nx + 1) + ix;
      const b = a + 1;
      const c = a + (nx + 1);
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.setAttribute('aUnderwater', new THREE.BufferAttribute(underwater, 1));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}

export function shorelineRibbon(field, y, width = 0.018) {
  const pts = field.coastlinePoints(1);
  const positions = [];
  const indices = [];
  const count = pts.length;
  for (let i = 0; i < count; i++) {
    const p = pts[i];
    const pn = pts[Math.min(i + 1, count - 1)];
    const pp = pts[Math.max(i - 1, 0)];
    let tx = pn.x - pp.x;
    let tz = pn.y - pp.y;
    const l = Math.hypot(tx, tz) || 1;
    tx /= l;
    tz /= l;
    const nx = -tz;
    const nz = tx;
    const fade = Math.sin((i / (count - 1)) * Math.PI) * 0.35 + 0.65;
    positions.push(p.x + nx * width * fade, y, p.y + nz * width * fade);
    positions.push(p.x - nx * width * fade, y, p.y - nz * width * fade);
  }
  for (let i = 0; i < count - 1; i++) {
    const a = i * 2;
    indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}
