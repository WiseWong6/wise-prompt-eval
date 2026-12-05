import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MaterialPalette } from '../materials/toonMaterials';
import {
  SeededRNG,
  createOrganicBlob,
  createTaperedTube,
  enableShadows,
} from '../utils/rng';
import { addTube, makeLeafCluster, SMALL_LEAF_GEO } from '../utils/builders';

/**
 * Create a clean stylized 3D anime leaf-cluster sprig geometry (3 crossed crisp leaf blades)
 * With gently outward-biased normals for painterly Ghibli cel-shading!
 */
function createStylizedLeafSprigGeo(): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];

  // Build 3 sculpted diamond-shaped leaf blades arranged as a fluffy star tuft
  const blades = [
    { rotY: 0, tiltX: 0.35, scale: 1.0 },
    { rotY: (Math.PI * 2) / 3, tiltX: 0.42, scale: 0.92 },
    { rotY: (Math.PI * 4) / 3, tiltX: 0.38, scale: 0.96 },
  ];

  let vOffset = 0;
  for (const b of blades) {
    const m = new THREE.Matrix4()
      .makeRotationY(b.rotY)
      .multiply(new THREE.Matrix4().makeRotationX(b.tiltX));

    // 5-vertex slightly cupped diamond leaf blade
    const rawPts = [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(-0.22 * b.scale, 0.05, 0.24 * b.scale),
      new THREE.Vector3(0, 0.09, 0.56 * b.scale),
      new THREE.Vector3(0.22 * b.scale, 0.05, 0.24 * b.scale),
      new THREE.Vector3(0, 0.02, 0.26 * b.scale), // center midrib
    ];

    for (const p of rawPts) {
      p.applyMatrix4(m);
      positions.push(p.x, p.y, p.z);
      // Soft upward-outward anime normal for painterly shading
      const n = new THREE.Vector3(p.x * 0.7, 0.85, p.z * 0.7).normalize();
      normals.push(n.x, n.y, n.z);
    }

    indices.push(
      vOffset + 0, vOffset + 1, vOffset + 4,
      vOffset + 1, vOffset + 2, vOffset + 4,
      vOffset + 4, vOffset + 2, vOffset + 3,
      vOffset + 0, vOffset + 4, vOffset + 3
    );
    vOffset += 5;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setIndex(indices);
  return geo;
}

/**
 * Lobed, cloud-like canopy mass.  Several overlapping organic blobs give a
 * cauliflower silhouette instead of a smooth balloon, while smooth outward
 * normals keep the cel bands painterly.
 */
function createCanopyPuffGeo(
  rx: number,
  ry: number,
  rz: number,
  seed: number
): THREE.BufferGeometry {
  const rng = new SeededRNG(seed);
  const parts: THREE.BufferGeometry[] = [];
  const lobeCount = 5;
  for (let i = 0; i < lobeCount; i++) {
    const sc = i === 0 ? 0.82 : rng.range(0.4, 0.7);
    const geo = createOrganicBlob(
      rx * sc,
      ry * sc * rng.range(0.78, 1.08),
      rz * sc,
      2,
      0.26,
      seed + i * 4
    );
    const ox = i === 0 ? 0 : rng.range(-0.36, 0.36) * rx;
    const oy = i === 0 ? 0 : rng.range(-0.2, 0.35) * ry;
    const oz = i === 0 ? 0 : rng.range(-0.36, 0.36) * rz;
    geo.translate(ox, oy, oz);
    parts.push(geo);
  }
  const geo = mergeGeometries(parts, false)!;
  const pos = geo.attributes.position;
  const norm = geo.attributes.normal;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) / (rx * 1.18);
    const y = (pos.getY(i) / (ry * 1.18)) * 0.9 + 0.18;
    const z = pos.getZ(i) / (rz * 1.18);
    const v = new THREE.Vector3(x, y, z).normalize();
    norm.setXYZ(i, v.x, v.y, v.z);
  }
  norm.needsUpdate = true;
  geo.computeBoundingSphere();
  return geo;
}

