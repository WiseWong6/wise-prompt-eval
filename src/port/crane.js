import * as THREE from 'three';
import { BLOCK, CRANE, YARD } from './constants.js';
import { makeHazardTexture } from './textures.js';
import { addBox, addCylinder, makeBeamBetween, makeRoundBeamBetween } from './utils3d.js';

const X = CRANE.x;
const RAIL_F = CRANE.railFrontZ;
const RAIL_B = CRANE.railBackZ;
const LEG = CRANE.legHalfX;
const QY = BLOCK.quayY;

function stencilTexture(text, color = '#31413e', size = 72) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 512, 128);
  ctx.font = `700 ${size}px "Helvetica Neue", Arial, sans-serif`;
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 68);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeCraneSign(text) {
  const mat = new THREE.MeshBasicMaterial({
    map: stencilTexture(text),
    transparent: true,
    opacity: 0.7,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.13), mat);
  return mesh;
}

function makeBogie(group, x, z, mats) {
  const body = addBox(group, 0.28, 0.13, 0.42, mats.darkSteel, x, QY + 0.085, z, true, true);
  for (const s of [-1, 1]) {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.035, 10), mats.steel);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(x + s * 0.15, QY + 0.055, z);
    wheel.castShadow = true;
    group.add(wheel);
  }
  addBox(group, 0.18, 0.22, 0.17, mats.creamDark, x, QY + 0.24, z, true, true);
}

function makePortal(group, mats) {
  const legH = 1.36;
  const top = QY + 0.32 + legH;
  const hazardMat = mats.hazard;

  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const x = X + sx * LEG;
      const z = sz < 0 ? RAIL_F : RAIL_B;
      makeBogie(group, x, z, mats);
      // Main leg.
      addBox(group, 0.17, legH, 0.2, mats.cream, x, QY + 0.32 + legH / 2, z, true, true);
      // Protective base sleeve with diagonal hazard striping.
      addBox(group, 0.205, 0.25, 0.235, hazardMat, x, QY + 0.43, z, true, true);
      // Flange details.
      addBox(group, 0.235, 0.045, 0.255, mats.creamDark, x, QY + 0.31, z, true, true);
      addBox(group, 0.205, 0.045, 0.245, mats.steel, x, top - 0.12, z, true, true);
      addBox(group, 0.035, legH - 0.4, 0.012, mats.creamDark, x + 0.087, QY + 0.52 + (legH - 0.4) / 2, z, false, false);
    }
  }

  // Portal ring at the top of the legs.
  for (const sx of [-1, 1]) {
    addBox(group, 0.2, 0.19, RAIL_F - RAIL_B + 0.45, mats.cream, X + sx * LEG, top, (RAIL_F + RAIL_B) / 2, true, true);
  }
  for (const sz of [-1, 1]) {
    const z = sz < 0 ? RAIL_F : RAIL_B;
    addBox(group, LEG * 2 + 0.28, 0.19, 0.2, mats.cream, X, top, z, true, true);
  }

  // Diagonal bracing in each portal plane.
  const braceMat = mats.cream;
  for (const sx of [-1, 1]) {
    const x = X + sx * LEG;
    const y0 = QY + 0.62;
    const y1 = top - 0.18;
    makeBeamBetween(
      new THREE.Vector3(x, y0, RAIL_F),
      new THREE.Vector3(x, y1, RAIL_B),
      0.06,
      0.07,
      braceMat,
      group
    );
    makeBeamBetween(
      new THREE.Vector3(x, y0, RAIL_B),
      new THREE.Vector3(x, y1, RAIL_F),
      0.06,
      0.07,
      braceMat,
      group
    );
  }

  // A low cross tie keeps the portal open, without forming a wall.
  addBox(group, LEG * 2 + 0.2, 0.10, 0.08, mats.creamDark, X, QY + 1.22, RAIL_F + 0.02, true, true);

  return top;
}

