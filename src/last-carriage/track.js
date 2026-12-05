/* 最后一节车厢 · 环形轨道、道床与轨枕 */
import * as THREE from 'three';
import { TRACK, WORLD } from './config.js';
import { MAT } from './materials.js';
import { makeRng } from './utils.js';

const _v = new THREE.Vector3();
const _v2 = new THREE.Vector3();

export class Track {
  constructor() {
    const pts = TRACK.points.map(([x, z]) => new THREE.Vector3(x, WORLD.trackY, z));
    this.curve = new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.5);
    this.curve.arcLengthDivisions = 2400;
    this.length = this.curve.getLength();
    this.gauge = TRACK.gauge;
    this.samples = 720;
    this.polyline = [];
    for (let i = 0; i < this.samples; i++) {
      const s = (i / this.samples) * this.length;
      this.polyline.push(this.pointAt(s));
    }
    this.sBackPortal = this.nearestS(2.30, -3.30);
    this.sGrandPortal = this.nearestS(4.38, -1.10);
    if (this.sGrandPortal < this.sBackPortal) this.sGrandPortal += this.length;
    this.tunnelLength = this.sGrandPortal - this.sBackPortal;
    this.sViaduct = this.nearestS(4.76, 1.98);
  }

  pointAt(s) {
    const u = (((s % this.length) + this.length) % this.length) / this.length;
    return this.curve.getPointAt(u);
  }

  tangentAt(s) {
    const u = (((s % this.length) + this.length) % this.length) / this.length;
    return this.curve.getTangentAt(u).setY(0).normalize();
  }

  normalAt(s) {
    const t = this.tangentAt(s);
    return new THREE.Vector3(-t.z, 0, t.x);
  }

  sample(s) {
    const pos = this.pointAt(s);
    const tangent = this.tangentAt(s);
    const normal = new THREE.Vector3(-tangent.z, 0, tangent.x);
    return { pos, tangent, normal, yaw: Math.atan2(tangent.x, tangent.z) };
  }

  nearestS(x, z) {
    let best = 0;
    let bestD = Infinity;
    for (let i = 0; i < this.samples; i++) {
      const s = (i / this.samples) * this.length;
      const p = this.pointAt(s);
      const d = (p.x - x) ** 2 + (p.z - z) ** 2;
      if (d < bestD) {
        bestD = d;
        best = s;
      }
    }
    return best;
  }

  /** 到轨道中心线的水平距离，用于地形压平 */
  distanceTo(x, z) {
    let best = Infinity;
    for (let i = 0; i < this.polyline.length; i += 2) {
      const p = this.polyline[i];
      const d = (p.x - x) ** 2 + (p.z - z) ** 2;
      if (d < best) best = d;
    }
    return Math.sqrt(best);
  }

  isInsideTunnel(s, margin = 0) {
    let u = ((s % this.length) + this.length) % this.length;
    let a = this.sBackPortal;
    let b = this.sGrandPortal;
    if (u < a) u += this.length;
    return u > a + margin && u < b - margin;
  }

  /** 列车是否被山体完全遮住 */
  isCarHidden(s, halfLength) {
    return this.isInsideTunnel(s + halfLength, 0.15) && this.isInsideTunnel(s - halfLength, 0.15);
  }

  build(scene) {
    const group = new THREE.Group();
    group.name = 'track';
    const rng = makeRng(4411);
    const L = this.length;

    // ---- 道床 ----
    const N = 640;
    const positions = [];
    const colors = [];
    const indices = [];
    const uvs = [];
    const xs = [-0.58, -0.46, 0.46, 0.58];
    const ys = [0.135, 0.30, 0.30, 0.135];
    const c = new THREE.Color();
    for (let i = 0; i <= N; i++) {
      const s = (i / N) * L;
      const { pos, normal } = this.sample(s);
      for (let j = 0; j < 4; j++) {
        const wobble = (j === 0 || j === 3 ? 1 : 0.88) + (rng() - 0.5) * 0.03;
        positions.push(
          pos.x + normal.x * xs[j] * wobble,
          ys[j] + (j === 1 || j === 2 ? 0.012 * Math.sin(s * 7.3) : 0),
          pos.z + normal.z * xs[j] * wobble
        );
        const n = 0.75 + rng() * 0.3;
        c.setRGB(0.52 * n, 0.49 * n, 0.43 * n);
        colors.push(c.r, c.g, c.b);
        uvs.push(j / 3, s * 2);
      }
    }
    for (let i = 0; i < N; i++) {
      const a = i * 4;
      const b = (i + 1) * 4;
      for (let j = 0; j < 3; j++) {
        indices.push(a + j, b + j, a + j + 1, a + j + 1, b + j, b + j + 1);
      }
    }
    const ballastGeo = new THREE.BufferGeometry();
    ballastGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    ballastGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    ballastGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    ballastGeo.setIndex(indices);
    ballastGeo.computeVertexNormals();
    const ballastMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.96,
      metalness: 0.02,
      envMapIntensity: 0.25,
    });
    const ballast = new THREE.Mesh(ballastGeo, ballastMat);
    ballast.receiveShadow = true;
    group.add(ballast);

    // ---- 轨枕 ----
    const sleeperCount = Math.floor(L / 0.2);
    const sleeperGeo = new THREE.BoxGeometry(0.82, 0.05, 0.15);
    const sleeperMat = new THREE.MeshStandardMaterial({
      color: 0x33291f,
      roughness: 0.95,
      envMapIntensity: 0.08,
    });
    const sleepers = new THREE.InstancedMesh(sleeperGeo, sleeperMat, sleeperCount);
    sleepers.instanceMatrix.setUsage(THREE.StaticDrawUsage);
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    for (let i = 0; i < sleeperCount; i++) {
      const s = (i / sleeperCount) * L;
      const { pos, tangent } = this.sample(s);
      dummy.position.set(pos.x, WORLD.trackY + 0.006, pos.z);
      dummy.rotation.set(0, Math.atan2(tangent.x, tangent.z), 0);
      dummy.updateMatrix();
      sleepers.setMatrixAt(i, dummy.matrix);
      const n = 0.72 + rng() * 0.5;
      color.setRGB(0.28 * n, 0.2 * n, 0.14 * n);
      sleepers.setColorAt(i, color);
    }
    sleepers.castShadow = true;
    sleepers.receiveShadow = true;
    group.add(sleepers);

    // ---- 钢轨 ----
    for (const side of [-1, 1]) {
      const pts = [];
      const steps = 620;
      for (let i = 0; i <= steps; i++) {
        const s = (i / steps) * L;
        const { pos, normal } = this.sample(s);
        pts.push(
          new THREE.Vector3(
            pos.x + normal.x * side * this.gauge * 0.5,
            WORLD.railTop - 0.021,
            pos.z + normal.z * side * this.gauge * 0.5
          )
        );
      }
      const railCurve = new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.5);
      const railGeo = new THREE.TubeGeometry(railCurve, 760, 0.023, 4, true);
      const railMat = new THREE.MeshStandardMaterial({
        color: 0x3b3733,
        roughness: 0.62,
        metalness: 0.35,
        envMapIntensity: 0.12,
      });
      const rail = new THREE.Mesh(railGeo, railMat);
      rail.castShadow = true;
      rail.receiveShadow = true;
      group.add(rail);
      // 锈色轨底
      const footPts = pts.map((p) => new THREE.Vector3(p.x, WORLD.railTop - 0.045, p.z));
      const foot = new THREE.Mesh(
        new THREE.TubeGeometry(
          new THREE.CatmullRomCurve3(footPts, true, 'catmullrom', 0.5),
          600,
          0.032,
          3,
          true
        ),
        new THREE.MeshStandardMaterial({
          color: 0x4a3524,
          roughness: 0.7,
          metalness: 0.6,
          envMapIntensity: 0.7,
        })
      );
      group.add(foot);
    }

    // ---- 道砟细石 ----
    const stoneCount = 1200;
    const stoneGeo = new THREE.DodecahedronGeometry(0.024, 0);
    const stoneMat = new THREE.MeshStandardMaterial({
      color: 0x6e6860,
      roughness: 0.92,
      envMapIntensity: 0.4,
    });
    const stones = new THREE.InstancedMesh(stoneGeo, stoneMat, stoneCount);
    for (let i = 0; i < stoneCount; i++) {
      const s = rng() * L;
      const { pos, normal } = this.sample(s);
      const off = (rng() - 0.5) * 0.9;
      dummy.position.set(
        pos.x + normal.x * off,
        WORLD.trackY + 0.018 + rng() * 0.02,
        pos.z + normal.z * off
      );
      dummy.rotation.set(rng() * 3, rng() * 3, rng() * 3);
      dummy.scale.set(0.7 + rng() * 1.6, 0.5 + rng() * 0.9, 0.7 + rng() * 1.4);
      dummy.updateMatrix();
      stones.setMatrixAt(i, dummy.matrix);
      const n = 0.7 + rng() * 0.5;
      color.setRGB(0.38 * n, 0.36 * n, 0.33 * n);
      stones.setColorAt(i, color);
    }
    stones.castShadow = false;
    stones.receiveShadow = true;
    group.add(stones);

    scene.add(group);
    this.group = group;
    return group;
  }
}
