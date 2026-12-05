import * as THREE from 'three';
import { Materials } from './materials';
import { createToonMaterial, SharedUniforms } from './toon';
import {
  addBeamBetween,
  addBox,
  addCylinder,
  addPlane,
  addContactShadow,
  batchDirectMeshes,
  mergeMeshes,
  roundedBox,
} from './helpers';
import { RNG } from './textures';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

export interface NatureSway {
  group: THREE.Group;
  phase: number;
  amp: number;
  speed: number;
}

export interface LitterItem {
  kind: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  tilt: number;
  vx: number;
  vy: number;
  vz: number;
  scale: number;
  color: THREE.Color;
  spin: number;
  settled: boolean;
}

export interface NatureAnimated {
  group: THREE.Group;
  skipNormal: THREE.Object3D[];
  sways: NatureSway[];
  litter: GroundLitter;
  fallingPetals: THREE.InstancedMesh;
  fallingPetalData: Array<{
    x: number;
    y: number;
    z: number;
    phase: number;
    speed: number;
    drift: number;
    spin: number;
    scale: number;
  }>;
  flowerHeads: THREE.InstancedMesh;
}

const dummy = new THREE.Object3D();

function mergeCanopyMeshes(parent: THREE.Group): void {
  const byMaterial = new Map<THREE.Material, THREE.Mesh[]>();
  for (const child of [...parent.children]) {
    if (!(child as THREE.Mesh).isMesh) continue;
    const mesh = child as THREE.Mesh;
    if ((mesh as THREE.InstancedMesh).isInstancedMesh) continue;
    if (Array.isArray(mesh.material)) continue;
    const list = byMaterial.get(mesh.material) ?? [];
    list.push(mesh);
    byMaterial.set(mesh.material, list);
  }
  let index = 0;
  for (const [material, meshes] of byMaterial) {
    if (meshes.length < 2) continue;
    mergeMeshes(parent, meshes, material, `batched-canopy-${index++}`);
  }
}

