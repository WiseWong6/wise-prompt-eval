import * as THREE from 'three';
import { MaterialPalette } from '../materials/toonMaterials';
import { createAnimeGlassMaterial, createCeilingCausticsMaterial } from '../materials/customShaders';
import { SharedAnimeUniforms } from '../materials/toonMaterials';
import {
  SeededRNG,
  createOrganicBlob,
  createTaperedTube,
  enableShadows,
  setLayerRecursive,
} from '../utils/rng';
import { makeLeafCluster, makeBougainvilleaCluster } from '../utils/builders';

export interface BuildingBuildResult {
  group: THREE.Group;
  transparentGroup: THREE.Group;
}

/**
 * Helper: create an extruded concrete floor slab with a jagged fractured edge
 * Shape coords: (x, -z) so rotateX(-PI/2) maps shape (sx, sy) -> world (sx, thickness, -sy)
 */
function createBrokenSlab(
  ptsXZ: [number, number][],
  thickness: number,
  mat: THREE.Material
): THREE.Mesh {
  const shape = new THREE.Shape();
  ptsXZ.forEach(([x, z], idx) => {
    if (idx === 0) shape.moveTo(x, -z);
    else shape.lineTo(x, -z);
  });
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.02,
    bevelSegments: 1,
  });
  geo.rotateX(-Math.PI / 2);
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, uv.getX(i) * 0.22, uv.getY(i) * 0.22);
  }
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Add bent rusty rebar bars protruding from a list of fractured edge points
 */
function addFractureRebar(
  parent: THREE.Group,
  edgePoints: [number, number, number, number, number][], // [x, y, z, dirX, dirZ]
  mat: THREE.Material,
  rng: SeededRNG
): void {
  for (const [x, y, z, dx, dz] of edgePoints) {
    const len = rng.range(0.42, 0.95);
    const p0 = new THREE.Vector3(x - dx * 0.12, y, z - dz * 0.12);
    const p1 = new THREE.Vector3(
      x + dx * len * 0.55,
      y + rng.range(-0.08, 0.05),
      z + dz * len * 0.55
    );
    const p2 = new THREE.Vector3(
      x + dx * len + rng.range(-0.18, 0.18),
      y - rng.range(0.14, 0.36),
      z + dz * len + rng.range(-0.18, 0.18)
    );
    const rebar = new THREE.Mesh(
      createTaperedTube([p0, p1, p2], 0.024, 0.02, 7, 5),
      mat
    );
    parent.add(rebar);
  }
}

/**
 * Create a stylized jagged broken glass shard mesh placed on transparent layer 1
 */
function createGlassShard(
  pts: [number, number][],
  mat: THREE.Material
): THREE.Mesh {
  const shape = new THREE.Shape();
  pts.forEach(([x, y], i) => (i === 0 ? shape.moveTo(x, y) : shape.lineTo(x, y)));
  shape.closePath();
  const geo = new THREE.ShapeGeometry(shape);
  const mesh = new THREE.Mesh(geo, mat);
  setLayerRecursive(mesh, 1);
  return mesh;
}

/**
 * Add wall-hugging Boston ivy + bougainvillea blossom cascades on exterior concrete walls
 */
