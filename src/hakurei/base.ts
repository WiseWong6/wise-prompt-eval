import * as THREE from 'three';
import { Materials } from './materials';
import { RNG } from './textures';
import {
  addBox,
  addCylinder,
  addPlane,
  batchDirectMeshes,
  mergeMeshes,
  roundedBox,
} from './helpers';

export const GROUND_Y = 0.115;
export const PLATFORM_TOP = 1.045;
export const PLATFORM_FRONT_Z = 1.72;
export const PLATFORM_BACK_Z = -6.7;
export const PLATFORM_HALF_WIDTH = 5.58;

export interface YardLayout {
  pathStones: Array<{ x: number; z: number; top: number }>;
  courtyardPads: Array<{ x: number; z: number; rx: number; rz: number; top: number }>;
}

export function yardHeightAt(x: number, z: number, layout: YardLayout): number {
  // The central flagstone sando is raised a touch above the gravel.
  if (Math.abs(x) < 1.35 && z > 3.15 && z < 8.6) {
    return 0.196;
  }
  for (const pad of layout.courtyardPads) {
    if (Math.abs(x - pad.x) < pad.rx && Math.abs(z - pad.z) < pad.rz) {
      return pad.top;
    }
  }
  if (Math.abs(x) < 1.35 && z > 1.7 && z < 3.2) {
    return 0.165;
  }
  return GROUND_Y;
}

interface BaseResult {
  group: THREE.Group;
  layout: YardLayout;
}