function makeCanopyClump(
  mats: Materials,
  radius: number,
  material: THREE.Material,
  rng: RNG,
  squash = 1
): THREE.Mesh {
  let geo = new THREE.IcosahedronGeometry(radius, 1);
  geo = mergeVertices(geo);
  const pos = geo.getAttribute('position');
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const n = 0.84 + rng.next() * 0.32;
    v.multiplyScalar(n);
    v.y *= squash;
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

interface TreeStyle {
  trunkHeight: number;
  trunkRadius: number;
  canopyRadius: number;
  canopySpread: [number, number, number];
  canopyHeight: number;
  clumpCount: number;
  clumpSize: [number, number];
  trunkMat: THREE.Material;
  canopyMats: THREE.Material[];
  blossom?: boolean;
  cardMaterial?: THREE.Material;
  cardCount?: number;
  cardScale?: [number, number];
}

function makeTree(
  mats: Materials,
  rng: RNG,
  x: number,
  z: number,
  y: number,
  style: TreeStyle,
  name: string,
  skipNormal: THREE.Object3D[]
): { group: THREE.Group; canopy: THREE.Group; sway: NatureSway } {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  group.name = name;

  // Root flare.
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + rng.range(-0.15, 0.15);
    const start = new THREE.Vector3(Math.cos(a) * 0.15, 0.06, Math.sin(a) * 0.15);
    const end = new THREE.Vector3(
      Math.cos(a) * rng.range(0.55, 1.05),
      rng.range(-0.02, 0.1),
      Math.sin(a) * rng.range(0.55, 1.05)
    );
    addBeamBetween(group, style.trunkMat, start, end, style.trunkRadius * 0.36, 7, style.trunkRadius * 0.1);
  }

  // Gnarled trunk, three tapered segments.
  const trunkPoints = [
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(rng.range(-0.14, 0.14), style.trunkHeight * 0.34, rng.range(-0.1, 0.1)),
    new THREE.Vector3(rng.range(-0.18, 0.18), style.trunkHeight * 0.66, rng.range(-0.12, 0.12)),
    new THREE.Vector3(rng.range(-0.12, 0.12), style.trunkHeight, rng.range(-0.08, 0.08)),
  ];
  for (let i = 0; i < trunkPoints.length - 1; i++) {
    const start = trunkPoints[i];
    const end = trunkPoints[i + 1];
    const r0 = style.trunkRadius * (1 - i * 0.18);
    const r1 = style.trunkRadius * (1 - (i + 1) * 0.2);
    addBeamBetween(group, style.trunkMat, start, end, r0, 9, r1);
    // Bark ridges make the trunk read as illustrated wood rather than a pole.
    for (let k = 0; k < 3; k++) {
      const a = rng.range(0, Math.PI * 2);
      const mid = start.clone().add(end).multiplyScalar(0.5);
      const dir = end.clone().sub(start);
      const len = dir.length();
      const ridgeStart = start
        .clone()
        .addScaledVector(dir, 0.1)
        .add(new THREE.Vector3(Math.cos(a) * r0 * 0.9, 0, Math.sin(a) * r0 * 0.9));
      const ridgeEnd = ridgeStart
        .clone()
        .addScaledVector(dir, 0.55)
        .add(new THREE.Vector3(Math.cos(a) * r0 * 0.12, 0, Math.sin(a) * r0 * 0.12));
      addBeamBetween(group, style.trunkMat, ridgeStart, ridgeEnd, r0 * 0.15, 5, r0 * 0.04);
    }
  }

  // Branches reach out under the canopy.
  const branchTips: THREE.Vector3[] = [];
  const top = trunkPoints[trunkPoints.length - 1];
  const branchCount = style.canopyMats.length > 2 ? 6 : 5;
  for (let i = 0; i < branchCount; i++) {
    const a = (i / branchCount) * Math.PI * 2 + rng.range(-0.28, 0.28);
    const start = new THREE.Vector3(
      Math.cos(a) * style.trunkRadius * 0.5,
      style.trunkHeight * rng.range(0.5, 0.72),
      Math.sin(a) * style.trunkRadius * 0.5
    );
    const length = style.canopyRadius * rng.range(0.65, 1.0);
    const end = new THREE.Vector3(
      Math.cos(a) * length,
      style.trunkHeight + rng.range(0.15, 0.75),
      Math.sin(a) * length
    );
    addBeamBetween(group, style.trunkMat, start, end, style.trunkRadius * 0.28, 7, style.trunkRadius * 0.07);
    branchTips.push(end);
  }

  const canopy = new THREE.Group();
  canopy.position.y = 0;
  group.add(canopy);
  const clumpCenters: THREE.Vector3[] = [];

  for (let i = 0; i < style.clumpCount; i++) {
    const a = rng.range(0, Math.PI * 2);
    const radial = Math.pow(rng.next(), 0.58) * style.canopyRadius;
    const center = new THREE.Vector3(
      Math.cos(a) * radial * style.canopySpread[0],
      style.trunkHeight + style.canopyHeight * rng.range(-0.35, 0.55),
      Math.sin(a) * radial * style.canopySpread[2]
    );
    if (i < branchTips.length) center.lerp(branchTips[i], 0.45);
    const clump = makeCanopyClump(
      mats,
      rng.range(style.clumpSize[0], style.clumpSize[1]) * (0.8 + radial / Math.max(style.canopyRadius, 0.1) * 0.28),
      rng.pick(style.canopyMats),
      rng,
      style.blossom ? 0.78 : rng.range(0.72, 1.02)
    );
    clump.scale.x *= style.canopySpread[0] / Math.max(style.canopySpread[1], 0.1);
    clump.position.copy(center);
    clump.rotation.set(rng.range(-0.3, 0.3), rng.range(0, Math.PI * 2), rng.range(-0.2, 0.2));
    canopy.add(clump);
    clumpCenters.push(center.clone());
  }

  // A few smaller twig-tip clumps fill the silhouette.
  for (let i = 0; i < Math.floor(style.clumpCount * 0.35); i++) {
    const clump = makeCanopyClump(
      mats,
      rng.range(style.clumpSize[0] * 0.35, style.clumpSize[0] * 0.65),
      rng.pick(style.canopyMats),
      rng,
      0.85
    );
    const a = rng.range(0, Math.PI * 2);
    const r = style.canopyRadius * rng.range(0.7, 1.08);
    clump.position.set(
      Math.cos(a) * r * style.canopySpread[0],
      style.trunkHeight + style.canopyHeight * rng.range(-0.35, 0.7),
      Math.sin(a) * r * style.canopySpread[2]
    );
    canopy.add(clump);
    clumpCenters.push(clump.position.clone());
  }

  mergeCanopyMeshes(canopy);

  if (style.cardMaterial) {
    const cardCount = style.cardCount ?? 90;
    const cardMesh = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(0.58, 0.58),
      style.cardMaterial,
      cardCount
    );
    cardMesh.name = 'leaf-cards';
    cardMesh.castShadow = false;
    cardMesh.receiveShadow = false;
    cardMesh.frustumCulled = false;
    const colors = new Float32Array(cardCount * 3);
    const cardScale = style.cardScale ?? [0.55, 0.95];
    for (let i = 0; i < cardCount; i++) {
      const anchor = clumpCenters[rng.int(0, clumpCenters.length - 1)];
      dummy.position.set(
        anchor.x + rng.range(-0.24, 0.24),
        anchor.y + rng.range(-0.2, 0.24),
        anchor.z + rng.range(-0.24, 0.24)
      );
      dummy.rotation.set(rng.range(-1.3, 1.3), rng.range(0, Math.PI * 2), rng.range(-1.1, 1.1));
      const sc = rng.range(cardScale[0], cardScale[1]);
      dummy.scale.set(sc, sc * rng.range(0.78, 1.14), sc);
      dummy.updateMatrix();
      cardMesh.setMatrixAt(i, dummy.matrix);
      const tint = rng.range(0.78, 1.08);
      colors[i * 3] = tint;
      colors[i * 3 + 1] = tint * rng.range(0.9, 1.02);
      colors[i * 3 + 2] = tint * rng.range(0.8, 1.0);
    }
    cardMesh.instanceColor = new THREE.InstancedBufferAttribute(colors, 3);
    canopy.add(cardMesh);
    skipNormal.push(cardMesh);
  }

  // Mossy root mound.
  const mound = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 10), mats.moss);
  mound.scale.set(1.5, 0.25, 1.3);
  mound.position.y = 0.02;
  mound.receiveShadow = true;
  group.add(mound);

  const sway: NatureSway = {
    group: canopy,
    phase: rng.range(0, Math.PI * 2),
    amp: 0.008 + rng.range(0, 0.006),
    speed: rng.range(0.55, 0.8),
  };
  return { group, canopy, sway };
}