export function buildGiantBanyanTree(mats: MaterialPalette): THREE.Group {
  const group = new THREE.Group();
  const rng = new SeededRNG(505);

  const cx = -2.65;
  const cz = -2.65;

  // =========================================================================
  // 1. MASSIVE INTERTWINED BANYAN TRUNK & FLUTED BUTTRESS CORE
  // =========================================================================
  // Central gnarled heart trunk bursting from Floor 1 up through Floor 2, Floor 3 & roof breach
  const corePts = [
    new THREE.Vector3(cx, 0.15, cz),
    new THREE.Vector3(cx + 0.12, 2.2, cz - 0.08),
    new THREE.Vector3(cx - 0.14, 4.8, cz + 0.14),
    new THREE.Vector3(cx + 0.08, 7.2, cz - 0.1),
    new THREE.Vector3(cx + 0.15, 9.2, cz + 0.1),
  ];
  const coreMesh = new THREE.Mesh(
    createTaperedTube(corePts, 0.72, 0.56, 20, 10, 0.16, rng),
    mats.bark
  );
  group.add(coreMesh);

  // 5 braided fluted secondary trunk strands coiling organically around the central trunk
  for (let i = 0; i < 5; i++) {
    const baseAngle = (i / 5) * Math.PI * 2 + 0.3;
    const pts: THREE.Vector3[] = [];
    const steps = 8;
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const y = 0.12 + t * 9.0;
      const twist = baseAngle + t * 1.45;
      const flare = t < 0.22 ? (0.22 - t) * 4.5 : 0;
      const radius = 0.42 + flare + Math.sin(t * Math.PI * 2) * 0.1;
      pts.push(
        new THREE.Vector3(
          cx + Math.cos(twist) * radius,
          y,
          cz + Math.sin(twist) * radius
        )
      );
    }
    const strand = new THREE.Mesh(
      createTaperedTube(pts, 0.34, 0.18, 18, 7, 0.14, rng),
      i % 2 === 0 ? mats.bark : mats.barkRoot
    );
    group.add(strand);
  }

  // Dramatic creeping buttress roots gripping Floor 1 tiles, slabs & bursting onto the street!
  const buttressPaths: THREE.Vector3[][] = [
    // Sprawling toward front-left concrete pier
    [
      new THREE.Vector3(cx - 0.2, 1.5, cz + 0.3),
      new THREE.Vector3(-3.6, 0.55, -1.2),
      new THREE.Vector3(-4.5, 0.36, 0.2),
      new THREE.Vector3(-4.8, 0.28, 1.3),
    ],
    // Gripping right across the broken Floor 2 edge!
    [
      new THREE.Vector3(cx + 0.3, 4.1, cz + 0.2),
      new THREE.Vector3(-1.55, 3.45, -1.55),
      new THREE.Vector3(-1.2, 3.3, -0.35),
      new THREE.Vector3(-1.35, 2.2, 0.65),
      new THREE.Vector3(-1.3, 0.32, 1.1),
    ],
    // Diving through the front-right street corner toward the dislodged manhole cover!
    [
      new THREE.Vector3(cx + 0.45, 1.2, cz + 0.45),
      new THREE.Vector3(-1.2, 0.44, -1.1),
      new THREE.Vector3(0.45, 0.35, 0.75),
      new THREE.Vector3(1.65, 0.28, 2.0),
      new THREE.Vector3(2.35, 0.14, 3.5),
    ],
    // Climbing down toward back-right broken wall
    [
      new THREE.Vector3(cx + 0.35, 1.8, cz - 0.3),
      new THREE.Vector3(-1.3, 0.65, -3.5),
      new THREE.Vector3(-0.2, 0.36, -4.1),
    ],
    // Gripping the Floor 3 roof breach lip
    [
      new THREE.Vector3(cx - 0.25, 7.6, cz - 0.2),
      new THREE.Vector3(-3.6, 8.35, -3.5),
      new THREE.Vector3(-4.6, 8.45, -2.5),
      new THREE.Vector3(-5.9, 8.4, -2.1),
    ],
  ];
  buttressPaths.forEach((pts, idx) => {
    const root = new THREE.Mesh(
      createTaperedTube(pts, 0.24, 0.065, 16, 6, 0.15, rng),
      idx % 2 === 0 ? mats.barkRoot : mats.bark
    );
    group.add(root);
  });

  // =========================================================================
  // 2. SEVEN SWEEPING SCULPTURAL BOUGHS CROWNED WITH LUSH CANOPY CLOUDS
  // =========================================================================
  interface CanopySpec {
    center: THREE.Vector3;
    rx: number;
    ry: number;
    rz: number;
    tone: 'light' | 'mid' | 'deep';
  }
  const canopyPuffs: CanopySpec[] = [];

  const mainBoughs: { pts: THREE.Vector3[]; r0: number; r1: number; puffs: [number, number, number, number][] }[] = [
    // 1. Towering central-back crown dome
    {
      pts: [
        new THREE.Vector3(cx, 8.9, cz),
        new THREE.Vector3(-2.8, 10.6, -2.9),
        new THREE.Vector3(-3.4, 11.9, -3.4),
      ],
      r0: 0.42,
      r1: 0.15,
      puffs: [
        [-3.4, 12.2, -3.4, 2.35],
        [-2.0, 12.5, -2.8, 2.0],
        [-4.5, 11.4, -3.9, 1.9],
      ],
    },
    // 2. Sweeping front-left canopy sheltering the bus stop, vending machine & kiosk
    {
      pts: [
        new THREE.Vector3(cx - 0.2, 8.6, cz + 0.2),
        new THREE.Vector3(-4.4, 9.7, -0.4),
        new THREE.Vector3(-5.8, 10.1, 2.1),
      ],
      r0: 0.36,
      r1: 0.11,
      puffs: [
        [-5.6, 10.5, 1.9, 2.15],
        [-4.5, 10.8, 0.2, 1.95],
        [-6.4, 9.6, 3.1, 1.6],
        [-3.4, 10.4, 1.9, 1.55],
      ],
    },
    // 3. Graceful overarching front-right limb framing the street corner & traffic light
    //    (arch high & forward so skylight pocket stays open over (-0.4, -0.4)!)
    {
      pts: [
        new THREE.Vector3(cx + 0.35, 8.8, cz + 0.35),
        new THREE.Vector3(-0.9, 10.3, 1.1),
        new THREE.Vector3(1.2, 10.5, 2.7),
        new THREE.Vector3(3.1, 9.8, 3.3),
      ],
      r0: 0.35,
      r1: 0.1,
      puffs: [
        [1.1, 11.0, 2.6, 2.05],
        [3.0, 10.2, 3.3, 1.85],
        [-0.8, 11.1, 1.9, 1.65],
        [2.2, 10.7, 1.4, 1.45],
      ],
    },
    // 4. Sweeping right limb arching over the half-buried car & broken overpass!
    {
      pts: [
        new THREE.Vector3(cx + 0.4, 8.5, cz - 0.1),
        new THREE.Vector3(0.4, 9.9, -2.5),
        new THREE.Vector3(3.2, 10.1, -2.9),
        new THREE.Vector3(5.0, 9.3, -2.2),
      ],
      r0: 0.34,
      r1: 0.1,
      puffs: [
        [2.9, 10.6, -2.9, 2.1],
        [4.8, 9.8, -2.0, 1.85],
        [1.2, 10.9, -3.5, 1.75],
        [4.2, 10.0, -0.2, 1.5],
      ],
    },
    // 5. Back-right lush wing over the pedestrian overpass
    {
      pts: [
        new THREE.Vector3(cx + 0.2, 8.6, cz - 0.35),
        new THREE.Vector3(-0.6, 10.0, -4.7),
        new THREE.Vector3(1.6, 10.2, -5.8),
      ],
      r0: 0.32,
      r1: 0.1,
      puffs: [
        [-0.5, 10.8, -4.9, 1.95],
        [1.6, 10.6, -5.7, 1.9],
        [3.1, 9.8, -5.4, 1.5],
      ],
    },
    // 6. Back-left wing draping behind the rooftop water tank
    {
      pts: [
        new THREE.Vector3(cx - 0.3, 8.7, cz - 0.3),
        new THREE.Vector3(-4.8, 10.2, -4.8),
        new THREE.Vector3(-6.3, 9.9, -5.4),
      ],
      r0: 0.32,
      r1: 0.1,
      puffs: [
        [-5.2, 10.8, -4.8, 2.0],
        [-6.3, 10.1, -5.5, 1.7],
        [-5.8, 10.4, -2.8, 1.7],
      ],
    },
    // 7. Mid-lower cantilevered lush bough poking right through Floor 2/3 front-left facade
    {
      pts: [
        new THREE.Vector3(cx - 0.2, 6.2, cz + 0.3),
        new THREE.Vector3(-4.2, 6.8, 1.2),
        new THREE.Vector3(-5.8, 6.6, 2.8),
      ],
      r0: 0.22,
      r1: 0.08,
      puffs: [
        [-5.5, 7.0, 2.6, 1.45],
        [-4.2, 7.3, 1.6, 1.25],
      ],
    },
  ];

  // Build boughs + small forked twigs + register canopy puffs
  for (const bough of mainBoughs) {
    const bMesh = new THREE.Mesh(
      createTaperedTube(bough.pts, bough.r0, bough.r1, 16, 7, 0.12, rng),
      mats.bark
    );
    group.add(bMesh);

    // Secondary forked sub-branch near midpoint
    const mid = bough.pts[Math.min(1, bough.pts.length - 1)];
    const tip = bough.pts[bough.pts.length - 1];
    const forkEnd = mid
      .clone()
      .lerp(tip, 0.72)
      .add(new THREE.Vector3(rng.range(-1.1, 1.1), rng.range(0.5, 1.1), rng.range(-1.1, 1.1)));
    const forkMesh = new THREE.Mesh(
      createTaperedTube([mid, forkEnd], bough.r0 * 0.55, 0.07, 8, 5),
      mats.bark
    );
    group.add(forkMesh);

    // Add lush multi-tiered Ghibli cloud puffs along each bough
    for (const [px, py, pz, r] of bough.puffs) {
      // Deep shade base puff underneath
      canopyPuffs.push({
        center: new THREE.Vector3(px, py - r * 0.22, pz),
        rx: r * 1.1,
        ry: r * 0.58,
        rz: r * 1.05,
        tone: 'deep',
      });
      // Main vibrant emerald mid-puff
      canopyPuffs.push({
        center: new THREE.Vector3(px + rng.range(-0.22, 0.22), py + r * 0.08, pz + rng.range(-0.22, 0.22)),
        rx: r * 1.0,
        ry: r * 0.62,
        rz: r * 0.96,
        tone: 'mid',
      });
      // Sunlit golden-lime top highlight puff shifted toward afternoon sun (+X, +Y, +Z)!
      canopyPuffs.push({
        center: new THREE.Vector3(px + r * 0.24, py + r * 0.34, pz + r * 0.16),
        rx: r * 0.78,
        ry: r * 0.5,
        rz: r * 0.75,
        tone: 'light',
      });
    }
  }

  // Instantiate sculpted canopy puff meshes
  canopyPuffs.forEach((p, idx) => {
    // The smooth inner mass is deliberately deep and cool: it reads as the
    // shaded interior of the crown, while thousands of leaf cards supply the
    // sunlit, backlit silhouette detail on top.
    const mat =
      p.tone === 'light'
        ? mats.leafMassLight
        : p.tone === 'mid'
        ? mats.leafMassMid
        : mats.leafMassDeep;
    const puffMesh = new THREE.Mesh(
      createCanopyPuffGeo(p.rx * 0.86, p.ry * 0.84, p.rz * 0.86, idx + 700),
      mat
    );
    puffMesh.position.copy(p.center);
    group.add(puffMesh);
  });

  // =========================================================================
  // 3. 1,650+ INSTANCED 3D STYLIZED LEAF SPRIGS FOR CRISP SILHOUETTES & DAPPLED SHADOWS!
  // =========================================================================
  // Fine pointed leaf rosettes replace the old oversized diamond sprigs.
  const sprigGeo = makeLeafCluster(16, 0.5, 0.24, 5051);
  const lightMatsMatrices: THREE.Matrix4[] = [];
  const midMatsMatrices: THREE.Matrix4[] = [];
  const deepMatsMatrices: THREE.Matrix4[] = [];

  const dummy = new THREE.Object3D();
  for (const puff of canopyPuffs) {
    const sprigsPerPuff = puff.tone === 'light' ? 42 : puff.tone === 'mid' ? 48 : 32;
    for (let i = 0; i < sprigsPerPuff; i++) {
      // Sample evenly over the surface shell of the canopy puff for fluffy painterly silhouette edges!
      const theta = rng.range(0, Math.PI * 2);
      const cosPhi = rng.range(-0.45, 0.96);
      const sinPhi = Math.sqrt(Math.max(0, 1 - cosPhi * cosPhi));
      const rFactor = rng.range(0.8, 1.08);

      const ox = Math.cos(theta) * sinPhi * puff.rx * rFactor;
      const oy = cosPhi * puff.ry * rFactor;
      const oz = Math.sin(theta) * sinPhi * puff.rz * rFactor;

      dummy.position.set(puff.center.x + ox, puff.center.y + oy, puff.center.z + oz);
      dummy.rotation.set(
        rng.range(-0.6, 0.6),
        theta + rng.range(-0.5, 0.5),
        rng.range(-0.5, 0.5)
      );
      const sc = rng.range(0.85, 1.55);
      dummy.scale.set(sc, sc * 0.9, sc);
      dummy.updateMatrix();

      if (puff.tone === 'light' || oy > puff.ry * 0.45) {
        lightMatsMatrices.push(dummy.matrix.clone());
      } else if (puff.tone === 'deep' || oy < -puff.ry * 0.25) {
        deepMatsMatrices.push(dummy.matrix.clone());
      } else {
        midMatsMatrices.push(dummy.matrix.clone());
      }
    }
  }

  const makeLeafInstanced = (
    matrices: THREE.Matrix4[],
    mat: THREE.Material
  ): THREE.InstancedMesh => {
    const inst = new THREE.InstancedMesh(sprigGeo, mat, matrices.length);
    matrices.forEach((m, i) => inst.setMatrixAt(i, m));
    inst.instanceMatrix.needsUpdate = true;
    inst.castShadow = true;
    inst.receiveShadow = true;
    return inst;
  };

  group.add(makeLeafInstanced(lightMatsMatrices, mats.leafCanopyLight));
  group.add(makeLeafInstanced(midMatsMatrices, mats.leafCanopyMid));
  group.add(makeLeafInstanced(deepMatsMatrices, mats.leafCanopyDeep));

  // =========================================================================
  // 4. AERIAL ROOTS (气根) DRAPING DOWN WALLS, COLUMNS, & WINDOWS!
  // =========================================================================
  const aerialRootSpecs: { start: THREE.Vector3; end: THREE.Vector3; thick: number; leafy: boolean }[] = [
    // Wrapping tightly around front-right ruined street-corner column (1.0, 1.0)!
    { start: new THREE.Vector3(1.15, 10.2, 2.2), end: new THREE.Vector3(1.02, 0.26, 1.02), thick: 0.085, leafy: true },
    { start: new THREE.Vector3(0.75, 9.8, 1.85), end: new THREE.Vector3(1.18, 0.26, 0.72), thick: 0.055, leafy: false },
    // Draping across the Floor 1 & 2 front storefront window opening
    { start: new THREE.Vector3(-1.4, 9.8, 1.55), end: new THREE.Vector3(-1.85, 0.3, 1.25), thick: 0.06, leafy: true },
    { start: new THREE.Vector3(-3.3, 9.7, 1.45), end: new THREE.Vector3(-3.6, 0.3, 1.28), thick: 0.075, leafy: true },
    { start: new THREE.Vector3(-4.8, 9.6, 1.55), end: new THREE.Vector3(-5.1, 0.26, 1.3), thick: 0.08, leafy: false },
    // Hanging gracefully down toward the vending machine & kiosk
    { start: new THREE.Vector3(-5.7, 9.6, 2.3), end: new THREE.Vector3(-6.25, 2.1, 2.25), thick: 0.05, leafy: true },
    { start: new THREE.Vector3(-4.1, 9.9, 1.9), end: new THREE.Vector3(-4.2, 4.1, 1.75), thick: 0.04, leafy: true },
    // Cascading down the right (+X) facade & framing the broken right windows!
    { start: new THREE.Vector3(1.5, 9.6, -1.6), end: new THREE.Vector3(1.26, 0.26, -1.75), thick: 0.07, leafy: true },
    { start: new THREE.Vector3(1.7, 9.7, -3.4), end: new THREE.Vector3(1.3, 0.26, -3.65), thick: 0.08, leafy: false },
    { start: new THREE.Vector3(1.4, 9.8, -5.2), end: new THREE.Vector3(1.26, 0.26, -5.45), thick: 0.065, leafy: true },
    // Hanging down from the high boughs over the broken overpass & half-buried car!
    { start: new THREE.Vector3(3.4, 9.4, -2.7), end: new THREE.Vector3(3.55, 4.3, -3.6), thick: 0.048, leafy: true },
    { start: new THREE.Vector3(4.5, 9.0, -1.8), end: new THREE.Vector3(4.75, 2.2, -1.45), thick: 0.042, leafy: true },
    { start: new THREE.Vector3(2.8, 9.4, 3.0), end: new THREE.Vector3(2.35, 3.6, 2.4), thick: 0.045, leafy: true },
    // Hanging freely inside the sunlit ruined atrium (adds dreamy Miyazaki depth!)
    { start: new THREE.Vector3(-0.9, 9.4, -2.5), end: new THREE.Vector3(-0.75, 2.8, -2.2), thick: 0.038, leafy: true },
    { start: new THREE.Vector3(-2.1, 9.5, -0.8), end: new THREE.Vector3(-1.9, 3.2, -0.5), thick: 0.036, leafy: true },
    { start: new THREE.Vector3(-3.8, 9.6, -3.6), end: new THREE.Vector3(-3.65, 3.6, -3.4), thick: 0.045, leafy: false },
    // Exterior back (-Z) & left (-X) walls
    { start: new THREE.Vector3(-6.1, 9.6, -2.4), end: new THREE.Vector3(-6.35, 0.26, -2.6), thick: 0.085, leafy: true },
    { start: new THREE.Vector3(-6.0, 9.5, -4.6), end: new THREE.Vector3(-6.35, 0.26, -4.85), thick: 0.075, leafy: false },
    { start: new THREE.Vector3(-3.4, 9.8, -6.1), end: new THREE.Vector3(-3.6, 0.26, -6.35), thick: 0.08, leafy: true },
    { start: new THREE.Vector3(-0.8, 9.7, -6.0), end: new THREE.Vector3(-0.6, 0.26, -6.35), thick: 0.07, leafy: false },
  ];

  // Add subtle thin swinging vine curtains around the main aerial roots
  const hangingLeafGeo = SMALL_LEAF_GEO.clone();
  hangingLeafGeo.translate(0, -0.5, 0);
  for (const spec of aerialRootSpecs) {
    const pts: THREE.Vector3[] = [];
    const segs = 6;
    for (let s = 0; s <= segs; s++) {
      const t = s / segs;
      const p = new THREE.Vector3().lerpVectors(spec.start, spec.end, t);
      const sway = Math.sin(t * Math.PI * 2 + spec.start.x) * 0.22 * Math.sin(t * Math.PI);
      p.x += sway;
      p.z += Math.cos(t * Math.PI * 2 + spec.start.z) * 0.18 * Math.sin(t * Math.PI);
      pts.push(p);
    }
    const rootMesh = new THREE.Mesh(
      createTaperedTube(pts, spec.thick, spec.thick * 0.42, 14, 5, 0.12, rng),
      mats.barkRoot
    );
    group.add(rootMesh);

    if (spec.leafy) {
      const curve = new THREE.CatmullRomCurve3(pts);
      const nLeaves = rng.int(7, 13);
      for (let l = 1; l < nLeaves; l++) {
        const pt = curve.getPointAt(l / nLeaves);
        const leaf = new THREE.Mesh(
          hangingLeafGeo,
          rng.chance(0.42) ? mats.leafCanopyLight : mats.leafVine
        );
        leaf.position.copy(pt).add(
          new THREE.Vector3(rng.range(-0.14, 0.14), rng.range(-0.1, 0.1), rng.range(-0.14, 0.14))
        );
        leaf.scale.set(rng.range(0.19, 0.32), rng.range(0.24, 0.4), rng.range(0.19, 0.32));
        leaf.rotation.set(rng.range(0, 3), rng.range(0, 3), rng.range(0, 3));
        group.add(leaf);
      }
    }
  }

  // =========================================================================
  // 8. HANGING LIANAS, MOSS & CLIMBING VINES ON THE ANCIENT TRUNK
  // =========================================================================
  const lianaClumpGeo = makeLeafCluster(9, 0.34, 0.22, 7111);
  const lianaLightGeo = makeLeafCluster(7, 0.28, 0.18, 7222);
  const lianaSpecs: { x: number; z: number; top: number; drop: number; sway: number }[] = [
    { x: -7.1, z: 1.4, top: 8.6, drop: 4.6, sway: 0.4 },
    { x: -5.2, z: 2.2, top: 9.1, drop: 5.2, sway: 0.28 },
    { x: -2.8, z: 2.7, top: 9.4, drop: 3.9, sway: 0.35 },
    { x: -0.7, z: 2.3, top: 8.9, drop: 4.8, sway: 0.5 },
    { x: 1.4, z: 1.8, top: 8.4, drop: 3.6, sway: 0.3 },
    { x: 3.2, z: 0.5, top: 9.2, drop: 5.1, sway: 0.6 },
    { x: 4.5, z: -1.4, top: 8.7, drop: 4.1, sway: 0.38 },
    { x: 3.6, z: -4.8, top: 9.5, drop: 5.5, sway: 0.3 },
    { x: -1.8, z: -6.0, top: 9.0, drop: 4.3, sway: 0.5 },
    { x: -5.4, z: -4.7, top: 9.4, drop: 5.0, sway: 0.36 },
    { x: -6.8, z: -2.8, top: 8.8, drop: 3.8, sway: 0.55 },
  ];
  const lianaDummy = new THREE.Object3D();
  const lianaMatrices: THREE.Matrix4[] = [];
  const lianaLightMatrices: THREE.Matrix4[] = [];
  for (const spec of lianaSpecs) {
    const top = new THREE.Vector3(spec.x, spec.top, spec.z);
    const pts = [
      top,
      new THREE.Vector3(spec.x + spec.sway, spec.top - spec.drop * 0.35, spec.z + spec.sway * 0.5),
      new THREE.Vector3(spec.x - spec.sway * 0.7, spec.top - spec.drop * 0.72, spec.z + rng.range(-0.4, 0.4)),
      new THREE.Vector3(spec.x + rng.range(-0.4, 0.4), spec.top - spec.drop, spec.z + rng.range(-0.4, 0.4)),
    ];
    addTube(group, pts, 0.03, 0.008, mats.barkRoot, 12, 4, 0.02, rng).castShadow = false;
    const curve = new THREE.CatmullRomCurve3(pts);
    const count = rng.int(7, 11);
    for (let i = 1; i <= count; i++) {
      const p = curve.getPointAt(i / (count + 1));
      lianaDummy.position.copy(p);
      lianaDummy.rotation.set(rng.range(-0.6, 0.6), rng.range(0, Math.PI * 2), rng.range(-0.4, 0.4));
      const sc = rng.range(0.55, 1.05);
      lianaDummy.scale.set(sc, sc * rng.range(0.7, 0.95), sc);
      lianaDummy.updateMatrix();
      (rng.chance(0.3) ? lianaLightMatrices : lianaMatrices).push(lianaDummy.matrix.clone());
    }
  }
  const lianaInst = new THREE.InstancedMesh(lianaClumpGeo, mats.leafVine, lianaMatrices.length);
  lianaMatrices.forEach((m, i) => lianaInst.setMatrixAt(i, m));
  lianaInst.instanceMatrix.needsUpdate = true;
  lianaInst.castShadow = true;
  lianaInst.receiveShadow = true;
  group.add(lianaInst);
  const lianaLightInst = new THREE.InstancedMesh(lianaLightGeo, mats.leafCanopyLight, lianaLightMatrices.length);
  lianaLightMatrices.forEach((m, i) => lianaLightInst.setMatrixAt(i, m));
  lianaLightInst.instanceMatrix.needsUpdate = true;
  lianaLightInst.castShadow = true;
  group.add(lianaLightInst);

  // moss creeping up the trunk + one spiralling vine
  const trunkVinePts: THREE.Vector3[] = [];
  const trunkCenter = new THREE.Vector3(cx, 0, cz);
  for (let i = 0; i <= 20; i++) {
    const t = i / 20;
    const angle = t * Math.PI * 3.2 + 0.7;
    const radius = 0.82 - t * 0.26;
    trunkVinePts.push(new THREE.Vector3(
      trunkCenter.x + Math.cos(angle) * radius,
      0.9 + t * 7.2,
      trunkCenter.z + Math.sin(angle) * radius
    ));
  }
  addTube(group, trunkVinePts, 0.05, 0.018, mats.mossDeep, 22, 5, 0.04, rng);
  const trunkCurve = new THREE.CatmullRomCurve3(trunkVinePts);
  const trunkLeafGeo = makeLeafCluster(7, 0.22, 0.17, 7444);
  for (let i = 2; i < 18; i += 2) {
    const p = trunkCurve.getPointAt(i / 20);
    const leaf = new THREE.Mesh(trunkLeafGeo, i % 4 === 0 ? mats.leafVine : mats.mossLush);
    leaf.position.copy(p);
    leaf.rotation.set(rng.range(-0.6, 0.6), rng.range(0, Math.PI * 2), rng.range(-0.5, 0.5));
    leaf.scale.setScalar(rng.range(0.7, 1.25));
    leaf.castShadow = true;
    group.add(leaf);
  }
  for (let i = 0; i < 18; i++) {
    const a = rng.range(0, Math.PI * 2);
    const y = rng.range(1.0, 8.0);
    const r = 0.58 + (8.0 - y) * 0.02;
    const moss = new THREE.Mesh(
      createOrganicBlob(rng.range(0.2, 0.48), rng.range(0.06, 0.15), rng.range(0.2, 0.44), 1, 0.3, i + 250),
      i % 3 === 0 ? mats.mossBright : mats.mossLush
    );
    moss.position.set(cx + Math.cos(a) * r, y, cz + Math.sin(a) * r);
    moss.rotation.set(rng.range(-0.5, 0.5), rng.range(0, Math.PI * 2), rng.range(-0.5, 0.5));
    moss.castShadow = true;
    group.add(moss);
  }

  enableShadows(group, true, true);
  return group;
}
