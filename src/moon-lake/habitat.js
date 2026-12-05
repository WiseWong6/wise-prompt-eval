import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { HABITAT, ROVER, TOWER, SPEC, clamp, mulberry32 } from './constants.js';

function matCeramic() {
  return new THREE.MeshStandardMaterial({
    color: '#98938a',
    roughness: 0.66,
    metalness: 0.13,
    envMapIntensity: 0.72,
  });
}
function matCeramicShade() {
  return new THREE.MeshStandardMaterial({
    color: '#726f68',
    roughness: 0.78,
    metalness: 0.12,
    envMapIntensity: 0.55,
  });
}
function matGraphite() {
  return new THREE.MeshStandardMaterial({
    color: '#30383a',
    roughness: 0.4,
    metalness: 0.58,
    envMapIntensity: 0.85,
  });
}
function matDarkRubber() {
  return new THREE.MeshStandardMaterial({
    color: '#171b1c',
    roughness: 0.82,
    metalness: 0.06,
  });
}
function matGold() {
  return new THREE.MeshStandardMaterial({
    color: '#b8884d',
    roughness: 0.34,
    metalness: 0.72,
    envMapIntensity: 1.0,
  });
}
function matSolar() {
  return new THREE.MeshStandardMaterial({
    color: '#142b3a',
    roughness: 0.25,
    metalness: 0.55,
    envMapIntensity: 1.1,
  });
}
function matWarm(intensity = 2.4) {
  return new THREE.MeshStandardMaterial({
    color: '#2a1f16',
    emissive: '#ffb065',
    emissiveIntensity: intensity,
    roughness: 0.25,
    metalness: 0.1,
  });
}
function matWindowFrame() {
  return new THREE.MeshStandardMaterial({
    color: '#242b2c',
    roughness: 0.4,
    metalness: 0.45,
  });
}

function makeRoundedRectShape(w, h, r) {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

function addWarmPane(parent, geometry, position, material, renderOrder = 21) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.copy(position);
  mesh.renderOrder = renderOrder;
  parent.add(mesh);
  return mesh;
}

function makeCylinderStrip(radius, height, thetaStart, thetaLength, material) {
  const g = new THREE.CylinderGeometry(
    radius,
    radius,
    height,
    48,
    1,
    true,
    thetaStart,
    thetaLength
  );
  return new THREE.Mesh(g, material);
}

