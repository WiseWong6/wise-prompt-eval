import * as THREE from 'three';
import type { Palette } from './materials';
import { cylinderBetween, mulberry32 } from './utils';
import { heightAt, isWaterAt } from './terrain';

function blocked(x: number, z: number) {
  // Keep the dock approach, the grand stair and the waterfront clear.
  if (x > -1.3 && x < 1.65 && z > -0.4 && z < 1.75) return true;
  if (x > 0.1 && x < 3.35 && z > -0.1 && z < 6.9) return true;
  if (x > -1.2 && x < 1.45 && z > -2.2 && z < 0.7) return true;
  const houses: [number, number, number][] = [
    [0.08, -3.38, 3.1],
    [-4.58, -2.55, 1.9],
    [-6.08, -0.25, 1.65],
    [4.38, -2.78, 1.85],
    [5.34, -0.42, 1.55],
    [2.86, -0.18, 1.35],
  ];
  for (const [hx, hz, r] of houses) {
    if (Math.hypot(x - hx, z - hz) < r) return true;
  }
  return false;
}

function makeOlive(palette: Palette, x: number, z: number, scale: number, seed: number) {
  const rng = mulberry32(seed);
  const g = new THREE.Group();
  const base = heightAt(x, z);
  g.position.set(x, base + 0.04, z);
  const bark = new THREE.MeshStandardMaterial({ color: '#66503c', roughness: 1, flatShading: true });

  const trunkPts: THREE.Vector3[] = [
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.12 * scale, 0.58 * scale, 0.02 * scale),
    new THREE.Vector3(-0.08 * scale, 1.12 * scale, 0.06 * scale),
    new THREE.Vector3(0.04 * scale, 1.6 * scale, -0.04 * scale),
  ];
  for (let i = 0; i < trunkPts.length - 1; i++) {
    const a = trunkPts[i];
    const b = trunkPts[i + 1];
    const r = (0.12 - i * 0.026) * scale * 1.15;
    g.add(cylinderBetween(a, b, r, bark, 6));
  }
  // Two crooked olive branches.
  const branchRoots = [
    [new THREE.Vector3(0.02 * scale, 1.14 * scale, 0), new THREE.Vector3(-0.55 * scale, 1.7 * scale, 0.25 * scale)],
    [new THREE.Vector3(-0.03 * scale, 1.35 * scale, 0), new THREE.Vector3(0.52 * scale, 1.9 * scale, -0.16 * scale)],
    [new THREE.Vector3(0.01 * scale, 1.5 * scale, 0), new THREE.Vector3(-0.1 * scale, 2.15 * scale, 0.46 * scale)],
  ];
  for (const [a, b] of branchRoots) {
    g.add(cylinderBetween(a, b, 0.035 * scale, bark, 5));
  }

  const leafMats = [palette.leafOlive, palette.leafLight, palette.leafDark];
  const cy = 2.05 * scale;
  for (let i = 0; i < 30; i++) {
    const a = rng() * Math.PI * 2;
    const r = Math.pow(rng(), 0.6) * 0.95 * scale;
    const yy = cy + (rng() - 0.5) * 0.7 * scale;
    const clump = new THREE.Mesh(new THREE.IcosahedronGeometry((0.26 + rng() * 0.19) * scale, 0), leafMats[i % 3]);
    clump.position.set(Math.cos(a) * r, yy, Math.sin(a) * r * 0.86);
    clump.scale.y = 0.58 + rng() * 0.2;
    clump.rotation.set(rng() * 3, rng() * 3, rng() * 3);
    clump.castShadow = true;
    clump.receiveShadow = true;
    g.add(clump);
  }
  return g;
}