function makeSacredTree(mats: Materials, rng: RNG, skipNormal: THREE.Object3D[]): { group: THREE.Group; sway: NatureSway } {
  const tree = makeTree(
    mats,
    rng,
    -6.55,
    -5.15,
    0.42,
    {
      trunkHeight: 3.8,
      trunkRadius: 0.42,
      canopyRadius: 1.45,
      canopySpread: [1.12, 1, 1.0],
      canopyHeight: 1.48,
      clumpCount: 78,
      clumpSize: [0.2, 0.38],
      trunkMat: mats.bark,
      canopyMats: [mats.leafLight, mats.leafMid, mats.leafMid, mats.leafDeep, mats.leafDeep, mats.leafDeep, mats.leafYellow],
    },
    'sacred-tree',
    skipNormal
  );
  const group = tree.group;
  // Sacred rope with folded paper.
  const rope = new THREE.Mesh(new THREE.TorusGeometry(0.57, 0.055, 8, 28), mats.straw);
  rope.rotation.x = Math.PI / 2;
  rope.position.y = 1.45;
  rope.castShadow = true;
  group.add(rope);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const pivot = new THREE.Group();
    pivot.position.set(Math.cos(a) * 0.56, 1.36, Math.sin(a) * 0.56);
    for (let k = 0; k < 3; k++) {
      addBox(pivot, mats.paper, k === 1 ? 0.14 : 0.17, 0.17, 0.012, k === 1 ? 0.03 : -0.02, -0.11 - k * 0.14, 0, {
        rz: k === 1 ? -0.16 : 0.11,
        cast: true,
      });
    }
    group.add(pivot);
  }
  // Little wooden tag.
  addBox(group, mats.woodDark, 0.32, 0.22, 0.04, 0.1, 1.82, 0.58, {
    ry: 0.1,
    cast: true,
  });
  const tagMat = new THREE.MeshLambertMaterial({ color: 0xf1e2c4 });
  addPlane(group, tagMat, 0.25, 0.15, 0.1, 1.82, 0.605, { ry: 0.1, cast: false });
  // A few thick, readable limbs anchor the crown above the roofline.
  addBeamBetween(group, mats.bark, new THREE.Vector3(0, 3.15, 0.1), new THREE.Vector3(-1.35, 4.36, 0.95), 0.19, 8, 0.07);
  addBeamBetween(group, mats.bark, new THREE.Vector3(0.1, 3.05, 0), new THREE.Vector3(1.12, 4.28, -0.55), 0.16, 8, 0.06);
  addBeamBetween(group, mats.bark, new THREE.Vector3(-0.15, 3.4, 0), new THREE.Vector3(0.12, 4.62, 0.3), 0.13, 8, 0.05);
  return { group, sway: tree.sway };
}