function addWallClimbers(
  parent: THREE.Group,
  mats: MaterialPalette,
  rng: SeededRNG,
  startPos: THREE.Vector3,
  endPos: THREE.Vector3,
  normalOut: THREE.Vector3,
  withBougainvillea: boolean
): void {
  const steps = 7;
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const p = new THREE.Vector3().lerpVectors(startPos, endPos, t);
    const wiggle = Math.sin(t * Math.PI * 2.5 + rng.range(0, 6)) * 0.24;
    const tan = new THREE.Vector3(-normalOut.z, 0, normalOut.x);
    p.addScaledVector(tan, wiggle);
    p.addScaledVector(normalOut, 0.04 + Math.sin(t * Math.PI) * 0.08);
    pts.push(p);
  }
  const stem = new THREE.Mesh(
    createTaperedTube(pts, 0.038, 0.012, 16, 5, 0.05, rng),
    mats.barkRoot
  );
  parent.add(stem);

  const curve = new THREE.CatmullRomCurve3(pts);
  const tan = new THREE.Vector3(-normalOut.z, 0, normalOut.x);

  // 2-4 natural side shoots rather than one thin line of leaves
  for (let b = 0; b < rng.int(2, 4); b++) {
    const t0 = rng.range(0.2, 0.78);
    const origin = curve.getPointAt(t0);
    const side = rng.chance(0.5) ? 1 : -1;
    const len = rng.range(0.8, 1.9);
    const bPts = [
      origin,
      origin.clone().addScaledVector(tan, side * len * 0.45).addScaledVector(normalOut, rng.range(0.04, 0.18)).add(new THREE.Vector3(0, rng.range(-0.15, 0.35), 0)),
      origin.clone().addScaledVector(tan, side * len).addScaledVector(normalOut, rng.range(0.06, 0.22)).add(new THREE.Vector3(0, rng.range(-0.55, 0.1), 0)),
    ];
    parent.add(new THREE.Mesh(createTaperedTube(bPts, 0.018, 0.006, 8, 4), mats.barkRoot));
  }

  // Dense, small leaf rosettes hugging the wall.
  const clumpCount = rng.int(34, 48);
  const leafGeo = makeLeafCluster(13, 0.3, 0.2, 100 + rng.int(0, 500));
  const lightGeo = makeLeafCluster(10, 0.32, 0.24, 5100 + rng.int(0, 500));
  const leafMatrices: THREE.Matrix4[] = [];
  const lightMatrices: THREE.Matrix4[] = [];
  const flowerMatrices: THREE.Matrix4[] = [];
  const dummy = new THREE.Object3D();
  const c = new THREE.Color();

  for (let i = 0; i < clumpCount; i++) {
    const t = (i + rng.range(0.1, 0.9)) / clumpCount;
    const p = curve.getPointAt(Math.min(0.99, t));
    const spread = rng.range(0.18, 0.68);
    const pos = p
      .clone()
      .addScaledVector(tan, rng.range(-spread, spread))
      .addScaledVector(normalOut, rng.range(0.02, 0.23));
    pos.y += rng.range(-0.28, 0.32);

    dummy.position.copy(pos);
    dummy.rotation.set(
      rng.range(-0.5, 0.5),
      rng.range(0, Math.PI * 2),
      rng.range(-0.4, 0.4)
    );
    const sc = rng.range(0.65, 1.4);
    dummy.scale.set(sc, sc * rng.range(0.75, 1.1), sc);
    dummy.updateMatrix();
    if (rng.chance(0.25)) lightMatrices.push(dummy.matrix.clone());
    else leafMatrices.push(dummy.matrix.clone());

    if (withBougainvillea && rng.chance(0.18)) {
      dummy.position.copy(pos).addScaledVector(tan, rng.range(-0.3, 0.3)).addScaledVector(normalOut, 0.04);
      dummy.rotation.set(rng.range(-0.4, 0.4), rng.range(0, Math.PI * 2), rng.range(-0.4, 0.4));
      const fs = rng.range(0.35, 0.62);
      dummy.scale.set(fs, fs, fs);
      dummy.updateMatrix();
      flowerMatrices.push(dummy.matrix.clone());
    }
  }

  const instLeaf = new THREE.InstancedMesh(leafGeo, mats.leafVine, leafMatrices.length);
  leafMatrices.forEach((m, i) => {
    instLeaf.setMatrixAt(i, m);
    c.setHSL(0.3 + rng.range(-0.035, 0.035), rng.range(0.38, 0.56), rng.range(0.38, 0.55));
    instLeaf.setColorAt(i, c);
  });
  instLeaf.instanceMatrix.needsUpdate = true;
  if (instLeaf.instanceColor) instLeaf.instanceColor.needsUpdate = true;
  instLeaf.castShadow = true;
  instLeaf.receiveShadow = true;
  parent.add(instLeaf);

  const instLight = new THREE.InstancedMesh(lightGeo, mats.leafCanopyLight, lightMatrices.length);
  lightMatrices.forEach((m, i) => instLight.setMatrixAt(i, m));
  instLight.instanceMatrix.needsUpdate = true;
  instLight.castShadow = true;
  instLight.receiveShadow = true;
  parent.add(instLight);

  if (flowerMatrices.length) {
    const flowerGeo = makeBougainvilleaCluster(77);
    const instFlower = new THREE.InstancedMesh(flowerGeo, mats.bougainvilleaB, flowerMatrices.length);
    flowerMatrices.forEach((m, i) => instFlower.setMatrixAt(i, m));
    instFlower.instanceMatrix.needsUpdate = true;
    instFlower.castShadow = true;
    parent.add(instFlower);
  }
}