function makeUpperFrame(group, top, mats) {
  const apexY = 4.02;
  const apexZ = -1.92;
  const apexes = [X - 0.43, X + 0.43];

  // Four leaning A-frame posts.
  for (const sx of [-1, 1]) {
    for (const z of [RAIL_F, RAIL_B]) {
      makeBeamBetween(
        new THREE.Vector3(X + sx * LEG, top, z),
        new THREE.Vector3(X + sx * 0.43, apexY, apexZ),
        0.09,
        0.10,
        mats.cream,
        group
      );
    }
  }

  // Crown beam and tie.
  addBox(group, 1.36, 0.095, 0.095, mats.cream, X, apexY, apexZ, true, true);
  addBox(group, 0.07, 0.07, 0.6, mats.steel, X, apexY - 0.07, apexZ - 0.22, true, true);

  // Front and rear tension stays reach out toward both ends of the boom.
  const cableMat = mats.cable;
  for (const ax of apexes) {
    makeRoundBeamBetween(
      new THREE.Vector3(ax, apexY - 0.03, apexZ),
      new THREE.Vector3(ax, 3.72, 2.92),
      0.012,
      cableMat,
      group,
      4
    );
    makeRoundBeamBetween(
      new THREE.Vector3(ax, apexY - 0.03, apexZ),
      new THREE.Vector3(ax, 3.67, -2.95),
      0.012,
      cableMat,
      group,
      4
    );
  }
  // Cross pressure bars between upper towers.
  makeRoundBeamBetween(
    new THREE.Vector3(apexes[0], 3.75, apexZ - 0.1),
    new THREE.Vector3(apexes[1], 3.75, apexZ - 0.1),
    0.012,
    cableMat,
    group,
    4
  );

  return { apexY, apexZ, apexes };
}

function makeBoom(group, mats) {
  const z0 = -2.9;
  const z1 = 2.98;
  const topY = 3.76;
  const botY = 3.51;
  const xEdges = [X - 0.34, X + 0.34];
  const chord = 0.095;

  // Four main chords and side lattice.
  for (const x of xEdges) {
    addBox(group, 0.095, 0.095, z1 - z0, mats.cream, x, topY, (z0 + z1) / 2, true, true);
    addBox(group, 0.10, 0.12, z1 - z0, mats.cream, x, botY, (z0 + z1) / 2, true, true);
    for (let i = 0; i < 12; i++) {
      const za = z0 + (i / 12) * (z1 - z0);
      const zb = z0 + ((i + 1) / 12) * (z1 - z0);
      const lowerA = new THREE.Vector3(x, botY + 0.04, za + 0.08);
      const lowerB = new THREE.Vector3(x, botY + 0.04, zb - 0.08);
      const upperA = new THREE.Vector3(x, topY - 0.04, za + 0.08);
      const upperB = new THREE.Vector3(x, topY - 0.04, zb - 0.08);
      makeBeamBetween(lowerA, upperA, 0.026, 0.055, mats.creamDark, group);
      makeBeamBetween(i % 2 === 0 ? lowerA : lowerB, i % 2 === 0 ? upperB : upperA, 0.024, 0.05, mats.creamDark, group);
      if (i % 3 === 0) {
        makeBeamBetween(lowerA, lowerB, 0.028, 0.03, mats.creamDark, group);
        makeBeamBetween(upperA, upperB, 0.028, 0.03, mats.creamDark, group);
      }
    }
  }

  // Cross members: top and bottom.
  for (let i = 0; i <= 10; i++) {
    const z = z0 + (i / 10) * (z1 - z0);
    addBox(group, 0.63, 0.03, 0.035, mats.creamDark, X, topY - 0.06, z, true, true);
    addBox(group, 0.59, 0.035, 0.04, mats.creamDark, X, botY + 0.05, z, true, true);
  }

  // Trolley rails under the boom.
  for (const x of [X - 0.19, X + 0.19]) {
    addBox(group, 0.035, 0.035, z1 - z0 - 0.2, mats.steel, x, botY - 0.035, (z0 + z1) / 2, true, false);
  }

  // Boom tip sheave block and aircraft warning lamp.
  addBox(group, 0.66, 0.22, 0.22, mats.creamDark, X, 3.65, z1 + 0.02, true, true);
  addCylinder(group, 0.035, 0.035, 0.11, mats.darkSteel, X - 0.24, 3.58, z1 + 0.08, 8, true).rotation.z = Math.PI / 2;
  addCylinder(group, 0.035, 0.035, 0.11, mats.darkSteel, X + 0.24, 3.58, z1 + 0.08, 8, true).rotation.z = Math.PI / 2;
  const beacon = new THREE.Mesh(
    new THREE.SphereGeometry(0.035, 8, 6),
    new THREE.MeshStandardMaterial({
      color: '#cd7550',
      emissive: '#c2613e',
      emissiveIntensity: 0.35,
      roughness: 0.25,
    })
  );
  beacon.position.set(X, 3.78, z1 + 0.04);
  group.add(beacon);

  // A narrow maintenance walkway along the back side of the boom.
  addBox(group, 0.22, 0.025, 4.5, mats.creamDark, X - 0.5, 3.68, 0.5, false, true);
  const railMat = new THREE.LineBasicMaterial({
    color: '#8a9189',
    transparent: true,
    opacity: 0.8,
    depthWrite: false,
  });
  const railPositions = [];
  for (let i = 0; i < 14; i++) {
    const z = -1.7 + i * 0.34;
    railPositions.push(X - 0.6, 3.7, z, X - 0.6, 3.92, z);
    if (i < 13) {
      railPositions.push(X - 0.6, 3.92, z, X - 0.6, 3.92, z + 0.34);
      railPositions.push(X - 0.6, 3.78, z, X - 0.6, 3.78, z + 0.34);
    }
  }
  const railGeo = new THREE.BufferGeometry();
  railGeo.setAttribute('position', new THREE.Float32BufferAttribute(railPositions, 3));
  const rails = new THREE.LineSegments(railGeo, railMat);
  rails.frustumCulled = false;
  group.add(rails);
}