function buildPlinth(mats: Materials): THREE.Group {
  const group = new THREE.Group();
  const rng = new RNG(71021);
  const half = 9.0;

  // Mortar / dark timber core gives the corners their soft radius.
  const core = new THREE.Mesh(roundedBox(18.22, 1.52, 18.22, 0.23, 4), mats.woodDark);
  core.position.y = -0.76;
  core.castShadow = true;
  core.receiveShadow = true;
  group.add(core);

  // Wide collectible feet, a hair wider than the body.
  const foot = new THREE.Mesh(roundedBox(18.82, 0.34, 18.82, 0.18, 3), mats.woodDark);
  foot.position.y = -1.64;
  foot.castShadow = true;
  foot.receiveShadow = true;
  group.add(foot);

  const footLip = new THREE.Mesh(roundedBox(18.55, 0.12, 18.55, 0.1, 2), mats.blackMetal);
  footLip.position.y = -1.84;
  footLip.receiveShadow = true;
  group.add(footLip);

  // Lower brass reveal line.
  const reveal = new THREE.Mesh(roundedBox(18.56, 0.055, 18.56, 0.03, 2), mats.gold);
  reveal.position.y = -1.455;
  group.add(reveal);

  // Masonry: two staggered courses of individually rounded stones on all four faces.
  const stoneMats = [mats.stoneA, mats.stoneB, mats.stoneC, mats.stoneD, mats.stoneMossy];
  const rows = [
    { y: -1.205, h: 0.48 },
    { y: -0.725, h: 0.47 },
  ];
  const stoneMeshesByMat: THREE.Mesh[][] = stoneMats.map(() => []);

  const addStone = (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    ry = 0
  ) => {
    const matIndex = rng.int(0, stoneMats.length - 1);
    const geo = roundedBox(w, h, d, 0.028, 2);
    const mesh = new THREE.Mesh(geo, stoneMats[matIndex]);
    mesh.position.set(x, y, z);
    mesh.rotation.y = ry;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    stoneMeshesByMat[matIndex].push(mesh);
    return mesh;
  };

  const buildSide = (axis: 'x' | 'z', sign: 1 | -1) => {
    for (let row = 0; row < rows.length; row++) {
      const y = rows[row].y;
      const h = rows[row].h;
      let cursor = -8.48;
      const end = 8.48;
      let guard = 0;
      while (cursor < end - 0.1 && guard++ < 60) {
        const remaining = end - cursor;
        let w = rng.range(0.82, 1.35);
        if (remaining < 1.5) w = remaining;
        const offsetJitter = rng.range(-0.035, 0.035);
        const center = cursor + w / 2;
        const z = sign * 9.035;
        const x = sign * 9.035;
        if (axis === 'z') {
          addStone(center, y, z + offsetJitter, w - 0.045, h - 0.035, 0.19, rng.range(-0.01, 0.01));
        } else {
          addStone(x + offsetJitter, y, center, 0.19, h - 0.035, w - 0.045, rng.range(-0.01, 0.01));
        }
        cursor += w;
      }
      // stagger the next course
      const shift = rng.range(0.25, 0.55);
      const first = axis === 'z' ? -8.48 + shift : -8.48 + shift;
      addStone(
        axis === 'z' ? first : sign * 9.035,
        y,
        axis === 'z' ? sign * 9.035 : first,
        axis === 'z' ? 0.55 : 0.19,
        h - 0.04,
        axis === 'z' ? 0.19 : 0.55
      );
    }
  };

  buildSide('z', 1);
  buildSide('z', -1);
  buildSide('x', 1);
  buildSide('x', -1);

  // Chamfered corner quoins make the square plinth feel softly rounded rather than sharp.
  const corners: Array<[number, number]> = [
    [8.78, 8.78],
    [-8.78, 8.78],
    [8.78, -8.78],
    [-8.78, -8.78],
  ];
  for (const [x, z] of corners) {
    const corner = new THREE.Mesh(roundedBox(0.82, 1.14, 0.82, 0.14, 3), mats.stoneB);
    corner.position.set(x, -0.86, z);
    corner.castShadow = true;
    corner.receiveShadow = true;
    group.add(corner);
    const cap = new THREE.Mesh(roundedBox(0.9, 0.12, 0.9, 0.045, 2), mats.stoneC);
    cap.position.set(x, -0.27, z);
    cap.castShadow = true;
    group.add(cap);
    const step = new THREE.Mesh(roundedBox(1.05, 0.1, 1.05, 0.035, 2), mats.woodDark);
    step.position.set(x, -1.46, z);
    group.add(step);
  }

  // Wooden interlayer with visible plank seams, metal corner straps and gold banding.
  const woodRailY = -0.245;
  const rails: THREE.Mesh[] = [];
  for (const [x, z, w, d] of [
    [0, 9.085, 18.58, 0.22],
    [0, -9.085, 18.58, 0.22],
    [9.085, 0, 0.22, 18.58],
    [-9.085, 0, 0.22, 18.58],
  ] as Array<[number, number, number, number]>) {
    const rail = addBox(group, mats.wood, w, 0.285, d, x, woodRailY, z, { rounded: 0.018, cast: true });
    rails.push(rail);
  }
  // Fine vertical seams.
  for (let i = -8; i <= 8; i++) {
    const x = i * 1.02;
    if (Math.abs(x) > 8.8) continue;
    addBox(group, mats.woodDark, 0.035, 0.235, 0.022, x, woodRailY, 9.202, { cast: false });
    addBox(group, mats.woodDark, 0.035, 0.235, 0.022, x, woodRailY, -9.202, { cast: false });
    addBox(group, mats.woodDark, 0.022, 0.235, 0.035, 9.202, woodRailY, x, { cast: false });
    addBox(group, mats.woodDark, 0.022, 0.235, 0.035, -9.202, woodRailY, x, { cast: false });
  }

  // Brass corner straps around the wooden band.
  for (const [x, z] of corners) {
    const strap = addBox(group, mats.gold, 0.08, 0.3, 0.55, x * 1.015, woodRailY, z, {
      rounded: 0.012,
      cast: false,
    });
    strap.rotation.y = Math.PI / 4;
  }

  // Small brass title plaque on the front wooden band.
  addBox(group, mats.woodDark, 2.15, 0.25, 0.06, 0, -0.24, 9.235, { rounded: 0.02, cast: true });
  addPlane(group, mats.plaque, 1.95, 0.185, 0, -0.24, 9.27);

  // Thin stone cap between wood band and garden.
  const cap = new THREE.Mesh(roundedBox(18.34, 0.105, 18.34, 0.05, 2), mats.stoneC);
  cap.position.y = -0.055;
  cap.castShadow = true;
  cap.receiveShadow = true;
  group.add(cap);

  // The garden deck itself is a thin mossy earth slab, inset from the cap.
  const earth = new THREE.Mesh(roundedBox(17.86, 0.18, 17.86, 0.2, 3), mats.stoneMossy);
  earth.position.y = 0.015;
  earth.receiveShadow = true;
  group.add(earth);

  // Front plaque.
  const plaque = addBox(group, mats.woodDark, 2.45, 0.66, 0.07, 0, -1.66, 9.255, {
    rounded: 0.02,
    cast: true,
  });
  const plaqueFace = addPlane(group, mats.plaque, 2.2, 0.54, 0, -1.66, 9.295);
  plaqueFace.castShadow = false;
  // tiny brass screws
  for (const x of [-1.1, 1.1]) {
    for (const y of [-1.9, -1.42]) {
      addCylinder(group, mats.gold, 0.022, 0.022, 0.02, x, y, 9.305, 8, {
        rx: Math.PI / 2,
        cast: false,
      });
    }
  }

  batchDirectMeshes(group);
  return group;
}