export function buildCornerBuilding(
  mats: MaterialPalette,
  shared: SharedAnimeUniforms
): BuildingBuildResult {
  const group = new THREE.Group();
  const transparentGroup = new THREE.Group();
  const rng = new SeededRNG(202);
  const glassMat = createAnimeGlassMaterial();

  // Building footprint: x in [-6.2, 1.2], z in [-6.2, 1.2]
  const minX = -6.2;
  const maxX = 1.2;
  const minZ = -6.2;
  const maxZ = 1.2;
  const f1Y = 0.25;
  const f2Y = 3.15;
  const f3Y = 5.85;
  const roofY = 8.25;

  // =========================================================================
  // 1. FLOOR 1 TILED FLOOR & SHALLOW BASIN
  // =========================================================================
  const f1Floor = new THREE.Mesh(
    new THREE.BoxGeometry(maxX - minX, 0.08, maxZ - minZ),
    mats.interiorTile
  );
  f1Floor.position.set((minX + maxX) / 2, f1Y, (minZ + maxZ) / 2);
  group.add(f1Floor);

  // Exterior weathered concrete foundation plinth collar around building base
  const baseCurbBack = new THREE.Mesh(
    new THREE.BoxGeometry(maxX - minX + 0.16, 0.28, 0.18),
    mats.concreteDark
  );
  baseCurbBack.position.set(-2.5, f1Y + 0.12, minZ - 0.05);
  group.add(baseCurbBack);

  // Structural corner & intermediate columns (reinforced concrete grid)
  const columnCoords: [number, number, number][] = [
    [minX + 0.18, minZ + 0.18, roofY + 0.35], // back-left full height
    [maxX - 0.18, minZ + 0.18, f3Y + 1.8],    // back-right collapses at Floor 3
    [minX + 0.18, maxZ - 0.18, f3Y + 2.1],    // front-left stands tall
    [maxX - 0.18, maxZ - 0.18, f2Y + 0.7],    // front-right street corner snapped cleanly above F1!
    [-2.5, minZ + 0.18, roofY + 0.2],
    [minX + 0.18, -2.5, roofY + 0.2],
    [-2.5, maxZ - 0.18, f2Y + 2.3],
    [maxX - 0.18, -2.5, f2Y + 1.9],
  ];
  for (const [cx, cz, topH] of columnCoords) {
    const h = topH - f1Y;
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.4, h, 0.4), mats.concrete);
    col.position.set(cx, f1Y + h / 2, cz);
    group.add(col);
    // Exposed rebar sticking out of snapped column tops
    if (topH < roofY) {
      addFractureRebar(
        group,
        [
          [cx - 0.08, topH, cz - 0.08, rng.range(-0.3, 0.3), rng.range(-0.3, 0.3)],
          [cx + 0.08, topH, cz + 0.08, rng.range(-0.3, 0.3), rng.range(-0.3, 0.3)],
        ],
        mats.rebarRust,
        rng
      );
      // Cracked jagged concrete cap
      const cap = new THREE.Mesh(
        createOrganicBlob(0.24, 0.12, 0.24, 1, 0.35, cx * 7 + cz),
        mats.concreteBroken
      );
      cap.position.set(cx, topH, cz);
      group.add(cap);
    }
  }

  // =========================================================================
  // 2. FLOOR 1 WALLS — OPEN BRIGHT STOREFRONT WINDOWS + INTACT BACK WALLS
  // =========================================================================
  // Helper for two-sided wall panel (weathered exterior + warm bright interior)
  const addDualWall = (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    extMat: THREE.Material,
    intMat: THREE.Material,
    facing: '+x' | '-x' | '+z' | '-z'
  ) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), extMat);
    mesh.position.set(x, y, z);
    group.add(mesh);

    // Thin bright warm plaster interior lining on the inward side
    const inset = 0.015;
    let ix = x;
    let iz = z;
    let iw = w;
    let id = d;
    if (facing === '-z') {
      iz = z + d / 2 + inset;
      id = 0.03;
      iw = w - 0.04;
    } else if (facing === '-x') {
      ix = x + w / 2 + inset;
      iw = 0.03;
      id = d - 0.04;
    } else if (facing === '+z') {
      iz = z - d / 2 - inset;
      id = 0.03;
      iw = w - 0.04;
    } else {
      ix = x - w / 2 - inset;
      iw = 0.03;
      id = d - 0.04;
    }
    const inner = new THREE.Mesh(new THREE.BoxGeometry(iw, h - 0.04, id), intMat);
    inner.position.set(ix, y, iz);
    group.add(inner);
  };

  // Back wall (-Z, z = -6.1) Floor 1 with two tall open window frames for cross-ventilation & rear view
  // Left segment [-6.2 .. -4.6], middle [-2.8 .. -1.2], right [0.4 .. 1.2], plus sills & lintels
  addDualWall(-5.4, 1.7, minZ + 0.12, 1.6, 2.9, 0.24, mats.concreteGraffiti, mats.interiorWall, '-z');
  addDualWall(-2.0, 1.7, minZ + 0.12, 1.6, 2.9, 0.24, mats.concreteSlogan, mats.interiorWall, '-z');
  addDualWall(0.8, 1.7, minZ + 0.12, 0.8, 2.9, 0.24, mats.concrete, mats.interiorWall, '-z');
  // Window sills & lintels along back wall
  addDualWall(-3.7, 0.65, minZ + 0.12, 1.8, 0.8, 0.24, mats.concrete, mats.interiorWall, '-z');
  addDualWall(-3.7, 2.9, minZ + 0.12, 1.8, 0.5, 0.24, mats.concrete, mats.interiorWall, '-z');
  addDualWall(-0.4, 0.65, minZ + 0.12, 1.6, 0.8, 0.24, mats.concrete, mats.interiorWall, '-z');
  addDualWall(-0.4, 2.9, minZ + 0.12, 1.6, 0.5, 0.24, mats.concrete, mats.interiorWall, '-z');

  // Left wall (-X, x = -6.1) Floor 1 with faded graffiti/slogan exterior & big broken side window
  addDualWall(minX + 0.12, 1.7, -5.2, 0.24, 2.9, 2.0, mats.concreteSlogan, mats.interiorWall, '-x');
  addDualWall(minX + 0.12, 1.7, -1.6, 0.24, 2.9, 1.8, mats.concreteGraffiti, mats.interiorWall, '-x');
  addDualWall(minX + 0.12, 1.7, 0.7, 0.24, 2.9, 1.0, mats.concrete, mats.interiorWall, '-x');
  addDualWall(minX + 0.12, 0.68, -3.35, 0.24, 0.86, 1.7, mats.concrete, mats.interiorWall, '-x');
  addDualWall(minX + 0.12, 2.9, -3.35, 0.24, 0.5, 1.7, mats.concrete, mats.interiorWall, '-x');
  addDualWall(minX + 0.12, 0.68, -0.25, 0.24, 0.86, 0.9, mats.concrete, mats.interiorWall, '-x');
  addDualWall(minX + 0.12, 2.9, -0.25, 0.24, 0.5, 0.9, mats.concrete, mats.interiorWall, '-x');

  // Front Storefront Wall (+Z, z = 1.1) — WIDE OPEN broken panoramic floor-to-ceiling café window!
  // Solid left corner pier beside vending machine [-6.2 .. -4.4]
  addDualWall(-5.3, 1.7, maxZ - 0.12, 1.8, 2.9, 0.24, mats.concreteGraffiti, mats.interiorWall, '+z');
  // Low broken knee wall under wide storefront window [-4.4 .. -0.3]
  addDualWall(-2.35, 0.52, maxZ - 0.12, 4.1, 0.54, 0.24, mats.concrete, mats.interiorWall, '+z');
  // Top concrete storefront beam spanning across front
  const frontBeam = new THREE.Mesh(
    new THREE.BoxGeometry(7.35, 0.34, 0.34),
    mats.concrete
  );
  frontBeam.position.set(-2.5, f2Y - 0.12, maxZ - 0.1);
  group.add(frontBeam);

  // Right Storefront Wall (+X, x = 1.1) — WIDE OPEN broken window & corner entry!
  addDualWall(maxX - 0.12, 1.7, -5.0, 0.24, 2.9, 2.4, mats.concreteSlogan, mats.interiorWall, '+x');
  // Low broken sill [-3.8 .. -0.6]
  addDualWall(maxX - 0.12, 0.52, -2.2, 0.24, 0.54, 3.2, mats.concrete, mats.interiorWall, '+x');
  // Right storefront beam
  const rightBeam = new THREE.Mesh(
    new THREE.BoxGeometry(0.34, 0.34, 7.35),
    mats.concrete
  );
  rightBeam.position.set(maxX - 0.1, f2Y - 0.12, -2.5);
  group.add(rightBeam);

  // Bent aluminum storefront window mullions & jagged broken glass shards!
  const mullionPositionsFront = [-4.32, -2.5, -0.42];
  for (const mx of mullionPositionsFront) {
    const mullion = new THREE.Mesh(
      new THREE.BoxGeometry(0.07, 2.18, 0.07),
      mats.steelPole
    );
    mullion.position.set(mx, 1.88, maxZ - 0.12);
    mullion.rotation.z = mx === -0.42 ? 0.09 : 0;
    group.add(mullion);
  }
  const mullionPositionsRight = [-3.75, -1.95];
  for (const mz of mullionPositionsRight) {
    const mullion = new THREE.Mesh(
      new THREE.BoxGeometry(0.07, 2.18, 0.07),
      mats.steelPole
    );
    mullion.position.set(maxX - 0.12, 1.88, mz);
    mullion.rotation.x = mz === -1.95 ? -0.07 : 0;
    group.add(mullion);
  }

  // A few small, sharp shards still hanging in the empty storefront frames —
  // intentionally sparse so the café interior remains visible from the street.
  const addTinyGlassTeethZ = (x0: number, x1: number, yTop: number, z: number) => {
    const span = x1 - x0;
    for (let i = 0; i < 5; i++) {
      const sw = rng.range(0.12, Math.min(0.38, span * 0.22));
      const sh = rng.range(0.1, 0.32);
      const shard = createGlassShard(
        [
          [0, 0],
          [sw, 0],
          [sw * 0.72, -sh * 0.18],
          [sw * 0.32, -sh],
          [0, -sh * 0.48],
        ],
        glassMat
      );
      shard.position.set(x0 + rng.range(0.05, span - sw - 0.05), yTop - rng.range(0, 0.1), z);
      transparentGroup.add(shard);
    }
  };
  addTinyGlassTeethZ(-4.28, -2.54, 2.95, maxZ - 0.12);
  addTinyGlassTeethZ(-2.46, -0.46, 2.95, maxZ - 0.12);

  // Small shard on the street-facing right-hand window.
  const shardRight = createGlassShard(
    [
      [0, 0],
      [0.48, 0],
      [0.32, -0.2],
      [0.18, -0.42],
      [0, -0.18],
    ],
    glassMat
  );
  shardRight.rotation.y = Math.PI / 2;
  shardRight.position.set(maxX - 0.12, 2.95, -2.2);
  transparentGroup.add(shardRight);

  // Storefront concrete canopy / shop awning ledge overhanging front & right (partially broken at corner!)
  const frontCanopy = new THREE.Mesh(
    new THREE.BoxGeometry(6.2, 0.16, 0.95),
    mats.steelTeal
  );
  frontCanopy.position.set(-3.05, f2Y - 0.08, maxZ + 0.42);
  frontCanopy.rotation.x = 0.09;
  group.add(frontCanopy);

  const rightCanopy = new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 0.16, 4.4),
    mats.steelTeal
  );
  rightCanopy.position.set(maxX + 0.42, f2Y - 0.08, -3.7);
  rightCanopy.rotation.z = -0.11;
  group.add(rightCanopy);

  // =========================================================================
  // 3. FLOOR 2 HALF-COLLAPSED SLAB + WALLS + BALCONY + CEILING CAUSTICS!
  // =========================================================================
  // Jagged L-shaped Floor 2 slab: front-right corner (x > -1.3, z > -1.4) collapsed open!
  const f2SlabPts: [number, number][] = [
    [-6.2, -6.2],
    [1.2, -6.2],
    [1.2, -1.65],
    [0.35, -1.42],
    [-0.45, -1.95],
    [-1.25, -1.35],
    [-1.65, -0.45],
    [-1.15, 0.35],
    [-1.65, 1.2],
    [-6.2, 1.2],
  ];
  const f2Slab = createBrokenSlab(f2SlabPts, 0.24, mats.concreteFloor);
  f2Slab.position.y = f2Y;
  group.add(f2Slab);

  // Protruding bent rebar along Floor 2 fractured edge!
  addFractureRebar(
    group,
    [
      [0.85, f2Y + 0.1, -1.56, 0.2, 1.0],
      [0.15, f2Y + 0.12, -1.55, 0.35, 0.9],
      [-0.75, f2Y + 0.1, -1.65, 0.65, 0.75],
      [-1.4, f2Y + 0.11, -0.85, 0.9, 0.45],
      [-1.35, f2Y + 0.1, -0.05, 1.0, 0.2],
      [-1.45, f2Y + 0.11, 0.75, 0.95, 0.15],
    ],
    mats.rebarRust,
    rng
  );

  // Swaying interior water caustics projected on Floor 2 underside ceiling & back interior walls!
  const causticsMat = createCeilingCausticsMaterial(shared);
  const ceilingCaustics = new THREE.Mesh(
    new THREE.PlaneGeometry(5.6, 5.2),
    causticsMat
  );
  ceilingCaustics.rotation.x = Math.PI / 2;
  ceilingCaustics.position.set(-3.1, f2Y - 0.03, -2.8);
  setLayerRecursive(ceilingCaustics, 1);
  transparentGroup.add(ceilingCaustics);

  const wallCausticsZ = new THREE.Mesh(
    new THREE.PlaneGeometry(5.2, 2.2),
    causticsMat
  );
  wallCausticsZ.position.set(-2.9, 1.75, minZ + 0.3);
  setLayerRecursive(wallCausticsZ, 1);
  transparentGroup.add(wallCausticsZ);

  const wallCausticsX = new THREE.Mesh(
    new THREE.PlaneGeometry(5.2, 2.2),
    causticsMat
  );
  wallCausticsX.rotation.y = Math.PI / 2;
  wallCausticsX.position.set(minX + 0.3, 1.75, -2.9);
  setLayerRecursive(wallCausticsX, 1);
  transparentGroup.add(wallCausticsX);

  // Floor 2 walls (back -Z, left -X, partial front +Z left half, partial right +X back half)
  // Back wall (-Z)
  addDualWall(-5.25, 4.5, minZ + 0.12, 1.9, 2.65, 0.24, mats.concrete, mats.interiorWall, '-z');
  addDualWall(-2.15, 4.5, minZ + 0.12, 1.7, 2.65, 0.24, mats.concrete, mats.interiorWall, '-z');
  addDualWall(0.5, 4.5, minZ + 0.12, 1.4, 2.65, 0.24, mats.concrete, mats.interiorWall, '-z');
  addDualWall(-3.65, 3.6, minZ + 0.12, 1.35, 0.85, 0.24, mats.concrete, mats.interiorWall, '-z');
  addDualWall(-3.65, 5.6, minZ + 0.12, 1.35, 0.48, 0.24, mats.concrete, mats.interiorWall, '-z');
  addDualWall(-0.75, 3.6, minZ + 0.12, 1.2, 0.85, 0.24, mats.concrete, mats.interiorWall, '-z');
  addDualWall(-0.75, 5.6, minZ + 0.12, 1.2, 0.48, 0.24, mats.concrete, mats.interiorWall, '-z');

  // Left wall (-X) Floor 2
  addDualWall(minX + 0.12, 4.5, -5.2, 0.24, 2.65, 2.0, mats.concrete, mats.interiorWall, '-x');
  addDualWall(minX + 0.12, 4.5, -1.75, 0.24, 2.65, 1.8, mats.concrete, mats.interiorWall, '-x');
  addDualWall(minX + 0.12, 4.5, 0.65, 0.24, 2.65, 1.1, mats.concrete, mats.interiorWall, '-x');
  addDualWall(minX + 0.12, 3.6, -3.4, 0.24, 0.85, 1.65, mats.concrete, mats.interiorWall, '-x');
  addDualWall(minX + 0.12, 5.6, -3.4, 0.24, 0.48, 1.65, mats.concrete, mats.interiorWall, '-x');
  addDualWall(minX + 0.12, 3.6, -0.35, 0.24, 0.85, 1.0, mats.concrete, mats.interiorWall, '-x');
  addDualWall(minX + 0.12, 5.6, -0.35, 0.24, 0.48, 1.0, mats.concrete, mats.interiorWall, '-x');

  // Partial Front wall (+Z) Floor 2 (left half only [-6.2 .. -1.8], with balcony doorway!)
  addDualWall(-5.45, 4.5, maxZ - 0.12, 1.5, 2.65, 0.24, mats.concrete, mats.interiorWall, '+z');
  addDualWall(-2.5, 3.6, maxZ - 0.12, 1.4, 0.85, 0.24, mats.concrete, mats.interiorWall, '+z');
  addDualWall(-3.9, 5.58, maxZ - 0.12, 2.2, 0.5, 0.24, mats.concrete, mats.interiorWall, '+z');

  // Partial Right wall (+X) Floor 2 (back half only [-6.2 .. -2.0], jagged collapse edge!)
  addDualWall(maxX - 0.12, 4.5, -5.3, 0.24, 2.65, 1.8, mats.concrete, mats.interiorWall, '+x');
  addDualWall(maxX - 0.12, 3.65, -3.2, 0.24, 0.95, 2.4, mats.concrete, mats.interiorWall, '+x');

  // Floor 2 Japanese narrow exterior balcony veranda on +Z left side with rusted railing
  const balFloor = new THREE.Mesh(
    new THREE.BoxGeometry(4.4, 0.16, 0.88),
    mats.concreteDark
  );
  balFloor.position.set(-4.0, f2Y + 0.08, maxZ + 0.42);
  group.add(balFloor);

  // Rusted iron balcony railings (one section bent outward)
  const railTop = new THREE.Mesh(
    new THREE.BoxGeometry(4.35, 0.06, 0.06),
    mats.rustRed
  );
  railTop.position.set(-4.0, f2Y + 1.02, maxZ + 0.82);
  railTop.rotation.z = -0.04;
  group.add(railTop);
  for (let rx = -6.05; rx <= -1.95; rx += 0.42) {
    const bar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.022, 0.94, 6),
      mats.rustRed
    );
    bar.position.set(rx, f2Y + 0.54, maxZ + 0.82);
    if (rx > -2.5) bar.rotation.x = 0.18;
    group.add(bar);
  }

  // Crooked Japanese AC outdoor unit mounted on front/left facade with copper tubing
  const buildACUnit = (x: number, y: number, z: number, rotY: number, tiltZ: number) => {
    const ac = new THREE.Group();
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.62, 0.36), mats.freezerWhite);
    ac.add(box);
    const fanGrill = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.22, 0.04, 14),
      mats.concreteDark
    );
    fanGrill.rotation.x = Math.PI / 2;
    fanGrill.position.set(-0.14, 0, 0.18);
    ac.add(fanGrill);
    // Rust streaks panel
    const panel = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.48, 0.04), mats.rustRed);
    panel.position.set(0.25, 0, 0.17);
    ac.add(panel);
    // Moss cap on top of AC
    const moss = new THREE.Mesh(createOrganicBlob(0.32, 0.1, 0.18, 1, 0.25, x * 3), mats.mossBright);
    moss.position.set(0, 0.32, 0);
    ac.add(moss);
    ac.position.set(x, y, z);
    ac.rotation.set(0, rotY, tiltZ);
    group.add(ac);
  };
  buildACUnit(-5.4, 4.15, maxZ + 0.22, 0, -0.16);
  buildACUnit(maxX + 0.22, 4.35, -5.2, Math.PI / 2, 0.12);

  // =========================================================================
  // 4. FLOOR 3 & HALF-COLLAPSED ROOF WITH GIANT TREE BREACH
  // =========================================================================
  // Floor 3 slab (even further recessed toward back-left so interior opens dramatically to sky!)
  const f3SlabPts: [number, number][] = [
    [-6.2, -6.2],
    [0.6, -6.2],
    [0.3, -4.1],
    [-0.95, -3.55],
    [-1.4, -2.5],
    [-2.5, -1.75],
    [-3.1, -0.4],
    [-3.75, 0.85],
    [-6.2, 0.95],
  ];
  const f3Slab = createBrokenSlab(f3SlabPts, 0.24, mats.concreteFloor);
  f3Slab.position.y = f3Y;
  group.add(f3Slab);

  addFractureRebar(
    group,
    [
      [0.2, f3Y + 0.1, -4.3, 0.85, 0.5],
      [-0.65, f3Y + 0.12, -3.6, 0.7, 0.7],
      [-1.7, f3Y + 0.1, -2.2, 0.65, 0.75],
      [-2.8, f3Y + 0.1, -1.1, 0.9, 0.45],
      [-3.5, f3Y + 0.11, 0.25, 0.95, 0.3],
    ],
    mats.rebarRust,
    rng
  );

  // Standing jagged Floor 3 corner walls (back-left tower fragment gives rich 3.5-story skyline!)
  addDualWall(-5.25, 7.05, minZ + 0.12, 1.9, 2.35, 0.24, mats.concrete, mats.interiorWall, '-z');
  addDualWall(-2.55, 7.05, minZ + 0.12, 1.3, 2.35, 0.24, mats.concrete, mats.interiorWall, '-z');
  addDualWall(-3.75, 6.22, minZ + 0.12, 1.15, 0.68, 0.24, mats.concrete, mats.interiorWall, '-z');
  addDualWall(-3.75, 8.02, minZ + 0.12, 1.15, 0.42, 0.24, mats.concrete, mats.interiorWall, '-z');
  // Jagged crumbling right end of Floor 3 back wall
  addDualWall(-1.1, 6.45, minZ + 0.12, 1.6, 1.15, 0.24, mats.concreteBroken, mats.interiorWall, '-z');

  addDualWall(minX + 0.12, 7.05, -5.2, 0.24, 2.35, 2.0, mats.concrete, mats.interiorWall, '-x');
  addDualWall(minX + 0.12, 7.05, -2.1, 0.24, 2.35, 1.5, mats.concrete, mats.interiorWall, '-x');
  addDualWall(minX + 0.12, 6.22, -3.55, 0.24, 0.68, 1.4, mats.concrete, mats.interiorWall, '-x');
  addDualWall(minX + 0.12, 8.02, -3.55, 0.24, 0.42, 1.4, mats.concrete, mats.interiorWall, '-x');
  addDualWall(minX + 0.12, 6.5, -0.45, 0.24, 1.25, 1.8, mats.concreteBroken, mats.interiorWall, '-x');

  // Partial Roof Slab over the back-left corner (y = 8.25), fractured around the bursting banyan!
  const roofSlabPts: [number, number][] = [
    [-6.25, -6.25],
    [-1.4, -6.25],
    [-1.95, -4.65],
    [-3.45, -4.15],
    [-3.95, -2.4],
    [-4.85, -1.65],
    [-6.25, -1.55],
  ];
  const roofSlab = createBrokenSlab(roofSlabPts, 0.24, mats.concrete);
  roofSlab.position.y = roofY;
  group.add(roofSlab);

  // Rooftop parapet walls along back-left crest
  const parapetZ = new THREE.Mesh(new THREE.BoxGeometry(4.85, 0.58, 0.22), mats.concrete);
  parapetZ.position.set(-3.82, roofY + 0.42, minZ + 0.1);
  group.add(parapetZ);
  const parapetX = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.58, 4.7), mats.concrete);
  parapetX.position.set(minX + 0.1, roofY + 0.42, -3.9);
  group.add(parapetX);

  addFractureRebar(
    group,
    [
      [-1.85, roofY + 0.1, -5.1, 0.9, 0.4],
      [-2.85, roofY + 0.12, -4.3, 0.7, 0.7],
      [-3.85, roofY + 0.1, -3.1, 0.9, 0.4],
      [-4.65, roofY + 0.12, -1.9, 0.5, 0.85],
    ],
    mats.rebarRust,
    rng
  );

  // Rooftop weathered cylindrical water tank & tilted iron railing fragment (iconic Japanese roof silhouette!)
  const tankGroup = new THREE.Group();
  const tankStand = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.45, 0.95), mats.rustDark);
  tankStand.position.y = 0.22;
  tankGroup.add(tankStand);
  const tankBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.56, 0.56, 1.25, 14),
    mats.steelPole
  );
  tankBody.position.y = 1.02;
  tankGroup.add(tankBody);
  const tankCap = new THREE.Mesh(
    new THREE.ConeGeometry(0.58, 0.22, 14),
    mats.rustRed
  );
  tankCap.position.y = 1.74;
  tankGroup.add(tankCap);
  const tankMoss = new THREE.Mesh(createOrganicBlob(0.45, 0.14, 0.42, 1, 0.25, 88), mats.mossLush);
  tankMoss.position.set(0.1, 1.72, 0.1);
  tankGroup.add(tankMoss);
  tankGroup.position.set(-5.15, roofY + 0.24, -5.05);
  tankGroup.rotation.z = -0.09;
  group.add(tankGroup);

  // Exterior weathered rainwater downspout pipe on back-left corner
  const drainPipe = new THREE.Mesh(
    new THREE.CylinderGeometry(0.065, 0.065, 7.9, 8),
    mats.rustDark
  );
  drainPipe.position.set(minX - 0.08, 4.2, minZ + 0.35);
  group.add(drainPipe);

  // Fallen concrete rubble chunks on Floor 1 & Floor 2 from collapsed slabs
  const rubbleData: [number, number, number, number, number, number][] = [
    [-1.1, 0.42, -0.5, 0.55, 0.28, 0.45],
    [-0.45, 0.38, -1.35, 0.48, 0.22, 0.42],
    [0.35, 0.36, -1.85, 0.42, 0.2, 0.36],
    [-1.95, 0.36, 0.65, 0.38, 0.18, 0.34],
    [-2.8, 3.45, -1.2, 0.52, 0.24, 0.44],
    [-4.3, 6.1, -2.5, 0.5, 0.24, 0.4],
  ];
  rubbleData.forEach(([rx, ry, rz, sx, sy, sz], i) => {
    const chunk = new THREE.Mesh(
      createOrganicBlob(sx, sy, sz, 1, 0.34, i + 40),
      i % 2 === 0 ? mats.concreteBroken : mats.concreteDark
    );
    chunk.position.set(rx, ry, rz);
    chunk.rotation.set(rng.range(0, 1), rng.range(0, 3), rng.range(0, 1));
    group.add(chunk);
    // Moss cap on rubble
    const cap = new THREE.Mesh(
      createOrganicBlob(sx * 0.72, sy * 0.42, sz * 0.68, 1, 0.22, i + 70),
      mats.mossBright
    );
    cap.position.set(rx, ry + sy * 0.65, rz);
    group.add(cap);
  });

  // =========================================================================
  // 5. CLIMBING BOSTON IVY (爬山虎) & BOUGAINVILLEA (三角梅) ON EXTERIOR WALLS!
  // =========================================================================
  // Front (+Z) facade climbers
  addWallClimbers(
    group,
    mats,
    rng,
    new THREE.Vector3(-5.7, 0.6, maxZ + 0.04),
    new THREE.Vector3(-4.6, 5.7, maxZ + 0.04),
    new THREE.Vector3(0, 0, 1),
    true
  );
  // Right (+X) facade climbers
  addWallClimbers(
    group,
    mats,
    rng,
    new THREE.Vector3(maxX + 0.04, 0.5, -5.6),
    new THREE.Vector3(maxX + 0.04, 5.6, -4.4),
    new THREE.Vector3(1, 0, 0),
    true
  );
  addWallClimbers(
    group,
    mats,
    rng,
    new THREE.Vector3(maxX + 0.04, 3.2, -3.5),
    new THREE.Vector3(maxX + 0.04, 0.9, -2.0),
    new THREE.Vector3(1, 0, 0),
    false
  );
  // Left (-X) graffiti wall climbers
  addWallClimbers(
    group,
    mats,
    rng,
    new THREE.Vector3(minX - 0.04, 0.6, -0.8),
    new THREE.Vector3(minX - 0.04, 7.6, -2.8),
    new THREE.Vector3(-1, 0, 0),
    true
  );
  addWallClimbers(
    group,
    mats,
    rng,
    new THREE.Vector3(minX - 0.04, 2.2, -4.8),
    new THREE.Vector3(minX - 0.04, 8.4, -5.4),
    new THREE.Vector3(-1, 0, 0),
    false
  );
  // Back (-Z) slogan wall climbers
  addWallClimbers(
    group,
    mats,
    rng,
    new THREE.Vector3(-4.8, 0.7, minZ - 0.04),
    new THREE.Vector3(-3.6, 8.3, minZ - 0.04),
    new THREE.Vector3(0, 0, -1),
    true
  );
  addWallClimbers(
    group,
    mats,
    rng,
    new THREE.Vector3(-0.6, 0.8, minZ - 0.04),
    new THREE.Vector3(0.4, 5.4, minZ - 0.04),
    new THREE.Vector3(0, 0, -1),
    false
  );

  // Lush moss cushions along roof parapet, canopies, and broken floor edges
  const ledgeMoss: [number, number, number, number][] = [
    [-5.2, roofY + 0.75, minZ + 0.12, 0.62],
    [-3.1, roofY + 0.75, minZ + 0.12, 0.55],
    [minX + 0.12, roofY + 0.75, -3.6, 0.58],
    [-4.2, f2Y + 0.18, maxZ + 0.55, 0.6],
    [-1.8, f2Y + 0.28, maxZ - 0.25, 0.45],
    [maxX + 0.42, f2Y + 0.04, -3.8, 0.52],
    [-2.5, f2Y + 0.12, maxZ + 0.42, 0.55],
  ];
  ledgeMoss.forEach(([x, y, z, r], idx) => {
    const m = new THREE.Mesh(
      createOrganicBlob(r, r * 0.34, r * 0.7, 2, 0.25, idx + 300),
      idx % 2 === 0 ? mats.mossBright : mats.mossLush
    );
    m.position.set(x, y, z);
    group.add(m);
  });

  enableShadows(group, true, true);
  return { group, transparentGroup };
}
