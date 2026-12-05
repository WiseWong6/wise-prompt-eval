import * as THREE from 'three';
import { Materials } from './materials';
import {
  addBeamBetween,
  addBox,
  addCylinder,
  addPlane,
  batchDirectMeshes,
  mergeMeshes,
  roundedBox,
} from './helpers';
import { RNG } from './textures';

export interface ShrineLantern {
  group: THREE.Group;
  material: THREE.MeshLambertMaterial;
  light: THREE.PointLight;
  glow: THREE.Sprite;
  baseIntensity: number;
  phase: number;
}

export interface ShrineAnimated {
  group: THREE.Group;
  shide: Array<{ pivot: THREE.Group; phase: number; amp: number }>;
  bellRope: THREE.Group;
  lanterns: ShrineLantern[];
  interiorLight: THREE.PointLight;
  smokeSources: THREE.Vector3[];
}

const DECK_TOP = 1.225;
const FRONT_COLUMN_Z = 1.02;
const FRONT_WALL_Z = -2.58;
const BACK_WALL_Z = -5.72;
const RIDGE_Z = -4.07;
const EAVE_Y = 3.92;
const RIDGE_Y = 5.5;
const ROOF_HALF_WIDTH = 4.95;
const EAVE_FRONT_Z = 1.72;
const EAVE_BACK_Z = -7.3;

