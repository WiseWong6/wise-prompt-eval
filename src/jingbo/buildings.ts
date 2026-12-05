import * as THREE from 'three';
import type { Palette } from './materials';
import { archShape, clamp, cylinderBetween, meshBox, mulberry32, smoothstep } from './utils';
import { heightAt } from './terrain';

const shutterMaterials: Record<string, THREE.MeshStandardMaterial> = {
  olive: new THREE.MeshStandardMaterial({ color: '#6a7352', roughness: 0.86 }),
  teal: new THREE.MeshStandardMaterial({ color: '#4d6e68', roughness: 0.82 }),
  brown: new THREE.MeshStandardMaterial({ color: '#70533c', roughness: 0.9 }),
  faded: new THREE.MeshStandardMaterial({ color: '#7c8068', roughness: 0.9 }),
  greyblue: new THREE.MeshStandardMaterial({ color: '#63767a', roughness: 0.86 }),
};

function addBox(
  group: THREE.Group,
  w: number,
  h: number,
  d: number,
  mat: THREE.Material | THREE.Material[],
  x: number,
  y: number,
  z: number
) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  group.add(m);
  return m;
}

function addArchDoor(
  group: THREE.Group,
  palette: Palette,
  x: number,
  y: number,
  z: number,
  width: number,
  height: number,
  mat: THREE.Material,
  shutterMat: THREE.Material,
  facing = 0
) {
  const doorGroup = new THREE.Group();
  doorGroup.position.set(x, y, z);
  doorGroup.rotation.y = facing;
  group.add(doorGroup);
  const arch = Math.min(width * 0.5, 0.34);
  const shape = archShape(width, height, arch);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.065,
    bevelEnabled: true,
    bevelThickness: 0.01,
    bevelSize: 0.01,
    bevelSegments: 1,
    curveSegments: 10,
  });
  const door = new THREE.Mesh(geo, mat);
  door.castShadow = true;
  door.receiveShadow = true;
  doorGroup.add(door);

  const frameMat = palette.trimStone;
  // Stone surround
  const fw = 0.095;
  addBox(doorGroup, fw, height - arch * 0.3, 0.075, frameMat, -width / 2 - fw / 2, (height - arch * 0.3) / 2, 0.015);
  addBox(doorGroup, fw, height - arch * 0.3, 0.075, frameMat, width / 2 + fw / 2, (height - arch * 0.3) / 2, 0.015);
  // arch stones
  const straight = height - arch;
  for (let i = 0; i <= 8; i++) {
    const a = (i / 8) * Math.PI;
    const px = Math.cos(a) * (width / 2 + fw / 2);
    const py = straight + Math.sin(a) * (arch + fw * 0.35);
    const stone = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.13, 0.09), frameMat);
    stone.position.set(px, py, 0.015);
    stone.rotation.z = a - Math.PI / 2;
    stone.castShadow = true;
    doorGroup.add(stone);
  }
  // Door panels and brass knob.
  addBox(doorGroup, 0.018, height * 0.56, 0.014, palette.woodDark, -width * 0.2, height * 0.42, 0.076);
  addBox(doorGroup, 0.018, height * 0.56, 0.014, palette.woodDark, width * 0.2, height * 0.42, 0.076);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.034, 8, 6), palette.metal);
  knob.position.set(width * 0.22, height * 0.43, 0.094);
  doorGroup.add(knob);
  // Threshold step
  addBox(doorGroup, width + 0.5, 0.075, 0.36, palette.trimStone, 0, 0.037, 0.16);
  // Small wall lanterns beside the main entries.
  if (width > 0.8) {
    for (const sx of [-1, 1]) {
      addBox(doorGroup, 0.055, 0.16, 0.055, palette.metal, sx * (width / 2 + 0.28), height * 0.7, 0.04);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.07, 4), palette.metal);
      cap.position.set(sx * (width / 2 + 0.28), height * 0.7 + 0.1, 0.04);
      cap.castShadow = true;
      doorGroup.add(cap);
    }
  }
  return doorGroup;
}

function addDoor(
  group: THREE.Group,
  palette: Palette,
  x: number,
  bottom: number,
  z: number,
  width: number,
  height: number,
  mat: THREE.Material,
  shutterMat: THREE.Material,
  facing = 0
) {
  return addArchDoor(group, palette, x, bottom, z, width, height, mat, shutterMat, facing);
}