function makeTrolleyAndHoist(group, mats, containerLib) {
  const trolleyZ = 0.56;
  const trolleyY = 3.48;

  // Trolley frame, wheels, and drive boxes.
  addBox(group, 0.69, 0.17, 0.47, mats.darkSteel, X, trolleyY, trolleyZ, true, true);
  addBox(group, 0.59, 0.065, 0.52, mats.safety, X, trolleyY + 0.08, trolleyZ, true, true);
  for (const x of [X - 0.27, X + 0.27]) {
    for (const z of [trolleyZ - 0.16, trolleyZ + 0.16]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.045, 10), mats.steel);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(x, trolleyY + 0.1, z);
      wheel.castShadow = true;
      group.add(wheel);
    }
  }
  addBox(group, 0.2, 0.1, 0.22, mats.creamDark, X, trolleyY + 0.17, trolleyZ - 0.1, true, true);

  // Operator cab hangs slightly forward of the trolley.
  addBox(group, 0.37, 0.27, 0.29, mats.cream, X - 0.03, trolleyY - 0.24, trolleyZ + 0.29, true, true);
  addBox(group, 0.29, 0.15, 0.012, mats.glass, X - 0.03, trolleyY - 0.2, trolleyZ + 0.443, false, false);
  addBox(group, 0.012, 0.15, 0.22, mats.glass, X - 0.217, trolleyY - 0.2, trolleyZ + 0.29, false, false);
  addBox(group, 0.39, 0.035, 0.33, mats.creamDark, X - 0.03, trolleyY - 0.37, trolleyZ + 0.29, true, true);

  // Four hoist cables and the spreader.
  const spreaderY = 3.18;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      makeRoundBeamBetween(
        new THREE.Vector3(X + sx * 0.24, trolleyY - 0.09, trolleyZ + sz * 0.14),
        new THREE.Vector3(X + sx * 0.38, spreaderY + 0.06, trolleyZ + sz * 0.18),
        0.009,
        mats.cable,
        group,
        4
      );
    }
  }

  // Spreader frame, including visible end beams and twistlocks.
  const spreaderZ0 = trolleyZ - 0.225;
  const spreaderZ1 = trolleyZ + 0.225;
  addBox(group, 0.94, 0.075, 0.11, mats.darkSteel, X, spreaderY, spreaderZ0, true, true);
  addBox(group, 0.94, 0.075, 0.11, mats.darkSteel, X, spreaderY, spreaderZ1, true, true);
  for (const z of [spreaderZ0, spreaderZ1]) {
    addBox(group, 0.17, 0.06, 0.075, mats.safety, X - 0.46, spreaderY, z, true, true);
    addBox(group, 0.17, 0.06, 0.075, mats.safety, X + 0.46, spreaderY, z, true, true);
  }
  addBox(group, 0.1, 0.1, 0.45, mats.safety, X - 0.31, spreaderY, trolleyZ, true, true);
  addBox(group, 0.1, 0.1, 0.45, mats.safety, X + 0.31, spreaderY, trolleyZ, true, true);

  // A container caught between ship and sky, suspended by four slender cables.
  const hanging = new THREE.Mesh(containerLib.geo40, containerLib.material.clone());
  hanging.material.color.set('#c15e43');
  hanging.position.set(X, 2.87, trolleyZ);
  hanging.rotation.y = 0.018;
  hanging.castShadow = true;
  hanging.receiveShadow = true;
  group.add(hanging);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      addBox(
        group,
        0.055,
        0.045,
        0.05,
        mats.darkSteel,
        X + sx * 0.45,
        3.095,
        trolleyZ + sz * 0.19,
        false,
        false
      );
    }
  }

  return { trolleyY, trolleyZ, spreaderY, hanging };
}

