import * as THREE from 'three';
import type { Palette } from './materials';
import { meshBox, mulberry32, valueNoise } from './utils';
import { heightAt, SEA_Y, isWaterAt, sampleShoreline } from './terrain';

interface RockSpec {
  x: number;
  z: number;
  sx: number;
  sy: number;
  sz: number;
  rot: number;
  seed: number;
  wet?: boolean;
}

function makeRock(palette: Palette, spec: RockSpec) {
  const rng = mulberry32(spec.seed);
  const geo = new THREE.IcosahedronGeometry(1, 2);
  const pos = geo.attributes.position;
  const colors: number[] = [];
  const base = new THREE.Color('#83745f');
  const dark = new THREE.Color('#5e5246');
  const warm = new THREE.Color('#9c836b');
  const moss = new THREE.Color('#737950');
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const n = valueNoise(x * 2.1 + spec.seed * 0.11, z * 2.1 - y * 1.3);
    const n2 = valueNoise(x * 5.2 - 2.2, y * 5.2 + z * 2.7);
    const ridge = (n - 0.5) * 0.5 + (n2 - 0.5) * 0.2;
    const r = 1 + ridge;
    pos.setXYZ(i, x * r, y * r, z * r);
    let col = base.clone();
    if (y > 0.08 && n2 > 0.52) col.lerp(moss, 0.2 + n * 0.3);
    if (y < -0.12) col.lerp(dark, 0.72);
    if (x + z > 0.55) col.lerp(warm, 0.28);
    col.offsetHSL(0, 0, (rng() - 0.5) * 0.045);
    colors.push(col.r, col.g, col.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.98, flatShading: true });
  const mesh = new THREE.Mesh(geo, mat);
  const yBase = spec.wet ? -0.24 : heightAt(spec.x, spec.z) - spec.sy * 0.22;
  mesh.position.set(spec.x, yBase, spec.z);
  mesh.rotation.set(rng() * 0.5, spec.rot, rng() * 0.25);
  mesh.scale.set(spec.sx, spec.sy, spec.sz);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function makePebbles(palette: Palette) {
  const rng = mulberry32(8123);
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: '#9c8a72', roughness: 0.95, flatShading: true });
  const geo = new THREE.DodecahedronGeometry(1, 0);
  const list: { x: number; z: number; s: number; y: number }[] = [];
  for (let i = 0; i < 90; i++) {
    const x = (rng() * 2 - 1) * 8.1;
    const z = -6.1 + rng() * 9.0;
    if (!isWaterAt(x, z) && heightAt(x, z) > 0.06) continue;
    list.push({ x, z, s: 0.025 + rng() * 0.045, y: heightAt(x, z) + 0.01 });
  }
  const inst = new THREE.InstancedMesh(geo, mat, list.length);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < list.length; i++) {
    dummy.position.set(list[i].x, Math.max(SEA_Y - 0.35, list[i].y), list[i].z);
    dummy.scale.set(list[i].s, list[i].s * 0.5, list[i].s * 0.8);
    dummy.rotation.set(rng() * Math.PI, rng() * Math.PI, rng() * Math.PI);
    dummy.updateMatrix();
    inst.setMatrixAt(i, dummy.matrix);
  }
  inst.instanceMatrix.needsUpdate = true;
  inst.receiveShadow = true;
  group.add(inst);
  return group;
}

function flagstone(
  palette: Palette,
  x: number,
  z: number,
  sx: number,
  sz: number,
  rot: number,
  y?: number
) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.055, 7), palette.paving);
  m.scale.set(sx, 1, sz);
  m.rotation.y = rot;
  m.position.set(x, (y ?? heightAt(x, z) + 0.03), z);
  m.receiveShadow = true;
  m.castShadow = true;
  return m;
}