function addWindow(
  group: THREE.Group,
  palette: Palette,
  x: number,
  y: number,
  z: number,
  width: number,
  height: number,
  shutterMat: THREE.Material,
  facing = 0,
  withBox = false
) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = facing;
  group.add(g);

  const frame = palette.trimStone;
  addBox(g, width + 0.16, height + 0.16, 0.075, frame, 0, 0, 0.02);
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(width, height), palette.windowGlass);
  pane.position.z = 0.067;
  g.add(pane);
  // Cross mullions.
  addBox(g, 0.026, height, 0.02, palette.woodDark, 0, 0, 0.082);
  addBox(g, width, 0.026, 0.02, palette.woodDark, 0, 0, 0.082);
  addBox(g, width + 0.3, 0.075, 0.16, frame, 0, -height / 2 - 0.12, 0.035);

  for (const side of [-1, 1]) {
    const shutter = new THREE.Group();
    shutter.position.set(side * (width / 2 + 0.085), 0, 0.055);
    shutter.rotation.y = side * 0.08;
    g.add(shutter);
    addBox(shutter, width * 0.48, height + 0.04, 0.042, shutterMat, side * width * 0.26, 0, 0);
    for (let i = 0; i < 4; i++) {
      addBox(
        shutter,
        0.018,
        height * 0.87,
        0.006,
        palette.woodDark,
        side * (width * 0.26 + (i - 1.5) * width * 0.09),
        0,
        0.025
      );
    }
  }
  if (withBox) {
    addBox(g, width + 0.1, 0.13, 0.18, palette.terracotta, 0, -height / 2 - 0.025, 0.17);
    const rng = mulberry32(Math.floor((x + 10) * 91 + y * 33));
    for (let i = 0; i < 6; i++) {
      const leaf = new THREE.Mesh(
        new THREE.IcosahedronGeometry(0.045 + rng() * 0.035, 0),
        i === 1 || i === 4 ? palette.flowerPale : palette.leafOlive
      );
      leaf.position.set((rng() - 0.5) * (width + 0.05), 0.055 + rng() * 0.09, 0.19 + rng() * 0.06);
      leaf.castShadow = true;
      g.add(leaf);
    }
  }
}