function makeCypress(palette: Palette, x: number, z: number, h: number, seed: number) {
  const rng = mulberry32(seed);
  const g = new THREE.Group();
  const base = heightAt(x, z);
  g.position.set(x, base - 0.02, z);
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.09, h * 0.4, 7),
    new THREE.MeshStandardMaterial({ color: '#5d4a38', roughness: 1 })
  );
  trunk.position.y = h * 0.2;
  trunk.castShadow = true;
  g.add(trunk);
  const layers = 12;
  for (let i = 0; i < layers; i++) {
    const t = i / (layers - 1);
    const y = h * (0.18 + t * 0.79);
    const rr = (0.29 * (1 - t) + 0.035) * (0.9 + rng() * 0.16);
    const mesh = new THREE.Mesh(
      new THREE.IcosahedronGeometry(rr, 0),
      i % 3 === 0 ? palette.leafDark : palette.leafCypress
    );
    mesh.position.set((rng() - 0.5) * 0.08, y, (rng() - 0.5) * 0.08);
    mesh.scale.set(1, 1.85 + rng() * 0.28, 1);
    mesh.rotation.y = rng() * Math.PI;
    mesh.rotation.z = (rng() - 0.5) * 0.12;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    g.add(mesh);
  }
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.09, h * 0.2, 7), palette.leafDark);
  tip.position.y = h * 0.955;
  tip.castShadow = true;
  g.add(tip);
  return g;
}

function makeShrubInstances(palette: Palette) {
  const rng = mulberry32(3377);
  const geo = new THREE.IcosahedronGeometry(1, 0);
  const mat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.96, flatShading: true });
  const instances: { p: THREE.Vector3; s: THREE.Vector3; color: THREE.Color }[] = [];
  const colors = [new THREE.Color('#79835b'), new THREE.Color('#8b8d62'), new THREE.Color('#66784f'), new THREE.Color('#9b9467')];
  for (let i = 0; i < 340; i++) {
    const x = (rng() * 2 - 1) * 8.15;
    const z = -6.25 + rng() * 8.7;
    if (isWaterAt(x, z) || blocked(x, z)) continue;
    const h = heightAt(x, z);
    if (h < 0.08) continue;
    const size = 0.11 + rng() * 0.26;
    instances.push({
      p: new THREE.Vector3(x, h + size * 0.3, z),
      s: new THREE.Vector3(size * (0.7 + rng() * 0.9), size * (0.7 + rng()), size * (0.7 + rng() * 0.8)),
      color: colors[Math.floor(rng() * colors.length)],
    });
  }
  const mesh = new THREE.InstancedMesh(geo, mat, instances.length);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < instances.length; i++) {
    const ins = instances[i];
    dummy.position.copy(ins.p);
    dummy.scale.copy(ins.s);
    dummy.rotation.set(rng() * 3, rng() * 3, rng() * 3);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    mesh.setColorAt(i, ins.color);
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  return mesh;
}

function grassGeometry() {
  const positions: number[] = [];
  const indices: number[] = [];
  let v = 0;
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI;
    const dx = Math.cos(a) * 0.035;
    const dz = Math.sin(a) * 0.035;
    positions.push(-dx, 0, -dz, dx, 0, dz, dx * 0.25, 0.2 + i * 0.025, dz * 0.25);
    indices.push(v, v + 1, v + 2);
    v += 3;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function makeGrass() {
  const rng = mulberry32(9922);
  const geo = grassGeometry();
  const mat = new THREE.MeshStandardMaterial({
    color: '#77754f',
    roughness: 1,
    side: THREE.DoubleSide,
  });
  const list: { p: THREE.Vector3; s: Vec3; c: THREE.Color }[] = [];
  for (let i = 0; i < 430; i++) {
    const x = (rng() * 2 - 1) * 8.1;
    const z = -6.2 + rng() * 8.4;
    if (isWaterAt(x, z) || blocked(x, z)) continue;
    const h = heightAt(x, z);
    if (h < 0.06) continue;
    const slope = Math.hypot(heightAt(x + 0.2, z) - heightAt(x - 0.2, z), heightAt(x, z + 0.2) - heightAt(x, z - 0.2));
    if (slope > 0.62) continue;
    list.push({
      p: new THREE.Vector3(x, h + 0.015, z),
      s: [0.8 + rng() * 1.2, 0.65 + rng() * 1.0, 0.8 + rng() * 1.2],
      c: new THREE.Color().setHSL(0.12 + rng() * 0.05, 0.18 + rng() * 0.12, 0.32 + rng() * 0.10),
    });
  }
  const mesh = new THREE.InstancedMesh(geo, mat, list.length);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < list.length; i++) {
    dummy.position.copy(list[i].p);
    dummy.scale.set(...list[i].s);
    dummy.rotation.y = rng() * Math.PI * 2;
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  }
  mesh.instanceMatrix.needsUpdate = true;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  return mesh;
}

