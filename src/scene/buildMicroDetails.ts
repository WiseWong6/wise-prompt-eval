import * as THREE from 'three';
import type { MaterialPalette, SharedAnimeUniforms } from '../materials/toonMaterials';
import { createAnimeToonMaterial } from '../materials/toonMaterials';
import { createAnimeWaterMaterial } from '../materials/customShaders';
import {
  SeededRNG,
  setLayerRecursive,
} from '../utils/rng';
import {
  SMALL_LEAF_GEO,
  makeDappleTexture,
  makeFernGeometry,
  makeFlowerGeometry,
  makeGrassTuft,
  type RectHole,
} from '../utils/builders';
import { computeRoadElevation } from './buildBase';

const SIDEWALK_MIN = -7.85;
const SIDEWALK_MAX = 2.25;
const BUILDING = { minX: -6.2, maxX: 1.2, minZ: -6.2, maxZ: 1.2, floorY: 0.29 };

function insideBuilding(x: number, z: number): boolean {
  return x > BUILDING.minX && x < BUILDING.maxX && z > BUILDING.minZ && z < BUILDING.maxZ;
}

function onSidewalk(x: number, z: number): boolean {
  return x >= SIDEWALK_MIN && x <= SIDEWALK_MAX && z >= SIDEWALK_MIN && z <= SIDEWALK_MAX && !insideBuilding(x, z);
}

function groundY(x: number, z: number): number {
  if (insideBuilding(x, z)) return BUILDING.floorY;
  if (onSidewalk(x, z)) return 0.245;
  return computeRoadElevation(x, z) + 0.02;
}

function pondDistance(x: number, z: number): number {
  return Math.hypot((x - 4.55) / 2.6, (z - 5.15) / 2.2);
}

function isFreeGround(x: number, z: number): boolean {
  return pondDistance(x, z) > 1.08 && Math.abs(x) < 7.92 && Math.abs(z) < 7.92;
}