function gableEnd(
  group: THREE.Group,
  palette: Palette,
  width: number,
  depth: number,
  roofBase: number,
  roofH: number,
  mat: THREE.Material
) {
  const shape = new THREE.Shape();
  shape.moveTo(-depth / 2, 0);
  shape.lineTo(depth / 2, 0);
  shape.lineTo(0, roofH);
  shape.lineTo(-depth / 2, 0);
  const geo = new THREE.ShapeGeometry(shape);
  for (const side of [-1, 1]) {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.y = (Math.PI / 2) * side;
    mesh.position.set((width / 2) * side, roofBase, 0);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
}

function buildGableRoof(
  group: THREE.Group,
  palette: Palette,
  w: number,
  d: number,
  roofBase: number,
  roofH: number,
  roofMat: THREE.Material,
  overhang = 0.28
) {
  const slope = Math.atan2(roofH, d / 2 + overhang);
  const slopeLen = Math.hypot(d / 2 + overhang, roofH) + 0.04;
  const tile = roofMat;
  const trim = palette.roofTrim;
  const mats = [trim, trim, tile, trim, trim, trim];
  for (const side of [1, -1]) {
    const geo = new THREE.BoxGeometry(w + overhang * 2, 0.105, slopeLen);
    const mesh = new THREE.Mesh(geo, mats);
    mesh.position.set(0, roofBase + roofH / 2 - 0.02, side * (d / 4 + overhang / 2));
    mesh.rotation.x = side * slope;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  // Warm eaves fascia catches the light.
  addBox(group, w + overhang * 2 + 0.08, 0.10, 0.085, trim, 0, roofBase - 0.035, d / 2 + overhang - 0.04);
  addBox(group, w + overhang * 2 + 0.08, 0.10, 0.085, trim, 0, roofBase - 0.035, -d / 2 - overhang + 0.04);
  const ridge = new THREE.Mesh(
    new THREE.CylinderGeometry(0.075, 0.075, w + overhang * 2 + 0.1, 10),
    trim
  );
  ridge.rotation.z = Math.PI / 2;
  ridge.position.set(0, roofBase + roofH + 0.015, 0);
  ridge.castShadow = true;
  group.add(ridge);
  gableEnd(group, palette, w, d, roofBase, roofH, palette.plasterPale);
}

function hipFace(
  group: THREE.Group,
  a: THREE.Vector3,
  b: THREE.Vector3,
  c: THREE.Vector3,
  d: THREE.Vector3,
  mat: THREE.Material,
  uvScale = 3
) {
  const pos = new Float32Array([
    a.x, a.y, a.z,
    b.x, b.y, b.z,
    c.x, c.y, c.z,
    d.x, d.y, d.z,
  ]);
  const uv = new Float32Array([0, 0, uvScale, 0, uvScale, uvScale, 0, uvScale]);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
}

function buildHipRoof(
  group: THREE.Group,
  palette: Palette,
  w: number,
  d: number,
  roofBase: number,
  roofH: number,
  roofMat: THREE.Material,
  overhang = 0.32
) {
  const ew = w / 2 + overhang;
  const ed = d / 2 + overhang;
  const ridgeHalf = Math.max(0.25, w * 0.27);
  const yR = roofBase + roofH;
  const tile = roofMat;
  // Front and rear trapezoids.
  hipFace(
    group,
    new THREE.Vector3(-ew, roofBase, ed),
    new THREE.Vector3(ew, roofBase, ed),
    new THREE.Vector3(ridgeHalf, yR, 0),
    new THREE.Vector3(-ridgeHalf, yR, 0),
    tile,
    4
  );
  hipFace(
    group,
    new THREE.Vector3(ew, roofBase, -ed),
    new THREE.Vector3(-ew, roofBase, -ed),
    new THREE.Vector3(-ridgeHalf, yR, 0),
    new THREE.Vector3(ridgeHalf, yR, 0),
    tile,
    4
  );
  // Side triangles.
  hipFace(
    group,
    new THREE.Vector3(ew, roofBase, ed),
    new THREE.Vector3(ew, roofBase, -ed),
    new THREE.Vector3(ridgeHalf, yR, 0),
    new THREE.Vector3(ridgeHalf, yR, 0),
    tile,
    3
  );
  hipFace(
    group,
    new THREE.Vector3(-ew, roofBase, -ed),
    new THREE.Vector3(-ew, roofBase, ed),
    new THREE.Vector3(-ridgeHalf, yR, 0),
    new THREE.Vector3(-ridgeHalf, yR, 0),
    tile,
    3
  );
  // Eave boards.
  addBox(group, ew * 2 + 0.06, 0.1, 0.1, palette.roofTrim, 0, roofBase - 0.03, ed - 0.05);
  addBox(group, ew * 2 + 0.06, 0.1, 0.1, palette.roofTrim, 0, roofBase - 0.03, -ed + 0.05);
  addBox(group, 0.1, 0.1, ed * 2 + 0.06, palette.roofTrim, ew - 0.05, roofBase - 0.03, 0);
  addBox(group, 0.1, 0.1, ed * 2 + 0.06, palette.roofTrim, -ew + 0.05, roofBase - 0.03, 0);
  // Ridge and hip caps.
  const ridge = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, ridgeHalf * 2 + 0.08, 10), palette.roofTrim);
  ridge.rotation.z = Math.PI / 2;
  ridge.position.set(0, yR + 0.01, 0);
  ridge.castShadow = true;
  group.add(ridge);
  const hips: [THREE.Vector3, THREE.Vector3][] = [
    [new THREE.Vector3(ridgeHalf, yR, 0), new THREE.Vector3(ew, roofBase + 0.02, ed)],
    [new THREE.Vector3(ridgeHalf, yR, 0), new THREE.Vector3(ew, roofBase + 0.02, -ed)],
    [new THREE.Vector3(-ridgeHalf, yR, 0), new THREE.Vector3(-ew, roofBase + 0.02, ed)],
    [new THREE.Vector3(-ridgeHalf, yR, 0), new THREE.Vector3(-ew, roofBase + 0.02, -ed)],
  ];
  for (const [a, b] of hips) {
    group.add(cylinderBetween(a, b, 0.055, palette.roofTrim, 8));
  }
}