function makeCherryTree(mats: Materials, rng: RNG, skipNormal: THREE.Object3D[]): { group: THREE.Group; sway: NatureSway } {
  const tree = makeTree(
    mats,
    rng,
    7.05,
    4.95,
    0.115,
    {
      trunkHeight: 2.3,
      trunkRadius: 0.23,
      canopyRadius: 1.35,
      canopySpread: [1.08, 1, 1.0],
      canopyHeight: 1.38,
      clumpCount: 82,
      clumpSize: [0.075, 0.18],
      trunkMat: mats.barkDark,
      canopyMats: [mats.cherryLight, mats.cherryLight, mats.cherryMid, mats.cherryDeep],
      blossom: true,
      cardMaterial: mats.blossomCard,
      cardCount: 88,
      cardScale: [0.46, 0.82],
    },
    'cherry-tree',
    skipNormal
  );
  const group = tree.group;
  // Low stone ring around the cherry root.
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(rng.range(0.09, 0.15), 0), mats.stoneD);
    rock.scale.y = 0.55;
    rock.position.set(Math.cos(a) * 0.62, 0.09, Math.sin(a) * 0.62);
    rock.rotation.y = a;
    rock.castShadow = true;
    group.add(rock);
  }
  return { group, sway: tree.sway };
}

function makePine(mats: Materials, rng: RNG, x: number, z: number, y: number, scale = 1): { group: THREE.Group; sway: NatureSway } {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  const h = 3.6 * scale;
  const trunkPoints = [
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.1 * scale, h * 0.35, 0.02),
    new THREE.Vector3(-0.05 * scale, h * 0.7, 0.04),
    new THREE.Vector3(0.04 * scale, h, 0),
  ];
  for (let i = 0; i < trunkPoints.length - 1; i++) {
    addBeamBetween(group, mats.barkDark, trunkPoints[i], trunkPoints[i + 1], 0.14 * scale, 7, 0.08 * scale);
  }
  const canopy = new THREE.Group();
  group.add(canopy);
  const tiers = 5;
  for (let tier = 0; tier < tiers; tier++) {
    const y0 = h * (0.42 + tier * 0.13);
    const radius = (1.3 - tier * 0.19) * scale;
    const count = 5 + tier;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + rng.range(-0.25, 0.25);
      const clump = makeCanopyClump(
        mats,
        rng.range(0.28, 0.5) * scale,
        rng.chance(0.55) ? mats.pine : mats.pineDeep,
        rng,
        0.48
      );
      clump.position.set(
        Math.cos(a) * radius * rng.range(0.65, 1.1),
        y0 + rng.range(-0.12, 0.14) * scale,
        Math.sin(a) * radius * rng.range(0.65, 1.1)
      );
      clump.scale.x *= 1.3;
      clump.scale.z *= 1.15;
      canopy.add(clump);
    }
  }
  mergeCanopyMeshes(canopy);
  const sway: NatureSway = {
    group: canopy,
    phase: rng.range(0, Math.PI * 2),
    amp: 0.006,
    speed: 0.5,
  };
  return { group, sway };
}

function makeShrub(mats: Materials, rng: RNG, x: number, z: number, y: number, scale = 1, flowers = false): THREE.Group {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  const count = rng.int(3, 5);
  for (let i = 0; i < count; i++) {
    const clump = makeCanopyClump(
      mats,
      rng.range(0.25, 0.5) * scale,
      rng.chance(0.5) ? mats.bush : mats.bushLight,
      rng,
      rng.range(0.55, 0.9)
    );
    clump.position.set(rng.range(-0.3, 0.3) * scale, rng.range(0.15, 0.36) * scale, rng.range(-0.3, 0.3) * scale);
    group.add(clump);
  }
  if (flowers) {
    for (let i = 0; i < 8; i++) {
      const flower = new THREE.Mesh(
        new THREE.DodecahedronGeometry(rng.range(0.025, 0.05), 0),
        rng.chance(0.5) ? mats.flowerWhite : mats.flowerPink
      );
      flower.position.set(
        rng.range(-0.45, 0.45) * scale,
        rng.range(0.25, 0.6) * scale,
        rng.range(-0.45, 0.45) * scale
      );
      flower.castShadow = false;
      group.add(flower);
    }
  }
  mergeCanopyMeshes(group);
  return group;
}

function makeGrassGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const blades = 6;
  for (let b = 0; b < blades; b++) {
    const a = (b / blades) * Math.PI * 2 + (b % 2) * 0.36;
    const radius = 0.04 + (b % 3) * 0.018;
    const bx = Math.cos(a) * radius;
    const bz = Math.sin(a) * radius;
    const h = 0.16 + (b % 4) * 0.055;
    const width = 0.026;
    const tipX = bx + Math.cos(a) * 0.12;
    const tipZ = bz + Math.sin(a) * 0.12;
    const sideX = Math.cos(a + Math.PI / 2) * width;
    const sideZ = Math.sin(a + Math.PI / 2) * width;
    const base = positions.length / 3;
    positions.push(
      bx - sideX, 0, bz - sideZ,
      bx + sideX, 0, bz + sideZ,
      tipX + sideX * 0.2, h * 0.55, tipZ + sideZ * 0.2,
      tipX - sideX * 0.1, h, tipZ - sideZ * 0.1
    );
    uvs.push(0, 0, 1, 0, 1, 0.6, 0, 1);
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function makeFlowerGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];
  const petals = 5;
  for (let i = 0; i < petals; i++) {
    const a = (i / petals) * Math.PI * 2;
    const a0 = a - 0.45;
    const a1 = a + 0.45;
    const base = positions.length / 3;
    positions.push(0, 0.02, 0, Math.cos(a0) * 0.075, 0.02, Math.sin(a0) * 0.075, Math.cos(a1) * 0.075, 0.02, Math.sin(a1) * 0.075);
    indices.push(base, base + 1, base + 2);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export class GroundLitter {
  group = new THREE.Group();
  items: LitterItem[] = [];
  meshes: THREE.InstancedMesh[] = [];
  private getGround: (x: number, z: number) => number;

  constructor(
    mats: Materials,
    getGround: (x: number, z: number) => number,
    rng: RNG,
    count = 100
  ) {
    this.getGround = getGround;
    const caps = [Math.ceil(count * 0.48), Math.ceil(count * 0.3), Math.ceil(count * 0.22)];
    const materialList = [mats.leafLitter, mats.mapleLitter, mats.petal];
    for (let k = 0; k < 3; k++) {
      const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.19, 0.15), materialList[k], caps[k]);
      mesh.castShadow = false;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.layers.set(1);
      mesh.renderOrder = 3;
      const colors = new Float32Array(caps[k] * 3);
      for (let i = 0; i < caps[k]; i++) {
        const tint = 0.78 + rng.next() * 0.24;
        colors[i * 3] = tint;
        colors[i * 3 + 1] = tint * rng.range(0.82, 1);
        colors[i * 3 + 2] = tint * rng.range(0.72, 0.95);
      }
      mesh.instanceColor = new THREE.InstancedBufferAttribute(colors, 3);
      this.meshes.push(mesh);
      this.group.add(mesh);
    }
    const counts = [0, 0, 0];
    for (let i = 0; i < count; i++) {
      const kind = i < caps[0] ? 0 : i < caps[0] + caps[1] ? 1 : 2;
      if (counts[kind] >= caps[kind]) continue;
      let x: number;
      let z: number;
      if (rng.chance(0.62)) {
        // Leaves drift into the sunny right-hand courtyard where Reimu sweeps.
        x = rng.range(2.1, 5.35);
        z = rng.range(1.9, 6.9);
      } else {
        const angle = rng.range(0, Math.PI * 2);
        const radius = Math.pow(rng.next(), 0.6) * 7.6;
        x = Math.cos(angle) * radius;
        z = Math.sin(angle) * radius + 1.7;
        if (z > 8.4) z = 8.4;
      }
      if (Math.abs(x) < 1.5 && z > 3.0) x += Math.sign(x || 1) * 1.7;
      if (x > 5.6 && z < 1.8 && z > -6.5) x = 5.0;
      const y = getGround(x, z) + 0.012;
      this.items.push({
        kind,
        x,
        y,
        z,
        yaw: rng.range(0, Math.PI * 2),
        tilt: rng.range(-0.09, 0.09),
        vx: 0,
        vy: 0,
        vz: 0,
        scale: rng.range(0.8, 1.55),
        color: new THREE.Color(1, 1, 1),
        spin: rng.range(-2, 2),
        settled: true,
      });
    }
    this.updateMatrices();
  }

  pushAt(x: number, z: number, dirX: number, dirZ: number, radius: number, strength: number): void {
    for (const item of this.items) {
      const dx = item.x - x;
      const dz = item.z - z;
      const d2 = dx * dx + dz * dz;
      if (d2 > radius * radius) continue;
      const d = Math.max(0.08, Math.sqrt(d2));
      const nx = dx / d;
      const nz = dz / d;
      const falloff = 1 - d / radius;
      item.vx += (nx * 0.65 + dirX * 0.8) * strength * falloff;
      item.vz += (nz * 0.65 + dirZ * 0.8) * strength * falloff;
      item.vy += 0.3 + falloff * 0.45 + Math.random() * 0.18;
      item.spin += (Math.random() - 0.5) * 14;
      item.settled = false;
    }
  }

  update(dt: number): void {
    let dirty = false;
    for (const item of this.items) {
      if (!item.settled) {
        item.vy -= 3.2 * dt;
        item.x += item.vx * dt;
        item.z += item.vz * dt;
        item.y += item.vy * dt;
        item.yaw += item.spin * dt;
        item.vx *= Math.pow(0.14, dt);
        item.vz *= Math.pow(0.14, dt);
        const floor = this.getGround(item.x, item.z) + 0.012;
        if (item.y <= floor) {
          item.y = floor;
          item.vy = 0;
          item.vx *= 0.2;
          item.vz *= 0.2;
          if (Math.abs(item.vx) + Math.abs(item.vz) < 0.03) {
            item.settled = true;
            item.vx = 0;
            item.vz = 0;
            item.spin = 0;
          }
        }
        if (item.x > 8.45) item.x = 8.45;
        if (item.x < -8.45) item.x = -8.45;
        if (item.z > 8.55) item.z = 8.55;
        if (item.z < -1.4) item.z = -1.4;
        dirty = true;
      }
    }
    if (dirty) this.updateMatrices();
  }

  private updateMatrices(): void {
    const counts = [0, 0, 0];
    for (const item of this.items) {
      const mesh = this.meshes[item.kind];
      const index = counts[item.kind]++;
      dummy.position.set(item.x, item.y, item.z);
      dummy.rotation.set(-Math.PI / 2 + item.tilt, 0, item.yaw);
      dummy.scale.setScalar(item.scale);
      dummy.updateMatrix();
      mesh.setMatrixAt(index, dummy.matrix);
      mesh.setColorAt(index, item.color);
    }
    for (let k = 0; k < 3; k++) {
      this.meshes[k].count = counts[k];
      this.meshes[k].instanceMatrix.needsUpdate = true;
      if (this.meshes[k].instanceColor) this.meshes[k].instanceColor!.needsUpdate = true;
    }
  }
}