function makePaths(palette: Palette) {
  const group = new THREE.Group();
  const rng = mulberry32(221);
  // The seaward approach: broad, informal stone paving from stair foot to dock.
  const seaward: [number, number, number, number][] = [
    [0.42, 0.64, 0.36, 0.29],
    [0.78, 0.47, 0.33, 0.25],
    [1.12, 0.34, 0.33, 0.24],
    [1.45, 0.26, 0.31, 0.23],
    [1.72, 0.18, 0.3, 0.23],
  ];
  for (const [x, z, sx, sz] of seaward) {
    group.add(flagstone(palette, x, z, sx, sz, rng() * Math.PI, heightAt(x, z) + 0.04));
  }
  // The right branch to the fisherman's cottage and the boat landing.
  const right: [number, number, number, number][] = [
    [1.95, 0.1, 0.28, 0.21],
    [2.22, 0.13, 0.26, 0.2],
    [2.52, 0.2, 0.27, 0.2],
    [2.8, 0.32, 0.26, 0.19],
    [3.08, 0.44, 0.25, 0.2],
  ];
  for (const [x, z, sx, sz] of right) {
    group.add(flagstone(palette, x, z, sx, sz, rng() * Math.PI, heightAt(x, z) + 0.045));
  }
  // A quieter lane climbing left through the olive trees.
  const left: [number, number, number, number][] = [
    [-0.55, 0.5, 0.3, 0.23],
    [-0.92, 0.15, 0.28, 0.22],
    [-1.33, -0.15, 0.28, 0.2],
    [-1.73, -0.42, 0.27, 0.2],
    [-2.12, -0.72, 0.26, 0.2],
    [-2.52, -1.0, 0.25, 0.18],
    [-2.95, -1.32, 0.26, 0.19],
    [-3.35, -1.56, 0.25, 0.18],
    [-3.82, -1.75, 0.24, 0.18],
  ];
  for (const [x, z, sx, sz] of left) {
    group.add(flagstone(palette, x, z, sx, sz, rng() * Math.PI, heightAt(x, z) + 0.04));
  }
  // Right-hand uphill lane toward the taller right house.
  const rightUp: [number, number, number, number][] = [
    [2.4, -0.9, 0.24, 0.18],
    [2.9, -1.25, 0.24, 0.18],
    [3.45, -1.55, 0.23, 0.18],
    [3.9, -1.87, 0.23, 0.18],
  ];
  for (const [x, z, sx, sz] of rightUp) {
    group.add(flagstone(palette, x, z, sx, sz, rng() * Math.PI, heightAt(x, z) + 0.05));
  }

  // Short, worn approaches at the remaining doors.
  const approaches: [number, number, number, number, number][] = [
    // left upper house
    [-4.25, -1.82, 0.24, 0.18, -0.2],
    [-4.63, -1.74, 0.22, 0.17, 0.2],
    [-5.0, -1.66, 0.21, 0.16, -0.1],
    // lower left house
    [-5.18, -0.16, 0.2, 0.16, 0.3],
    [-5.32, 0.08, 0.19, 0.15, -0.1],
    [-5.41, 0.32, 0.18, 0.15, 0.2],
    // flat-roof house
    [4.72, 0.38, 0.2, 0.15, 0.1],
    [4.95, 0.46, 0.19, 0.15, -0.2],
    [5.2, 0.51, 0.18, 0.14, 0.15],
    [5.36, 0.53, 0.17, 0.13, 0.0],
  ];
  for (const [x, z, sx, sz, rot] of approaches) {
    if (heightAt(x, z) > -0.05) group.add(flagstone(palette, x, z, sx, sz, rot, Math.max(heightAt(x, z) + 0.035, 0.12)));
  }

  // A shadowed stone retaining wall under the villa terrace, with a clear
  // central opening for the stair.
  for (let i = 0; i < 9; i++) {
    const x = -2.65 + i * 0.29;
    if (Math.abs(x - 0.2) < 0.8) continue;
    const z = -1.92;
    const h = 0.26 + (i % 3) * 0.08;
    const block = new THREE.Mesh(new THREE.BoxGeometry(0.34, h, 0.3), palette.stoneWarm);
    block.position.set(x, heightAt(x, z) + h / 2 - 0.08, z);
    block.rotation.y = (rng() - 0.5) * 0.06;
    block.castShadow = true;
    block.receiveShadow = true;
    group.add(block);
  }

  return group;
}

function makeGardenWall(palette: Palette) {
  const group = new THREE.Group();
  const rng = mulberry32(1551);
  const base = heightAt(-5.15, -1.6);
  for (let i = 0; i < 6; i++) {
    const x = -5.15 - i * 0.29;
    const z = -1.55 + i * 0.1;
    const h = 0.55 + (i % 2) * 0.12;
    const block = new THREE.Mesh(new THREE.BoxGeometry(0.3, h, 0.36), palette.stoneWarm);
    block.position.set(x, base + h / 2 - 0.1, z);
    block.rotation.y = 0.18 + (rng() - 0.5) * 0.1;
    block.castShadow = true;
    block.receiveShadow = true;
    group.add(block);
  }
  return group;
}