function buildBalcony(
  group: THREE.Group,
  palette: Palette,
  x: number,
  y: number,
  z: number,
  width: number,
  depth: number
) {
  addBox(group, width, 0.1, depth, palette.trimStone, x, y, z);
  const railMat = palette.metal;
  const frontZ = z + depth / 2 - 0.03;
  const topY = y + 0.5;
  addBox(group, width, 0.035, 0.035, railMat, x, topY, frontZ);
  for (const sx of [-1, 1]) {
    addBox(group, 0.035, 0.5, 0.035, railMat, x + sx * (width / 2 - 0.03), topY - 0.25, frontZ);
  }
  for (let i = -3; i <= 3; i++) {
    addBox(group, 0.018, 0.46, 0.018, railMat, x + (i * width) / 7.2, y + 0.26, frontZ);
  }
  for (const sx of [-1, 1]) {
    addBox(group, 0.018, 0.46, 0.018, railMat, x + sx * (width / 2 - 0.03), y + 0.26, z);
  }
  // Window box under the balcony rail.
  addBox(group, width * 0.66, 0.15, 0.16, palette.terracotta, x, y + 0.04, frontZ + 0.04);
  for (let i = 0; i < 5; i++) {
    const leaf = new THREE.Mesh(new THREE.IcosahedronGeometry(0.045, 0), i === 2 ? palette.flowerPale : palette.leafOlive);
    leaf.position.set(x + (i - 2) * (width * 0.14), y + 0.14, frontZ + 0.02);
    group.add(leaf);
  }
}

function addTerraceBalustrade(group: THREE.Group, palette: Palette, width: number, z: number, y: number) {
  const baseMat = palette.stoneWarm;
  const open = 1.0;
  const seg = (width - open) / 2;
  for (const side of [-1, 1]) {
    const x = side * (open / 2 + seg / 2);
    addBox(group, seg, 0.12, 0.22, baseMat, x, y - 0.1, z);
    addBox(group, seg, 0.08, 0.15, baseMat, x, y + 0.28, z);
    const count = Math.max(2, Math.floor(seg / 0.3));
    for (let i = 0; i < count; i++) {
      const px = x - seg / 2 + (i + 0.5) * (seg / count);
      const baluster = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.04, 0.32, 6), baseMat);
      baluster.position.set(px, y + 0.12, z);
      baluster.castShadow = true;
      group.add(baluster);
    }
  }
}

function addChimney(
  group: THREE.Group,
  palette: Palette,
  x: number,
  y: number,
  z: number,
  h: number,
  wallMat: THREE.Material
) {
  addBox(group, 0.4, h, 0.4, wallMat, x, y + h / 2, z);
  // A shallow string course and a weathered cap.
  addBox(group, 0.5, 0.09, 0.5, palette.stoneWarm, x, y + h - 0.06, z);
  addBox(group, 0.56, 0.07, 0.56, palette.trimStone, x, y + h + 0.035, z);
  addBox(group, 0.32, 0.08, 0.32, palette.stoneDark, x, y + h + 0.11, z);
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.085, 0.24, 8), palette.terracotta);
  pot.position.set(x, y + h + 0.25, z);
  pot.castShadow = true;
  group.add(pot);
}

function addStoop(group: THREE.Group, palette: Palette, x: number, y: number, z: number, width: number, steps = 2) {
  for (let i = 0; i < steps; i++) {
    addBox(
      group,
      width + 0.16,
      0.09,
      0.27,
      palette.trimStone,
      x,
      y - 0.12 - i * 0.1,
      z + 0.18 + i * 0.2
    );
  }
}