function makeMachinery(group, mats) {
  // Backreach machinery house.
  const house = addBox(group, 0.94, 0.46, 0.94, mats.machinery, X, 3.9, -2.68, true, true);
  house.name = 'crane-machinery-house';
  addBox(group, 0.98, 0.055, 0.98, mats.creamDark, X, 4.14, -2.68, true, true);
  for (let i = 0; i < 5; i++) {
    addBox(group, 0.5, 0.012, 0.02, mats.darkSteel, X, 4.01 + i * 0.032, -3.157, false, false);
  }
  addBox(group, 0.14, 0.28, 0.016, mats.darkSteel, X + 0.29, 3.82, -3.157, false, false);
  // Counterweight, hung out over the land side.
  addBox(group, 0.66, 0.28, 0.20, mats.darkSteel, X, 3.56, -3.02, true, true);
  addBox(group, 0.5, 0.06, 0.2, mats.creamDark, X, 3.72, -3.02, true, true);

  // Tiny stencil sign on the house.
  const sign = makeCraneSign('STS 07');
  sign.position.set(X + 0.03, 3.9, -2.209);
  sign.scale.set(1.2, 1.2, 1);
  group.add(sign);

  // Roof railing.
  const railMat = new THREE.LineBasicMaterial({ color: '#aeb5ad', transparent: true, opacity: 0.8 });
  const pts = [];
  const y = 4.21;
  const box = { x0: X - 0.48, x1: X + 0.48, z0: -3.16, z1: -2.19 };
  for (let i = 0; i < 6; i++) {
    const t = i / 5;
    const x = box.x0 + (box.x1 - box.x0) * t;
    pts.push(x, y - 0.2, box.z1, x, y, box.z1);
    pts.push(x, y, box.z1, x, y, box.z0);
  }
  for (let i = 0; i < 6; i++) {
    const t = i / 5;
    const z = box.z0 + (box.z1 - box.z0) * t;
    pts.push(box.x0, y - 0.2, z, box.x0, y, z);
    pts.push(box.x0, y, z, box.x1, y, z);
    pts.push(box.x1, y - 0.2, z, box.x1, y, z);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  const rails = new THREE.LineSegments(geo, railMat);
  rails.frustumCulled = false;
  group.add(rails);
}

function makeLadder(group, mats) {
  // An access ladder climbs the landside left leg.
  const x = X - LEG - 0.115;
  const z = RAIL_B + 0.13;
  const y0 = QY + 0.45;
  const y1 = QY + 2.6;
  addBox(group, 0.02, y1 - y0, 0.02, mats.safety, x - 0.12, (y0 + y1) / 2, z, false, false);
  addBox(group, 0.02, y1 - y0, 0.02, mats.safety, x + 0.12, (y0 + y1) / 2, z, false, false);
  for (let i = 0; i < 14; i++) {
    addBox(group, 0.27, 0.013, 0.018, mats.safety, x, y0 + i * 0.15, z, false, false);
  }
  addBox(group, 0.58, 0.03, 0.06, mats.safety, x, y1 + 0.03, z, false, false);
}

function makeCraneBoomFloodlights(group, mats) {
  for (const z of [0.0, 1.65]) {
    addBox(group, 0.12, 0.09, 0.1, mats.darkSteel, X - 0.38, 3.6, z, true, false);
    const lens = new THREE.Mesh(
      new THREE.PlaneGeometry(0.08, 0.06),
      new THREE.MeshBasicMaterial({ color: '#f0ddb0', transparent: true, opacity: 0.5, side: THREE.DoubleSide })
    );
    lens.rotation.y = -Math.PI / 2;
    lens.position.set(X - 0.443, 3.6, z);
    group.add(lens);
  }
}

export function buildCrane(containerLib) {
  const group = new THREE.Group();
  group.name = 'ship-to-shore-crane';

  const hazardTex = makeHazardTexture();
  const mats = {
    cream: new THREE.MeshStandardMaterial({
      color: '#dedacb',
      roughness: 0.48,
      metalness: 0.23,
      envMapIntensity: 0.68,
    }),
    creamDark: new THREE.MeshStandardMaterial({
      color: '#aeb1a7',
      roughness: 0.52,
      metalness: 0.30,
      envMapIntensity: 0.6,
    }),
    machinery: new THREE.MeshStandardMaterial({
      color: '#7d928a',
      roughness: 0.56,
      metalness: 0.25,
    }),
    safety: new THREE.MeshStandardMaterial({
      color: '#c99b3f',
      roughness: 0.5,
      metalness: 0.18,
    }),
    darkSteel: new THREE.MeshStandardMaterial({
      color: '#3b4240',
      roughness: 0.44,
      metalness: 0.62,
    }),
    steel: new THREE.MeshStandardMaterial({
      color: '#5b635d',
      roughness: 0.38,
      metalness: 0.72,
    }),
    glass: new THREE.MeshStandardMaterial({
      color: '#1d3032',
      roughness: 0.14,
      metalness: 0.55,
      envMapIntensity: 1.2,
    }),
    cable: new THREE.MeshStandardMaterial({
      color: '#303633',
      roughness: 0.35,
      metalness: 0.72,
    }),
    hazard: new THREE.MeshStandardMaterial({
      map: hazardTex,
      roughness: 0.42,
      metalness: 0.22,
    }),
  };

  const top = makePortal(group, mats);
  makeUpperFrame(group, top, mats);
  makeBoom(group, mats);
  makeTrolleyAndHoist(group, mats, containerLib);
  makeMachinery(group, mats);
  makeLadder(group, mats);
  makeCraneBoomFloodlights(group, mats);

  // A small service walkway and handrail at the base of the waterside portal.
  addBox(group, LEG * 2 - 0.2, 0.035, 0.42, mats.creamDark, X, QY + 0.29, RAIL_F + 0.36, false, true);

  group.userData = { hanging: null };
  group.traverse((obj) => {
    if (obj.isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });
  group.frustumCulled = false;
  return group;
}
