import * as THREE from 'three';
import { BLOCK, SHIP, clamp, mulberry32, smoothstep } from './constants.js';
import { makeHullTexture } from './textures.js';
import { addBox, addCylinder, makeBeamBetween, makeTube } from './utils3d.js';
import { buildShipContainers } from './containers.js';

const SHIP_X = SHIP.x;
const SHIP_Z = SHIP.z;

const STATIONS = [
  { x: -3.5, beam: 0.92, deck: 0.49, keel: -0.39 },
  { x: -3.34, beam: 0.99, deck: 0.49, keel: -0.45 },
  { x: -3.08, beam: 1.035, deck: 0.50, keel: -0.51 },
  { x: -2.6, beam: 1.07, deck: 0.51, keel: -0.55 },
  { x: -1.8, beam: 1.09, deck: 0.52, keel: -0.57 },
  { x: -0.8, beam: 1.09, deck: 0.53, keel: -0.575 },
  { x: 0.4, beam: 1.07, deck: 0.54, keel: -0.575 },
  { x: 1.5, beam: 1.02, deck: 0.555, keel: -0.56 },
  { x: 2.35, beam: 0.90, deck: 0.58, keel: -0.50 },
  { x: 2.9, beam: 0.74, deck: 0.61, keel: -0.42 },
  { x: 3.25, beam: 0.55, deck: 0.64, keel: -0.30 },
  { x: 3.48, beam: 0.34, deck: 0.67, keel: -0.16 },
  { x: 3.6, beam: 0.16, deck: 0.70, keel: -0.02 },
  { x: 3.66, beam: 0.015, deck: 0.71, keel: 0.03 },
];

// Beam and height factors around the U-shaped hull section, from the port
// deck edge down to the keel and back up to starboard.
const SECTION = [
  { fy: 1.0, fz: 1.0 },
  { fy: 0.86, fz: 1.0 },
  { fy: 0.62, fz: 0.985 },
  { fy: 0.42, fz: 0.93 },
  { fy: 0.25, fz: 0.79 },
  { fy: 0.10, fz: 0.48 },
  { fy: 0.025, fz: 0.18 },
  { fy: 0.0, fz: 0.0 },
];

function hullSection(station) {
  const height = station.deck - station.keel;
  const port = SECTION.map(({ fy, fz }) => ({
    x: station.x,
    y: station.keel + height * fy,
    z: -station.beam * fz,
  }));
  const starboard = SECTION.slice(0, -1).reverse().map(({ fy, fz }) => ({
    x: station.x,
    y: station.keel + height * fy,
    z: station.beam * fz,
  }));
  return [...port, ...starboard];
}