function buildGlowSprite(texture, color, size, opacity) {
  const mat = new THREE.SpriteMaterial({
    map: texture,
    color,
    transparent: true,
    opacity,
    depthWrite: false,
    depthTest: true,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(size, size, 1);
  return sprite;
}

function buildHabitat(field, glowTexture) {
  const group = new THREE.Group();
  group.name = 'moon-habitat';
  group.position.set(HABITAT.x, field.sampleHeight(HABITAT.x, HABITAT.z) + 0.01, HABITAT.z);
  group.rotation.y = HABITAT.heading;

  const ceramic = matCeramic();
  const ceramicShade = matCeramicShade();
  const graphite = matGraphite();
  const gold = matGold();
  const warm = matWarm(3.1);
  const glass = new THREE.MeshPhysicalMaterial({
    color: '#465a5c',
    roughness: 0.12,
    metalness: 0.18,
    transparent: true,
    opacity: 0.62,
    envMapIntensity: 1.2,
    clearcoat: 1,
  });

  // Foundation pad, set slightly into the regolith so it feels surveyed in.
  const pad = new THREE.Mesh(
    new RoundedBoxGeometry(2.35, 0.11, 1.26, 3, 0.09),
    new THREE.MeshStandardMaterial({
      color: '#676965',
      roughness: 0.8,
      metalness: 0.1,
      envMapIntensity: 0.4,
    })
  );
  pad.position.y = 0.02;
  pad.castShadow = true;
  pad.receiveShadow = true;
  group.add(pad);

  const padTrim = new THREE.Mesh(
    new RoundedBoxGeometry(2.42, 0.028, 1.33, 2, 0.06),
    new THREE.MeshStandardMaterial({
      color: '#8c8b81',
      roughness: 0.72,
      metalness: 0.18,
    })
  );
  padTrim.position.y = 0.074;
  group.add(padTrim);

  // Low drum with a shallow dome: lunar architecture stays horizontal.
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.6, 0.35, 42, 1, false), ceramic);
  drum.scale.set(1.48, 1.0, 0.88);
  drum.position.y = 0.27;
  drum.castShadow = true;
  drum.receiveShadow = true;
  group.add(drum);

  const lowerBand = new THREE.Mesh(new THREE.CylinderGeometry(0.595, 0.61, 0.075, 42, 1, true), graphite);
  lowerBand.scale.set(1.48, 1.0, 0.88);
  lowerBand.position.y = 0.135;
  group.add(lowerBand);

  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(0.58, 40, 16, 0, Math.PI * 2, 0, Math.PI * 0.5),
    ceramic
  );
  dome.scale.set(1.48, 0.49, 0.88);
  dome.position.y = 0.445;
  dome.castShadow = true;
  dome.receiveShadow = true;
  group.add(dome);

  // Dark visor wraps around the side that faces the cut and the camera.
  const visor = makeCylinderStrip(0.585, 0.13, -0.63, 1.26, matWindowFrame());
  visor.scale.set(1.49, 1.0, 0.89);
  visor.position.y = 0.345;
  visor.castShadow = true;
  group.add(visor);

  const warmPaneMat = matWarm(3.4);
  for (let i = 0; i < 3; i++) {
    const start = -0.46 + i * 0.31;
    const pane = makeCylinderStrip(0.59, 0.084, start, 0.19, warmPaneMat);
    pane.scale.set(1.49, 1.0, 0.89);
    pane.position.y = 0.345;
    pane.renderOrder = 21;
    group.add(pane);
  }
  const visorBar = new THREE.Mesh(
    new THREE.BoxGeometry(0.94, 0.016, 0.024),
    graphite
  );
  visorBar.position.set(-0.18, 0.395, 0.508);
  visorBar.rotation.x = -0.1;
  group.add(visorBar);

  // Door module on the right side.
  const doorFrame = new THREE.Mesh(
    new RoundedBoxGeometry(0.28, 0.39, 0.09, 3, 0.055),
    matCeramicShade()
  );
  doorFrame.position.set(0.72, 0.29, 0.48);
  doorFrame.rotation.y = 0.16;
  doorFrame.castShadow = true;
  group.add(doorFrame);
  const door = new THREE.Mesh(
    new RoundedBoxGeometry(0.2, 0.3, 0.042, 3, 0.04),
    graphite
  );
  door.position.set(0.72, 0.285, 0.53);
  door.rotation.y = 0.16;
  group.add(door);
  const porthole = new THREE.Mesh(new THREE.CircleGeometry(0.052, 24), warmPaneMat);
  porthole.position.set(0.719, 0.345, 0.556);
  porthole.rotation.y = 0.16;
  porthole.renderOrder = 21;
  group.add(porthole);
  const portholeRim = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.009, 6, 24), graphite);
  portholeRim.position.copy(porthole.position);
  portholeRim.rotation.y = 0.16;
  group.add(portholeRim);

  // A small airlock / service cylinder attached to the left flank.
  const annex = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.3, 0.44, 28, 1, false), ceramicShade);
  annex.position.set(-1.03, 0.25, -0.12);
  annex.rotation.z = 0.07;
  annex.castShadow = true;
  group.add(annex);
  const annexCap = new THREE.Mesh(new THREE.SphereGeometry(0.27, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2), ceramic);
  annexCap.scale.y = 0.45;
  annexCap.position.set(-1.03, 0.47, -0.12);
  annexCap.castShadow = true;
  group.add(annexCap);
  const annexBand = new THREE.Mesh(new THREE.CylinderGeometry(0.275, 0.305, 0.035, 28, 1, true), graphite);
  annexBand.position.set(-1.03, 0.1, -0.12);
  group.add(annexBand);
  const link = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.25, 20), graphite);
  link.rotation.z = Math.PI / 2;
  link.position.set(-0.84, 0.26, -0.04);
  group.add(link);

  // Rooftop hatch, small dish and pressure vents.
  const hatch = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.14, 0.045, 24), graphite);
  hatch.position.set(-0.1, 0.7, -0.04);
  hatch.castShadow = true;
  group.add(hatch);
  hatch.rotation.y = 0.2;
  const hatchGlass = new THREE.Mesh(new THREE.CircleGeometry(0.075, 24), warmPaneMat);
  hatchGlass.rotation.x = Math.PI / 2;
  hatchGlass.position.set(-0.1, 0.726, -0.04);
  hatchGlass.renderOrder = 21;
  group.add(hatchGlass);
  const roofDish = new THREE.Mesh(
    new THREE.SphereGeometry(0.12, 18, 8, 0, Math.PI * 2, 0, Math.PI * 0.4),
    new THREE.MeshStandardMaterial({
      color: '#8c8f89',
      roughness: 0.4,
      metalness: 0.34,
      side: THREE.DoubleSide,
    })
  );
  roofDish.scale.set(1.0, 0.34, 1.0);
  roofDish.rotation.x = -0.8;
  roofDish.position.set(0.35, 0.66, 0.14);
  group.add(roofDish);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.011, 0.32, 6), graphite);
  mast.position.set(0.38, 0.8, 0.16);
  group.add(mast);
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 6), matWarm(4.2));
  beacon.position.set(0.38, 0.965, 0.16);
  group.add(beacon);

  // A small insulated storage crate and a bundled service reel.
  const crate = new THREE.Mesh(new RoundedBoxGeometry(0.34, 0.2, 0.24, 2, 0.035), gold);
  crate.position.set(0.93, 0.17, -0.36);
  crate.rotation.y = 0.16;
  crate.castShadow = true;
  group.add(crate);
  const crateStrip = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.018, 0.018), graphite);
  crateStrip.position.set(0.93, 0.22, -0.24);
  group.add(crateStrip);
  const spool = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.018, 6, 18), graphite);
  spool.rotation.x = Math.PI / 2;
  spool.position.set(1.02, 0.13, 0.16);
  group.add(spool);

  // Warm light, mostly confined to the pad.
  const light = new THREE.PointLight('#ffb16c', 1.15, 2.2, 2.0);
  light.position.set(0.05, 0.40, 0.82);
  group.add(light);
  // A second, very low fill keeps the warm pool from cutting off abruptly.
  const spill = new THREE.PointLight('#ffb877', 0.35, 3.4, 2.0);
  spill.position.set(0.1, 0.2, 1.05);
  group.add(spill);
  const windowGlow = buildGlowSprite(glowTexture, '#ffc07e', 0.8, 0.42);
  windowGlow.position.set(-0.16, 0.4, 0.55);
  windowGlow.renderOrder = 31;
  group.add(windowGlow);
  const doorGlow = buildGlowSprite(glowTexture, '#ffb978', 0.3, 0.34);
  doorGlow.position.set(0.72, 0.36, 0.57);
  doorGlow.renderOrder = 31;
  group.add(doorGlow);
  const roofBeaconGlow = buildGlowSprite(glowTexture, '#ff9b58', 0.16, 0.5);
  roofBeaconGlow.position.set(0.38, 0.97, 0.16);
  roofBeaconGlow.renderOrder = 31;
  group.add(roofBeaconGlow);

  group.userData.windowLight = light;
  group.userData.glow = windowGlow;
  return group;
}