function buildGround(mats: Materials, layout: YardLayout): THREE.Group {
  const group = new THREE.Group();
  const rng = new RNG(8891);

  const mossPlane = new THREE.Mesh(new THREE.PlaneGeometry(17.78, 17.78), mats.groundMoss);
  mossPlane.rotation.x = -Math.PI / 2;
  mossPlane.position.y = GROUND_Y;
  mossPlane.receiveShadow = true;
  group.add(mossPlane);

  // Broad, softly irregular gravel courtyard. The outline is intentionally hand-cut.
  const courtyard = new THREE.Shape();
  const pts: Array<[number, number]> = [
    [-5.75, 8.55],
    [-5.0, 7.2],
    [-5.15, 5.4],
    [-4.25, 3.45],
    [-3.2, 2.82],
    [3.3, 2.82],
    [4.55, 3.6],
    [4.35, 5.7],
    [5.7, 7.4],
    [5.9, 8.55],
  ];
  courtyard.moveTo(pts[0][0], -pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    const prev = pts[i - 1];
    const cur = pts[i];
    courtyard.quadraticCurveTo(
      (prev[0] + cur[0]) / 2 + rng.range(-0.12, 0.12),
      -(prev[1] + cur[1]) / 2 + rng.range(-0.12, 0.12),
      cur[0],
      -cur[1]
    );
  }
  courtyard.closePath();
  const gravelGeo = new THREE.ShapeGeometry(courtyard, 16);
  gravelGeo.rotateX(-Math.PI / 2);
  const gravel = new THREE.Mesh(gravelGeo, mats.gravel);
  gravel.position.y = GROUND_Y + 0.012;
  gravel.receiveShadow = true;
  group.add(gravel);

  // Two low stone aprons used by the shrine maiden, one at each side of the sando.
  const pads: Array<{ x: number; z: number; rx: number; rz: number; top: number }> = [
    { x: 3.65, z: 4.25, rx: 1.35, rz: 1.35, top: 0.158 },
    { x: -3.9, z: 4.5, rx: 1.2, rz: 1.15, top: 0.158 },
    { x: 4.15, z: 2.35, rx: 1.0, rz: 0.85, top: 0.158 },
  ];
  for (const pad of pads) {
    const stonePad = new THREE.Mesh(
      new THREE.PlaneGeometry(pad.rx * 2, pad.rz * 2),
      mats.paving
    );
    stonePad.rotation.x = -Math.PI / 2;
    stonePad.rotation.z = pad.z * 0.9;
    stonePad.position.set(pad.x, pad.top, pad.z);
    stonePad.receiveShadow = true;
    group.add(stonePad);
    const padEdge = new THREE.Mesh(roundedBox(pad.rx * 2 + 0.18, 0.04, pad.rz * 2 + 0.18, 0.06, 2), mats.stoneD);
    padEdge.position.set(pad.x, pad.top - 0.025, pad.z);
    padEdge.receiveShadow = true;
    group.add(padEdge);
    layout.courtyardPads.push(pad);
  }

  // Raked side path toward the chozuya.
  const sidePath = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 4.4), mats.gravel);
  sidePath.rotation.x = -Math.PI / 2;
  sidePath.rotation.z = 0.58;
  sidePath.position.set(-4.25, GROUND_Y + 0.017, 2.0);
  sidePath.receiveShadow = true;
  group.add(sidePath);

  const sidePath2 = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 3.0), mats.gravel);
  sidePath2.rotation.x = -Math.PI / 2;
  sidePath2.rotation.z = -0.76;
  sidePath2.position.set(4.55, GROUND_Y + 0.018, 1.55);
  sidePath2.receiveShadow = true;
  group.add(sidePath2);

  // Soft mossy crumbs along the gravel edge hide the polygon seam.
  for (let i = 0; i < 46; i++) {
    const side = rng.chance(0.5) ? -1 : 1;
    const x = side * rng.range(4.45, 5.55);
    const z = rng.range(2.9, 8.35);
    const clump = new THREE.Mesh(
      new THREE.DodecahedronGeometry(rng.range(0.05, 0.14), 0),
      rng.chance(0.6) ? mats.moss : mats.mossLight
    );
    clump.scale.set(rng.range(1.1, 2.0), rng.range(0.18, 0.35), rng.range(0.9, 1.6));
    clump.position.set(x, GROUND_Y + 0.035, z);
    clump.rotation.y = rng.range(0, Math.PI * 2);
    clump.castShadow = false;
    clump.receiveShadow = true;
    group.add(clump);
  }
  for (let i = 0; i < 28; i++) {
    const side = rng.chance(0.5) ? -1 : 1;
    const x = side * rng.range(4.2, 5.7);
    const z = rng.range(3.0, 8.2);
    const pebble = new THREE.Mesh(
      new THREE.DodecahedronGeometry(rng.range(0.035, 0.09), 0),
      rng.chance(0.5) ? mats.stoneC : mats.stoneD
    );
    pebble.scale.y = 0.5;
    pebble.position.set(x, GROUND_Y + 0.03, z);
    pebble.rotation.set(rng.range(0, 2), rng.range(0, 3), 0);
    pebble.receiveShadow = true;
    group.add(pebble);
  }

  batchDirectMeshes(group);
  return group;
}