function makeFallingPetals(mats: Materials, rng: RNG): {
  mesh: THREE.InstancedMesh;
  data: NatureAnimated['fallingPetalData'];
} {
  const count = 34;
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.075, 0.06), mats.petal, count);
  mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.layers.set(1);
  mesh.renderOrder = 4;
  const data: NatureAnimated['fallingPetalData'] = [];
  for (let i = 0; i < count; i++) {
    data.push({
      x: rng.range(5.1, 7.75),
      y: rng.range(0.6, 4.6),
      z: rng.range(3.1, 6.5),
      phase: rng.range(0, Math.PI * 2),
      speed: rng.range(0.12, 0.3),
      drift: rng.range(0.25, 0.65),
      spin: rng.range(-1.5, 1.5),
      scale: rng.range(0.75, 1.25),
    });
  }
  return { mesh, data };
}

function makeBamboo(mats: Materials, rng: RNG, x: number, z: number): { group: THREE.Group; sway: NatureSway } {
  const group = new THREE.Group();
  group.position.set(x, 0.115, z);
  const leafGroup = new THREE.Group();
  group.add(leafGroup);
  const stalkCount = 6;
  for (let s = 0; s < stalkCount; s++) {
    const sx = rng.range(-0.28, 0.28);
    const sz = rng.range(-0.25, 0.25);
    const h = rng.range(2.7, 4.15);
    const r = rng.range(0.032, 0.052);
    const leanX = rng.range(-0.08, 0.08);
    const leanZ = rng.range(-0.08, 0.08);
    const stalk = addCylinder(group, mats.bamboo, r * 0.72, r, h, sx, h / 2, sz, 7, {
      rz: leanX,
      rx: leanZ,
      cast: true,
    });
    stalk.name = 'bamboo-stalk';
    const nodes = Math.floor(h / 0.55);
    for (let n = 1; n < nodes; n++) {
      addCylinder(group, mats.bambooDark, r * 1.06, r * 1.06, 0.025, sx + leanX * (n * 0.55), n * 0.55, sz + leanZ * (n * 0.55), 7, {
        rz: leanX,
        rx: leanZ,
        cast: false,
      });
    }
    // A few narrow leaf blades clustered near the top.
    for (let i = 0; i < 9; i++) {
      const leaf = new THREE.Mesh(new THREE.PlaneGeometry(rng.range(0.2, 0.34), rng.range(0.055, 0.09)), mats.bambooLeaf);
      leaf.position.set(
        sx + leanX * h + rng.range(-0.32, 0.32),
        h * rng.range(0.62, 1.0),
        sz + leanZ * h + rng.range(-0.25, 0.25)
      );
      leaf.rotation.set(rng.range(-0.8, 0.8), rng.range(0, Math.PI * 2), rng.range(-0.7, 0.7));
      leaf.castShadow = true;
      leafGroup.add(leaf);
    }
  }
  batchDirectMeshes(leafGroup);
  const sway: NatureSway = {
    group: leafGroup,
    phase: rng.range(0, Math.PI * 2),
    amp: 0.012,
    speed: 0.92,
  };
  return { group, sway };
}