function buildRover(field, glowTexture) {
  const group = new THREE.Group();
  group.name = 'lunar-rover';
  group.position.set(ROVER.x, field.sampleHeight(ROVER.x, ROVER.z) + 0.015, ROVER.z);
  group.rotation.y = ROVER.heading;

  const ceramic = new THREE.MeshStandardMaterial({
    color: '#b8b4a9',
    roughness: 0.6,
    metalness: 0.18,
    envMapIntensity: 0.7,
  });
  const graphite = matGraphite();
  const rubber = matDarkRubber();
  const gold = matGold();
  const solar = matSolar();
  const warm = matWarm(2.8);

  const chassis = new THREE.Mesh(new RoundedBoxGeometry(0.62, 0.16, 0.38, 3, 0.055), ceramic);
  chassis.position.y = 0.26;
  chassis.castShadow = true;
  group.add(chassis);
  const underbody = new THREE.Mesh(new RoundedBoxGeometry(0.56, 0.08, 0.32, 2, 0.03), graphite);
  underbody.position.y = 0.17;
  group.add(underbody);

  // Gold foil wraps the lower body, a tiny warm reflection at the dust line.
  for (const side of [-1, 1]) {
    const foil = new THREE.Mesh(
      new RoundedBoxGeometry(0.38, 0.09, 0.012, 2, 0.12),
      gold
    );
    foil.position.set(-0.045, 0.255, side * 0.196);
    foil.rotation.x = side * 0.08;
    group.add(foil);
  }

  // Six wheels on three axles, all canted like a low-gravity rover.
  for (const x of [-0.245, 0.0, 0.245]) {
    for (const side of [-1, 1]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.125, 0.085, 16), rubber);
      wheel.rotation.x = Math.PI / 2;
      wheel.position.set(x, 0.14, side * 0.23);
      wheel.castShadow = true;
      group.add(wheel);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.046, 0.09, 12), graphite);
      hub.rotation.x = Math.PI / 2;
      hub.position.copy(wheel.position);
      group.add(hub);
      const suspension = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.19, 6), graphite);
      suspension.position.set(x, 0.28, side * 0.2);
      suspension.rotation.z = 0;
      suspension.rotation.x = side * 0.35;
      group.add(suspension);
    }
  }

  const solarPanel = new THREE.Mesh(new RoundedBoxGeometry(0.52, 0.018, 0.32, 2, 0.018), solar);
  solarPanel.position.set(0.0, 0.36, 0);
  solarPanel.rotation.z = -0.025;
  solarPanel.castShadow = true;
  group.add(solarPanel);
  for (let i = 0; i < 4; i++) {
    const line = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.002, 0.004), graphite);
    line.position.set(0, 0.372, -0.105 + i * 0.07);
    group.add(line);
  }

  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.011, 0.3, 6), graphite);
  mast.position.set(0.18, 0.49, -0.06);
  group.add(mast);
  const cameraHead = new THREE.Mesh(new RoundedBoxGeometry(0.09, 0.055, 0.06, 2, 0.012), ceramic);
  cameraHead.position.set(0.18, 0.62, -0.06);
  group.add(cameraHead);
  const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.023, 0.045, 12), graphite);
  lens.rotation.z = Math.PI / 2;
  lens.position.set(0.23, 0.62, -0.06);
  group.add(lens);
  const tinyDish = new THREE.Mesh(
    new THREE.SphereGeometry(0.075, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.42),
    new THREE.MeshStandardMaterial({
      color: '#b1b0a3',
      roughness: 0.4,
      metalness: 0.3,
      side: THREE.DoubleSide,
    })
  );
  tinyDish.scale.y = 0.3;
  tinyDish.rotation.x = -0.9;
  tinyDish.position.set(-0.24, 0.44, 0.09);
  group.add(tinyDish);

  const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.045, 0.03), warm);
  lamp.position.set(0.32, 0.34, 0.08);
  group.add(lamp);
  const glow = buildGlowSprite(glowTexture, '#ffc387', 0.32, 0.36);
  glow.position.set(0.37, 0.34, 0.12);
  glow.renderOrder = 31;
  group.add(glow);

  return group;
}