function buildSando(mats: Materials, layout: YardLayout): THREE.Group {
  const group = new THREE.Group();
  const rng = new RNG(51407);

  // Dark joint bed makes the pale flagstones read as separate stones.
  addBox(group, mats.stoneD, 2.35, 0.02, 5.6, 0, 0.142, 5.8, { cast: false, receive: true });

  // Long, slightly worn central flagstones.
  let z = 8.45;
  let index = 0;
  while (z > 3.15) {
    const depth = rng.range(0.42, 0.62);
    const width = rng.range(1.58, 2.02);
    const top = 0.198 + rng.range(-0.008, 0.008);
    const slab = new THREE.Mesh(roundedBox(width, 0.075, depth, 0.026, 2), rng.chance(0.6) ? mats.stonePath : mats.stoneC);
    slab.position.set(rng.range(-0.075, 0.075), top - 0.038, z - depth / 2);
    slab.rotation.y = rng.range(-0.018, 0.018);
    slab.receiveShadow = true;
    slab.castShadow = true;
    group.add(slab);
    layout.pathStones.push({ x: slab.position.x, z: slab.position.z, top });
    // Thin worn nosing highlight / moss in the joint.
    if (rng.chance(0.45)) {
      const moss = new THREE.Mesh(new THREE.PlaneGeometry(width * 0.18, depth * 0.16), mats.mossLight);
      moss.rotation.x = -Math.PI / 2;
      moss.position.set(
        slab.position.x + rng.range(-0.42, 0.42),
        top + 0.003,
        slab.position.z + rng.range(-0.14, 0.14)
      );
      moss.receiveShadow = true;
      group.add(moss);
    }
    z -= depth + rng.range(0.06, 0.13);
    index++;
  }
  // landing before the steps
  addBox(group, mats.stoneA, 2.7, 0.09, 0.72, 0, 0.158, 2.95, { rounded: 0.03, cast: false });

  // Small worn curb stones define the sando edges without looking like a highway.
  for (let i = 0; i < 9; i++) {
    const zEdge = 3.1 + i * 0.64;
    for (const side of [-1, 1] as const) {
      const curb = new THREE.Mesh(roundedBox(0.34, 0.055, 0.44, 0.035, 2), rng.chance(0.5) ? mats.stoneD : mats.stonePath);
      curb.position.set(side * 1.3, 0.17, zEdge);
      curb.rotation.y = rng.range(-0.1, 0.1);
      curb.castShadow = false;
      curb.receiveShadow = true;
      group.add(curb);
    }
  }

  // Stepping stones to the left chozuya & right office.
  const addSteppingLine = (start: [number, number], end: [number, number], count: number) => {
    for (let i = 0; i < count; i++) {
      const t = i / Math.max(1, count - 1);
      const x = THREE.MathUtils.lerp(start[0], end[0], t) + rng.range(-0.14, 0.14);
      const zz = THREE.MathUtils.lerp(start[1], end[1], t) + rng.range(-0.15, 0.15);
      const stone = new THREE.Mesh(
        roundedBox(rng.range(0.5, 0.74), 0.055, rng.range(0.4, 0.58), 0.035, 2),
        rng.chance(0.5) ? mats.stoneB : mats.stoneC
      );
      stone.position.set(x, GROUND_Y + 0.028, zz);
      stone.rotation.y = rng.range(-0.28, 0.28);
      stone.castShadow = true;
      stone.receiveShadow = true;
      group.add(stone);
    }
  };
  addSteppingLine([-1.6, 3.25], [-4.55, 1.2], 7);
  addSteppingLine([1.65, 2.6], [4.35, 0.95], 6);
  addSteppingLine([2.0, 6.85], [5.15, 6.5], 5);

  // Chamfered stone border along the edge of the square base, interrupted at the sando.
  const curbMat = mats.stoneB;
  for (const side of [-1, 1] as const) {
    addBox(group, curbMat, 7.3, 0.11, 0.24, side * 5.15, 0.13, 8.97, { rounded: 0.03, cast: false });
    addBox(group, curbMat, 0.24, 0.11, 13.0, side * 8.97, 0.13, 2.45, { rounded: 0.03, cast: false });
    addBox(group, curbMat, 13.9, 0.11, 0.24, side * 2.55, 0.13, -8.97, { rounded: 0.03, cast: false });
  }

  // Scattered tiny pebbles and moss crumbs at the path edge.
  for (let i = 0; i < 34; i++) {
    const side = rng.chance(0.5) ? -1 : 1;
    const x = side * rng.range(1.4, 2.5);
    const zz = rng.range(3.4, 8.5);
    const pebble = new THREE.Mesh(
      new THREE.DodecahedronGeometry(rng.range(0.025, 0.07), 0),
      rng.chance(0.5) ? mats.stoneC : mats.stoneD
    );
    pebble.scale.set(1, 0.5, rng.range(0.7, 1.2));
    pebble.position.set(x, GROUND_Y + 0.025, zz);
    pebble.rotation.set(rng.range(0, 3), rng.range(0, 3), rng.range(0, 3));
    pebble.receiveShadow = true;
    group.add(pebble);
  }

  batchDirectMeshes(group);
  return group;
}