export function buildNature(
  mats: Materials,
  shared: SharedUniforms,
  getGround: (x: number, z: number) => number
): NatureAnimated {
  const group = new THREE.Group();
  group.name = 'garden-and-trees';
  const rng = new RNG(19661);
  const sways: NatureSway[] = [];
  const skipNormal: THREE.Object3D[] = [];

  const cherry = makeCherryTree(mats, rng, skipNormal);
  group.add(cherry.group);
  sways.push(cherry.sway);

  const pineB = makePine(mats, rng, -4.75, -7.65, 0.66, 0.92);
  group.add(pineB.group);
  sways.push(pineB.sway);
  const pineA = makePine(mats, rng, 7.62, -5.75, 0.32, 0.76);
  group.add(pineA.group);
  sways.push(pineA.sway);

  // Shrubs frame the architecture without hiding it.
  const shrubSpecs: Array<[number, number, number, number, boolean]> = [
    [-7.45, -3.0, 0.12, 1.1, false],
    [-4.9, 1.45, 0.12, 0.85, true],
    [4.95, 1.65, 0.12, 0.8, true],
    [7.2, 3.25, 0.12, 0.82, false],
    [7.5, -5.7, 0.12, 1.05, false],
    [-7.6, 1.2, 0.12, 0.9, true],
    [-2.2, 8.0, 0.12, 0.55, true],
    [5.75, 6.6, 0.12, 0.68, false],
    [-7.7, 7.4, 0.12, 0.75, false],
    [-7.2, -7.5, 0.55, 0.95, false],
    [-4.4, -8.0, 0.66, 0.8, false],
    [0.2, -8.35, 0.7, 0.7, false],
    [7.0, -7.4, 0.55, 0.9, true],
    [-7.8, -7.6, 0.5, 0.8, false],
    [4.7, -7.7, 0.62, 0.7, false],
  ];
  for (const [x, z, y, scale, flowers] of shrubSpecs) {
    group.add(makeShrub(mats, rng, x, z, y, scale, flowers));
  }

  // Ground-grass instanced blades, with a custom wind vertex sway.
  const grassMat = createToonMaterial(shared, {
    color: 0xffffff,
    side: THREE.DoubleSide,
    windStrength: 0.05,
    windFreq: 2.0,
    backlit: 0.16,
    backlitColor: 0xafc577,
    rimStrength: 0.06,
    coolShadow: 0.3,
    alphaTest: 0,
  });
  const grassGeo = makeGrassGeometry();
  const grassCount = 280;
  const grass = new THREE.InstancedMesh(grassGeo, grassMat, grassCount);
  grass.castShadow = false;
  grass.receiveShadow = true;
  grass.frustumCulled = false;
  const grassColors = new Float32Array(grassCount * 3);
  let placed = 0;
  let guard = 0;
  while (placed < grassCount && guard++ < 5000) {
    let x = rng.range(-8.25, 8.25);
    let z = rng.range(-1.4, 8.3);
    if (Math.abs(x) < 1.55 && z > 2.7) continue;
    if (x > 5.4 && z < 1.8 && z > -6.8) continue;
    if (Math.abs(x) < 5.7 && z < 1.9) continue;
    if (x > 4.2 && x < 7.5 && z < -0.8 && z > -4.7) continue;
    if (x < -4.8 && x > -8.0 && z < 3.3 && z > 0.4) continue;
    if (x < -4.2 && x > -6.2 && z > 3.4 && z < 5.0) continue;
    if (Math.abs(x) > 7.8 && z > 5.8) continue;
    // Keep the raked courtyard mostly clear; grass gathers at the edges.
    if (z > 2.3 && Math.abs(x) < 5.0 && rng.chance(0.88)) continue;
    if (Math.abs(x) > 2.0 && Math.abs(x) < 4.8 && z > 2.2 && z < 6.5 && rng.chance(0.7)) continue;
    const y = getGround(x, z) + 0.015;
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, rng.range(0, Math.PI * 2), 0);
    const s = rng.range(0.42, 1.0);
    dummy.scale.set(s, rng.range(0.62, 1.1), s);
    dummy.updateMatrix();
    grass.setMatrixAt(placed, dummy.matrix);
    const tint = rng.range(0.7, 1.05);
    grassColors[placed * 3] = 0.48 * tint;
    grassColors[placed * 3 + 1] = 0.6 * tint;
    grassColors[placed * 3 + 2] = 0.34 * tint;
    placed++;
  }
  grass.count = placed;
  grass.instanceColor = new THREE.InstancedBufferAttribute(grassColors, 3);
  group.add(grass);
  skipNormal.push(grass);

  // A few flower clusters made from flat petals + separate warm centers.
  const flowerCount = 90;
  const flowerMat = createToonMaterial(shared, {
    color: 0xffffff,
    side: THREE.DoubleSide,
    backlit: 0.45,
    backlitColor: 0xfff0d1,
    rimStrength: 0.16,
  });
  const flowerHeads = new THREE.InstancedMesh(makeFlowerGeometry(), flowerMat, flowerCount);
  flowerHeads.castShadow = false;
  flowerHeads.receiveShadow = true;
  flowerHeads.frustumCulled = false;
  const flowerColors = new Float32Array(flowerCount * 3);
  let fCount = 0;
  guard = 0;
  while (fCount < flowerCount && guard++ < 3000) {
    const x = rng.range(-8.0, 8.0);
    const z = rng.range(0.2, 8.2);
    if (Math.abs(x) < 1.5 && z > 2.8) continue;
    if (x > 4.0 && x < 7.0 && z > 2.8 && z < 5.8) continue;
    if (x < -4.4 && x > -7.4 && z > 3.2 && z < 5.2) continue;
    if (Math.abs(x) < 5.7 && z < 1.9) continue;
    const y = getGround(x, z) + 0.12;
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, rng.range(0, Math.PI * 2), 0);
    dummy.scale.setScalar(rng.range(0.65, 1.25));
    dummy.updateMatrix();
    flowerHeads.setMatrixAt(fCount, dummy.matrix);
    const c = rng.next();
    if (c < 0.5) {
      flowerColors[fCount * 3] = 0.93;
      flowerColors[fCount * 3 + 1] = 0.89;
      flowerColors[fCount * 3 + 2] = 0.78;
    } else if (c < 0.8) {
      flowerColors[fCount * 3] = 0.9;
      flowerColors[fCount * 3 + 1] = 0.64;
      flowerColors[fCount * 3 + 2] = 0.7;
    } else {
      flowerColors[fCount * 3] = 0.86;
      flowerColors[fCount * 3 + 1] = 0.78;
      flowerColors[fCount * 3 + 2] = 0.38;
    }
    fCount++;
  }
  flowerHeads.count = fCount;
  flowerHeads.instanceColor = new THREE.InstancedBufferAttribute(flowerColors, 3);
  group.add(flowerHeads);
  skipNormal.push(flowerHeads);

  const litter = new GroundLitter(mats, getGround, rng, 154);
  group.add(litter.group);

  const falling = makeFallingPetals(mats, rng);
  group.add(falling.mesh);

  // Contact shadows for the trees and larger shrubs.
  for (const [x, z, rx, rz, op] of [
    [7.05, 4.95, 1.15, 0.95, 0.24],
    [-4.75, -7.65, 1.0, 0.9, 0.22],
    [7.62, -5.75, 1.1, 1.0, 0.24],
    [-7.45, -3.0, 0.75, 0.7, 0.2],
  ] as Array<[number, number, number, number, number]>) {
    addContactShadow(group, mats.blobShadow, x, z, rx, rz, getGround(x, z) + 0.006, op);
  }

  const fallingPetals = falling.mesh;
  const fallingPetalData = falling.data;

  return {
    group,
    skipNormal,
    sways,
    litter,
    fallingPetals,
    fallingPetalData,
    flowerHeads,
  };
}