function roofSlopeGeometry(front: boolean): THREE.BufferGeometry {
  const cols = 54;
  const rows = 22;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const eaveZ = front ? EAVE_FRONT_Z : EAVE_BACK_Z;
  const zRidge = RIDGE_Z;
  for (let r = 0; r <= rows; r++) {
    const t = r / rows;
    const z = THREE.MathUtils.lerp(eaveZ, zRidge, t);
    for (let c = 0; c <= cols; c++) {
      const u = c / cols;
      const x = THREE.MathUtils.lerp(-ROOF_HALF_WIDTH, ROOF_HALF_WIDTH, u);
      const edge = Math.pow(Math.abs(x) / ROOF_HALF_WIDTH, 4.1);
      const cornerLift = edge * Math.pow(1 - t, 2.25) * 0.44;
      // A whisper of sag along the broad eave keeps the silhouette hand-drawn.
      const eaveSag = Math.sin(u * Math.PI) * Math.pow(1 - t, 3.0) * 0.045;
      const y = EAVE_Y + (RIDGE_Y - EAVE_Y) * Math.pow(t, 1.38) + cornerLift - eaveSag;
      positions.push(x, y, z);
      uvs.push(u, t);
    }
  }
  const stride = cols + 1;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const a = r * stride + c;
      const b = a + 1;
      const d = a + stride;
      const e = d + 1;
      if (front) {
        indices.push(a, b, d, b, e, d);
      } else {
        indices.push(a, d, b, b, d, e);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function roofProfilePoint(z: number): number {
  const t =
    z >= RIDGE_Z
      ? (z - EAVE_FRONT_Z) / (RIDGE_Z - EAVE_FRONT_Z)
      : (z - EAVE_BACK_Z) / (RIDGE_Z - EAVE_BACK_Z);
  const clamped = THREE.MathUtils.clamp(t, 0, 1);
  return EAVE_Y + (RIDGE_Y - EAVE_Y) * Math.pow(clamped, 1.38);
}

function makeBargeboard(mats: Materials, side: number): THREE.Mesh {
  const profile: Array<{ z: number; y: number }> = [];
  for (let i = 0; i <= 36; i++) {
    const z = THREE.MathUtils.lerp(EAVE_FRONT_Z, EAVE_BACK_Z, i / 36);
    profile.push({ z, y: roofProfilePoint(z) + 0.055 });
  }
  const positions: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i < profile.length; i++) {
    const p = profile[i];
    positions.push(side * (ROOF_HALF_WIDTH + 0.015), p.y + 0.11, p.z);
    positions.push(side * (ROOF_HALF_WIDTH + 0.015), p.y - 0.19, p.z);
    if (i < profile.length - 1) {
      const a = i * 2;
      indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const material = mats.woodDark.clone();
  material.side = THREE.DoubleSide;
  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function makeGable(mats: Materials, side: number): THREE.Group {
  const group = new THREE.Group();
  const x = side * 3.58;
  // A thin solid triangular gable seals the body beneath the deep side overhang.
  const shape = new THREE.Shape();
  shape.moveTo(-6.15, 3.45);
  shape.lineTo(1.2, 3.45);
  shape.lineTo(RIDGE_Z, 5.26);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.08, bevelEnabled: false });
  // Shape local x is world z, local y is world y. Rotate it onto the side wall.
  geo.rotateY(-Math.PI / 2);
  const mesh = new THREE.Mesh(geo, mats.plaster);
  mesh.position.set(side > 0 ? 3.58 : -3.5, 0, 0);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);

  const out = Math.sign(side);
  const faceX = x + out * 0.05;
  // Timber truss: base beam, two sloped members and a central king post.
  addBox(group, mats.woodDark, 0.14, 0.16, 7.34, faceX, 3.5, -2.47, { rounded: 0.025, cast: true });
  addBox(group, mats.redDark, 0.12, 0.13, 5.62, faceX + out * 0.025, 4.32, -1.43, {
    rx: 0.326,
    cast: true,
  });
  addBox(group, mats.redDark, 0.12, 0.13, 3.55, faceX + out * 0.025, 4.42, -5.68, {
    rx: -0.392,
    cast: true,
  });
  addBox(group, mats.woodDark, 0.11, 0.11, 1.72, faceX + out * 0.02, 4.37, RIDGE_Z, {
    cast: true,
  });
  addBox(group, mats.gold, 0.08, 0.08, 0.24, faceX + out * 0.03, 4.37, RIDGE_Z - 0.96, {
    cast: false,
  });
  addBox(group, mats.woodDark, 0.11, 0.13, 6.7, faceX + out * 0.025, 3.94, -2.5, {
    rounded: 0.02,
    cast: true,
  });
  // Central gable vent with warm shoji and a lattice, visible from either side.
  addBox(group, mats.woodDark, 0.08, 0.72, 1.38, faceX + out * 0.03, 4.62, RIDGE_Z, {
    rounded: 0.025,
    cast: true,
  });
  addPlane(
    group,
    mats.shoji,
    1.16,
    0.54,
    faceX + out * 0.08,
    4.62,
    RIDGE_Z,
    { ry: side * Math.PI / 2, cast: false }
  );
  for (let i = -1; i <= 1; i++) {
    addBox(group, mats.woodDark, 0.04, 0.55, 0.032, faceX + out * 0.105, 4.62, RIDGE_Z + i * 0.31, {
      cast: false,
    });
  }
  for (let i = -1; i <= 1; i += 2) {
    addBox(group, mats.woodDark, 0.04, 0.03, 1.2, faceX + out * 0.105, 4.62 + i * 0.24, RIDGE_Z, {
      cast: false,
    });
  }
  // Gold crest, set above the vent like a small shrine emblem.
  const crest = addCylinder(group, mats.gold, 0.16, 0.16, 0.035, faceX + out * 0.055, 5.04, RIDGE_Z, 24, {
    rz: Math.PI / 2,
    cast: false,
  });
  crest.receiveShadow = false;
  // Eave-end gold caps tie the side view to the front.
  addBox(group, mats.gold, 0.06, 0.06, 0.18, faceX + out * 0.02, 3.55, 1.08, { cast: false });
  addBox(group, mats.gold, 0.06, 0.06, 0.18, faceX + out * 0.02, 3.55, -6.06, { cast: false });
  return group;
}

function addShojiGrid(
  parent: THREE.Object3D,
  mats: Materials,
  x: number,
  y: number,
  z: number,
  width: number,
  height: number,
  facing: 'z' | 'x',
  material: THREE.Material
): void {
  // Paper panel.
  const paper = addPlane(
    parent,
    material,
    width,
    height,
    x,
    y,
    z,
    facing === 'z' ? { ry: 0 } : { ry: Math.PI / 2 }
  );
  paper.castShadow = false;
  const frameMat = mats.woodDark;
  if (facing === 'z') {
    for (const dx of [-width / 2, width / 2]) {
      addBox(parent, frameMat, 0.045, height + 0.05, 0.04, x + dx, y, z + 0.03, { cast: false });
    }
    for (const dy of [-height / 2, height / 2]) {
      addBox(parent, frameMat, width + 0.05, 0.045, 0.04, x, y + dy, z + 0.03, { cast: false });
    }
    for (let i = 1; i < 3; i++) {
      addBox(parent, frameMat, 0.025, height, 0.03, x - width / 2 + (width * i) / 3, y, z + 0.035, { cast: false });
    }
    for (let i = 1; i < 4; i++) {
      addBox(parent, frameMat, width, 0.025, 0.03, x, y - height / 2 + (height * i) / 4, z + 0.035, { cast: false });
    }
  } else {
    for (const dz of [-width / 2, width / 2]) {
      addBox(parent, frameMat, 0.04, height + 0.05, 0.045, x + 0.03, y, z + dz, { cast: false });
    }
    for (const dy of [-height / 2, height / 2]) {
      addBox(parent, frameMat, 0.04, 0.045, width + 0.05, x + 0.03, y + dy, z, { cast: false });
    }
    for (let i = 1; i < 3; i++) {
      addBox(parent, frameMat, 0.03, height, 0.025, x + 0.035, y, z - width / 2 + (width * i) / 3, { cast: false });
    }
    for (let i = 1; i < 4; i++) {
      addBox(parent, frameMat, 0.03, 0.025, width, x + 0.035, y - height / 2 + (height * i) / 4, z, { cast: false });
    }
  }
}

function addInterior(mats: Materials): { group: THREE.Group; light: THREE.PointLight } {
  const group = new THREE.Group();
  const room = new THREE.Group();
  room.position.set(0, 0, 0);
  group.add(room);

  // Dark timber room, only glimpsed through the open doors.
  addBox(room, mats.innerDark, 4.4, 2.35, 0.1, 0, 2.34, -5.62, { cast: false });
  addBox(room, mats.innerDark, 0.1, 2.35, 3.0, -2.2, 2.34, -4.12, { cast: false });
  addBox(room, mats.innerDark, 0.1, 2.35, 3.0, 2.2, 2.34, -4.12, { cast: false });
  addBox(room, mats.innerDark, 4.4, 0.1, 3.0, 0, 1.22, -4.12, { cast: false, receive: true });
  addBox(room, mats.innerDark, 4.4, 0.08, 3.0, 0, 3.48, -4.12, { cast: false });

  // Warm inner panel + altar.
  addPlane(room, mats.innerWarm, 3.2, 1.85, 0, 2.45, -5.55, { cast: false });
  addBox(room, mats.woodDark, 2.7, 0.18, 0.9, 0, 1.34, -4.95, { rounded: 0.025, cast: true });
  addBox(room, mats.woodDark, 2.35, 0.65, 0.7, 0, 1.72, -5.1, { rounded: 0.02, cast: true });
  addBox(room, mats.gold, 2.2, 0.05, 0.06, 0, 2.08, -4.74, { cast: false });
  const mirror = addCylinder(room, mats.goldPale, 0.33, 0.33, 0.035, 0, 2.4, -5.08, 24, {
    rx: Math.PI / 2,
    cast: false,
  });
  mirror.material = mats.goldPale;
  const mirrorInner = addCylinder(room, mats.shojiLit, 0.25, 0.25, 0.045, 0, 2.4, -5.03, 24, {
    rx: Math.PI / 2,
    cast: false,
  });
  mirrorInner.material = mats.shojiLit;
  // Candles + bowls.
  for (const x of [-0.92, 0.92]) {
    addCylinder(room, mats.cream, 0.055, 0.06, 0.25, x, 1.58, -4.62, 10, { cast: false });
    const flame = new THREE.Mesh(
      new THREE.SphereGeometry(0.038, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0xffd37a })
    );
    flame.position.set(x, 1.76, -4.62);
    flame.scale.y = 1.6;
    room.add(flame);
  }
  for (const x of [-1.6, 1.6]) {
    addCylinder(room, mats.woodDark, 0.16, 0.12, 0.18, x, 1.35, -4.45, 12, { cast: false });
  }

  const light = new THREE.PointLight(0xffc37a, 2.1, 6.2, 1.55);
  light.position.set(0, 2.15, -4.2);
  light.castShadow = false;
  group.add(light);
  return { group, light };
}