function addBrace(parent, from, to, radius, mat) {
  const a = new THREE.Vector3(...from);
  const b = new THREE.Vector3(...to);
  const dir = b.clone().sub(a);
  const len = dir.length();
  const geo = new THREE.CylinderGeometry(radius, radius, len, 6, 1, false);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}

function buildTower(field, glowTexture) {
  const group = new THREE.Group();
  group.name = 'comms-tower';
  group.position.set(TOWER.x, field.sampleHeight(TOWER.x, TOWER.z) + 0.02, TOWER.z);
  group.rotation.y = 0.3;
  const graphite = matGraphite();
  const metal = new THREE.MeshStandardMaterial({
    color: '#8f938c',
    roughness: 0.36,
    metalness: 0.66,
    envMapIntensity: 0.9,
  });
  const warm = matWarm(3.4);

  const base = new THREE.Mesh(new RoundedBoxGeometry(0.38, 0.10, 0.3, 2, 0.035), graphite);
  base.position.y = 0.04;
  base.castShadow = true;
  group.add(base);
  const socket = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, 0.14, 12), metal);
  socket.position.y = 0.14;
  group.add(socket);

  const top = new THREE.Vector3(0, 1.01, 0);
  const feet = [
    new THREE.Vector3(-0.19, 0.14, -0.13),
    new THREE.Vector3(0.18, 0.14, -0.1),
    new THREE.Vector3(0.0, 0.14, 0.2),
  ];
  for (const foot of feet) addBrace(group, foot.toArray(), top.toArray(), 0.011, metal);
  for (const y of [0.34, 0.55, 0.76, 0.92]) {
    const scale = 1 - (y - 0.14) / (1.01 - 0.14) * 0.82;
    const pts = feet.map((f) => {
      const t = (y - 0.14) / (1.01 - 0.14);
      return new THREE.Vector3(
        THREE.MathUtils.lerp(f.x, top.x, t),
        y,
        THREE.MathUtils.lerp(f.z, top.z, t)
      );
    });
    for (let i = 0; i < pts.length; i++) {
      addBrace(group, pts[i].toArray(), pts[(i + 1) % pts.length].toArray(), 0.004, metal);
    }
  }
  const mastTop = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.012, 0.22, 6), metal);
  mastTop.position.set(0, 1.09, 0);
  mastTop.scale.y = 0.8;
  group.add(mastTop);
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 6), warm);
  beacon.position.set(0, 1.18, 0);
  group.add(beacon);
  const glow = buildGlowSprite(glowTexture, '#ff9a58', 0.2, 0.46);
  glow.position.set(0, 1.18, 0);
  glow.renderOrder = 31;
  group.add(glow);

  // The dish points back toward the habitat, as if keeping a local link.
  const dishPivot = new THREE.Group();
  dishPivot.position.set(0.3, 0.68, 0.02);
  dishPivot.rotation.set(-0.35, 0.3, 0.2);
  const dish = new THREE.Mesh(
    new THREE.SphereGeometry(0.22, 22, 10, 0, Math.PI * 2, 0, Math.PI * 0.38),
    new THREE.MeshStandardMaterial({
      color: '#b6b8af',
      roughness: 0.31,
      metalness: 0.44,
      side: THREE.DoubleSide,
      envMapIntensity: 1.1,
    })
  );
  dish.scale.y = 0.28;
  dishPivot.add(dish);
  const feed = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.3, 5), graphite);
  feed.rotation.x = Math.PI / 2;
  feed.position.z = 0.14;
  dishPivot.add(feed);
  const feedTip = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 6), metal);
  feedTip.position.z = 0.28;
  dishPivot.add(feedTip);
  group.add(dishPivot);

  const equipment = new THREE.Mesh(new RoundedBoxGeometry(0.28, 0.2, 0.24, 2, 0.03), metal);
  equipment.position.set(-0.25, 0.16, 0.12);
  equipment.rotation.y = 0.22;
  equipment.castShadow = true;
  group.add(equipment);
  const led = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.02, 0.005), warm);
  led.position.set(-0.25, 0.22, 0.245);
  group.add(led);

  return group;
}