type Vec3 = [number, number, number];

function pot(
  palette: Palette,
  x: number,
  z: number,
  scale: number,
  baseY?: number,
  flower = false,
  rot = 0
) {
  const g = new THREE.Group();
  const y = baseY ?? heightAt(x, z) + 0.02;
  g.position.set(x, y, z);
  g.rotation.y = rot;
  const p = new THREE.Mesh(new THREE.CylinderGeometry(0.16 * scale, 0.115 * scale, 0.3 * scale, 11), palette.terracotta);
  p.position.y = 0.15 * scale;
  p.castShadow = true;
  p.receiveShadow = true;
  g.add(p);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.16 * scale, 0.024 * scale, 4, 12), palette.terracotta);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.3 * scale;
  g.add(rim);
  const rng = mulberry32(Math.floor(x * 173 + z * 91) + 17);
  for (let i = 0; i < 5; i++) {
    const leaf = new THREE.Mesh(
      new THREE.IcosahedronGeometry((0.09 + rng() * 0.1) * scale, 0),
      i % 2 ? palette.leafOlive : palette.leafLight
    );
    leaf.position.set((rng() - 0.5) * 0.25 * scale, (0.36 + rng() * 0.2) * scale, (rng() - 0.5) * 0.2 * scale);
    leaf.castShadow = true;
    g.add(leaf);
    if (flower) {
      const f = new THREE.Mesh(
        new THREE.IcosahedronGeometry(0.042 * scale, 0),
        i % 2 ? palette.flower : palette.flowerPale
      );
      f.position.copy(leaf.position).add(new THREE.Vector3(0.04, 0.05, 0.08));
      g.add(f);
    }
  }
  return g;
}

export function buildVegetation(palette: Palette) {
  const group = new THREE.Group();
  group.name = 'vegetation';

  group.add(makeOlive(palette, -2.75, -1.38, 1.03, 102));
  group.add(makeOlive(palette, 3.15, -1.55, 0.94, 202));
  group.add(makeCypress(palette, -4.55, -0.85, 2.85, 303));
  group.add(makeCypress(palette, -4.85, -4.7, 4.15, 61));
  group.add(makeCypress(palette, 4.35, -4.62, 3.6, 62));
  group.add(makeOlive(palette, -6.85, -2.3, 0.64, 63));

  group.add(makeShrubInstances(palette));
  group.add(makeGrass());

  // Terracotta pots at the doors and along the seaward stair.
  const pots: [number, number, number, boolean][] = [
    [-2.42, -0.34, 0.95, false],
    [-6.32, 0.57, 0.85, false],
    [4.95, -1.7, 0.9, false],
    [5.94, 0.38, 0.8, false],
    [2.42, 0.5, 0.78, true],
    [0.86, 0.72, 0.8, false],
    [-1.02, 0.52, 0.74, false],
    [-3.87, -1.8, 0.72, false],
  ];
  for (const [x, z, s, flower] of pots) {
    if (!isWaterAt(x, z)) group.add(pot(palette, x, z, s, undefined, flower, x * 0.3));
  }

  // Rooftop pot on the flat-roofed house.
  group.add(pot(palette, 5.35, -0.08, 0.92, 2.83, true, 0.2));

  return group;
}