function makeHullGeometry() {
  const sections = STATIONS.map(hullSection);
  const ringLen = sections[0].length;
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i < sections.length; i++) {
    const section = sections[i];
    for (let j = 0; j < ringLen; j++) {
      const p = section[j];
      positions.push(p.x, p.y, p.z);
      uvs.push((p.x + 3.5) / 7.16, clamp((p.y + 0.62) / 1.22, 0, 1));
    }
  }
  for (let i = 0; i < sections.length - 1; i++) {
    for (let j = 0; j < ringLen - 1; j++) {
      const a = i * ringLen + j;
      const b = (i + 1) * ringLen + j;
      const c = (i + 1) * ringLen + j + 1;
      const d = i * ringLen + j + 1;
      indices.push(a, b, d, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function makeCapGeometry(section, reverse = false) {
  const ring = [...section];
  // Close the U over the deck line, then triangulate with a centre point.
  const center = new THREE.Vector3();
  ring.forEach((p) => center.add(new THREE.Vector3(p.x, p.y, p.z)));
  center.divideScalar(ring.length);
  center.y += 0.06;
  const verts = [...ring, { x: center.x, y: center.y, z: center.z }];
  const pos = [];
  const uv = [];
  for (const p of verts) {
    pos.push(p.x, p.y, p.z);
    uv.push(0.5, 0.5);
  }
  const idx = [];
  for (let i = 0; i < ring.length - 1; i++) {
    if (reverse) idx.push(i, ring.length, i + 1);
    else idx.push(i, i + 1, ring.length);
  }
  // Complete the boundary from starboard deck back to port deck.
  if (reverse) idx.push(ring.length - 1, ring.length, 0);
  else idx.push(ring.length - 1, 0, ring.length);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

function makeDeckGeometry() {
  const positions = [];
  const indices = [];
  const cols = 6;
  for (let i = 0; i < STATIONS.length; i++) {
    const s = STATIONS[i];
    for (let j = 0; j < cols; j++) {
      const z = -s.beam * 0.985 + (j / (cols - 1)) * s.beam * 1.97;
      const camber = 0.015 * (1 - Math.abs(z / Math.max(0.02, s.beam)));
      positions.push(s.x, s.deck - 0.015 + camber, z);
    }
  }
  for (let i = 0; i < STATIONS.length - 1; i++) {
    for (let j = 0; j < cols - 1; j++) {
      const a = i * cols + j;
      const b = a + cols;
      indices.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function makeRailing() {
  const positions = [];
  // Use the actual deck edge at each station for a light, precise rail line.
  const rail = new THREE.Group();
  const material = new THREE.LineBasicMaterial({
    color: '#b9c6bf',
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });
  for (const side of [-1, 1]) {
    const pts = [];
    for (const s of STATIONS) {
      if (s.beam < 0.22) continue;
      const x = s.x;
      const y = s.deck + 0.03;
      const z = side * s.beam * 0.965;
      pts.push(new THREE.Vector3(x, y, z));
    }
    const geo = new THREE.BufferGeometry().setFromPoints(
      pts.flatMap((p) => [new THREE.Vector3(p.x, p.y + 0.02, p.z), new THREE.Vector3(p.x, p.y + 0.14, p.z)])
    );
    const lines = new THREE.LineSegments(geo, material);
    lines.frustumCulled = false;
    rail.add(lines);

    // Horizontal top rail.
    const topPts = pts.map((p) => new THREE.Vector3(p.x, p.y + 0.14, p.z));
    const topGeo = new THREE.BufferGeometry().setFromPoints(topPts);
    const top = new THREE.Line(topGeo, material);
    top.frustumCulled = false;
    rail.add(top);

    // Stanchions.
    const stPositions = [];
    for (let i = 0; i < pts.length; i++) {
      stPositions.push(pts[i].x, pts[i].y, pts[i].z, pts[i].x, pts[i].y + 0.14, pts[i].z);
    }
    const stGeo = new THREE.BufferGeometry();
    stGeo.setAttribute('position', new THREE.Float32BufferAttribute(stPositions, 3));
    const st = new THREE.LineSegments(stGeo, material);
    st.frustumCulled = false;
    rail.add(st);
  }
  rail.name = 'ship-railing';
  return rail;
}

function makeSuperstructure(mats) {
  const group = new THREE.Group();
  const { white, glass, dark, trim, funnelAccent } = mats;

  // Lower deckhouse.
  addBox(group, 1.38, 0.82, 1.46, white, -2.33, 0.95, 0, true, true);
  // A slightly recessed service band.
  addBox(group, 1.28, 0.12, 1.5, dark, -2.33, 0.58, 0, true, true);
  // Dark window band, front and both sides.
  addBox(group, 0.014, 0.115, 1.14, glass, -1.634, 1.15, 0, false, false);
  addBox(group, 0.88, 0.115, 0.014, glass, -2.36, 1.15, 0.736, false, false);
  addBox(group, 0.88, 0.115, 0.014, glass, -2.36, 1.15, -0.736, false, false);
  for (let i = 0; i < 4; i++) {
    addBox(group, 0.014, 0.13, 0.016, white, -2.82 + i * 0.39, 1.15, 0.745, false, false);
  }

  // Bridge deck and wheelhouse.
  addBox(group, 1.42, 0.10, 2.02, white, -2.38, 1.43, 0, true, true);
  addBox(group, 1.18, 0.38, 1.5, white, -2.37, 1.66, 0, true, true);
  addBox(group, 0.016, 0.13, 1.24, glass, -1.772, 1.68, 0, false, false);
  addBox(group, 0.92, 0.13, 0.016, glass, -2.4, 1.68, 0.758, false, false);
  addBox(group, 0.92, 0.13, 0.016, glass, -2.4, 1.68, -0.758, false, false);
  for (let i = 0; i < 5; i++) {
    addBox(group, 0.014, 0.14, 0.018, white, -2.89 + i * 0.22, 1.68, 0.768, false, false);
  }
  addBox(group, 1.24, 0.075, 1.6, trim, -2.38, 1.885, 0, true, true);

  // Bridge wings and their windowed end houses.
  for (const s of [-1, 1]) {
    addBox(group, 1.03, 0.09, 0.44, white, -2.38, 1.42, s * 1.21, true, true);
    addBox(group, 0.56, 0.27, 0.32, white, -2.38, 1.56, s * 1.29, true, true);
    addBox(group, 0.44, 0.095, 0.014, glass, -2.38, 1.59, s * 1.454, false, false);
  }

  // Funnel: a compact, slightly raked square stack.
  const funnelGeo = new THREE.CylinderGeometry(0.145, 0.205, 0.78, 4, 1);
  funnelGeo.rotateY(Math.PI / 4);
  const funnel = new THREE.Mesh(funnelGeo, white);
  funnel.position.set(-2.86, 1.99, 0.15);
  funnel.rotation.z = -0.055;
  funnel.castShadow = true;
  funnel.receiveShadow = true;
  group.add(funnel);
  const funnelTop = addBox(group, 0.32, 0.055, 0.28, funnelAccent, -2.86, 2.39, 0.15, true, true);
  funnelTop.rotation.z = -0.055;
  addBox(group, 0.34, 0.08, 0.30, funnelAccent, -2.85, 2.08, 0.15, true, true).rotation.z = -0.055;
  addBox(group, 0.35, 0.035, 0.31, new THREE.MeshStandardMaterial({ color: '#b66a43', roughness: 0.45, metalness: 0.18 }), -2.85, 1.88, 0.15, true, true).rotation.z = -0.055;
  const exhaust = addCylinder(group, 0.028, 0.032, 0.2, dark, -2.76, 2.50, 0.17, 8, true);
  exhaust.rotation.z = -0.055;

  // Radar mast above the wheelhouse.
  addCylinder(group, 0.026, 0.036, 0.64, white, -2.25, 2.22, 0.02, 8, true);
  addBox(group, 0.74, 0.026, 0.032, trim, -2.25, 2.48, 0.02, false, false);
  addBox(group, 0.06, 0.11, 0.06, dark, -2.25, 2.54, 0.02, true, true);
  addBox(group, 0.16, 0.03, 0.045, glass, -2.25, 2.26, 0.02, false, false);
  addBox(group, 0.12, 0.05, 0.05, dark, -2.25, 2.19, 0.02, false, false);

  // Two small orange lifeboats, tucked just under the bridge wing.
  for (const s of [-1, 1]) {
    const boat = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.075, 0.36, 4, 8),
      new THREE.MeshStandardMaterial({ color: '#cf7448', roughness: 0.58, metalness: 0.08 })
    );
    boat.rotation.z = Math.PI / 2;
    boat.rotation.y = 0.04 * s;
    boat.position.set(-2.35, 1.08, s * 0.87);
    boat.castShadow = true;
    group.add(boat);
    const davit = new THREE.Mesh(
      new THREE.TorusGeometry(0.11, 0.009, 4, 12, Math.PI),
      dark
    );
    davit.position.set(-2.35, 1.25, s * 0.9);
    davit.rotation.set(0, Math.PI / 2, 0.15 * s);
    group.add(davit);
  }

  // Tiny flag mast at the stern, with a folded pennant.
  addCylinder(group, 0.007, 0.011, 0.34, trim, -3.34, 1.07, 0.24, 6, false);
  const pennant = new THREE.Mesh(
    new THREE.PlaneGeometry(0.2, 0.08),
    new THREE.MeshBasicMaterial({ color: '#d6a34e', side: THREE.DoubleSide })
  );
  pennant.position.set(-3.23, 1.19, 0.24);
  pennant.rotation.y = 0.35;
  group.add(pennant);

  return group;
}

function makeHatchCovers(mats) {
  const group = new THREE.Group();
  const { hatch, hatchTrim } = mats;
  const coverCenters = [-1.58, -0.45, 0.74, 2.05, 3.0];
  const r = mulberry32(6682);
  for (const x of coverCenters) {
    const w = 0.97;
    addBox(group, w, 0.06, 1.83, hatch, x, 0.56, 0, true, true);
    for (let i = 0; i < 4; i++) {
      addBox(group, w - 0.06, 0.016, 0.025, hatchTrim, x, 0.596, -0.66 + i * 0.44, false, true);
    }
    // Hatch coaming lip.
    addBox(group, w + 0.06, 0.045, 0.035, hatchTrim, x, 0.55, 0.93, false, true);
    addBox(group, w + 0.06, 0.045, 0.035, hatchTrim, x, 0.55, -0.93, false, true);
    // A couple of dark lashing points at the edges.
    for (let i = 0; i < 4; i++) {
      addBox(group, 0.035, 0.035, 0.05, hatchTrim, x - 0.4 + i * 0.26, 0.625, (r() - 0.5) * 1.3, false, true);
    }
  }
  return group;
}

function shipContainerPlacements() {
  const r = mulberry32(720413);
  const bays = [
    { x: -1.83, type: '40ft' },
    { x: -0.78, type: '40ft' },
    { x: 0.0, type: '20ft' },
    { x: 2.22, type: '40ft' },
    { x: 3.08, type: '20ft' },
  ];
  const rows = [-0.62, -0.2, 0.22, 0.64];
  const palette = ['#c15e43', '#2f6674', '#d0923b', '#4d6f60', '#bdb3a0', '#315d7b', '#9aa9a3', '#6c5147'];
  const placements = [];
  for (const bay of bays) {
    const length = bay.type === '20ft' ? 0.485 : 0.98;
    for (const rowZ of rows) {
      if (r() < 0.10) continue;
      if (bay.x > 0.7 && bay.x < 1.55) continue;
      const height = Math.min(2, r() < 0.38 ? 2 : 1);
      const baseColor = palette[Math.floor(r() * palette.length)];
      for (let tier = 0; tier < height; tier++) {
        const color = new THREE.Color(tier === 0 ? baseColor : palette[Math.floor(r() * palette.length)]);
        color.offsetHSL(0, (r() - 0.5) * 0.05, (r() - 0.5) * 0.04);
        placements.push({
          type: bay.type,
          x: bay.x + (r() - 0.5) * 0.012,
          z: rowZ + (r() - 0.5) * 0.01,
          y: 0.62 + tier * 0.39 + 0.195,
          yaw: (r() - 0.5) * 0.008,
          color,
          tier,
        });
      }
    }
  }
  return placements;
}

function makeDeckFittings(mats) {
  const g = new THREE.Group();
  const { dark, trim } = mats;

  // Foremast and anchor windlass.
  addCylinder(g, 0.017, 0.026, 0.84, trim, 3.45, 1.0, 0, 7, true);
  addBox(g, 0.06, 0.05, 0.50, dark, 3.45, 1.32, 0, false, false);
  addCylinder(g, 0.038, 0.045, 0.12, dark, 3.45, 1.41, 0, 8, false);

  // A small forward winch and fairlead.
  addCylinder(g, 0.11, 0.11, 0.12, dark, 2.82, 0.68, 0.48, 14, true).rotation.z = Math.PI / 2;
  addBox(g, 0.25, 0.1, 0.34, dark, 2.82, 0.62, 0.48, true, true);

  // Deck lashing rails between cargo bays.
  for (const x of [-1.24, -0.2, 1.6, 2.65]) {
    addBox(g, 0.055, 0.06, 1.9, dark, x, 0.66, 0, true, true);
  }

  // A small deck crane / stores crane behind the breakwater.
  addCylinder(g, 0.06, 0.085, 0.42, trim, -2.0, 1.08, 0.52, 8, true);
  makeBeamBetween(
    new THREE.Vector3(-2.0, 1.32, 0.52),
    new THREE.Vector3(-1.47, 1.7, 0.52),
    0.065,
    0.065,
    trim,
    g
  );
  return g;
}

export function buildShip(containerLib) {
  const root = new THREE.Group();
  root.name = 'container-ship';
  root.position.set(SHIP_X, BLOCK.waterY, SHIP_Z);

  const hullTex = makeHullTexture();
  const hull = new THREE.Mesh(
    makeHullGeometry(),
    new THREE.MeshStandardMaterial({
      map: hullTex,
      roughness: 0.56,
      metalness: 0.18,
      envMapIntensity: 0.72,
    })
  );
  hull.castShadow = true;
  hull.receiveShadow = true;
  root.add(hull);

  const capMat = new THREE.MeshStandardMaterial({
    color: '#294b4d',
    roughness: 0.62,
    metalness: 0.16,
    side: THREE.DoubleSide,
  });
  const sternCap = new THREE.Mesh(makeCapGeometry(hullSection(STATIONS[0]), false), capMat);
  sternCap.castShadow = true;
  root.add(sternCap);
  const bowCap = new THREE.Mesh(makeCapGeometry(hullSection(STATIONS[STATIONS.length - 1]), true), capMat);
  bowCap.castShadow = true;
  root.add(bowCap);

  const deck = new THREE.Mesh(
    makeDeckGeometry(),
    new THREE.MeshStandardMaterial({
      color: '#6b756a',
      roughness: 0.82,
      metalness: 0.08,
    })
  );
  deck.receiveShadow = true;
  deck.castShadow = false;
  root.add(deck);
  root.add(makeRailing());

  const white = new THREE.MeshStandardMaterial({
    color: '#e9e5d8',
    roughness: 0.50,
    metalness: 0.10,
    envMapIntensity: 0.65,
  });
  const glass = new THREE.MeshStandardMaterial({
    color: '#243c40',
    roughness: 0.17,
    metalness: 0.48,
    envMapIntensity: 1.1,
  });
  const dark = new THREE.MeshStandardMaterial({
    color: '#2b3533',
    roughness: 0.56,
    metalness: 0.36,
  });
  const trim = new THREE.MeshStandardMaterial({
    color: '#a8aea4',
    roughness: 0.44,
    metalness: 0.55,
  });
  const hatch = new THREE.MeshStandardMaterial({
    color: '#505d54',
    roughness: 0.76,
    metalness: 0.1,
  });
  const hatchTrim = new THREE.MeshStandardMaterial({
    color: '#3b4944',
    roughness: 0.65,
    metalness: 0.25,
  });
  const funnelAccent = new THREE.MeshStandardMaterial({
    color: '#2d5558',
    roughness: 0.45,
    metalness: 0.25,
  });
  const mats = { white, glass, dark, trim, hatch, hatchTrim, funnelAccent };

  root.add(makeHatchCovers(mats));
  root.add(makeSuperstructure(mats));
  root.add(makeDeckFittings(mats));

  const shipContainers = buildShipContainers(containerLib, shipContainerPlacements());
  root.add(shipContainers);

  // Stern accommodation lights and a tiny ship's name plate.
  const nameMat = new THREE.MeshBasicMaterial({ color: '#dadbcd', transparent: true, opacity: 0.58 });
  for (const s of [-1, 1]) {
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.04), nameMat);
    plate.position.set(-1.82, 0.83, s * 1.071);
    plate.rotation.y = s > 0 ? 0 : Math.PI;
    root.add(plate);
  }

  const moorings = makeMooringLines(root);

  const state = {
    heave: 0,
    heaveVel: 0,
    pitch: 0,
    pitchVel: 0,
    roll: 0,
    rollVel: 0,
    baseY: BLOCK.waterY,
    baseRotY: 0,
  };

  root.userData = {
    state,
    hull,
    moorings,
    basePosition: new THREE.Vector3(SHIP_X, BLOCK.waterY, SHIP_Z),
  };

  return { group: root, moorings, state };
}

function makeMooringLines(shipRoot) {
  const group = new THREE.Group();
  group.name = 'mooring-lines';
  const mat = new THREE.MeshStandardMaterial({
    color: '#bcb098',
    roughness: 0.88,
    metalness: 0,
  });
  const pairs = [
    { ship: [3.08, 0.55, -0.92], shore: [5.28, BLOCK.quayY + 0.22, -1.36] },
    { ship: [2.6, 0.55, -0.92], shore: [3.36, BLOCK.quayY + 0.22, -1.36] },
    { ship: [-2.9, 0.55, -0.92], shore: [-5.28, BLOCK.quayY + 0.22, -1.36] },
    { ship: [-2.45, 0.55, -0.92], shore: [-3.33, BLOCK.quayY + 0.22, -1.36] },
  ];
  for (const pair of pairs) {
    const start = new THREE.Vector3(SHIP_X + pair.ship[0], pair.ship[1] + BLOCK.waterY, SHIP_Z + pair.ship[2]);
    const end = new THREE.Vector3(pair.shore[0], pair.shore[1], pair.shore[2]);
    const mid = start.clone().lerp(end, 0.48);
    mid.y -= 0.10;
    const points = [
      start,
      start.clone().lerp(mid, 0.45),
      mid,
      mid.clone().lerp(end, 0.55),
      end,
    ];
    const line = makeTube(points, 0.011, mat, 20, 4);
    line.renderOrder = 3;
    group.add(line);
  }
  return group;
}

export function updateShip(ship, waterGroup, time, dt, sampleHeight) {
  const { group, state } = ship;
  if (!group) return;
  const base = group.userData.basePosition;

  // Sample the actual moving surface at four points around the hull. The
  // quiet ambient swell does not enter this sampler, so the ship settles at
  // rest instead of nodding forever on its own.
  const hCenter = sampleHeight(waterGroup, base.x, base.z, time);
  const hBow = sampleHeight(waterGroup, base.x + 2.55, base.z, time);
  const hStern = sampleHeight(waterGroup, base.x - 2.55, base.z, time);
  const hPort = sampleHeight(waterGroup, base.x, base.z - 0.82, time);
  const hStar = sampleHeight(waterGroup, base.x, base.z + 0.82, time);

  const targetHeave = hCenter * 5.4;
  const targetPitch = clamp((hBow - hStern) * 11.0, -0.052, 0.052);
  const targetRoll = clamp((hPort - hStar) * -22.0, -0.075, 0.075);

  const stiffnessHeave = 9.0;
  const dampHeave = 3.7;
  state.heaveVel += (targetHeave - state.heave) * stiffnessHeave * dt;
  state.heaveVel *= Math.exp(-dampHeave * dt);
  state.heave += state.heaveVel * dt;

  const stiffnessPitch = 8.2;
  const dampPitch = 3.0;
  state.pitchVel += (targetPitch - state.pitch) * stiffnessPitch * dt;
  state.pitchVel *= Math.exp(-dampPitch * dt);
  state.pitch += state.pitchVel * dt;

  const stiffnessRoll = 6.6;
  const dampRoll = 2.6;
  state.rollVel += (targetRoll - state.roll) * stiffnessRoll * dt;
  state.rollVel *= Math.exp(-dampRoll * dt);
  state.roll += state.rollVel * dt;

  state.pitch = clamp(state.pitch, -0.115, 0.115);
  state.roll = clamp(state.roll, -0.085, 0.085);
  state.heave = clamp(state.heave, -0.2, 0.2);

  group.position.set(base.x, base.y + state.heave, base.z);
  group.rotation.set(state.roll, state.baseRotY, state.pitch, 'YXZ');

  // A faint extra roll lets the mooring lines tug at the ship after a wave.
  if (Math.abs(state.heave) < 0.0004 && Math.abs(state.pitch) < 0.0004 && Math.abs(state.roll) < 0.0004) {
    state.heave = 0;
    state.pitch = 0;
    state.roll = 0;
  }
}
