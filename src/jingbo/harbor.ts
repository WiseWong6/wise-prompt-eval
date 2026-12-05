import * as THREE from 'three';
import type { Palette } from './materials';
import { cylinderBetween, meshBox, mulberry32, valueNoise } from './utils';

type Vec3 = [number, number, number];

function post(
  group: THREE.Group,
  palette: Palette,
  x: number,
  z: number,
  bottom: number,
  top: number,
  r = 0.075
) {
  const h = top - bottom;
  const p = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.14, h, 9), palette.woodDark);
  p.position.set(x, bottom + h / 2, z);
  p.castShadow = true;
  p.receiveShadow = true;
  group.add(p);
  // Waterline stain and a rope lashing.
  const stain = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.02, r * 1.02, 0.22, 9), palette.tealPaint);
  stain.position.set(x, 0.02, z);
  group.add(stain);
  for (let i = 0; i < 3; i++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r * 1.05, 0.015, 4, 10), palette.rope);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(x, top - 0.1 - i * 0.05, z);
    group.add(ring);
  }
}

function barrel(group: THREE.Group, palette: Palette, x: number, y: number, z: number, scale = 1) {
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= 8; i++) {
    const t = i / 8;
    const yy = -0.3 + t * 0.6;
    const r = 0.19 * (0.82 + Math.sin(t * Math.PI) * 0.22);
    pts.push(new THREE.Vector2(r * scale, yy * scale));
  }
  const geo = new THREE.LatheGeometry(pts, 12);
  const b = new THREE.Mesh(geo, palette.woodDark);
  b.position.set(x, y + 0.3 * scale, z);
  b.castShadow = true;
  b.receiveShadow = true;
  group.add(b);
  for (const oy of [-0.22, 0, 0.22]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.195 * scale, 0.015, 5, 14), palette.metal);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(x, y + 0.3 * scale + oy * scale, z);
    group.add(ring);
  }
}

function crate(group: THREE.Group, palette: Palette, x: number, y: number, z: number, s = 0.5, rot = 0) {
  const g = new THREE.Group();
  g.position.set(x, y + s / 2, z);
  g.rotation.y = rot;
  group.add(g);
  const box = new THREE.Mesh(new THREE.BoxGeometry(s, s * 0.8, s * 0.72), palette.woodLight);
  box.castShadow = true;
  box.receiveShadow = true;
  g.add(box);
  for (const sx of [-1, 1]) {
    const brace = new THREE.Mesh(new THREE.BoxGeometry(0.04, s * 0.82, 0.03), palette.woodDark);
    brace.position.set(sx * (s / 2 - 0.03), 0, s * 0.365);
    brace.rotation.z = sx * 0.68;
    g.add(brace);
  }
  for (const sx of [-1, 1]) {
    for (const oy of [-1, 1]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.055, s * 0.74), palette.woodDark);
      rail.position.set(sx * (s / 2 - 0.03), oy * (s * 0.4 - 0.04), 0);
      g.add(rail);
    }
  }
  return g;
}

function fishTrap(group: THREE.Group, palette: Palette, x: number, y: number, z: number, s = 0.38) {
  const g = new THREE.Group();
  g.position.set(x, y + s * 0.42, z);
  g.rotation.z = Math.PI / 2;
  g.rotation.y = 0.4;
  group.add(g);
  const mat = new THREE.MeshStandardMaterial({ color: '#a68e65', roughness: 1 });
  for (const r of [0.0, 0.22]) {
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(s * 0.75, 0.022, 5, 14), mat);
    hoop.position.y = r * s * 2 - s * 0.22;
    hoop.rotation.x = Math.PI / 2;
    g.add(hoop);
  }
  const body = new THREE.Mesh(new THREE.CylinderGeometry(s * 0.7, s * 0.58, s * 1.15, 10, 1, true), mat);
  body.material.side = THREE.DoubleSide;
  g.add(body);
  for (let i = 0; i < 6; i++) {
    const rib = new THREE.Mesh(new THREE.TorusGeometry(s * 0.68, 0.011, 4, 12), palette.woodDark);
    rib.rotation.x = Math.PI / 2;
    rib.position.y = -s * 0.4 + (i / 5) * s * 0.8;
    g.add(rib);
  }
  const float = new THREE.Mesh(new THREE.SphereGeometry(s * 0.12, 7, 5), palette.terracotta);
  float.position.set(0, s * 0.6, 0);
  g.add(float);
}