function addBellAndRope(mats: Materials): THREE.Group {
  const group = new THREE.Group();
  group.position.set(0, 3.34, 1.8);

  // Support beam reaches out from the porch so the rope hangs clear of the offering box.
  addBox(group, mats.redDark, 0.7, 0.12, 0.16, 0, 0.03, 0, { rounded: 0.025, cast: true });
  addBox(group, mats.redDark, 0.12, 0.1, 0.92, 0, 0.03, -0.44, { rounded: 0.02, cast: true });
  addBox(group, mats.blackMetal, 0.08, 0.06, 0.98, 0, 0.09, -0.42, { cast: false });
  const bell = new THREE.Group();
  bell.position.set(0, -0.3, 0);
  // A round suzu profile, not a lantern: wide shoulder, narrow mouth, clapper below.
  const bellProfile = [
    new THREE.Vector2(0.015, 0.22),
    new THREE.Vector2(0.1, 0.24),
    new THREE.Vector2(0.21, 0.13),
    new THREE.Vector2(0.245, 0.0),
    new THREE.Vector2(0.22, -0.16),
    new THREE.Vector2(0.16, -0.22),
    new THREE.Vector2(0.06, -0.23),
  ];
  const bellBody = new THREE.Mesh(new THREE.LatheGeometry(bellProfile, 20), mats.gold);
  bellBody.castShadow = true;
  bellBody.receiveShadow = true;
  bell.add(bellBody);
  addCylinder(bell, mats.goldPale, 0.055, 0.075, 0.09, 0, 0.29, 0, 12, { cast: false });
  const clapper = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 8), mats.goldPale);
  clapper.position.y = -0.3;
  clapper.castShadow = false;
  bell.add(clapper);
  addCylinder(bell, mats.red, 0.018, 0.018, 0.1, 0, 0.38, 0, 6, { cast: false });
  group.add(bell);

  const rope = new THREE.Group();
  rope.position.set(0, -0.33, 0);
  const segments = 11;
  for (let i = 0; i < segments; i++) {
    const mat = i % 2 === 0 ? mats.red : mats.paper;
    addCylinder(rope, mat, 0.055, 0.055, 0.19, 0, -0.095 - i * 0.18, 0, 8, { cast: true });
  }
  // A plump knot at the bottom, like a shrine bell rope.
  const knot = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 8), mats.red);
  knot.scale.set(1, 0.8, 1);
  knot.position.y = -2.12;
  knot.castShadow = true;
  rope.add(knot);
  const tasselMat = mats.straw;
  for (let i = 0; i < 5; i++) {
    addCylinder(
      rope,
      tasselMat,
      0.016,
      0.03,
      0.32,
      (i - 2) * 0.035,
      -2.31,
      0.01,
      6,
      { rz: (i - 2) * 0.05, cast: false }
    );
  }
  group.add(rope);
  group.userData.rope = rope;
  return group;
}

function addShimenawa(
  mats: Materials,
  x0: number,
  x1: number,
  y: number,
  z: number,
  sag: number
): { group: THREE.Group; shide: Array<{ pivot: THREE.Group; phase: number; amp: number }> } {
  const group = new THREE.Group();
  const points: THREE.Vector3[] = [];
  const segments = 24;
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const x = THREE.MathUtils.lerp(x0, x1, t);
    const yy = y - Math.sin(t * Math.PI) * sag;
    points.push(new THREE.Vector3(x, yy, z));
  }
  const curve = new THREE.CatmullRomCurve3(points);
  const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 64, 0.13, 9, false), mats.straw);
  tube.castShadow = true;
  tube.receiveShadow = true;
  group.add(tube);

  // Dark fiber bands make the thick shimenawa read as braided straw, not a beam.
  for (let i = 1; i < 18; i++) {
    const t = i / 18;
    const p = curve.getPoint(t);
    const tangent = curve.getTangent(t).normalize();
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.133, 0.017, 5, 12), mats.strawDark);
    band.position.copy(p);
    band.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), tangent);
    band.castShadow = true;
    group.add(band);
  }

  // Straw fringe along the bottom of the rope.
  const rng = new RNG(9761);
  for (let i = 2; i < segments - 1; i++) {
    const t = i / segments;
    const p = curve.getPoint(t);
    if (i % 2 === 0) {
      addCylinder(group, mats.straw, 0.007, 0.024, rng.range(0.18, 0.3), p.x, p.y - 0.14, p.z - 0.03, 4, {
        rz: rng.range(-0.25, 0.25),
        rx: rng.range(-0.15, 0.15),
        cast: false,
      });
    }
  }

  const shide: Array<{ pivot: THREE.Group; phase: number; amp: number }> = [];
  const shidePositions = [-0.76, -0.27, 0.27, 0.76];
  shidePositions.forEach((u, index) => {
    const t = (u + 1) / 2;
    const p = curve.getPoint(t);
    const pivot = new THREE.Group();
    pivot.position.set(p.x, p.y - 0.06, p.z);
    const offset = new THREE.Group();
    offset.position.y = -0.06;
    pivot.add(offset);
    // Paper shide: three offset folded panels make a convincing zig-zag silhouette.
    for (let k = 0; k < 3; k++) {
      const panel = addBox(offset, mats.paper, k === 1 ? 0.22 : 0.26, 0.25, 0.012, k === 1 ? 0.04 : -0.04, -0.15 - k * 0.21, 0.06, {
        rz: k === 1 ? -0.18 : 0.12,
        cast: true,
      });
      panel.material = mats.paper;
    }
    addCylinder(offset, mats.straw, 0.008, 0.008, 0.1, 0, 0, 0, 4, { cast: false });
    group.add(pivot);
    shide.push({ pivot, phase: index * 1.14 + 0.3, amp: 0.12 + index * 0.01 });
  });

  return { group, shide };
}