function buildMainVilla(palette: Palette) {
  const g = new THREE.Group();
  const x = 0.08;
  const z = -3.38;
  const w = 4.28;
  const d = 2.82;
  const floorY = 1.74;
  const groundH = 2.16;
  const upperH = 1.86;
  const roofH = 1.34;
  const top = floorY + groundH + upperH;

  g.position.set(x, 0, z);
  g.rotation.y = 0.025;

  // Deep foundation against the slope; the upper terrace projects seaward.
  addBox(g, w + 0.5, 1.35, d + 0.45, palette.stoneDark, 0, floorY - 0.675, 0);
  addBox(g, w + 1.1, 0.28, d + 1.42, palette.stoneWarm, 0, floorY - 0.14, 0.58);
  addBox(g, w + 1.2, 0.18, d + 1.55, palette.trimStone, 0, floorY + 0.03, 0.59);

  // Stone ground storey.
  const ground = new THREE.Mesh(
    new THREE.BoxGeometry(w, groundH, d),
    [
      palette.stone,
      palette.stone,
      palette.stone,
      palette.stone,
      palette.stone,
      palette.stone,
    ]
  );
  ground.position.set(0, floorY + groundH / 2, 0);
  ground.castShadow = true;
  ground.receiveShadow = true;
  g.add(ground);

  // Lime-plaster upper storey, slightly inset.
  const upper = new THREE.Mesh(
    new THREE.BoxGeometry(w + 0.1, upperH, d + 0.08),
    [palette.plasterPale, palette.plasterPale, palette.plasterPale, palette.plasterPale, palette.plasterPale, palette.plasterPale]
  );
  upper.position.set(0, floorY + groundH + upperH / 2, 0);
  upper.castShadow = true;
  upper.receiveShadow = true;
  g.add(upper);

  // String course and eaves cornice.
  addBox(g, w + 0.26, 0.12, d + 0.22, palette.trimStone, 0, floorY + groundH, 0);
  addBox(g, w + 0.3, 0.1, d + 0.26, palette.trimStone, 0, top - 0.02, 0);
  // Corner quoins give the big house its stone-cut weight.
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      addBox(g, 0.26, 0.21, d + 0.08, palette.trimStone, sx * (w / 2 - 0.02), floorY + 0.15 + i * 0.46, 0.01);
    }
  }

  // Central arched entrance and flanking windows.
  addDoor(g, palette, 0, floorY + 0.03, d / 2 + 0.04, 1.0, 2.1, palette.doorWood, shutterMaterials.olive, 0);
  addWindow(g, palette, -1.42, floorY + 1.3, d / 2 + 0.045, 0.72, 1.05, shutterMaterials.olive, 0, true);
  addWindow(g, palette, 1.42, floorY + 1.3, d / 2 + 0.045, 0.72, 1.05, shutterMaterials.olive, 0, true);
  addWindow(g, palette, w / 2 + 0.045, floorY + 1.35, 0.48, 0.64, 0.95, shutterMaterials.olive, Math.PI / 2);
  addWindow(g, palette, -w / 2 - 0.045, floorY + 1.35, -0.25, 0.64, 0.95, shutterMaterials.olive, -Math.PI / 2);

  // Upper floor: three windows with a central French door and balcony.
  addWindow(g, palette, -1.35, floorY + groundH + 0.96, d / 2 + 0.045, 0.7, 1.0, shutterMaterials.olive, 0, false);
  addWindow(g, palette, 1.35, floorY + groundH + 0.96, d / 2 + 0.045, 0.7, 1.0, shutterMaterials.olive, 0, false);
  addDoor(g, palette, 0, floorY + groundH + 0.04, d / 2 + 0.04, 0.84, 1.42, palette.doorWood, shutterMaterials.olive, 0);
  buildBalcony(g, palette, 0, floorY + groundH - 0.02, d / 2 + 0.34, 1.55, 0.66);
  addWindow(g, palette, w / 2 + 0.055, floorY + groundH + 0.97, 0.45, 0.65, 0.95, shutterMaterials.olive, Math.PI / 2);
  addWindow(g, palette, -w / 2 - 0.055, floorY + groundH + 0.97, -0.3, 0.65, 0.95, shutterMaterials.olive, -Math.PI / 2);

  // Rear service door, visible when orbiting to the hill side.
  addDoor(g, palette, 1.15, floorY + 0.03, -d / 2 - 0.04, 0.72, 1.7, palette.woodDark, shutterMaterials.olive, Math.PI);

  buildHipRoof(g, palette, w, d, top, roofH, palette.roof.terracotta, 0.38);
  addChimney(g, palette, -1.28, top + 0.28, -0.62, 1.1, palette.stone);
  addChimney(g, palette, 1.48, top + 0.12, 0.72, 0.82, palette.stone);

  // Front terrace and steps opening.
  addBox(g, w + 1.2, 0.22, 1.08, palette.trimStone, 0, floorY + 0.0, d / 2 + 0.72);
  addTerraceBalustrade(g, palette, w + 1.15, d / 2 + 1.2, floorY + 0.12);
  // A pair of lemon pots by the entrance.
  for (const sx of [-1, 1]) {
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.13, 0.34, 12), palette.terracotta);
    pot.position.set(sx * 0.95, floorY + 0.27, d / 2 + 0.55);
    pot.castShadow = true;
    g.add(pot);
    const shrub = new THREE.Mesh(new THREE.IcosahedronGeometry(0.26, 1), palette.leafOlive);
    shrub.position.set(sx * 0.95, floorY + 0.55, d / 2 + 0.55);
    shrub.scale.y = 1.1;
    shrub.castShadow = true;
    g.add(shrub);
  }

  // Sea-facing stone stair descending from the terrace.
  const stairCount = 6;
  const stairWidth = 1.1;
  const stairRun = 0.24;
  const stairDepth = 0.25;
  const stepRise = (floorY + 0.1 - 0.34) / stairCount;
  const stairStart = d / 2 + 1.28;
  for (let i = 0; i < stairCount; i++) {
    const sy = floorY + 0.1 - (i + 0.5) * stepRise;
    const sz = stairStart + i * stairRun;
    const stairMats = [
      palette.stoneWarm,
      palette.stoneWarm,
      palette.paving,
      palette.stoneWarm,
      palette.stoneDark,
      palette.stoneWarm,
    ];
    addBox(g, stairWidth, stepRise + 0.025, stairDepth, stairMats, 0.15, sy, sz);
    // A pale nosing makes each tread legible from every orbit angle.
    addBox(g, stairWidth + 0.04, 0.035, 0.055, palette.trimStone, 0.15, sy + stepRise / 2 + 0.01, sz + stairDepth / 2 + 0.012);
  }
  for (let i = 0; i < stairCount; i++) {
    const sy = floorY + 0.1 - (i + 0.5) * stepRise;
    const sz = stairStart + i * stairRun;
    for (const sx of [-1, 1]) {
      addBox(g, 0.12, stepRise + 0.2, stairDepth, palette.stoneWarm, 0.15 + sx * (stairWidth / 2 + 0.062), sy + 0.055, sz);
    }
  }
  const footZ = stairStart + (stairCount - 1) * stairRun + 0.38;
  addBox(g, stairWidth + 0.5, 0.58, 0.6, palette.stoneWarm, 0.15, 0.06, footZ);
  addBox(g, stairWidth + 0.62, 0.1, 0.72, palette.paving, 0.15, 0.36, footZ);

  g.userData.footprint = { w, d };
  return g;
}