function makeSeaGrass() {
  const rng = mulberry32(6401);
  const positions: number[] = [];
  const indices: number[] = [];
  let v = 0;
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.3;
    const dx = Math.cos(a) * 0.045;
    const dz = Math.sin(a) * 0.045;
    const h = 0.32 + (i % 3) * 0.12;
    positions.push(-dx, 0, -dz, dx, 0, dz, dx * 0.1, h, dz * 0.1);
    indices.push(v, v + 1, v + 2);
    v += 3;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({
    color: '#40664f',
    roughness: 0.95,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.88,
  });
  const patches: [number, number, number, number][] = [
    [-5.1, 2.9, 1.2, 0.25],
    [4.95, 2.35, 0.9, 0.22],
    [-3.55, 4.15, 0.75, 0.2],
    [1.6, 5.55, 0.7, 0.18],
    [6.5, 4.15, 0.5, 0.16],
  ];
  const group = new THREE.Group();
  for (const [cx, cz, radius, baseScale] of patches) {
    const count = 44;
    const inst = new THREE.InstancedMesh(geo, mat, count);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < count; i++) {
      const a = rng() * Math.PI * 2;
      const r = Math.sqrt(rng()) * radius;
      const x = cx + Math.cos(a) * r;
      const z = cz + Math.sin(a) * r * 0.7;
      const bed = heightAt(x, z);
      if (bed > -0.12) {
        dummy.position.set(0, -6, 0);
        dummy.scale.set(0, 0, 0);
        dummy.rotation.set(0, 0, 0);
      } else {
        dummy.position.set(x, bed + 0.02, z);
        const s = baseScale * (0.55 + rng() * 0.9);
        dummy.scale.set(s, s * (0.7 + rng() * 0.8), s);
        dummy.rotation.set(0, rng() * Math.PI * 2, (rng() - 0.5) * 0.18);
      }
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    group.add(inst);
  }
  return group;
}