function makeLantern(mats: Materials, x: number, y: number, z: number, scale = 1, phase = 0): ShrineLantern {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  group.scale.setScalar(scale);
  // cord
  addCylinder(group, mats.blackMetal, 0.009, 0.009, 0.3, 0, 0.28, 0, 4, { cast: false });
  // Caps
  addCylinder(group, mats.blackMetal, 0.095, 0.095, 0.035, 0, 0.12, 0, 12, { cast: false });
  addCylinder(group, mats.blackMetal, 0.09, 0.09, 0.035, 0, -0.34, 0, 12, { cast: false });
  // Barrel paper body.
  const profile = [
    new THREE.Vector2(0.075, -0.325),
    new THREE.Vector2(0.17, -0.24),
    new THREE.Vector2(0.2, -0.05),
    new THREE.Vector2(0.17, 0.09),
    new THREE.Vector2(0.075, 0.115),
  ];
  const material = mats.lanternPaperClone();
  const body = new THREE.Mesh(new THREE.LatheGeometry(profile, 18), material);
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);
  // Bamboo ribs.
  for (const ry of [-0.18, -0.02, 0.13]) {
    const rib = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.006, 5, 18), mats.blackMetal);
    rib.rotation.x = Math.PI / 2;
    rib.position.y = ry;
    group.add(rib);
  }
  // Tassel.
  addCylinder(group, mats.red, 0.012, 0.012, 0.18, 0, -0.42, 0, 4, { cast: false });
  addCylinder(group, mats.gold, 0.035, 0.02, 0.08, 0, -0.51, 0, 8, { cast: false });

  const light = new THREE.PointLight(0xffa65e, 0.33, 2.8, 1.8);
  light.position.set(0, -0.05, 0.12);
  light.castShadow = false;
  group.add(light);

  const glow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: mats.glow.map,
      color: 0xffbf7c,
      transparent: true,
      opacity: 0.46,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  glow.scale.set(1.35, 1.35, 1);
  glow.position.set(0, -0.08, 0.12);
  glow.layers.set(1);
  group.add(glow);

  batchDirectMeshes(group);
  return {
    group,
    material,
    light,
    glow,
    baseIntensity: 0.33,
    phase,
  };
}

function makeRoof(mats: Materials, animated: ShrineAnimated): THREE.Group {
  const group = new THREE.Group();

  const frontGeo = roofSlopeGeometry(true);
  const backGeo = roofSlopeGeometry(false);
  const frontRoof = new THREE.Mesh(frontGeo, mats.roof);
  const backRoof = new THREE.Mesh(backGeo, mats.roof);
  frontRoof.castShadow = true;
  frontRoof.receiveShadow = true;
  backRoof.castShadow = true;
  backRoof.receiveShadow = true;
  group.add(frontRoof, backRoof);

  // Closed underside surfaces (BackSide) prevent light leaking through from below.
  const underMat = mats.woodDark.clone();
  underMat.side = THREE.BackSide;
  const underFront = new THREE.Mesh(frontGeo.clone(), underMat);
  const underBack = new THREE.Mesh(backGeo.clone(), underMat);
  underFront.position.y = -0.16;
  underBack.position.y = -0.16;
  underFront.castShadow = false;
  underBack.castShadow = false;
  underFront.receiveShadow = true;
  underBack.receiveShadow = true;
  group.add(underFront, underBack);

  // Eave fascia, gold reveal and clipped tile ends.
  addBox(group, mats.woodDark, ROOF_HALF_WIDTH * 2 + 0.05, 0.23, 0.15, 0, EAVE_Y - 0.08, EAVE_FRONT_Z + 0.01, {
    rounded: 0.025,
    cast: true,
  });
  addBox(group, mats.woodDark, ROOF_HALF_WIDTH * 2 + 0.05, 0.23, 0.15, 0, EAVE_Y - 0.08, EAVE_BACK_Z - 0.01, {
    rounded: 0.025,
    cast: true,
  });
  addBox(group, mats.gold, ROOF_HALF_WIDTH * 2 - 0.1, 0.03, 0.025, 0, EAVE_Y + 0.04, EAVE_FRONT_Z + 0.085, {
    cast: false,
  });
  addBox(group, mats.gold, ROOF_HALF_WIDTH * 2 - 0.1, 0.03, 0.025, 0, EAVE_Y + 0.04, EAVE_BACK_Z - 0.085, {
    cast: false,
  });
  for (let i = 0; i < 24; i++) {
    const x = -ROOF_HALF_WIDTH + 0.2 + (i / 23) * (ROOF_HALF_WIDTH * 2 - 0.4);
    addCylinder(group, mats.roofDark, 0.075, 0.075, 0.03, x, EAVE_Y - 0.045, EAVE_FRONT_Z + 0.09, 10, {
      rx: Math.PI / 2,
      cast: false,
    });
  }

  // Visible rafters under the front eave.
  const rafterMat = mats.woodDark;
  for (let i = 0; i < 21; i++) {
    const x = -4.65 + (i / 20) * 9.3;
    addBox(group, rafterMat, 0.075, 0.11, 1.48, x, 3.7, 0.96, {
      rx: 0.26,
      cast: true,
    });
    addBox(group, mats.redDark, 0.06, 0.07, 1.36, x, 3.8, 0.9, {
      rx: 0.26,
      cast: false,
    });
  }

  // Broad red bracket beams under the porch roof.
  addBox(group, mats.redDark, 9.3, 0.15, 0.16, 0, 3.5, 1.02, { rounded: 0.025, cast: true });
  addBox(group, mats.red, 9.55, 0.11, 0.18, 0, 3.35, 1.02, { rounded: 0.02, cast: true });
  for (let i = 0; i < 5; i++) {
    const x = -3.7 + i * 1.85;
    addBox(group, mats.gold, 0.23, 0.16, 0.24, x, 3.62, 1.02, { rounded: 0.03, cast: true });
  }

  // Ridge with gold bands and katsuogi.
  addCylinder(group, mats.roofRidge, 0.13, 0.13, ROOF_HALF_WIDTH * 2 + 0.22, 0, RIDGE_Y + 0.06, RIDGE_Z, 10, {
    rz: Math.PI / 2,
    cast: true,
  });
  for (const x of [-4.55, -2.25, 0, 2.25, 4.55]) {
    addCylinder(group, mats.gold, 0.065, 0.065, 0.16, x, RIDGE_Y + 0.08, RIDGE_Z, 10, {
      rz: Math.PI / 2,
      cast: false,
    });
  }
  for (const x of [-2.9, -1.45, 0, 1.45, 2.9]) {
    addCylinder(group, mats.roofRidge, 0.065, 0.075, 0.84, x, RIDGE_Y + 0.2, RIDGE_Z, 8, {
      rx: Math.PI / 2,
      cast: true,
    });
  }
  // Stylized chigi at the ridge ends.
  for (const side of [-1, 1] as const) {
    for (const tilt of [-1, 1] as const) {
      const chigi = addBox(group, mats.woodDark, 0.11, 0.9, 0.12, side * (ROOF_HALF_WIDTH + 0.02), RIDGE_Y + 0.36, RIDGE_Z, {
        rx: tilt * 0.48,
        cast: true,
      });
      chigi.rotation.x = tilt * 0.48;
      addBox(group, mats.gold, 0.13, 0.09, 0.14, side * (ROOF_HALF_WIDTH + 0.02), RIDGE_Y + 0.77, RIDGE_Z + tilt * 0.22, {
        cast: false,
      });
    }
  }

  group.add(makeBargeboard(mats, -1));
  group.add(makeBargeboard(mats, 1));
  group.add(makeGable(mats, -1));
  group.add(makeGable(mats, 1));

  // Moss / weather at the eave corners.
  const rng = new RNG(4477);
  for (let i = 0; i < 10; i++) {
    const side = rng.chance(0.5) ? -1 : 1;
    const z = rng.range(-6.8, 1.2);
    const y = roofProfilePoint(z) + 0.05;
    const clump = new THREE.Mesh(
      new THREE.DodecahedronGeometry(rng.range(0.045, 0.11), 0),
      rng.chance(0.5) ? mats.moss : mats.mossLight
    );
    clump.scale.set(1.5, 0.3, 1.1);
    clump.position.set(side * rng.range(4.2, 4.85), y, z);
    clump.receiveShadow = true;
    group.add(clump);
  }

  batchDirectMeshes(group);
  return group;
}