function cableBetween(parent, a, b, sag, radius, material, field) {
  const points = [];
  const span = a.distanceTo(b);
  const count = Math.max(8, Math.ceil(span * 10));
  for (let i = 0; i <= count; i++) {
    const t = i / count;
    const p = a.clone().lerp(b, t);
    const ground = field.sampleHeight(p.x, p.z);
    const tautLine = THREE.MathUtils.lerp(a.y, b.y, t);
    p.y = Math.max(ground + 0.038, tautLine - sag * Math.sin(Math.PI * t));
    if (i === 0) p.y = Math.max(a.y, ground + 0.038);
    if (i === count) p.y = Math.max(b.y, ground + 0.038);
    points.push(p);
  }
  const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal', 0.5);
  const geo = new THREE.TubeGeometry(curve, 28, radius, 5, false);
  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}

function buildCables(field, habitatWorld, roverWorld, towerWorld, group) {
  const cableMat = new THREE.MeshStandardMaterial({
    color: '#242727',
    roughness: 0.72,
    metalness: 0.08,
    envMapIntensity: 0.25,
  });
  const a = new THREE.Vector3(habitatWorld.x + 0.95, 0, habitatWorld.z + 0.3);
  a.y = field.sampleHeight(a.x, a.z) + 0.19;
  const b = new THREE.Vector3(towerWorld.x, 0, towerWorld.z + 0.22);
  b.y = field.sampleHeight(b.x, b.z) + 0.13;
  const c = new THREE.Vector3(roverWorld.x + 0.25, 0, roverWorld.z + 0.18);
  c.y = field.sampleHeight(c.x, c.z) + 0.07;

  cableBetween(group, a, b, 0.09, 0.008, cableMat, field);
  cableBetween(group, a.clone().add(new THREE.Vector3(0.04, -0.02, -0.04)), c, 0.12, 0.0065, cableMat, field);

  // A second, stranded run of very fine cable.
  const a2 = a.clone().add(new THREE.Vector3(0.08, -0.01, 0.07));
  const b2 = b.clone().add(new THREE.Vector3(0.12, 0, -0.04));
  cableBetween(group, a2, b2, 0.16, 0.0045, cableMat, field);

  // A few little tension posts keep the wire close to the ground.
  const postMat = new THREE.MeshStandardMaterial({
    color: '#3d4241',
    roughness: 0.6,
    metalness: 0.3,
  });
  for (let i = 1; i < 6; i++) {
    const t = i / 7;
    const x = THREE.MathUtils.lerp(a.x, c.x, t);
    const z = THREE.MathUtils.lerp(a.z, c.z, t);
    const h = field.sampleHeight(x, z);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.008, 0.12, 5), postMat);
    post.position.set(x + 0.06, h + 0.06, z - 0.025);
    group.add(post);
  }
}

export function buildFacilities(field, glowTexture) {
  const group = new THREE.Group();
  group.name = 'surface-facilities';
  const habitat = buildHabitat(field, glowTexture);
  const rover = buildRover(field, glowTexture);
  const tower = buildTower(field, glowTexture);
  group.add(habitat, rover, tower);

  const hw = new THREE.Vector3(HABITAT.x, field.sampleHeight(HABITAT.x, HABITAT.z), HABITAT.z);
  const rw = new THREE.Vector3(ROVER.x, field.sampleHeight(ROVER.x, ROVER.z), ROVER.z);
  const tw = new THREE.Vector3(TOWER.x, field.sampleHeight(TOWER.x, TOWER.z), TOWER.z);
  buildCables(field, hw, rw, tw, group);

  group.userData = {
    habitat,
    rover,
    tower,
    habitatLight: habitat.userData.windowLight,
    windowGlow: habitat.userData.glow,
  };
  return group;
}