function ropeCoil(group: THREE.Group, palette: Palette, x: number, y: number, z: number, s = 0.23) {
  for (let i = 0; i < 4; i++) {
    const r = s * (0.8 - i * 0.055);
    const torus = new THREE.Mesh(new THREE.TorusGeometry(r, 0.025, 5, 18), palette.rope);
    torus.rotation.x = Math.PI / 2;
    torus.rotation.z = i * 0.12;
    torus.position.set(x, y + 0.028 + i * 0.022, z);
    torus.castShadow = true;
    group.add(torus);
  }
}

function hullGeometry(length: number, width: number, depth: number) {
  const sections: { z: number; w: number; d: number }[] = [
    { z: -length * 0.5, w: width * 0.36, d: depth * 0.61 },
    { z: -length * 0.34, w: width * 0.46, d: depth * 0.83 },
    { z: -length * 0.08, w: width * 0.5, d: depth },
    { z: length * 0.18, w: width * 0.44, d: depth * 0.86 },
    { z: length * 0.37, w: width * 0.28, d: depth * 0.56 },
    { z: length * 0.5, w: width * 0.025, d: depth * 0.1 },
  ];
  const ringAngles = [0, 0.26, 0.55, 0.78, 1];
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const ringLen = 9;
  for (let s = 0; s < sections.length; s++) {
    const sec = sections[s];
    const yGun = 0.18 * depth;
    for (let i = 0; i < ringLen; i++) {
      const t = i / (ringLen - 1);
      // 0 -> port gunwale, 0.5 -> keel, 1 -> starboard gunwale
      const side = t < 0.5 ? -1 : 1;
      const u = t < 0.5 ? 1 - t * 2 : (t - 0.5) * 2;
      const shapeT = t < 0.5 ? 1 - u : u;
      const yy = yGun - Math.pow(shapeT, 1.35) * (depth + yGun);
      const xx = side * sec.w * Math.cos(Math.min(1, shapeT) * Math.PI * 0.5);
      positions.push(xx, yy, sec.z);
      const topness = Math.min(1, Math.max(0, (yy + depth * 0.53) / (depth * 0.38)));
      const white = new THREE.Color('#b7b5a3').lerp(new THREE.Color('#f0e8d5'), topness);
      if (yy < -depth * 0.52) white.lerp(new THREE.Color('#a84f40'), 0.74);
      colors.push(white.r, white.g, white.b);
    }
  }
  for (let s = 0; s < sections.length - 1; s++) {
    for (let i = 0; i < ringLen - 1; i++) {
      const a = s * ringLen + i;
      const b = (s + 1) * ringLen + i;
      const c = (s + 1) * ringLen + i + 1;
      const d = s * ringLen + i + 1;
      indices.push(a, b, c, a, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function deckGeometry(length: number, width: number, y: number) {
  const zs = [-length * 0.48, -length * 0.25, 0, length * 0.22, length * 0.42, length * 0.49];
  const ws = [width * 0.3, width * 0.44, width * 0.47, width * 0.4, width * 0.25, width * 0.02];
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i < zs.length; i++) {
    pos.push(-ws[i], y, zs[i], ws[i], y, zs[i]);
  }
  for (let i = 0; i < zs.length - 1; i++) {
    const a = i * 2;
    idx.push(a, a + 3, a + 2, a, a + 2, a + 1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

function buildBoat(
  palette: Palette,
  opts: { length: number; width: number; depth: number; cabin?: boolean; mast?: boolean }
) {
  const g = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.58, metalness: 0.02, side: THREE.DoubleSide });
  const hull = new THREE.Mesh(hullGeometry(opts.length, opts.width, opts.depth), hullMat);
  hull.castShadow = true;
  hull.receiveShadow = true;
  g.add(hull);

  const deckMat = palette.woodLight.clone();
  deckMat.side = THREE.DoubleSide;
  const deck = new THREE.Mesh(deckGeometry(opts.length, opts.width * 0.78, -opts.depth * 0.16), deckMat);
  deck.receiveShadow = true;
  g.add(deck);

  // Inner bulwark / top rail silhouette.
  for (const side of [-1, 1]) {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 10; i++) {
      const t = i / 10;
      const z = -opts.length * 0.5 + t * opts.length;
      const w = opts.width * (0.36 + 0.18 * Math.sin(t * Math.PI));
      pts.push(new THREE.Vector3(side * w, opts.depth * 0.16, z));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.028, 5, false), palette.tealPaint);
    tube.castShadow = true;
    g.add(tube);
  }

  if (opts.cabin) {
    const cw = opts.width * 0.64;
    const cd = opts.length * 0.23;
    const ch = opts.depth * 0.94;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(cw, ch, cd), palette.hullWhite);
    cabin.position.set(0, opts.depth * 0.08 + ch / 2, -opts.length * 0.14);
    cabin.castShadow = true;
    cabin.receiveShadow = true;
    g.add(cabin);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(cw + 0.12, 0.07, cd + 0.16), palette.tealPaint);
    roof.position.set(0, opts.depth * 0.08 + ch + 0.05, -opts.length * 0.14);
    roof.castShadow = true;
    g.add(roof);
    // Warm timber door and dark little windows.
    g.add(meshBox(0.3, 0.36, 0.035, palette.doorWood, 0, opts.depth * 0.08 + 0.22, -opts.length * 0.14 + cd / 2 + 0.02));
    for (const sx of [-1, 1]) {
      const win = meshBox(0.2, 0.17, 0.03, palette.windowGlass, sx * cw * 0.32, opts.depth * 0.08 + ch * 0.68, -opts.length * 0.14 + cd / 2 + 0.02);
      g.add(win);
    }
  }

  if (opts.mast) {
    const mastH = opts.length * 0.64;
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.045, mastH, 8), palette.woodLight);
    mast.position.set(0, opts.depth * 0.1 + mastH / 2, opts.length * 0.07);
    mast.castShadow = true;
    g.add(mast);
    const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, opts.length * 0.42, 7), palette.woodLight);
    boom.rotation.x = Math.PI / 2;
    boom.position.set(0, opts.depth * 0.1 + mastH * 0.54, opts.length * 0.07 + opts.length * 0.2);
    boom.castShadow = true;
    g.add(boom);
    const furled = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.065, opts.length * 0.34, 8), palette.canvas);
    furled.rotation.x = Math.PI / 2;
    furled.position.set(0, opts.depth * 0.1 + mastH * 0.58, opts.length * 0.07 + opts.length * 0.2);
    furled.castShadow = true;
    g.add(furled);
    // Simple rigging, two fine dark lines.
    const rigMat = new THREE.LineBasicMaterial({ color: '#504436', transparent: true, opacity: 0.7 });
    const top = new THREE.Vector3(0, opts.depth * 0.1 + mastH, opts.length * 0.07);
    for (const zEnd of [-opts.length * 0.44, opts.length * 0.47]) {
      const geo = new THREE.BufferGeometry().setFromPoints([top, new THREE.Vector3(0, opts.depth * 0.17, zEnd)]);
      g.add(new THREE.Line(geo, rigMat));
    }
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.17), palette.hullRed);
    flag.position.set(0.13, opts.depth * 0.1 + mastH * 0.92, opts.length * 0.07);
    g.add(flag);
  }

  // Two thwarts, and oars laid along the gunwales when the boat is in use.
  for (const tz of [-0.4, 0.38]) {
    g.add(
      meshBox(opts.width * 0.67, 0.055, 0.18, palette.woodDark, 0, opts.depth * 0.015, opts.length * tz)
    );
  }
  for (const side of [-1, 1]) {
    const a = new THREE.Vector3(side * opts.width * 0.31, opts.depth * 0.17, -opts.length * 0.28);
    const b = new THREE.Vector3(side * opts.width * 0.34, opts.depth * 0.15, opts.length * 0.37);
    g.add(cylinderBetween(a, b, 0.017, palette.woodLight, 5));
  }

  // Stern bench and a couple of clay floats.
  if (opts.cabin) {
    g.add(meshBox(opts.width * 0.66, 0.06, 0.18, palette.woodDark, 0, opts.depth * 0.02, -opts.length * 0.38));
    for (let i = 0; i < 3; i++) {
      const f = new THREE.Mesh(new THREE.SphereGeometry(0.09, 7, 5), i % 2 ? palette.terracotta : palette.canvas);
      f.position.set(opts.width * (0.2 + i * 0.1), opts.depth * 0.0, -opts.length * 0.3 + i * 0.13);
      g.add(f);
    }
  }
  g.userData.opts = opts;
  return g;
}