function buildPlatform(mats: Materials): THREE.Group {
  const group = new THREE.Group();
  const rng = new RNG(32211);

  // Stone terrace body.
  const body = new THREE.Mesh(
    roundedBox(PLATFORM_HALF_WIDTH * 2, 0.94, PLATFORM_FRONT_Z - PLATFORM_BACK_Z, 0.075, 3),
    mats.stoneB
  );
  body.position.set(0, 0.59, (PLATFORM_FRONT_Z + PLATFORM_BACK_Z) / 2);
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // Large stone facing blocks on the front and both visible sides.
  for (let i = 0; i < 10; i++) {
    const w = rng.range(0.82, 1.14);
    const x = -5.2 + i * 1.08;
    const mat = [mats.stoneA, mats.stoneC, mats.stoneD][i % 3];
    addBox(group, mat, w, 0.42, 0.1, x, 0.32, PLATFORM_FRONT_Z + 0.02, {
      rounded: 0.025,
      cast: false,
    });
    addBox(group, mat, w, 0.36, 0.1, x + 0.22, 0.73, PLATFORM_FRONT_Z + 0.02, {
      rounded: 0.025,
      cast: false,
    });
  }
  for (const side of [-1, 1] as const) {
    for (let i = 0; i < 7; i++) {
      const z = 0.9 - i * 1.05;
      addBox(group, i % 2 ? mats.stoneC : mats.stoneA, 0.1, 0.76, 0.9, side * (PLATFORM_HALF_WIDTH + 0.02), 0.58, z, {
        rounded: 0.025,
        cast: false,
      });
    }
  }

  // Terrace top: a stone-paved apron with a darker age band at the foot of the building.
  const top = new THREE.Mesh(
    new THREE.PlaneGeometry(PLATFORM_HALF_WIDTH * 2 - 0.18, PLATFORM_FRONT_Z - PLATFORM_BACK_Z - 0.16),
    mats.paving
  );
  top.rotation.x = -Math.PI / 2;
  top.position.set(0, PLATFORM_TOP + 0.002, (PLATFORM_FRONT_Z + PLATFORM_BACK_Z) / 2);
  top.receiveShadow = true;
  group.add(top);

  // Front capstone.
  addBox(group, mats.stoneA, PLATFORM_HALF_WIDTH * 2 + 0.08, 0.1, 0.26, 0, PLATFORM_TOP + 0.03, PLATFORM_FRONT_Z - 0.04, {
    rounded: 0.03,
    cast: false,
  });
  addBox(group, mats.stoneC, PLATFORM_HALF_WIDTH * 2 + 0.04, 0.08, 0.24, 0, PLATFORM_TOP + 0.03, PLATFORM_BACK_Z + 0.04, {
    rounded: 0.03,
    cast: false,
  });

  // Four front steps. Each is a solid block so the silhouette reads as masonry, not floating slabs.
  const stepCount = 4;
  const stepRise = (PLATFORM_TOP - GROUND_Y) / stepCount;
  const stepDepth = 0.4;
  for (let i = 0; i < stepCount; i++) {
    const stepTop = GROUND_Y + stepRise * (i + 1);
    const z = PLATFORM_FRONT_Z + (stepCount - i - 0.5) * stepDepth;
    const h = stepTop - GROUND_Y;
    const step = new THREE.Mesh(roundedBox(3.25, h, stepDepth + 0.03, 0.035, 2), i % 2 ? mats.stoneA : mats.stoneC);
    step.position.set(0, GROUND_Y + h / 2, z);
    step.receiveShadow = true;
    step.castShadow = true;
    group.add(step);
    // Worn nosing strip.
    addBox(group, mats.stoneD, 3.24, 0.028, 0.065, 0, stepTop + 0.012, z + stepDepth * 0.46, { cast: false });
  }

  // Low cheek walls flanking the steps, with soft moss caps.
  for (const side of [-1, 1] as const) {
    const cheek = new THREE.Mesh(roundedBox(0.28, 0.52, 1.95, 0.08, 2), mats.stoneB);
    cheek.position.set(side * 1.83, GROUND_Y + 0.25, 2.55);
    cheek.rotation.x = -0.08;
    cheek.castShadow = true;
    cheek.receiveShadow = true;
    group.add(cheek);
    addBox(group, mats.moss, 0.3, 0.05, 1.6, side * 1.83, GROUND_Y + 0.52, 2.5, {
      rounded: 0.025,
      cast: false,
    });
  }

  // Warm stone retaining edge behind the terrace.
  addBox(group, mats.stoneD, 11.4, 0.5, 0.34, 0, 0.36, PLATFORM_BACK_Z - 0.1, { rounded: 0.05, cast: true });

  // Mossy chips and weeds on terrace corners.
  for (let i = 0; i < 18; i++) {
    const side = rng.chance(0.5) ? -1 : 1;
    const x = side * rng.range(4.8, 5.45);
    const z = rng.range(-6.3, 1.2);
    const clump = new THREE.Mesh(
      new THREE.DodecahedronGeometry(rng.range(0.04, 0.12), 0),
      rng.chance(0.5) ? mats.moss : mats.mossLight
    );
    clump.scale.set(1.5, 0.35, 1.2);
    clump.position.set(x, PLATFORM_TOP + 0.03, z);
    clump.castShadow = false;
    clump.receiveShadow = true;
    group.add(clump);
  }

  batchDirectMeshes(group);
  return group;
}