export function buildProps(palette: Palette) {
  const group = new THREE.Group();
  group.name = 'props';

  const rocks: RockSpec[] = [
    { x: -6.78, z: 2.02, sx: 0.72, sy: 0.58, sz: 0.62, rot: 0.4, seed: 11 },
    { x: -7.38, z: 1.18, sx: 0.72, sy: 0.56, sz: 0.66, rot: -0.3, seed: 12 },
    { x: -5.92, z: 2.26, sx: 0.54, sy: 0.4, sz: 0.5, rot: 0.9, seed: 13 },
    { x: -7.78, z: 2.14, sx: 0.42, sy: 0.3, sz: 0.48, rot: 0.2, seed: 14 },
    { x: -6.08, z: 0.92, sx: 0.38, sy: 0.28, sz: 0.34, rot: 1.3, seed: 15 },
    { x: -6.38, z: 1.62, sx: 0.46, sy: 0.32, sz: 0.42, rot: 1.1, seed: 16 },
    { x: -5.2, z: 1.95, sx: 0.34, sy: 0.23, sz: 0.3, rot: 0.2, seed: 17 },
    { x: -4.56, z: 2.62, sx: 0.4, sy: 0.2, sz: 0.36, rot: 0.6, seed: 18, wet: true },
    { x: -7.15, z: 2.8, sx: 0.36, sy: 0.18, sz: 0.32, rot: 0.3, seed: 19, wet: true },
    { x: 6.5, z: 1.92, sx: 0.68, sy: 0.53, sz: 0.59, rot: -0.22, seed: 21 },
    { x: 7.3, z: 1.28, sx: 0.6, sy: 0.5, sz: 0.56, rot: 0.5, seed: 22 },
    { x: 5.62, z: 2.3, sx: 0.5, sy: 0.36, sz: 0.46, rot: 1.1, seed: 23 },
    { x: 7.72, z: 2.37, sx: 0.4, sy: 0.24, sz: 0.44, rot: 0.4, seed: 24 },
    { x: 6.02, z: 0.98, sx: 0.36, sy: 0.26, sz: 0.34, rot: -0.8, seed: 25 },
    { x: 5.05, z: 1.66, sx: 0.32, sy: 0.22, sz: 0.28, rot: 0.1, seed: 27 },
    { x: 4.5, z: 3.2, sx: 0.35, sy: 0.18, sz: 0.34, rot: 0.5, seed: 26, wet: true },
    { x: -2.35, z: 2.75, sx: 0.23, sy: 0.12, sz: 0.21, rot: 0.9, seed: 31, wet: true },
    { x: 2.72, z: 1.62, sx: 0.26, sy: 0.14, sz: 0.22, rot: 0.3, seed: 32, wet: true },
    { x: -3.85, z: 3.22, sx: 0.3, sy: 0.16, sz: 0.3, rot: 1.4, seed: 33, wet: true },
    { x: 5.62, z: 4.15, sx: 0.25, sy: 0.12, sz: 0.22, rot: 0.1, seed: 34, wet: true },
    { x: 0.62, z: 1.04, sx: 0.32, sy: 0.2, sz: 0.27, rot: 0.4, seed: 35, wet: true },
    { x: 7.75, z: -0.1, sx: 0.46, sy: 0.48, sz: 0.44, rot: 0.7, seed: 36 },
    { x: -7.7, z: -1.1, sx: 0.42, sy: 0.42, sz: 0.48, rot: 0.2, seed: 37 },
    { x: -7.45, z: -3.75, sx: 0.38, sy: 0.4, sz: 0.36, rot: 0.9, seed: 38 },
    { x: 7.45, z: -3.35, sx: 0.4, sy: 0.38, sz: 0.38, rot: 0.5, seed: 39 },
    { x: -4.2, z: 1.55, sx: 0.34, sy: 0.22, sz: 0.28, rot: 1.0, seed: 40 },
    { x: 4.45, z: 1.3, sx: 0.26, sy: 0.16, sz: 0.23, rot: 0.2, seed: 41, wet: true },
    { x: -0.95, z: 3.9, sx: 0.24, sy: 0.12, sz: 0.2, rot: 0.8, seed: 42, wet: true },
    { x: 6.95, z: 4.65, sx: 0.22, sy: 0.1, sz: 0.2, rot: 0.3, seed: 43, wet: true },
    { x: -5.55, z: 4.2, sx: 0.34, sy: 0.16, sz: 0.3, rot: 1.2, seed: 44, wet: true },
    { x: 3.55, z: 4.85, sx: 0.2, sy: 0.1, sz: 0.18, rot: 0.5, seed: 45, wet: true },
    { x: -3.15, z: 4.55, sx: 0.22, sy: 0.1, sz: 0.2, rot: 1.3, seed: 46, wet: true },
    { x: 0.55, z: -5.95, sx: 0.44, sy: 0.3, sz: 0.4, rot: 0.7, seed: 51, wet: true },
    { x: 2.55, z: -5.7, sx: 0.36, sy: 0.26, sz: 0.34, rot: 0.2, seed: 52, wet: true },
    { x: -2.05, z: -6.05, sx: 0.52, sy: 0.34, sz: 0.44, rot: 1.2, seed: 53, wet: true },
    { x: -4.75, z: -5.35, sx: 0.46, sy: 0.38, sz: 0.4, rot: 0.5, seed: 54 },
    { x: 5.25, z: -5.45, sx: 0.42, sy: 0.33, sz: 0.38, rot: -0.3, seed: 55 },
    { x: -6.35, z: -4.55, sx: 0.38, sy: 0.3, sz: 0.34, rot: 0.8, seed: 56 },
    { x: 1.6, z: -6.25, sx: 0.26, sy: 0.16, sz: 0.24, rot: 0.5, seed: 57, wet: true },
    { x: -0.55, z: -6.18, sx: 0.24, sy: 0.14, sz: 0.22, rot: 0.9, seed: 58, wet: true },
  ];
  for (const spec of rocks) group.add(makeRock(palette, spec));
  // Smaller waterline stones break up the smooth shoreline and keep the
  // quay, stair foot and jetty approach open.
  const shoreStones = sampleShoreline(46);
  let shoreIndex = 0;
  for (const [sx, sz] of shoreStones) {
    if (sx > -0.9 && sx < 3.3 && sz > -0.5) continue;
    if (sx > -0.8 && sx < 0.9 && sz > -1.2) continue;
    const r = 0.12 + (shoreIndex % 4) * 0.055;
    group.add(
      makeRock(palette, {
        x: sx,
        z: sz,
        sx: r * (1.1 + (shoreIndex % 3) * 0.25),
        sy: r * 0.62,
        sz: r * (0.9 + (shoreIndex % 2) * 0.3),
        rot: shoreIndex * 0.73,
        seed: 500 + shoreIndex,
        wet: shoreIndex % 3 !== 0,
      })
    );
    shoreIndex++;
  }
  group.add(makePebbles(palette));
  group.add(makePaths(palette));
  group.add(makeGardenWall(palette));

  // A stone bench facing the bay, off the stair.
  const benchBase = heightAt(-3.18, -1.36);
  const bench = new THREE.Group();
  bench.position.set(-3.18, benchBase, -1.36);
  bench.rotation.y = 0.12;
  for (const sx of [-1, 1]) {
    bench.add(meshBox(0.16, 0.26, 0.28, palette.stoneWarm, sx * 0.42, 0.14, 0));
  }
  bench.add(meshBox(1.05, 0.1, 0.36, palette.woodLight, 0, 0.31, 0));
  bench.add(meshBox(1.05, 0.32, 0.08, palette.woodLight, 0, 0.51, -0.14));
  group.add(bench);

  // A big earthenware jar by the garden wall.
  const jarBase = heightAt(-4.92, -1.02);
  const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.28, 0.52, 12), palette.terracotta);
  jar.position.set(-4.92, jarBase + 0.27, -1.02);
  jar.castShadow = true;
  jar.receiveShadow = true;
  group.add(jar);
  const jarLip = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.035, 4, 12), palette.terracotta);
  jarLip.rotation.x = Math.PI / 2;
  jarLip.position.set(-4.92, jarBase + 0.53, -1.02);
  group.add(jarLip);

  return group;
}