export function buildShrine(mats: Materials): ShrineAnimated {
  const group = new THREE.Group();
  group.name = 'hakurei-shrine-honden';
  const animated: ShrineAnimated = {
    group,
    shide: [],
    bellRope: new THREE.Group(),
    lanterns: [],
    interiorLight: new THREE.PointLight(),
    smokeSources: [new THREE.Vector3(2.6, 1.7, 1.0)],
  };

  // Stone foundation and deck.
  addBox(group, mats.stoneB, 7.9, 0.2, 6.55, 0, 1.11, -2.72, { rounded: 0.04, cast: true });
  addBox(group, mats.woodDark, 7.65, 0.16, 6.65, 0, 1.14, -2.7, { rounded: 0.025, cast: true });
  addBox(group, mats.floorWood, 7.72, 0.16, 6.77, 0, DECK_TOP - 0.07, -2.68, {
    rounded: 0.02,
    cast: true,
  });
  // Plank seams on the deck.
  for (let i = 0; i < 10; i++) {
    addBox(group, mats.woodDark, 0.022, 0.013, 6.55, -3.35 + i * 0.745, DECK_TOP + 0.003, -2.68, {
      cast: false,
    });
  }
  // Deep shadow / skirt under the deck.
  addBox(group, mats.innerDark, 7.55, 0.22, 0.14, 0, 1.02, 0.65, { cast: false });
  addBox(group, mats.redDark, 7.8, 0.14, 0.2, 0, DECK_TOP - 0.06, 0.74, { rounded: 0.02, cast: true });

  // Building posts (red keyaki) and beams.
  const postY = DECK_TOP + 1.13;
  for (const x of [-3.55, 3.55]) {
    for (const z of [FRONT_WALL_Z, -4.1, BACK_WALL_Z]) {
      addCylinder(group, mats.red, 0.145, 0.16, 2.26, x, postY, z, 12, { cast: true });
      addCylinder(group, mats.stoneC, 0.21, 0.22, 0.1, x, DECK_TOP + 0.03, z, 8, { cast: false });
    }
  }
  for (const x of [-3.4, -1.14, 1.14, 3.4]) {
    addCylinder(group, mats.red, 0.13, 0.145, 2.18, x, postY, FRONT_COLUMN_Z, 12, { cast: true });
    addCylinder(group, mats.stoneC, 0.19, 0.2, 0.1, x, DECK_TOP + 0.03, FRONT_COLUMN_Z, 8, { cast: false });
  }
  addBox(group, mats.redDark, 7.7, 0.2, 0.22, 0, 3.4, FRONT_COLUMN_Z, { rounded: 0.025, cast: true });
  addBox(group, mats.red, 7.55, 0.14, 0.18, 0, 3.25, FRONT_COLUMN_Z, { rounded: 0.02, cast: true });
  addBox(group, mats.redDark, 7.7, 0.2, 0.22, 0, 3.45, FRONT_WALL_Z, { rounded: 0.025, cast: true });
  addBox(group, mats.red, 7.5, 0.14, 0.18, 0, 3.3, FRONT_WALL_Z, { rounded: 0.02, cast: true });
  addBox(group, mats.redDark, 7.8, 0.18, 0.2, 0, 3.47, BACK_WALL_Z, { rounded: 0.025, cast: true });

  // Front wall: plaster panels, timber wainscot, shoji windows and a central open doorway.
  addBox(group, mats.woodDark, 7.2, 0.34, 0.16, 0, 1.38, FRONT_WALL_Z, { cast: true });
  addBox(group, mats.plaster, 2.25, 1.82, 0.16, -2.36, 2.45, FRONT_WALL_Z, { cast: true });
  addBox(group, mats.plaster, 2.25, 1.82, 0.16, 2.36, 2.45, FRONT_WALL_Z, { cast: true });
  addBox(group, mats.plaster, 2.35, 0.38, 0.16, 0, 3.2, FRONT_WALL_Z, { cast: true });
  addBox(group, mats.redDark, 0.18, 2.2, 0.22, -3.55, 2.42, FRONT_WALL_Z, { cast: true });
  addBox(group, mats.redDark, 0.18, 2.2, 0.22, 3.55, 2.42, FRONT_WALL_Z, { cast: true });
  addBox(group, mats.redDark, 0.15, 2.15, 0.2, -1.23, 2.37, FRONT_WALL_Z, { cast: true });
  addBox(group, mats.redDark, 0.15, 2.15, 0.2, 1.23, 2.37, FRONT_WALL_Z, { cast: true });
  addBox(group, mats.redDark, 2.4, 0.14, 0.2, 0, 1.45, FRONT_WALL_Z + 0.01, { cast: true });

  // Windows either side of the door.
  addBox(group, mats.redDark, 1.62, 1.22, 0.11, -2.4, 2.45, FRONT_WALL_Z + 0.11, { rounded: 0.02, cast: true });
  addBox(group, mats.redDark, 1.62, 1.22, 0.11, 2.4, 2.45, FRONT_WALL_Z + 0.11, { rounded: 0.02, cast: true });
  addShojiGrid(group, mats, -2.4, 2.45, FRONT_WALL_Z + 0.18, 1.42, 1.02, 'z', mats.shojiLit);
  addShojiGrid(group, mats, 2.4, 2.45, FRONT_WALL_Z + 0.18, 1.42, 1.02, 'z', mats.shojiLit);

  // Interior + open doors.
  const interior = addInterior(mats);
  group.add(interior.group);
  animated.interiorLight = interior.light;

  const doorMat = mats.woodDark;
  const makeDoor = (side: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 1.16, 2.26, FRONT_WALL_Z + 0.12);
    pivot.rotation.y = side * 1.18;
    const doorGroup = new THREE.Group();
    addBox(doorGroup, doorMat, 1.08, 2.02, 0.055, -side * 0.54, 0, 0, { cast: true });
    addPlane(doorGroup, mats.shoji, 0.92, 1.82, -side * 0.54, 0, 0.035);
    // Lattice
    for (let i = -1; i <= 1; i++) {
      addBox(doorGroup, doorMat, 0.025, 1.82, 0.025, -side * 0.54 + i * 0.27, 0, 0.065, { cast: false });
    }
    for (let i = -2; i <= 2; i++) {
      addBox(doorGroup, doorMat, 1.0, 0.025, 0.025, -side * 0.54, i * 0.32, 0.065, { cast: false });
    }
    addCylinder(doorGroup, mats.gold, 0.035, 0.035, 0.035, -side * 0.1, 0, 0.09, 10, {
      rx: Math.PI / 2,
      cast: false,
    });
    pivot.add(doorGroup);
    return pivot;
  };
  group.add(makeDoor(-1), makeDoor(1));

  // Door frame and inner threshold.
  addBox(group, mats.redDark, 2.42, 0.16, 0.26, 0, 3.16, FRONT_WALL_Z - 0.02, { cast: true });
  addBox(group, mats.redDark, 2.5, 0.12, 0.28, 0, 1.25, FRONT_WALL_Z - 0.02, { cast: true });

  // Plaque above the door.
  addBox(group, mats.woodDark, 1.75, 0.48, 0.06, 0, 3.06, FRONT_COLUMN_Z - 0.12, { rounded: 0.02, cast: true });
  addPlane(group, mats.plaque, 1.6, 0.4, 0, 3.06, FRONT_COLUMN_Z - 0.085, { cast: false });

  // Side walls.
  for (const side of [-1, 1] as const) {
    addBox(group, mats.plaster, 0.16, 1.75, 3.15, side * 3.55, 2.53, -4.15, { cast: true });
    addBox(group, mats.woodDark, 0.2, 0.5, 3.15, side * 3.55, 1.45, -4.15, { cast: true });
    addBox(group, mats.redDark, 0.18, 0.18, 3.3, side * 3.55, 3.44, -4.15, { cast: true });
  }
  // Side shoji and a storage hatch on the highly visible right wall.
  addShojiGrid(group, mats, 3.64, 2.45, -4.2, 1.65, 0.94, 'x', mats.shojiLit);
  addShojiGrid(group, mats, -3.64, 2.45, -4.3, 1.35, 0.86, 'x', mats.shoji);
  addBox(group, mats.woodDark, 0.08, 0.86, 1.1, 3.64, 1.63, -3.2, { cast: false });
  for (let i = 0; i < 6; i++) {
    addBox(group, mats.wood, 0.09, 0.76, 0.06, 3.69, 1.63, -3.68 + i * 0.18, { cast: false });
  }

  // Back wall. It is not a blank box: rear siding, beams, a service door,
  // paper windows and a gutter keep the reverse orbit just as intentional.
  addBox(group, mats.plaster, 7.1, 2.1, 0.16, 0, 2.45, BACK_WALL_Z, { cast: true });
  addBox(group, mats.woodDark, 7.17, 0.86, 0.18, 0, 1.72, BACK_WALL_Z - 0.01, { cast: true });
  for (let i = 0; i < 12; i++) {
    addBox(group, mats.wood, 0.46, 0.8, 0.04, -3.32 + i * 0.605, 1.72, BACK_WALL_Z - 0.11, { cast: false });
  }
  for (const x of [-3.42, -1.56, 1.56, 3.42]) {
    addBox(group, mats.redDark, 0.16, 2.12, 0.2, x, 2.38, BACK_WALL_Z - 0.04, { cast: true });
  }
  addBox(group, mats.redDark, 7.05, 0.15, 0.2, 0, 3.39, BACK_WALL_Z - 0.04, { cast: true });
  addBox(group, mats.red, 6.95, 0.1, 0.16, 0, 3.22, BACK_WALL_Z - 0.05, { cast: true });
  // Back service door.
  addBox(group, mats.woodDark, 1.72, 1.64, 0.09, 0, 2.05, BACK_WALL_Z - 0.13, { rounded: 0.02, cast: true });
  addBox(group, mats.shoji, 1.44, 0.92, 0.04, 0, 2.35, BACK_WALL_Z - 0.185, { cast: false });
  for (let i = 0; i < 4; i++) {
    addBox(group, mats.woodDark, 1.46, 0.024, 0.03, 0, 2.05 + i * 0.25, BACK_WALL_Z - 0.2, { cast: false });
  }
  for (let i = 0; i < 3; i++) {
    addBox(group, mats.woodDark, 0.024, 0.94, 0.03, -0.48 + i * 0.48, 2.35, BACK_WALL_Z - 0.2, { cast: false });
  }
  addBox(group, mats.redDark, 1.86, 0.1, 0.14, 0, 2.92, BACK_WALL_Z - 0.17, { cast: true });
  addBox(group, mats.gold, 0.045, 0.18, 0.03, 0.54, 2.1, BACK_WALL_Z - 0.22, { cast: false });
  // Rear paper windows with bars on the outside face.
  for (const wx of [-2.55, 2.55]) {
    addBox(group, mats.woodDark, 1.32, 1.06, 0.09, wx, 2.48, BACK_WALL_Z - 0.13, { rounded: 0.02, cast: true });
    addPlane(group, mats.shojiLit, 1.13, 0.88, wx, 2.48, BACK_WALL_Z - 0.185, { ry: Math.PI, cast: false });
    for (let i = 0; i < 4; i++) {
      addBox(group, mats.woodDark, 0.023, 0.9, 0.03, wx - 0.42 + i * 0.28, 2.48, BACK_WALL_Z - 0.215, { cast: false });
    }
    for (let i = 0; i < 4; i++) {
      addBox(group, mats.woodDark, 1.16, 0.023, 0.03, wx, 2.1 + i * 0.26, BACK_WALL_Z - 0.215, { cast: false });
    }
  }
  // Rear eave rafters and a service gutter.
  for (let i = 0; i < 18; i++) {
    const x = -4.55 + (i / 17) * 9.1;
    addBox(group, mats.woodDark, 0.07, 0.1, 1.15, x, 3.84, -6.82, { rx: -0.24, cast: true });
  }
  addBox(group, mats.woodDark, 9.2, 0.12, 0.14, 0, 3.38, -6.2, { rounded: 0.02, cast: true });
  addCylinder(group, mats.gold, 0.028, 0.028, 1.55, -3.95, 2.42, -6.3, 6, { cast: false });
  addCylinder(group, mats.gold, 0.025, 0.025, 0.4, -3.78, 1.7, -6.2, 6, { rz: Math.PI / 2, cast: false });
  // Rear lantern.
  const rearLantern = makeLantern(mats, 0.05, 3.3, -6.2, 0.82, 3.3);
  rearLantern.light.visible = false;
  group.add(rearLantern.group);
  animated.lanterns.push(rearLantern);

  // Limit point-light count while keeping every lantern visually luminous.
  for (const i of [2, 3, 4]) {
    if (animated.lanterns[i]) animated.lanterns[i].light.visible = false;
  }

  // Veranda railings, with a central opening for worship.
  const railMat = mats.red;
  const railSegments: Array<[number, number]> = [
    [-3.48, -1.38],
    [1.38, 3.48],
  ];
  for (const side of [-1, 1] as const) {
    // side rails
    for (const z of [-2.0, -0.9, 0.25]) {
      addBox(group, railMat, 0.09, 0.55, 0.09, side * 3.45, 1.52, z, { rounded: 0.015, cast: true });
      addBox(group, mats.gold, 0.12, 0.09, 0.12, side * 3.45, 1.82, z, { rounded: 0.02, cast: false });
    }
    addBox(group, railMat, 0.07, 0.07, 3.1, side * 3.45, 1.68, -0.85, { cast: true });
    addBox(group, railMat, 0.06, 0.06, 3.1, side * 3.45, 1.38, -0.85, { cast: true });
  }
  for (const [x0, x1] of railSegments) {
    const mid = (x0 + x1) / 2;
    for (const x of [x0, mid, x1]) {
      addBox(group, railMat, 0.09, 0.55, 0.09, x, 1.52, 0.92, { rounded: 0.015, cast: true });
      addBox(group, mats.gold, 0.12, 0.09, 0.12, x, 1.82, 0.92, { rounded: 0.02, cast: false });
    }
    addBox(group, railMat, x1 - x0, 0.075, 0.075, mid, 1.69, 0.92, { cast: true });
    addBox(group, railMat, x1 - x0, 0.06, 0.06, mid, 1.41, 0.92, { cast: true });
    for (let i = 0; i < 5; i++) {
      const x = THREE.MathUtils.lerp(x0, x1, (i + 0.5) / 5);
      addBox(group, mats.redDark, 0.035, 0.34, 0.035, x, 1.54, 0.92, { cast: false });
    }
  }

  // Wooden threshold step from the terrace to the deck.
  addBox(group, mats.wood, 2.65, 0.16, 0.42, 0, 1.1, 0.72, { rounded: 0.02, cast: true });
  addBox(group, mats.woodDark, 2.7, 0.06, 0.46, 0, 1.02, 0.72, { rounded: 0.015, cast: false });

  // Offering box.
  const boxGroup = new THREE.Group();
  boxGroup.position.set(0, 0, 1.34);
  addBox(boxGroup, mats.woodDark, 2.45, 0.62, 0.78, 0, 1.36, 0, { rounded: 0.03, cast: true });
  addBox(boxGroup, mats.wood, 2.55, 0.09, 0.86, 0, 1.68, 0, { rounded: 0.025, cast: true });
  for (let i = 0; i < 6; i++) {
    addBox(boxGroup, mats.woodPale, 0.31, 0.045, 0.72, -1.0 + i * 0.4, 1.735, 0, {
      rx: 0.12,
      cast: false,
    });
  }
  addBox(boxGroup, mats.gold, 2.5, 0.035, 0.06, 0, 1.58, 0.4, { cast: false });
  addBox(boxGroup, mats.woodDark, 1.3, 0.36, 0.035, 0, 1.42, 0.398, { cast: false });
  addPlane(boxGroup, mats.offering, 1.18, 0.27, 0, 1.42, 0.42, { cast: false });
  addBox(boxGroup, mats.gold, 0.05, 0.5, 0.05, -1.18, 1.39, 0.36, { cast: false });
  addBox(boxGroup, mats.gold, 0.05, 0.5, 0.05, 1.18, 1.39, 0.36, { cast: false });
  group.add(boxGroup);

  // Bell rope hanging from the front crossbeam.
  const bell = addBellAndRope(mats);
  group.add(bell);
  animated.bellRope = bell.userData.rope as THREE.Group;

  // Shimenawa and shide.
  const shimenawa = addShimenawa(mats, -3.1, 3.1, 3.06, 0.82, 0.26);
  group.add(shimenawa.group);
  animated.shide.push(...shimenawa.shide);

  // Roof & all eave structure.
  group.add(makeRoof(mats, animated));

  // Hanging festival lanterns; each gets its own flicker material.
  const lanternSpecs = [
    [-2.75, 3.39, 1.1, 1.0, 0.4],
    [2.75, 3.39, 1.1, 1.0, 2.1],
    [-4.28, 3.42, -1.35, 0.88, 4.4],
    [4.28, 3.42, -1.35, 0.88, 5.8],
    [-4.28, 3.42, -5.0, 0.8, 1.2],
  ] as Array<[number, number, number, number, number]>;
  for (const [x, y, z, scale, phase] of lanternSpecs) {
    const lantern = makeLantern(mats, x, y, z, scale, phase);
    group.add(lantern.group);
    animated.lanterns.push(lantern);
    // Add a slim hanging cord to the eave.
    addCylinder(group, mats.blackMetal, 0.009, 0.009, 0.38, x, y + 0.45, z, 4, { cast: false });
  }

  // Side storage: chest, barrel, folded mats, small stool.
  addBox(group, mats.woodDark, 1.05, 0.42, 0.54, 3.65, DECK_TOP + 0.21, -1.45, {
    rounded: 0.025,
    cast: true,
  });
  for (let i = 0; i < 4; i++) {
    addBox(group, mats.woodPale, 0.92, 0.025, 0.48, 3.65, DECK_TOP + 0.08 + i * 0.09, -1.45, { cast: false });
  }
  addCylinder(group, mats.wood, 0.25, 0.29, 0.62, 2.78, DECK_TOP + 0.31, -1.15, 12, { cast: true });
  for (const y of [1.34, 1.53, 1.72]) {
    addCylinder(group, mats.blackMetal, 0.26, 0.26, 0.02, 2.78, y, -1.15, 12, { cast: false });
  }
  addBox(group, mats.straw, 0.6, 0.08, 0.42, 2.72, 1.24, -2.0, { rounded: 0.03, cast: false });
  addBox(group, mats.straw, 0.58, 0.08, 0.4, 2.74, 1.32, -2.0, { rounded: 0.03, cast: false });

  // Small copper rain chain / downspout at the right corner.
  addCylinder(group, mats.gold, 0.035, 0.035, 1.95, 3.72, 2.18, EAVE_FRONT_Z - 0.2, 6, { cast: false });
  addCylinder(group, mats.gold, 0.03, 0.03, 0.7, 3.72, 1.22, EAVE_FRONT_Z - 0.45, 6, {
    rz: Math.PI / 2,
    cast: false,
  });
  // Hanging wind chime at the right eave.
  addCylinder(group, mats.blackMetal, 0.006, 0.006, 0.28, 4.15, 3.02, 0.95, 4, { cast: false });
  const windChime = addCylinder(group, mats.goldPale, 0.035, 0.055, 0.18, 4.15, 2.84, 0.95, 10, { cast: false });
  windChime.castShadow = false;
  addPlane(group, mats.paper, 0.1, 0.3, 4.15, 2.68, 0.95, { ry: 0.2, cast: false });

  // A few mossy stones tucked around the foundation.
  const rng = new RNG(3377);
  for (let i = 0; i < 12; i++) {
    const side = rng.chance(0.5) ? -1 : 1;
    const x = side * rng.range(3.9, 4.6);
    const z = rng.range(-5.9, 1.3);
    const rock = new THREE.Mesh(
      new THREE.DodecahedronGeometry(rng.range(0.08, 0.18), 0),
      rng.chance(0.6) ? mats.stoneMossy : mats.stoneD
    );
    rock.scale.set(1.2, 0.6, 1);
    rock.position.set(x, PLATFORM_Y + 0.03, z);
    rock.castShadow = true;
    rock.receiveShadow = true;
    group.add(rock);
  }

  batchDirectMeshes(group);
  return animated;
}

const PLATFORM_Y = 1.045;