function buildBackBank(mats: Materials): THREE.Group {
  const group = new THREE.Group();
  const rng = new RNG(6611);

  const bank = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 18), mats.groundMoss);
  bank.scale.set(8.6, 1.0, 2.2);
  bank.position.set(0, -0.2, -7.5);
  bank.receiveShadow = true;
  group.add(bank);

  const bankLip = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12), mats.moss);
  bankLip.scale.set(7.4, 0.5, 1.7);
  bankLip.position.set(0, 0.58, -7.9);
  bankLip.receiveShadow = true;
  group.add(bankLip);

  for (let i = 0; i < 22; i++) {
    const x = rng.range(-8, 8);
    const z = rng.range(-8.6, -6.7);
    const rock = new THREE.Mesh(
      new THREE.DodecahedronGeometry(rng.range(0.1, 0.34), 0),
      rng.chance(0.5) ? mats.stoneD : mats.stoneMossy
    );
    rock.scale.set(rng.range(0.8, 1.5), rng.range(0.5, 1.1), rng.range(0.7, 1.2));
    rock.position.set(x, rng.range(0.65, 1.05), z);
    rock.rotation.set(rng.range(0, 3), rng.range(0, 3), rng.range(0, 3));
    rock.castShadow = true;
    rock.receiveShadow = true;
    group.add(rock);
  }

  batchDirectMeshes(group);
  return group;
}

export function buildBase(mats: Materials): BaseResult {
  const layout: YardLayout = { pathStones: [], courtyardPads: [] };
  const group = new THREE.Group();
  group.name = 'stone-and-wood-plinth';
  group.add(buildPlinth(mats));
  group.add(buildGround(mats, layout));
  group.add(buildSando(mats, layout));
  group.add(buildPlatform(mats));
  group.add(buildBackBank(mats));
  return { group, layout };
}