function makeGroundRibbon(
  points: [number, number][],
  width: number,
  mat: THREE.Material,
  yOffset = 0.012
): THREE.Mesh {
  const verts: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const half = width / 2;
  for (let i = 0; i < points.length; i++) {
    const [x, z] = points[i];
    const prev = points[Math.max(0, i - 1)];
    const next = points[Math.min(points.length - 1, i + 1)];
    const dx = next[0] - prev[0];
    const dz = next[1] - prev[1];
    const len = Math.max(0.0001, Math.hypot(dx, dz));
    const nx = -dz / len;
    const nz = dx / len;
    const y = computeRoadElevation(x, z) + yOffset;
    verts.push(x + nx * half, y, z + nz * half);
    verts.push(x - nx * half, y, z - nz * half);
    uvs.push(0, i / (points.length - 1), 1, i / (points.length - 1));
    if (i < points.length - 1) {
      const a = i * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  return mesh;
}

function makePuddle(
  shared: SharedAnimeUniforms,
  x: number,
  z: number,
  rx: number,
  rz: number,
  y: number,
  seed: number,
  opacity = 0.38
): THREE.Mesh {
  const rng = new SeededRNG(seed);
  const shape = new THREE.Shape();
  const n = 18;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    const wobble = 1 + Math.sin(a * 3 + seed) * 0.14 + rng.range(-0.06, 0.06);
    const px = Math.cos(a) * rx * wobble;
    const pz = Math.sin(a) * rz * wobble;
    if (i === 0) shape.moveTo(px, pz);
    else shape.lineTo(px, pz);
  }
  const geo = new THREE.ShapeGeometry(shape, 18);
  geo.rotateX(-Math.PI / 2);
  const mat = createAnimeWaterMaterial(shared, {
    deepColor: 0x4b9c8d,
    shallowColor: 0xd8f4db,
    opacity,
    flowSpeed: 0.18,
    ripples: false,
    sparkle: 0.65,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  mesh.renderOrder = 2;
  return mesh;
}

/** Fine ground cover, drizzle-slick cracks, fallen leaves and interior floor detail. */
export function buildMicroDetails(
  mats: MaterialPalette,
  shared: SharedAnimeUniforms
): { group: THREE.Group; fxGroup: THREE.Group } {
  const group = new THREE.Group();
  group.name = 'micro-details';
  const fxGroup = new THREE.Group();
  fxGroup.name = 'micro-details-fx';
  const rng = new SeededRNG(8082);

  const m = (opts: Parameters<typeof createAnimeToonMaterial>[1]) =>
    createAnimeToonMaterial(shared, opts);

  // -----------------------------------------------------------------
  // Fallen leaf litter drifting across the road, steps and interiors
  // -----------------------------------------------------------------
  const litterMat = m({
    color: 0xffffff,
    side: THREE.DoubleSide,
    rimStrength: 0.12,
    backlit: 0.16,
    windStrength: 0.004,
    windFreq: 2.8,
  });
  const litterCount = 460;
  const litter = new THREE.InstancedMesh(SMALL_LEAF_GEO, litterMat, litterCount);
  const dummy = new THREE.Object3D();
  const c = new THREE.Color();
  const leafPalette = [0xb89a53, 0x9a7542, 0x815b39, 0x748b4c, 0xa5904e, 0x6e5939, 0xb1a26a, 0x8b9e54];
  let li = 0;
  for (let attempt = 0; attempt < 3000 && li < litterCount; attempt++) {
    let x: number;
    let z: number;
    if (rng.chance(0.46)) {
      x = rng.range(-7.7, 2.1);
      z = rng.range(1.25, 2.18);
    } else if (rng.chance(0.42)) {
      x = rng.range(1.35, 2.2);
      z = rng.range(-7.4, 1.2);
    } else {
      x = rng.range(-7.6, 7.6);
      z = rng.range(-7.6, 7.6);
    }
    if (!insideBuilding(x, z) && !isFreeGround(x, z)) continue;
    if (insideBuilding(x, z) && rng.chance(0.55)) continue;
    if (!insideBuilding(x, z) && !onSidewalk(x, z) && pondDistance(x, z) < 1.32) continue;
    const y = groundY(x, z) + 0.022;
    const scale = rng.range(0.045, 0.13);
    dummy.position.set(x, y, z);
    dummy.rotation.set(-Math.PI / 2 + rng.range(-0.16, 0.16), 0, rng.range(0, Math.PI * 2));
    dummy.scale.set(scale, scale * rng.range(0.8, 1.4), scale);
    dummy.updateMatrix();
    litter.setMatrixAt(li, dummy.matrix);
    c.setHex(rng.pick(leafPalette));
    c.multiplyScalar(rng.range(0.82, 1.08));
    litter.setColorAt(li, c);
    li++;
  }
  litter.count = li;
  litter.instanceMatrix.needsUpdate = true;
  if (litter.instanceColor) litter.instanceColor.needsUpdate = true;
  litter.castShadow = false;
  litter.receiveShadow = true;
  group.add(litter);

  // -----------------------------------------------------------------
  // Tufts of weeds pushing through every seam
  // -----------------------------------------------------------------
  const grassGeo = makeGrassTuft(41);
  const grassMats = [mats.leafFern, mats.mossBright, mats.leafCanopyDeep];
  const weedsPerMat = [150, 120, 55];
  for (let gi = 0; gi < 3; gi++) {
    const count = weedsPerMat[gi];
    const inst = new THREE.InstancedMesh(grassGeo, grassMats[gi], count);
    let placed = 0;
    for (let attempt = 0; attempt < 5000 && placed < count; attempt++) {
      let x: number;
      let z: number;
      const mode = rng.next();
      if (mode < 0.36) {
        // dense strips at the base of the building
        if (rng.chance(0.5)) {
          x = rng.range(-6.6, 1.4);
          z = rng.range(1.0, 1.7);
        } else {
          x = rng.range(0.85, 1.7);
          z = rng.range(-6.3, 1.1);
        }
      } else if (mode < 0.56) {
        // around the raised square's rim / mossy planters
        if (rng.chance(0.5)) {
          x = rng.range(-7.75, -6.3);
          z = rng.range(-7.4, 2.0);
        } else {
          x = rng.range(-7.3, 2.0);
          z = rng.range(-7.6, -6.3);
        }
      } else if (mode < 0.7) {
        // inside the café, ferns growing along the skirting
        if (rng.chance(0.5)) {
          x = rng.range(-5.9, 0.9);
          z = rng.range(-6.0, -5.5);
        } else {
          x = rng.range(-5.9, -5.4);
          z = rng.range(-6.0, 0.8);
        }
      } else {
        // spontaneous weeds in pavement cracks
        x = rng.range(-7.2, 7.2);
        z = rng.range(-7.2, 7.2);
      }
      if (!isFreeGround(x, z)) continue;
      if (insideBuilding(x, z)) {
        if (rng.chance(0.45)) continue;
      } else if (onSidewalk(x, z)) {
        // keep the middle of the walkway walkable-looking
        if (z > 0.6 && z < 1.55 && x > -5.6 && x < -0.4 && rng.chance(0.65)) continue;
      } else if (x > -5.2 && x < -1.0 && z > 2.4 && z < 4.2 && rng.chance(0.5)) {
        continue;
      }
      const y = groundY(x, z) + 0.016;
      const s = rng.range(0.16, 0.42);
      dummy.position.set(x, y, z);
      dummy.rotation.set(rng.range(-0.08, 0.08), rng.range(0, Math.PI * 2), rng.range(-0.08, 0.08));
      dummy.scale.set(s, s * rng.range(0.8, 1.15), s);
      dummy.updateMatrix();
      inst.setMatrixAt(placed, dummy.matrix);
      placed++;
    }
    inst.count = placed;
    inst.instanceMatrix.needsUpdate = true;
    inst.castShadow = true;
    inst.receiveShadow = true;
    group.add(inst);
  }

  // Small ferns in shaded pockets.
  const fernGeo = makeFernGeometry(72);
  const fernMat = m({
    color: 0x75a95a,
    side: THREE.DoubleSide,
    backlit: 0.3,
    backlitColor: 0xb6d77d,
    interiorLift: 0.2,
    windStrength: 0.012,
    windFreq: 2.2,
    rimStrength: 0.18,
  });
  const fernCount = 52;
  const ferns = new THREE.InstancedMesh(fernGeo, fernMat, fernCount);
  const fernSpots: [number, number, number][] = [
    [-5.7, 1.2, 1.1], [-1.15, 1.15, 0.85], [0.8, 1.15, 0.7], [6.35, 0.0, 1.0],
    [-7.3, 0.2, -6.6], [-6.4, 0.2, 6.6], [5.8, 0.0, -6.4], [-1.8, 0.3, -5.1],
    [-5.4, 0.3, -3.9], [-0.4, 0.3, -4.4], [0.65, 0.3, 1.05], [-5.8, 0.3, 0.2],
  ];
  let fi = 0;
  for (let attempt = 0; attempt < 1500 && fi < fernCount; attempt++) {
    let x: number;
    let z: number;
    if (rng.chance(0.38) && fernSpots.length) {
      const spot = rng.pick(fernSpots);
      x = spot[0] + rng.range(-0.55, 0.55);
      z = spot[2] + rng.range(-0.5, 0.5);
    } else if (rng.chance(0.7)) {
      x = rng.range(-6.0, 1.0);
      z = rng.chance(0.55) ? rng.range(-6.0, -5.4) : rng.range(-6.0, 0.7);
    } else {
      x = rng.range(-7.3, 7.3);
      z = rng.range(-7.3, 7.3);
    }
    if (!isFreeGround(x, z)) continue;
    const y = groundY(x, z) + 0.01;
    const s = rng.range(0.18, 0.44);
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, rng.range(0, Math.PI * 2), 0);
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    ferns.setMatrixAt(fi, dummy.matrix);
    fi++;
  }
  ferns.count = fi;
  ferns.instanceMatrix.needsUpdate = true;
  ferns.castShadow = true;
  ferns.receiveShadow = true;
  group.add(ferns);

  // Wildflowers scattered through the planting beds & around the manhole spring.
  const flowerGeo = makeFlowerGeometry(18);
  const flowerCount = 88;
  const flowerMat = m({
    color: 0xffffff,
    side: THREE.DoubleSide,
    interiorLift: 0.25,
    backlit: 0.28,
    windStrength: 0.01,
    windFreq: 2.4,
  });
  const flowers = new THREE.InstancedMesh(flowerGeo, flowerMat, flowerCount);
  const flowerPalette = [0xe9c55a, 0xf5eedb, 0xbfaee0, 0xd8955a, 0xf2dca0];
  let fli = 0;
  for (let attempt = 0; attempt < 2400 && fli < flowerCount; attempt++) {
    let x: number;
    let z: number;
    if (rng.chance(0.55)) {
      x = rng.range(-6.5, 1.5);
      z = rng.range(1.0, 1.9);
    } else if (rng.chance(0.5)) {
      x = rng.range(-6.0, 0.9);
      z = rng.range(-6.0, -5.2);
    } else {
      x = rng.range(-7.3, 7.3);
      z = rng.range(-7.3, 7.3);
    }
    if (!isFreeGround(x, z)) continue;
    if (insideBuilding(x, z) && rng.chance(0.4)) continue;
    const y = groundY(x, z) + 0.012;
    const s = rng.range(0.28, 0.58);
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, rng.range(0, Math.PI * 2), 0);
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    flowers.setMatrixAt(fli, dummy.matrix);
    c.setHex(rng.pick(flowerPalette));
    flowers.setColorAt(fli, c);
    fli++;
  }
  flowers.count = fli;
  flowers.instanceMatrix.needsUpdate = true;
  if (flowers.instanceColor) flowers.instanceColor.needsUpdate = true;
  flowers.castShadow = true;
  group.add(flowers);

  // -----------------------------------------------------------------
  // Hairline asphalt cracks with moss-filled seams
  // -----------------------------------------------------------------
  const crackMats = {
    dark: new THREE.MeshBasicMaterial({ color: 0x303a35, transparent: true, opacity: 0.5 }),
    moss: new THREE.MeshBasicMaterial({ color: 0x557147, transparent: true, opacity: 0.4 }),
  };
  const crackSeeds: [number, number, number][] = [
    [-6.7, 3.4, 0.0], [-4.0, 3.0, 2.0], [-1.9, 4.8, 4.0], [2.6, 3.4, 1.2],
    [4.9, 6.6, 2.8], [-5.6, 5.5, 5.2], [0.7, 6.7, 3.6], [6.6, 3.4, 5.0],
    [-3.3, 6.6, 0.8], [3.9, 1.4, 4.4], [-7.2, 0.9, 3.3], [6.2, -4.7, 2.4],
  ];
  for (let k = 0; k < crackSeeds.length; k++) {
    const [sx, sz, dir] = crackSeeds[k];
    const pts: [number, number][] = [];
    let x = sx;
    let z = sz;
    let ang = dir + rng.range(-0.35, 0.35);
    const n = 6 + rng.int(0, 4);
    for (let i = 0; i < n; i++) {
      pts.push([x, z]);
      ang += rng.range(-0.55, 0.55);
      x += Math.cos(ang) * rng.range(0.22, 0.75);
      z += Math.sin(ang) * rng.range(0.22, 0.75);
      if (Math.abs(x) > 7.8 || Math.abs(z) > 7.8) break;
    }
    if (pts.length < 2) continue;
    const y = 0.032;
    group.add(makeGroundRibbon(pts, rng.range(0.09, 0.2), crackMats.moss, y + 0.006));
    group.add(makeGroundRibbon(pts, rng.range(0.022, 0.045), crackMats.dark, y + 0.014));
    // short branches
    if (rng.chance(0.7)) {
      const bStart = pts[Math.min(pts.length - 1, rng.int(1, pts.length - 2))];
      const bPts: [number, number][] = [bStart];
      let bx = bStart[0];
      let bz = bStart[1];
      let ba = rng.range(0, Math.PI * 2);
      for (let i = 0; i < 3; i++) {
        ba += rng.range(-0.8, 0.8);
        bx += Math.cos(ba) * rng.range(0.2, 0.5);
        bz += Math.sin(ba) * rng.range(0.2, 0.5);
        bPts.push([bx, bz]);
      }
      group.add(makeGroundRibbon(bPts, 0.025, crackMats.dark, y + 0.016));
    }
  }

  // -----------------------------------------------------------------
  // Fallen twigs, small bricks and scraps
  // -----------------------------------------------------------------
  const brickMat = m({ color: 0xb4aa97, rimStrength: 0.08 });
  const scrapWood = m({ color: 0x766148, rimStrength: 0.08 });
  const rustMat = mats.rustRed;
  const debrisSpots: [number, number][] = [
    [-4.9, 3.2], [-3.0, 2.7], [-1.0, 3.1], [2.8, 7.6], [6.2, 2.2],
    [-7.2, 4.8], [3.4, 5.8], [5.0, -4.0], [-0.2, 6.4], [6.1, 6.8],
    [-2.3, 5.5], [1.4, 2.9], [-6.1, 6.3], [4.2, 4.3],
  ];
  for (const [sx, sz] of debrisSpots) {
    if (!isFreeGround(sx, sz)) continue;
    const gy = groundY(sx, sz);
    const n = rng.int(2, 5);
    for (let i = 0; i < n; i++) {
      const type = rng.next();
      if (type < 0.42) {
        const brick = new THREE.Mesh(new THREE.BoxGeometry(rng.range(0.22, 0.45), rng.range(0.07, 0.14), rng.range(0.12, 0.24)), rng.chance(0.3) ? rustMat : brickMat);
        brick.position.set(sx + rng.range(-0.7, 0.7), gy + 0.04, sz + rng.range(-0.7, 0.7));
        brick.rotation.set(rng.range(0, 0.2), rng.range(0, 3), rng.range(0, 0.2));
        brick.castShadow = true;
        group.add(brick);
      } else if (type < 0.72) {
        const twig = new THREE.Mesh(
          new THREE.CylinderGeometry(0.014, 0.022, rng.range(0.45, 1.1), 4),
          rng.chance(0.5) ? scrapWood : mats.barkRoot
        );
        twig.position.set(sx + rng.range(-0.85, 0.85), gy + 0.03, sz + rng.range(-0.85, 0.85));
        twig.rotation.set(Math.PI / 2 + rng.range(-0.15, 0.15), rng.range(0, 3), 0);
        twig.castShadow = true;
        group.add(twig);
      } else {
        const shard = new THREE.Mesh(new THREE.CircleGeometry(rng.range(0.04, 0.09), 3), rng.chance(0.5) ? mats.steelTeal : mats.coneOrange);
        shard.rotation.x = -Math.PI / 2;
        shard.rotation.z = rng.range(0, 3);
        shard.position.set(sx + rng.range(-0.6, 0.6), gy + 0.026, sz + rng.range(-0.6, 0.6));
        group.add(shard);
      }
    }
  }

  // A rusted can / broken bottle pair near the old vending spot
  const can = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.16, 8), mats.steelTeal);
  can.position.set(-3.18, 0.32, 1.7);
  can.rotation.z = 0.9;
  group.add(can);
  const bottle = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.06, 0.25, 7), mats.stonePebbleA);
  bottle.position.set(-2.88, 0.32, 1.64);
  bottle.rotation.set(0.1, 0.6, 1.42);
  group.add(bottle);

  // -----------------------------------------------------------------
  // Dappled golden sunlight pools (additive; kept on Layer 1)
  // -----------------------------------------------------------------
  const dappleTex = makeDappleTexture(921);
  dappleTex.wrapS = dappleTex.wrapT = THREE.RepeatWrapping;
  const dappleMats = [0.38, 0.28, 0.22].map((opacity) => new THREE.MeshBasicMaterial({
    map: dappleTex,
    color: 0xffe9b6,
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  }));
  const dappleSpecs: [number, number, number, number, number, number, 'floor' | 'wall'][] = [
    [-2.4, 0.045, 4.9, 6.2, 4.2, 0.3, 'floor'],
    [-1.35, 0.27, 2.8, 3.8, 2.6, 0.2, 'floor'],
    [3.8, 0.045, -1.8, 4.4, 3.0, 0.1, 'floor'],
    [-3.2, 1.7, -5.97, 3.7, 2.1, 0.0, 'wall'],
    [-4.4, 1.2, 1.23, 2.6, 1.9, 0.0, 'wall'],
    [-2.4, 0.32, -1.8, 4.2, 3.0, 0.0, 'floor'],
    [-3.0, 0.045, 6.6, 4.0, 2.4, 0.2, 'floor'],
  ];
  for (let i = 0; i < dappleSpecs.length; i++) {
    const [x, y, z, w, h, rot, type] = dappleSpecs[i];
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), dappleMats[i % dappleMats.length]);
    if (type === 'floor') {
      mesh.rotation.x = -Math.PI / 2;
      mesh.rotation.z = rot;
      mesh.position.set(x, y + 0.02, z);
    } else {
      mesh.rotation.y = 0;
      mesh.rotation.z = rot;
      mesh.position.set(x, y, z);
    }
    mesh.renderOrder = 3;
    mesh.layers.set(1);
    fxGroup.add(mesh);
  }

  // -----------------------------------------------------------------
  // Small rain puddles on the walkway / asphalt
  // -----------------------------------------------------------------
  const puddle1 = makePuddle(shared, -3.75, 2.0, 0.78, 0.32, 0.258, 15, 0.32);
  puddle1.layers.set(1);
  fxGroup.add(puddle1);
  const puddle2 = makePuddle(shared, 4.95, 3.4, 0.9, 0.44, computeRoadElevation(4.95, 3.4) + 0.028, 16, 0.3);
  puddle2.layers.set(1);
  fxGroup.add(puddle2);
  const puddle3 = makePuddle(shared, -0.85, 0.23, 0.6, 0.35, BUILDING.floorY + 0.028, 17, 0.28);
  puddle3.layers.set(1);
  fxGroup.add(puddle3);

  // Two larger rain mirrors on the open asphalt catch the golden sky.
  const puddle4 = makePuddle(shared, -1.9, 6.45, 1.35, 0.48, computeRoadElevation(-1.9, 6.45) + 0.025, 18, 0.3);
  puddle4.layers.set(1);
  fxGroup.add(puddle4);
  const puddle5 = makePuddle(shared, 5.7, 3.0, 1.15, 0.45, computeRoadElevation(5.7, 3.0) + 0.025, 19, 0.26);
  puddle5.layers.set(1);
  fxGroup.add(puddle5);

  // -----------------------------------------------------------------
  // Faded Japanese "止まれ" road marking on the side street
  // -----------------------------------------------------------------
  const markingCanvas = document.createElement('canvas');
  markingCanvas.width = 512;
  markingCanvas.height = 512;
  const mctx = markingCanvas.getContext('2d')!;
  mctx.clearRect(0, 0, 512, 512);
  mctx.save();
  mctx.translate(256, 256);
  mctx.fillStyle = 'rgba(244, 240, 220, 0.82)';
  mctx.font = '900 112px "Hiragino Sans", "Noto Sans JP", sans-serif';
  mctx.textAlign = 'center';
  mctx.textBaseline = 'middle';
  mctx.fillText('止まれ', 0, 0);
  mctx.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 55; i++) {
    mctx.beginPath();
    mctx.ellipse(rng.range(-230, 230), rng.range(-180, 180), rng.range(2, 18), rng.range(2, 9), rng.range(0, 3), 0, Math.PI * 2);
    mctx.fill();
  }
  mctx.restore();
  const markingTex = new THREE.CanvasTexture(markingCanvas);
  markingTex.colorSpace = THREE.SRGBColorSpace;
  const marking = new THREE.Mesh(
    new THREE.PlaneGeometry(2.25, 2.25),
    new THREE.MeshBasicMaterial({
      map: markingTex,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    })
  );
  marking.rotation.set(-Math.PI / 2, 0, -0.55);
  marking.position.set(6.0, computeRoadElevation(6.0, 2.5) + 0.045, 2.5);
  marking.layers.set(1);
  fxGroup.add(marking);

  // -----------------------------------------------------------------
  // Spring crack & wet moss halo around the pried manhole cover
  // -----------------------------------------------------------------
  const springCrackPts: [number, number][] = [
    [2.15, 3.28], [2.65, 3.05], [3.0, 2.5], [3.34, 1.98], [3.1, 1.4],
  ];
  group.add(makeGroundRibbon(springCrackPts, 0.12, crackMats.moss, 0.034));
  group.add(makeGroundRibbon(springCrackPts, 0.045, crackMats.dark, 0.041));
  for (let i = 0; i < 7; i++) {
    const moss = new THREE.Mesh(new THREE.CircleGeometry(rng.range(0.12, 0.3), 9), crackMats.moss);
    moss.rotation.x = -Math.PI / 2;
    moss.position.set(2.35 + rng.range(-0.55, 0.55), 0.035, 3.5 + rng.range(-0.55, 0.55));
    group.add(moss);
  }

  // -----------------------------------------------------------------
  // A few tiny glass glitter pieces around the vending machine
  // -----------------------------------------------------------------
  const glitterMat = new THREE.MeshBasicMaterial({ color: 0xc3efe9, transparent: true, opacity: 0.6 });
  for (let i = 0; i < 28; i++) {
    const g = new THREE.Mesh(new THREE.CircleGeometry(rng.range(0.02, 0.055), 3), glitterMat);
    g.rotation.x = -Math.PI / 2;
    g.rotation.z = rng.range(0, Math.PI);
    g.position.set(1.25 + rng.range(-0.55, 0.4), 0.264, -3.05 + rng.range(-0.75, 0.75));
    g.layers.set(1);
    fxGroup.add(g);
  }

  setLayerRecursive(fxGroup, 1);
  return { group, fxGroup };
}