export function buildHarbor(palette: Palette) {
  const root = new THREE.Group();
  root.name = 'harbor';
  const dock = new THREE.Group();
  dock.position.set(1.7, 0.24, 0.02);
  dock.rotation.y = -0.075;
  root.add(dock);

  const len = 4.55;
  const width = 1.16;
  const deckY = 0;
  const rng = mulberry32(1924);

  // Stone landing on the shore, a shallow step down to timber.
  const land = new THREE.Group();
  land.position.set(0, 0, -0.28);
  for (let i = 0; i < 3; i++) {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.12, 0.38), palette.stoneWarm);
    slab.position.set(0, -0.05 - i * 0.06, i * 0.26);
    slab.rotation.y = (i - 1) * 0.015;
    slab.castShadow = true;
    slab.receiveShadow = true;
    land.add(slab);
  }
  dock.add(land);

  // Main jetty: irregular planks laid across two long beams.
  for (const sx of [-1, 1]) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.16, len), palette.woodDark);
    beam.position.set(sx * width * 0.37, deckY - 0.1, len / 2);
    beam.castShadow = true;
    beam.receiveShadow = true;
    dock.add(beam);
  }
  const plankCount = 21;
  for (let i = 0; i < plankCount; i++) {
    const z = 0.12 + (i / (plankCount - 1)) * (len - 0.12);
    const plank = new THREE.Mesh(
      new THREE.BoxGeometry(width + (rng() - 0.5) * 0.06, 0.075, 0.185),
      palette.wood
    );
    plank.position.set((rng() - 0.5) * 0.025, deckY + (rng() - 0.5) * 0.018, z);
    plank.rotation.y = (rng() - 0.5) * 0.014;
    plank.castShadow = true;
    plank.receiveShadow = true;
    dock.add(plank);
  }
  // L-head extending to port.
  const headZ = len + 0.45;
  const headLen = 3.1;
  const headCenterX = -0.72;
  for (const sz of [-1, 1]) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(headLen, 0.16, 0.12), palette.woodDark);
    beam.position.set(headCenterX, deckY - 0.1, headZ + sz * width * 0.35);
    beam.castShadow = true;
    dock.add(beam);
  }
  for (let i = 0; i < 14; i++) {
    const x = headCenterX - headLen / 2 + 0.12 + (i / 13) * (headLen - 0.24);
    const plank = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.075, width + 0.34), palette.wood);
    plank.position.set(x, deckY + (rng() - 0.5) * 0.018, headZ);
    plank.rotation.y = (rng() - 0.5) * 0.012;
    plank.castShadow = true;
    plank.receiveShadow = true;
    dock.add(plank);
  }
  // Corner head deck edge trim.
  const edge = new THREE.Mesh(new THREE.BoxGeometry(headLen + 0.08, 0.09, 0.08), palette.woodDark);
  edge.position.set(headCenterX, deckY + 0.03, headZ + width / 2 + 0.17);
  dock.add(edge);

  // Posts bite into the water and carry rope rings.
  const postPositions: [number, number][] = [];
  for (let i = 0; i < 5; i++) {
    const z = 0.25 + i * 1.0;
    for (const sx of [-1, 1]) {
      const px = sx * (width / 2 - 0.06);
      postPositions.push([px, z]);
      post(dock, palette, px, z, -0.62, deckY + 0.5, 0.075);
    }
  }
  for (const x of [-1.8, 0.55]) {
    postPositions.push([x, headZ + 0.3]);
    post(dock, palette, x, headZ + 0.3, -0.62, deckY + 0.5, 0.08);
  }

  // Props placed at the edges, never in the centre aisle.
  crate(dock, palette, -0.39, deckY + 0.055, 0.78, 0.48, 0.18);
  crate(dock, palette, -0.42, deckY + 0.055, 1.12, 0.4, -0.24);
  barrel(dock, palette, 0.36, deckY + 0.06, 1.65, 0.82);
  ropeCoil(dock, palette, -0.34, deckY + 0.07, 2.23, 0.21);
  fishTrap(dock, palette, -0.36, deckY + 0.09, 3.15, 0.29);
  fishTrap(dock, palette, 0.37, deckY + 0.08, 3.9, 0.25);
  crate(dock, palette, -1.55, deckY + 0.055, headZ - 0.12, 0.46, 0.35);
  barrel(dock, palette, -2.0, deckY + 0.06, headZ + 0.3, 0.78);
  ropeCoil(dock, palette, 0.35, deckY + 0.07, 4.25, 0.2);

  // Fishing boat and a small tender.
  const boat = buildBoat(palette, { length: 3.38, width: 1.02, depth: 0.46, cabin: true, mast: true });
  boat.position.set(3.9, 0.1, 3.08);
  boat.rotation.y = -0.16;
  boat.rotation.z = 0.012;
  root.add(boat);

  for (const fz of [-0.38, 0.42]) {
    const fender = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.045, 7, 12), palette.rope);
    fender.position.set(-0.48, 0.02, fz);
    fender.rotation.y = Math.PI / 2;
    fender.scale.y = 1.25;
    boat.add(fender);
  }

  // A small fish box and a folded net on the fishing boat's deck.
  const fishBox = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.24, 0.32), palette.woodLight);
  fishBox.position.set(0.22, 0.045, 0.2);
  fishBox.rotation.y = 0.14;
  fishBox.castShadow = true;
  boat.add(fishBox);
  const fishMat = new THREE.MeshStandardMaterial({ color: '#91a49c', roughness: 0.45, metalness: 0.16 });
  for (let i = 0; i < 3; i++) {
    const fish = new THREE.Mesh(new THREE.SphereGeometry(0.07, 7, 5), fishMat);
    fish.scale.set(1.7, 0.58, 0.65);
    fish.position.set(-0.08 + i * 0.16, 0.055, 0.1);
    fish.rotation.y = 0.5 + i * 0.3;
    boat.add(fish);
  }
  const net = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.06, 6, 14), palette.rope);
  net.rotation.x = Math.PI / 2;
  net.scale.set(1.0, 0.8, 0.38);
  net.position.set(-0.18, -0.01, 0.9);
  boat.add(net);

  const tender = buildBoat(palette, { length: 1.72, width: 0.62, depth: 0.26 });
  tender.position.set(-2.62, 0.07, 4.64);
  tender.rotation.y = 0.38;
  root.add(tender);
  const oarA = cylinderBetween(
    new THREE.Vector3(-1.75, 0.24, 4.4),
    new THREE.Vector3(-3.15, 0.22, 4.95),
    0.018,
    palette.woodLight,
    5
  );
  root.add(oarA);

  // Dock lines from hull to bollards.
  const ropeMat = palette.rope;
  const line = new THREE.CatmullRomCurve3([
    new THREE.Vector3(3.66, 0.22, 4.72),
    new THREE.Vector3(3.12, 0.32, 4.62),
    new THREE.Vector3(2.48, 0.3, 4.48),
    new THREE.Vector3(1.86, 0.36, 4.55),
  ]);
  const rope = new THREE.Mesh(new THREE.TubeGeometry(line, 20, 0.022, 5, false), ropeMat);
  rope.castShadow = true;
  root.add(rope);
  const sternLine = new THREE.CatmullRomCurve3([
    new THREE.Vector3(4.16, 0.22, 1.48),
    new THREE.Vector3(3.36, 0.3, 1.78),
    new THREE.Vector3(2.58, 0.32, 1.58),
    new THREE.Vector3(2.12, 0.36, 1.46),
  ]);
  root.add(new THREE.Mesh(new THREE.TubeGeometry(sternLine, 16, 0.019, 5, false), ropeMat));

  // Mooring buoys floating beside the tender.
  for (const [x, z, c] of [
    [-1.42, 4.9, palette.terracotta],
    [-1.72, 5.15, palette.canvas],
    [4.55, 4.9, palette.terracotta],
  ] as [number, number, THREE.Material][]) {
    const buoy = new THREE.Mesh(new THREE.SphereGeometry(0.13, 9, 7), c);
    buoy.position.set(x, 0.06, z);
    buoy.scale.y = 0.78;
    buoy.castShadow = true;
    root.add(buoy);
  }

  // Foam collars at every post and around the hulls.
  const foam: [number, number, number][] = [];
  for (const [x, z] of postPositions) {
    const world = new THREE.Vector3(x, 0, z).applyAxisAngle(new THREE.Vector3(0, 1, 0), -0.075).add(new THREE.Vector3(1.7, 0, 0.02));
    foam.push([world.x, world.z, 0.28]);
  }
  for (const [x, z, s] of [
    [2.45, 3.55, 0.5],
    [3.15, 4.0, 0.38],
    [4.4, 3.3, 0.46],
    [-2.95, 4.65, 0.3],
    [-2.3, 4.78, 0.25],
    [4.82, 4.6, 0.24],
  ]) {
    foam.push([x + (rng() - 0.5) * 0.18, z + (rng() - 0.5) * 0.18, s]);
  }

  root.userData.boats = [
    { object: boat, baseY: 0.11, phase: 0.4 },
    { object: tender, baseY: 0.07, phase: 2.2 },
  ];
  root.userData.foam = foam;
  root.userData.dock = dock;
  return root;
}

export function updateHarbor(group: THREE.Group, time: number) {
  const boats = group.userData.boats as { object: THREE.Object3D; baseY: number; phase: number }[];
  if (!boats) return;
  for (const b of boats) {
    b.object.position.y = b.baseY + Math.sin(time * 0.62 + b.phase) * 0.012;
    b.object.rotation.z = Math.sin(time * 0.45 + b.phase) * 0.006;
  }
}