interface HouseSpec {
  x: number;
  z: number;
  w: number;
  d: number;
  wallH: number;
  roof: 'gable' | 'hip' | 'flat';
  roofKey: string;
  rod: number;
  shutters: keyof typeof shutterMaterials;
  stoneBase?: number;
  balcony?: boolean;
  sideWindow?: boolean;
  roofUses?: 'roof' | 'terrace';
}

function buildSmallHouse(palette: Palette, spec: HouseSpec) {
  const g = new THREE.Group();
  const rot = spec.rod;
  const halfDiag = Math.hypot(spec.w, spec.d) / 2;
  let maxH = -Infinity;
  let minH = Infinity;
  for (const [dx, dz] of [
    [-halfDiag * 0.8, -halfDiag * 0.8],
    [halfDiag * 0.8, -halfDiag * 0.8],
    [-halfDiag * 0.8, halfDiag * 0.8],
    [halfDiag * 0.8, halfDiag * 0.8],
  ]) {
    const wx = spec.x + dx * Math.cos(rot) - dz * Math.sin(rot);
    const wz = spec.z + dx * Math.sin(rot) + dz * Math.cos(rot);
    const h = heightAt(wx, wz);
    maxH = Math.max(maxH, h);
    minH = Math.min(minH, h);
  }
  const floorY = Math.max(maxH + 0.14, minH + 0.42);
  const fh = floorY - minH + 0.45;
  g.position.set(spec.x, 0, spec.z);
  g.rotation.y = rot;

  // Stone foundation / lower terrace.
  addBox(g, spec.w + 0.42, fh, spec.d + 0.42, palette.stoneDark, 0, floorY - fh / 2, 0);
  addBox(g, spec.w + 0.5, 0.14, spec.d + 0.5, palette.trimStone, 0, floorY - 0.03, 0);

  const stoneH = spec.stoneBase ?? 0.82;
  const plasterH = Math.max(0.8, spec.wallH - stoneH);
  const wallMat =
    spec.wallH < 2.8 ? palette.plasterWarm : spec.x > 0 ? palette.plasterPale : palette.plaster;

  addBox(g, spec.w, stoneH, spec.d, palette.stone, 0, floorY + stoneH / 2, 0);
  const upper = addBox(g, spec.w + 0.04, plasterH, spec.d + 0.04, wallMat, 0, floorY + stoneH + plasterH / 2, 0);
  upper.receiveShadow = true;
  addBox(g, spec.w + 0.2, 0.09, spec.d + 0.2, palette.trimStone, 0, floorY + stoneH, 0);
  addBox(g, spec.w + 0.15, 0.08, spec.d + 0.15, palette.trimStone, 0, floorY + spec.wallH - 0.03, 0);

  const top = floorY + spec.wallH;

  // Doors and windows on the seaward face. Each door keeps a clear approach.
  const doorX = spec.w > 2.1 ? -spec.w * 0.24 : spec.w * 0.14;
  addDoor(
    g,
    palette,
    doorX,
    floorY + 0.03,
    spec.d / 2 + 0.045,
    spec.w > 2.2 ? 0.8 : 0.7,
    Math.min(1.82, spec.wallH - 0.45),
    palette.doorWood,
    shutterMaterials[spec.shutters],
    0
  );
  addStoop(g, palette, doorX, floorY, spec.d / 2, spec.w > 2.1 ? 1.1 : 0.9, 2);

  const winY = floorY + Math.min(stoneH + 0.8, spec.wallH - 0.55);
  if (spec.w > 2.2) {
    addWindow(
      g,
      palette,
      spec.w * 0.29,
      winY,
      spec.d / 2 + 0.045,
      0.58,
      0.84,
      shutterMaterials[spec.shutters],
      0,
      true
    );
    addWindow(
      g,
      palette,
      -spec.w * 0.06,
      floorY + spec.wallH - 0.66,
      spec.d / 2 + 0.058,
      0.54,
      0.76,
      shutterMaterials[spec.shutters],
      0,
      false
    );
  } else {
    addWindow(
      g,
      palette,
      -spec.w * 0.27,
      winY,
      spec.d / 2 + 0.045,
      0.5,
      0.75,
      shutterMaterials[spec.shutters],
      0,
      true
    );
  }
  if (spec.sideWindow) {
    addWindow(
      g,
      palette,
      -spec.w / 2 - 0.045,
      floorY + Math.min(1.55, spec.wallH - 0.5),
      0.15,
      0.48,
      0.7,
      shutterMaterials[spec.shutters],
      -Math.PI / 2
    );
    addWindow(
      g,
      palette,
      spec.w / 2 + 0.045,
      floorY + Math.min(1.55, spec.wallH - 0.5),
      -0.15,
      0.48,
      0.7,
      shutterMaterials[spec.shutters],
      Math.PI / 2
    );
  }
  if (spec.balcony) {
    const balconyY = floorY + spec.wallH - 1.7;
    buildBalcony(g, palette, spec.w * 0.18, balconyY, spec.d / 2 + 0.25, 1.05, 0.52);
    addDoor(
      g,
      palette,
      spec.w * 0.18,
      balconyY + 0.06,
      spec.d / 2 + 0.05,
      0.66,
      1.34,
      palette.doorWood,
      shutterMaterials[spec.shutters],
      0
    );
  }

  // Back and side windows keep the houses readable from the hill side.
  addWindow(
    g,
    palette,
    -doorX * 0.7,
    floorY + Math.min(1.6, spec.wallH - 0.55),
    -spec.d / 2 - 0.045,
    0.48,
    0.7,
    shutterMaterials[spec.shutters],
    Math.PI
  );

  const roofMat = palette.roof[spec.roofKey] ?? palette.roof.terracotta;
  if (spec.roof === 'gable') {
    buildGableRoof(g, palette, spec.w, spec.d, top, Math.min(1.06, 0.42 + spec.w * 0.2), roofMat, 0.31);
    addChimney(g, palette, spec.w * 0.28, top + 0.1, -spec.d * 0.18, 0.78, palette.stone);
  } else if (spec.roof === 'hip') {
    buildHipRoof(g, palette, spec.w, spec.d, top, Math.min(0.92, 0.36 + spec.w * 0.18), roofMat, 0.3);
    addChimney(g, palette, -spec.w * 0.2, top + 0.18, -0.3, 0.72, palette.stone);
  } else {
    // Flat roof with a low parapet and an open-air laundry/pergola corner.
    addBox(g, spec.w + 0.22, 0.12, spec.d + 0.22, palette.plaster, 0, top + 0.03, 0);
    const pem = palette.stoneWarm;
    const ph = 0.32;
    for (const sx of [-1, 1]) {
      addBox(g, 0.14, ph, spec.d + 0.24, pem, sx * (spec.w / 2 + 0.04), top + ph / 2, 0);
    }
    for (const sz of [-1, 1]) {
      addBox(g, spec.w + 0.24, ph, 0.14, pem, 0, top + ph / 2, sz * (spec.d / 2 + 0.04));
    }
    // Tiny pergola over the seaward half.
    for (const sx of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.055, 0.8, 7), palette.woodDark);
      post.position.set(sx * spec.w * 0.27, top + 0.46, spec.d * 0.31);
      post.castShadow = true;
      g.add(post);
    }
    for (let i = 0; i < 6; i++) {
      addBox(g, spec.w * 0.68, 0.04, 0.055, palette.woodLight, 0, top + 0.85, spec.d * 0.13 + i * 0.09 - 0.23);
    }
    addBox(g, spec.w * 0.66, 0.05, 0.065, palette.woodDark, 0, top + 0.88, spec.d * 0.18);
  }

  return { group: g, floorY, top };
}