export function updateNature(
  nature: NatureAnimated,
  mats: Materials,
  time: number,
  dt: number,
  getGround: (x: number, z: number) => number
): void {
  for (const sway of nature.sways) {
    sway.group.rotation.z = Math.sin(time * sway.speed + sway.phase) * sway.amp;
    sway.group.rotation.x = Math.cos(time * sway.speed * 0.83 + sway.phase * 1.3) * sway.amp * 0.55;
    sway.group.position.x = Math.sin(time * sway.speed * 0.7 + sway.phase) * 0.01;
  }
  nature.litter.update(dt);

  // Petals drift and tumble slowly; when they reach the ground, they loop back to the crown.
  for (let i = 0; i < nature.fallingPetalData.length; i++) {
    const p = nature.fallingPetalData[i];
    p.y -= p.speed * dt;
    p.x += Math.sin(time * 0.8 + p.phase) * p.drift * dt;
    p.z += Math.cos(time * 0.55 + p.phase * 1.7) * p.drift * 0.5 * dt;
    if (p.y < getGround(p.x, p.z) + 0.03) {
      p.x = 7.05 + (Math.random() - 0.5) * 1.5;
      p.z = 4.95 + (Math.random() - 0.5) * 1.7;
      p.y = 3.9 + Math.random() * 1.4;
      p.phase = Math.random() * Math.PI * 2;
    }
    dummy.position.set(p.x, p.y, p.z);
    dummy.rotation.set(time * p.spin + p.phase, time * p.spin * 1.3, p.phase);
    dummy.scale.setScalar(p.scale);
    dummy.updateMatrix();
    nature.fallingPetals.setMatrixAt(i, dummy.matrix);
  }
  nature.fallingPetals.instanceMatrix.needsUpdate = true;
}