function addBougainvillea(group: THREE.Group, palette: Palette, x: number, y: number, z: number, scale = 1) {
  const rng = mulberry32(7071 + Math.floor(x * 11));
  for (let i = 0; i < 22; i++) {
    const leaf = new THREE.Mesh(
      new THREE.IcosahedronGeometry((0.07 + rng() * 0.08) * scale, 0),
      rng() > 0.52 ? palette.leafDark : palette.leafOlive
    );
    leaf.position.set(
      x + (rng() - 0.5) * 0.65 * scale,
      y + rng() * 1.3 * scale,
      z + (rng() - 0.5) * 0.25 * scale
    );
    leaf.castShadow = true;
    group.add(leaf);
    if (rng() > 0.45) {
      const f = new THREE.Mesh(
        new THREE.IcosahedronGeometry((0.035 + rng() * 0.03) * scale, 0),
        rng() > 0.5 ? palette.flower : palette.flowerPale
      );
      f.position.copy(leaf.position).add(new THREE.Vector3((rng() - 0.5) * 0.2, 0.08 * scale, 0.13));
      group.add(f);
    }
  }
}

export function buildVillage(palette: Palette) {
  const group = new THREE.Group();
  group.name = 'village';

  const main = buildMainVilla(palette);
  group.add(main);
  addBougainvillea(main, palette, -2.06, 2.55, 1.16, 1.02);
  addBougainvillea(main, palette, 2.02, 2.25, 0.72, 0.68);

  const houses: HouseSpec[] = [
    { x: -4.58, z: -2.55, w: 2.55, d: 2.02, wallH: 3.55, roof: 'gable', roofKey: 'rust', rod: 0.14, shutters: 'olive', sideWindow: true },
    { x: -6.08, z: -0.25, w: 2.02, d: 1.82, wallH: 2.55, roof: 'gable', roofKey: 'apricot', rod: -0.38, shutters: 'teal', balcony: false, sideWindow: true },
    { x: 4.38, z: -2.78, w: 2.38, d: 2.0, wallH: 3.3, roof: 'gable', roofKey: 'clay', rod: -0.14, shutters: 'brown', balcony: true, sideWindow: true },
    { x: 5.42, z: -0.36, w: 1.86, d: 1.68, wallH: 1.96, roof: 'flat', roofKey: 'terracotta', rod: 0.32, shutters: 'greyblue', sideWindow: false },
    { x: 2.86, z: -0.18, w: 1.64, d: 1.42, wallH: 2.18, roof: 'gable', roofKey: 'rose', rod: 0.06, shutters: 'faded', sideWindow: false },
  ];

  for (const spec of houses) {
    const built = buildSmallHouse(palette, spec);
    group.add(built.group);
  }

  // A tiny terrace pergola, a bench and a stack of roof tiles make the upper
  // lane feel inhabited without placing a single figure.
  const seat = new THREE.Group();
  seat.position.set(-3.2, 0, -1.36);
  seat.rotation.y = 0.14;
  const benchY = heightAt(-3.2, -1.36) + 0.28;
  for (const sx of [-1, 1]) {
    addBox(seat, 0.09, 0.28, 0.26, palette.stoneWarm, sx * 0.38, benchY - 0.1, 0);
  }
  addBox(seat, 1.0, 0.11, 0.34, palette.woodLight, 0, benchY + 0.08, 0);
  addBox(seat, 1.0, 0.33, 0.09, palette.woodLight, 0, benchY + 0.26, -0.16);
  group.add(seat);

  // A low garden wall near the left house.
  const wall = new THREE.Group();
  const wx = -3.88;
  const wz = -0.65;
  wall.position.set(wx, 0, wz);
  wall.rotation.y = 0.22;
  const wallBase = heightAt(wx, wz);
  for (let i = 0; i < 5; i++) {
    const h = heightAt(wx - 0.55 + i * 0.27, wz + 0.1) + 0.13;
    addBox(wall, 0.28, 0.52, 0.24, palette.stoneWarm, -0.55 + i * 0.27, h + 0.05, 0);
  }
  addBox(wall, 1.65, 0.12, 0.3, palette.trimStone, 0, wallBase + 0.42, 0);
  group.add(wall);

  return group;
}
