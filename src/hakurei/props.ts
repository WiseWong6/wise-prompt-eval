import * as THREE from 'three';
import { Materials } from './materials';
import {
  addBox,
  addCylinder,
  addPlane,
  addBeamBetween,
  batchDirectMeshes,
  roundedBox,
  setLayerRecursive,
} from './helpers';
import { canvasTexture, makeCanvas, RNG } from './textures';
import { createWaterMaterial, createWaterStreamMaterial, WaterUniforms } from './water';

export interface PropLantern {
  light: THREE.PointLight;
  material: THREE.MeshLambertMaterial;
  glow: THREE.Sprite;
  baseIntensity: number;
  phase: number;
}

export interface PropsAnimated {
  group: THREE.Group;
  ema: Array<{ pivot: THREE.Group; phase: number; axis: 'x' | 'z'; amp: number }>;
  omikuji: THREE.Group;
  shide: Array<{ pivot: THREE.Group; phase: number; amp: number }>;
  lanterns: PropLantern[];
  water: WaterUniforms;
}

function makeSignMaterial(text: string, vertical = false, width = 512, height = 160): THREE.MeshLambertMaterial {
  const [c, ctx] = makeCanvas(width, height);
  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, '#5a402e');
  grad.addColorStop(1, '#36251e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = 'rgba(219, 181, 108, 0.9)';
  ctx.lineWidth = 5;
  ctx.strokeRect(7, 7, width - 14, height - 14);
  ctx.fillStyle = '#efd8a5';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `600 ${vertical ? Math.min(width * 0.55, height * 0.78 / [...text].length) : Math.min(height * 0.52, width * 1.4 / Math.max(text.length, 1))}px "Hiragino Mincho ProN", "Yu Mincho", serif`;
  if (vertical) {
    const chars = [...text];
    const gap = (height * 0.78) / chars.length;
    chars.forEach((ch, i) => ctx.fillText(ch, width / 2, height * 0.11 + gap * (i + 0.5)));
  } else {
    ctx.fillText(text, width / 2, height * 0.52);
  }
  return new THREE.MeshLambertMaterial({ map: canvasTexture(c, { srgb: true }) });
}

function makeTorii(mats: Materials, animated: PropsAnimated): THREE.Group {
  const group = new THREE.Group();
  group.position.set(0, 0, 6.24);
  group.scale.setScalar(0.845);
  const baseY = 0.115;
  const pillarX = 1.78;
  const topY = 3.92;

  // Weathered foot stones.
  for (const side of [-1, 1] as const) {
    const foot = new THREE.Mesh(roundedBox(0.72, 0.24, 0.76, 0.07, 2), mats.stoneB);
    foot.position.set(side * pillarX, baseY + 0.12, 0);
    foot.castShadow = true;
    foot.receiveShadow = true;
    group.add(foot);
    const pad = new THREE.Mesh(roundedBox(0.5, 0.12, 0.52, 0.04, 2), mats.stoneD);
    pad.position.set(side * pillarX, baseY + 0.29, 0);
    group.add(pad);
  }

  // Slightly leaning vermilion pillars.
  for (const side of [-1, 1] as const) {
    addCylinder(group, mats.red, 0.17, 0.22, 3.45, side * pillarX, baseY + 2.02, 0, 14, {
      rz: side * 0.016,
      cast: true,
    });
    addCylinder(group, mats.redDark, 0.225, 0.225, 0.14, side * pillarX, baseY + 0.38, 0, 14, {
      cast: false,
    });
  }

  // Lower tie beam (nuki), upper tie beam (shimaki) and curved kasagi.
  addBox(group, mats.red, 4.35, 0.22, 0.24, 0, baseY + 2.53, 0, { rounded: 0.035, cast: true });
  addBox(group, mats.redDark, 4.65, 0.18, 0.28, 0, baseY + 3.26, 0, { rounded: 0.035, cast: true });
  addBox(group, mats.red, 4.95, 0.18, 0.3, 0, baseY + 3.43, 0, { rounded: 0.03, cast: true });
  addBox(group, mats.blackMetal, 5.45, 0.21, 0.38, 0, baseY + 3.68, 0, { rounded: 0.055, cast: true });
  // upturn ends of the kasagi
  for (const side of [-1, 1] as const) {
    addBox(group, mats.blackMetal, 1.18, 0.2, 0.38, side * 2.45, baseY + 3.78, 0, {
      rz: side * 0.12,
      rounded: 0.055,
      cast: true,
    });
    addBox(group, mats.blackMetal, 0.55, 0.3, 0.4, side * 3.02, baseY + 3.89, 0, {
      rz: side * 0.42,
      rounded: 0.05,
      cast: true,
    });
    addBox(group, mats.gold, 0.26, 0.12, 0.3, side * 2.95, baseY + 3.69, 0.08, {
      rounded: 0.03,
      cast: false,
    });
  }

  // Central tablet.
  addBox(group, mats.woodDark, 0.64, 0.76, 0.13, 0, baseY + 2.98, 0.02, {
    rounded: 0.025,
    cast: true,
  });
  addPlane(group, mats.toriiPlaque, 0.5, 0.64, 0, baseY + 2.98, 0.09);
  // Black caps at the beam tips.
  for (const side of [-1, 1] as const) {
    addCylinder(group, mats.blackMetal, 0.02, 0.02, 0.03, side * 2.83, baseY + 3.47, 0.17, 8, {
      rx: Math.PI / 2,
      cast: false,
    });
  }

  // Thin sacred rope with three shide.
  const ropePts: THREE.Vector3[] = [];
  for (let i = 0; i <= 20; i++) {
    const t = i / 20;
    ropePts.push(new THREE.Vector3(THREE.MathUtils.lerp(-2.12, 2.12, t), baseY + 3.18 - Math.sin(t * Math.PI) * 0.12, 0.1));
  }
  const rope = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ropePts), 32, 0.045, 6, false),
    mats.straw
  );
  rope.castShadow = true;
  group.add(rope);
  [-1.28, 0, 1.28].forEach((x, idx) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, baseY + 3.11, 0.1);
    for (let k = 0; k < 3; k++) {
      addBox(pivot, mats.paper, k === 1 ? 0.12 : 0.14, 0.16, 0.01, k === 1 ? 0.025 : -0.025, -0.11 - k * 0.15, 0.01, {
        rz: k === 1 ? -0.16 : 0.12,
        cast: true,
      });
    }
    group.add(pivot);
    animated.shide.push({ pivot, phase: idx * 1.73 + 0.4, amp: 0.16 });
  });

  // Weathering patches at the foot of each pillar.
  for (const side of [-1, 1] as const) {
    addBox(group, mats.redDark, 0.25, 0.28, 0.03, side * pillarX, baseY + 0.62, 0.2, {
      cast: false,
    });
  }

  batchDirectMeshes(group);
  return group;
}

function makeStoneLantern(
  mats: Materials,
  animated: PropsAnimated,
  x: number,
  z: number,
  scale: number,
  phase: number,
  withLight = true
): THREE.Group {
  const group = new THREE.Group();
  group.position.set(x, 0.115, z);
  group.scale.setScalar(scale);
  addCylinder(group, mats.stoneB, 0.38, 0.46, 0.15, 0, 0.075, 0, 6, { cast: true });
  addCylinder(group, mats.stoneC, 0.23, 0.35, 0.14, 0, 0.22, 0, 6, { cast: true });
  addCylinder(group, mats.stoneB, 0.12, 0.17, 0.66, 0, 0.6, 0, 6, { cast: true });
  addCylinder(group, mats.stoneC, 0.31, 0.18, 0.12, 0, 0.98, 0, 6, { cast: true });
  // Light chamber: four stone corner posts and warm paper.
  for (const [dx, dz] of [[-0.19, -0.19], [0.19, -0.19], [-0.19, 0.19], [0.19, 0.19]] as Array<[number, number]>) {
    addBox(group, mats.stoneB, 0.075, 0.36, 0.075, dx, 1.21, dz, { cast: true });
  }
  const chamberMat = mats.shojiLit.clone();
  (chamberMat as THREE.MeshLambertMaterial).color.set(0xffe2a2);
  chamberMat.emissive.set(0x8a4c1d);
  chamberMat.emissiveIntensity = 0.8;
  for (const [xOff, zOff, ry] of [
    [0, 0.2, 0],
    [0, -0.2, 0],
    [0.2, 0, Math.PI / 2],
    [-0.2, 0, Math.PI / 2],
  ] as Array<[number, number, number]>) {
    addPlane(group, chamberMat, 0.31, 0.31, xOff, 1.21, zOff, { ry, cast: false });
  }
  addCylinder(group, mats.stoneC, 0.44, 0.48, 0.08, 0, 1.43, 0, 6, { cast: true });
  const roof = new THREE.Mesh(new THREE.ConeGeometry(0.5, 0.42, 6), mats.stoneB);
  roof.position.y = 1.65;
  roof.castShadow = true;
  roof.receiveShadow = true;
  group.add(roof);
  addCylinder(group, mats.stoneC, 0.07, 0.12, 0.17, 0, 1.92, 0, 6, { cast: true });
  const moss = new THREE.Mesh(new THREE.DodecahedronGeometry(0.2, 0), mats.moss);
  moss.scale.set(1.3, 0.25, 1.1);
  moss.position.set(-0.22, 1.72, 0.1);
  group.add(moss);

  batchDirectMeshes(group);
  if (withLight) {
    const light = new THREE.PointLight(0xffb765, 0.38, 2.6, 1.9);
    light.position.set(0, 1.25, 0.08);
    light.castShadow = false;
    group.add(light);
    const glow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: mats.glow.map,
        color: 0xffbb73,
        transparent: true,
        opacity: 0.38,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    glow.scale.set(0.9, 0.9, 1);
    glow.position.set(0, 1.24, 0.11);
    glow.layers.set(1);
    group.add(glow);
    animated.lanterns.push({
      light,
      material: chamberMat,
      glow,
      baseIntensity: 0.38,
      phase,
    });
  }
  batchDirectMeshes(group);
  return group;
}

function makeChozuya(mats: Materials, animated: PropsAnimated, shared: WaterUniforms): THREE.Group {
  const group = new THREE.Group();
  group.position.set(-6.45, 0.115, 2.05);
  group.rotation.y = 0.18;
  const baseY = 0;

  // Raised stone floor.
  addBox(group, mats.stoneB, 2.65, 0.16, 2.1, 0, baseY + 0.08, 0, { rounded: 0.035, cast: true });
  addBox(group, mats.stoneD, 2.75, 0.08, 2.2, 0, baseY + 0.19, 0, { rounded: 0.03, cast: false });

  // Posts.
  for (const [x, z] of [[-1.1, -0.78], [1.1, -0.78], [-1.1, 0.78], [1.1, 0.78]] as Array<[number, number]>) {
    addCylinder(group, mats.woodDark, 0.07, 0.085, 2.06, x, baseY + 1.23, z, 8, { cast: true });
  }
  addBox(group, mats.woodDark, 2.4, 0.13, 0.15, 0, baseY + 2.15, 0.8, { rounded: 0.02, cast: true });
  addBox(group, mats.woodDark, 2.4, 0.13, 0.15, 0, baseY + 2.15, -0.8, { rounded: 0.02, cast: true });

  // Gable roof: two steep, deep-eaved planes.
  for (const side of [-1, 1] as const) {
    const slope = addBox(group, mats.roof, 3.1, 0.12, 1.38, 0, baseY + 2.57, side * 0.48, {
      rx: side * 0.58,
      rounded: 0.025,
      cast: true,
    });
    slope.receiveShadow = true;
    addBox(group, mats.woodDark, 3.12, 0.08, 0.16, 0, baseY + 2.16, side * 1.12, {
      cast: true,
    });
  }
  addBox(group, mats.roofRidge, 3.2, 0.12, 0.16, 0, baseY + 2.91, 0, { rounded: 0.025, cast: true });
  for (const side of [-1, 1] as const) {
    addBox(group, mats.woodDark, 0.12, 0.7, 0.12, side * 1.45, baseY + 2.38, 0.62, {
      rx: side * -0.4,
      cast: true,
    });
  }

  // Basin: four stone walls and clear water.
  addBox(group, mats.stoneD, 1.72, 0.5, 1.0, 0, baseY + 0.48, 0.06, { rounded: 0.035, cast: true });
  addBox(group, mats.stoneB, 1.82, 0.12, 1.1, 0, baseY + 0.76, 0.06, { rounded: 0.03, cast: false });
  addBox(group, mats.stoneC, 0.12, 0.42, 1.0, -0.8, baseY + 0.55, 0.06, { cast: false });
  addBox(group, mats.stoneC, 0.12, 0.42, 1.0, 0.8, baseY + 0.55, 0.06, { cast: false });
  addBox(group, mats.stoneC, 1.72, 0.42, 0.1, 0, baseY + 0.55, 0.55, { cast: false });
  const water = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.78), createWaterMaterial(shared));
  water.rotation.x = -Math.PI / 2;
  water.position.set(0, baseY + 0.63, 0.06);
  water.layers.set(1);
  water.renderOrder = 4;
  group.add(water);

  // Bamboo post and spout.
  addCylinder(group, mats.bamboo, 0.06, 0.07, 1.35, -0.68, baseY + 1.45, -0.5, 8, { cast: true });
  const spout = addCylinder(group, mats.bamboo, 0.052, 0.06, 0.65, -0.35, baseY + 1.55, -0.3, 8, {
    rz: Math.PI / 2 - 0.1,
    cast: true,
  });
  spout.rotation.y = 0.22;
  const stream = new THREE.Mesh(
    new THREE.CylinderGeometry(0.018, 0.028, 0.85, 8, 1, true),
    createWaterStreamMaterial(shared)
  );
  stream.position.set(-0.06, baseY + 1.12, -0.19);
  stream.layers.set(1);
  stream.renderOrder = 5;
  group.add(stream);

  // Ladles resting on a bamboo rail.
  addCylinder(group, mats.bamboo, 0.028, 0.03, 1.2, 0.98, baseY + 1.02, 0.42, 8, {
    rz: Math.PI / 2,
    cast: true,
  });
  for (let i = 0; i < 3; i++) {
    addCylinder(group, mats.bamboo, 0.018, 0.02, 0.52, 0.62 + i * 0.25, baseY + 1.02, 0.3, 7, {
      rx: Math.PI / 2,
      cast: false,
    });
    addCylinder(group, mats.bamboo, 0.065, 0.075, 0.08, 0.62 + i * 0.25, baseY + 1.02, 0.58, 10, {
      rx: Math.PI / 2,
      cast: false,
    });
  }

  // Sign.
  const signMat = makeSignMaterial('手水舎', false, 420, 140);
  addBox(group, mats.woodDark, 1.0, 0.34, 0.06, 0, baseY + 1.92, 0.84, { rounded: 0.02, cast: true });
  addPlane(group, signMat, 0.9, 0.26, 0, baseY + 1.92, 0.88, { cast: false });

  // Bamboo fence and mossy edge stones behind.
  for (let i = 0; i < 6; i++) {
    addCylinder(group, mats.bamboo, 0.035, 0.04, 1.1, -1.25 + i * 0.19, baseY + 0.65, -0.98, 6, { cast: true });
  }
  addCylinder(group, mats.bamboo, 0.025, 0.03, 1.1, -0.67, baseY + 0.62, -0.96, 6, {
    rz: Math.PI / 2,
    cast: false,
  });
  const rng = new RNG(7722);
  for (let i = 0; i < 7; i++) {
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(rng.range(0.08, 0.18), 0), mats.stoneMossy);
    rock.scale.y = 0.5;
    rock.position.set(rng.range(-1.2, 1.2), baseY + 0.24, rng.range(-1.15, -0.75));
    rock.castShadow = true;
    rock.receiveShadow = true;
    group.add(rock);
  }
  batchDirectMeshes(group);
  return group;
}

function makeOffice(mats: Materials): THREE.Group {
  const group = new THREE.Group();
  group.position.set(6.3, 0.115, -3.1);
  group.rotation.y = -0.06;
  group.scale.setScalar(0.82);

  // Stone foot and timber engawa.
  addBox(group, mats.stoneB, 4.0, 0.24, 3.05, 0, 0.12, 0, { rounded: 0.045, cast: true });
  addBox(group, mats.woodDark, 3.8, 0.16, 2.85, 0, 0.3, 0, { rounded: 0.03, cast: true });
  addBox(group, mats.floorWood, 3.86, 0.08, 2.92, 0, 0.42, 0, { cast: false });

  // Plaster walls with dark timber frame and lower boards.
  addBox(group, mats.plaster, 3.4, 1.82, 2.4, 0, 1.36, 0.02, { cast: true });
  addBox(group, mats.woodDark, 3.55, 0.48, 2.5, 0, 0.72, 0.02, { cast: true });
  for (const x of [-1.68, -0.85, 0.85, 1.68]) {
    addBox(group, mats.woodDark, 0.13, 1.5, 0.12, x, 1.46, 1.25, { cast: true });
  }
  addBox(group, mats.woodDark, 3.56, 0.13, 0.15, 0, 2.23, 1.25, { cast: true });
  addBox(group, mats.woodDark, 3.56, 0.13, 0.15, 0, 0.98, 1.25, { cast: true });

  // Sliding front door.
  addBox(group, mats.shojiLit, 1.32, 1.22, 0.06, -0.35, 1.62, 1.24, { cast: true });
  addBox(group, mats.woodDark, 1.42, 0.06, 0.08, -0.35, 2.24, 1.27, { cast: false });
  addBox(group, mats.woodDark, 1.42, 0.06, 0.08, -0.35, 1.0, 1.27, { cast: false });
  for (let i = 0; i < 3; i++) {
    addBox(group, mats.woodDark, 0.035, 1.2, 0.065, -0.88 + i * 0.53, 1.62, 1.28, { cast: false });
  }
  for (let i = 0; i < 4; i++) {
    addBox(group, mats.woodDark, 1.35, 0.03, 0.065, -0.35, 1.16 + i * 0.3, 1.28, { cast: false });
  }
  // Right side window.
  addBox(group, mats.shoji, 0.9, 0.8, 0.05, 1.35, 1.72, 1.24, { cast: false });
  for (let i = 0; i < 3; i++) {
    addBox(group, mats.woodDark, 0.025, 0.8, 0.06, 1.14 + i * 0.21, 1.72, 1.27, { cast: false });
  }
  for (let i = 0; i < 3; i++) {
    addBox(group, mats.woodDark, 0.92, 0.025, 0.06, 1.35, 1.5 + i * 0.22, 1.27, { cast: false });
  }

  // Framed sign over the door.
  const signMat = makeSignMaterial('社務所', false, 600, 160);
  addBox(group, mats.woodDark, 1.62, 0.42, 0.08, -0.35, 2.55, 1.28, { rounded: 0.02, cast: true });
  addPlane(group, signMat, 1.5, 0.34, -0.35, 2.55, 1.33, { cast: false });

  // Side lattice windows and heavy timber framing keep the reverse angle complete.
  for (const side of [-1, 1] as const) {
    const sx = side * 1.72;
    addBox(group, mats.woodDark, 0.09, 0.12, 2.5, sx, 2.18, 0, { cast: true });
    addBox(group, mats.woodDark, 0.09, 0.12, 2.5, sx, 1.18, 0, { cast: true });
    for (const z of [-0.95, 0.95]) {
      addBox(group, mats.woodDark, 0.1, 1.1, 0.12, sx, 1.68, z, { cast: true });
    }
    addBox(group, mats.shoji, 0.05, 0.78, 1.18, sx + side * 0.06, 1.67, 0, { cast: false });
    for (let i = 0; i < 3; i++) {
      addBox(group, mats.woodDark, 0.035, 0.8, 0.025, sx + side * 0.09, 1.67, -0.38 + i * 0.38, {
        cast: false,
      });
    }
    for (let i = 0; i < 3; i++) {
      addBox(group, mats.woodDark, 0.035, 0.025, 1.2, sx + side * 0.09, 1.42 + i * 0.25, 0, {
        cast: false,
      });
    }
    // Gable vent above the side wall.
    addBox(group, mats.woodDark, 0.08, 0.46, 0.86, sx + side * 0.04, 2.72, 0, {
      rounded: 0.02,
      cast: true,
    });
    addBox(group, mats.shoji, 0.05, 0.3, 0.68, sx + side * 0.095, 2.72, 0, { cast: false });
    for (let i = -1; i <= 1; i++) {
      addBox(group, mats.woodDark, 0.03, 0.32, 0.025, sx + side * 0.12, 2.72, i * 0.22, { cast: false });
    }
  }
  // Gable roof (deep front/back eaves).
  for (const side of [-1, 1] as const) {
    addBox(group, mats.roof, 4.18, 0.14, 1.78, 0, 2.9, side * 0.68, {
      rx: side * 0.56,
      rounded: 0.03,
      cast: true,
    });
    addBox(group, mats.woodDark, 4.2, 0.08, 0.16, 0, 2.45, side * 1.46, { cast: true });
  }
  addBox(group, mats.roofRidge, 4.3, 0.14, 0.18, 0, 3.35, 0, { rounded: 0.03, cast: true });
  for (const side of [-1, 1] as const) {
    addBox(group, mats.gold, 0.08, 0.08, 0.08, side * 2.08, 3.4, 0, { cast: false });
  }
  // Small side awning and firewood.
  addBox(group, mats.woodDark, 0.7, 0.08, 2.2, 2.02, 1.75, -0.1, {
    rz: -0.3,
    cast: true,
  });
  for (let i = 0; i < 6; i++) {
    addCylinder(group, mats.woodPale, 0.06, 0.06, 0.72, 2.16, 0.8 + (i % 3) * 0.12, -0.75 + Math.floor(i / 3) * 0.15, 6, {
      rx: Math.PI / 2,
      cast: true,
    });
  }

  // Bench, bucket, potted plant, leaning broom.
  addBox(group, mats.wood, 1.18, 0.09, 0.35, -1.0, 0.58, 1.75, { rounded: 0.02, cast: true });
  for (const x of [-1.48, -0.52]) {
    addBox(group, mats.woodDark, 0.08, 0.36, 0.28, x, 0.4, 1.75, { cast: true });
  }
  // The engawa bench doubles as a place to leave a pair of sandals.
  addBox(group, mats.straw, 0.3, 0.04, 0.18, -1.25, 0.63, 1.75, { rounded: 0.01, cast: false });
  addBox(group, mats.straw, 0.3, 0.04, 0.18, -0.78, 0.63, 1.75, { rounded: 0.01, cast: false });
  addCylinder(group, mats.woodDark, 0.18, 0.22, 0.32, 1.65, 0.28, 1.65, 12, { cast: true });
  addCylinder(group, mats.blackMetal, 0.19, 0.19, 0.03, 1.65, 0.45, 1.65, 12, { cast: false });
  addCylinder(group, mats.woodDark, 0.08, 0.1, 0.32, 1.65, 0.2, 1.65, 8, { cast: false });
  // potted shrub
  addCylinder(group, mats.woodDark, 0.17, 0.22, 0.28, -1.62, 0.26, 1.68, 10, { cast: true });
  const shrub = new THREE.Mesh(new THREE.DodecahedronGeometry(0.3, 1), mats.bushLight);
  shrub.scale.set(0.8, 1.1, 0.8);
  shrub.position.set(-1.62, 0.55, 1.68);
  shrub.castShadow = true;
  group.add(shrub);
  const broomHandle = addCylinder(group, mats.bamboo, 0.025, 0.03, 2.05, 1.82, 1.2, 1.0, 7, {
    rz: -0.24,
    cast: true,
  });
  const broomHead = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.38, 8), mats.straw);
  broomHead.position.set(1.57, 0.24, 1.0);
  broomHead.rotation.z = Math.PI - 0.24;
  broomHead.castShadow = true;
  group.add(broomHead);

  batchDirectMeshes(group);
  return group;
}

function makeEmaRack(mats: Materials, animated: PropsAnimated): THREE.Group {
  const group = new THREE.Group();
  group.position.set(-5.35, 0.115, 4.3);
  group.rotation.y = 0.26;
  const rng = new RNG(3009);

  addBox(group, mats.woodDark, 2.5, 0.12, 0.45, 0, 0.06, 0, { rounded: 0.02, cast: true });
  for (const x of [-1.05, 1.05]) {
    addBox(group, mats.woodDark, 0.12, 1.8, 0.12, x, 0.95, 0, { cast: true });
    addBox(group, mats.gold, 0.15, 0.08, 0.15, x, 1.88, 0, { rounded: 0.02, cast: false });
  }
  addBox(group, mats.woodDark, 2.5, 0.1, 0.32, 0, 1.88, 0, { rounded: 0.02, cast: true });
  addBox(group, mats.woodDark, 2.35, 0.07, 0.07, 0, 1.12, 0, { cast: false });
  // small pitched hood
  for (const side of [-1, 1] as const) {
    addBox(group, mats.roofDark, 2.6, 0.07, 0.42, 0, 2.02, side * 0.14, {
      rx: side * 0.48,
      cast: true,
    });
  }
  // sign
  const signMat = makeSignMaterial('絵馬', false, 340, 140);
  addBox(group, mats.woodDark, 0.92, 0.3, 0.05, 0, 1.64, 0.18, { cast: true });
  addPlane(group, signMat, 0.82, 0.24, 0, 1.64, 0.213, { cast: false });

  // 3 rows of hanging votive plaques.
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 4; col++) {
      const pivot = new THREE.Group();
      const x = -0.9 + col * 0.6 + (row % 2 ? 0.12 : 0);
      const y = 1.72 - row * 0.35;
      pivot.position.set(x, y, 0.2);
      const string = addCylinder(pivot, mats.rope, 0.004, 0.004, 0.11, 0, -0.05, 0, 4, { cast: false });
      string.rotation.z = rng.range(-0.08, 0.08);
      const mat = mats.ema[rng.int(0, mats.ema.length - 1)];
      const board = addPlane(pivot, mat, 0.31, 0.24, 0, -0.2, 0, {
        rz: rng.range(-0.05, 0.05),
        cast: true,
      });
      board.receiveShadow = false;
      addBox(pivot, mats.woodPale, 0.32, 0.25, 0.018, 0, -0.21, -0.012, {
        rx: 0,
        cast: false,
      });
      group.add(pivot);
      animated.ema.push({
        pivot,
        phase: row * 1.7 + col * 0.93 + rng.range(0, 1),
        axis: rng.chance(0.5) ? 'x' : 'z',
        amp: rng.range(0.035, 0.075),
      });
    }
  }

  // A couple of spare plaques and a small offering box.
  addBox(group, mats.wood, 0.44, 0.33, 0.06, 0.92, 0.2, 0.28, {
    ry: 0.3,
    cast: true,
  });
  addCylinder(group, mats.woodDark, 0.12, 0.15, 0.26, -1.12, 0.14, 0.35, 8, { cast: true });
  batchDirectMeshes(group);
  return group;
}

function makeOmikujiRack(mats: Materials, animated: PropsAnimated): THREE.Group {
  const group = new THREE.Group();
  group.position.set(5.18, 0.115, 0.46);
  group.rotation.y = -0.32;
  const rng = new RNG(1441);

  addBox(group, mats.woodDark, 1.7, 0.12, 0.5, 0, 0.06, 0, { rounded: 0.02, cast: true });
  for (const x of [-0.72, 0.72]) {
    addBox(group, mats.woodDark, 0.09, 1.78, 0.09, x, 0.95, 0, { cast: true });
  }
  addBox(group, mats.woodDark, 1.65, 0.09, 0.12, 0, 1.82, 0, { cast: true });
  for (const side of [-1, 1] as const) {
    addBox(group, mats.roofDark, 1.85, 0.06, 0.36, 0, 1.94, side * 0.12, {
      rx: side * 0.45,
      cast: true,
    });
  }
  const signMat = makeSignMaterial('御神籤', false, 420, 140);
  addBox(group, mats.woodDark, 1.04, 0.26, 0.05, 0, 1.58, 0.18, { cast: true });
  addPlane(group, signMat, 0.95, 0.21, 0, 1.58, 0.213, { cast: false });

  const papers = new THREE.Group();
  papers.position.set(0, 1.44, 0.2);
  addCylinder(papers, mats.woodDark, 0.025, 0.025, 1.4, 0, 0, 0, 6, { rz: Math.PI / 2, cast: false });
  for (let i = 0; i < 22; i++) {
    const x = rng.range(-0.66, 0.66);
    const len = rng.range(0.28, 0.44);
    const paper = addPlane(papers, mats.paper, 0.075, len, x, -0.12 - len / 2, rng.range(-0.02, 0.04), {
      rz: rng.range(-0.08, 0.08),
      cast: true,
    });
    paper.material = mats.paper;
    addCylinder(papers, mats.paper, 0.012, 0.012, 0.06, x, -0.05, 0, 4, { cast: false });
  }
  group.add(papers);
  animated.omikuji = papers;
  batchDirectMeshes(group);
  return group;
}

function makeNoticeBoard(mats: Materials): THREE.Group {
  const group = new THREE.Group();
  group.position.set(-7.0, 0.115, 6.7);
  group.rotation.y = 0.32;
  addBox(group, mats.woodDark, 0.1, 1.74, 0.1, -0.6, 0.87, 0, { cast: true });
  addBox(group, mats.woodDark, 0.1, 1.74, 0.1, 0.6, 0.87, 0, { cast: true });
  addBox(group, mats.wood, 1.42, 0.96, 0.08, 0, 1.3, 0, { rounded: 0.025, cast: true });
  addPlane(group, mats.notice, 1.22, 0.8, 0, 1.3, 0.05);
  for (const side of [-1, 1] as const) {
    addBox(group, mats.roofDark, 1.7, 0.06, 0.34, 0, 1.86, side * 0.12, {
      rx: side * 0.45,
      cast: true,
    });
  }
  // Small wooden arrow sign.
  addBox(group, mats.woodDark, 0.72, 0.26, 0.05, 1.1, 0.8, 0.08, {
    ry: -0.28,
    rounded: 0.02,
    cast: true,
  });
  const arrowMat = makeSignMaterial('参道', false, 320, 130);
  addPlane(group, arrowMat, 0.64, 0.19, 1.11, 0.8, 0.113, { ry: -0.28, cast: false });
  batchDirectMeshes(group);
  return group;
}

function makeFence(mats: Materials): THREE.Group {
  const group = new THREE.Group();
  const rng = new RNG(9882);
  // Low wooden boundary fences leave the miniature open and readable.
  for (const side of [-1, 1] as const) {
    const x = side * 8.45;
    for (let i = 0; i < 7; i++) {
      const z = 7.4 - i * 1.7;
      addBox(group, mats.woodDark, 0.12, 1.08, 0.12, x, 0.57, z, {
        ry: rng.range(-0.03, 0.03),
        cast: true,
      });
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.12, 4), mats.woodDark);
      cap.position.set(x, 1.17, z);
      cap.rotation.y = Math.PI / 4;
      cap.castShadow = true;
      group.add(cap);
      if (i < 6) {
        addBox(group, mats.wood, 0.08, 0.08, 1.75, x, 0.88, z - 0.84, { cast: true });
        addBox(group, mats.wood, 0.08, 0.07, 1.75, x, 0.52, z - 0.84, { cast: true });
        for (let s = 0; s < 4; s++) {
          addBox(group, mats.wood, 0.06, 0.78, 0.05, x, 0.61, z - 0.26 - s * 0.39, {
            cast: false,
          });
        }
      }
    }
  }
  // Rear fence is mostly obscured by trees, but gives the courtyard a proper edge.
  for (let i = 0; i < 11; i++) {
    const x = -8.2 + i * 1.64;
    addBox(group, mats.woodDark, 0.11, 0.9, 0.11, x, 0.5, -8.25, { cast: true });
    if (i < 10) {
      addBox(group, mats.wood, 1.68, 0.07, 0.07, x + 0.82, 0.8, -8.25, { cast: true });
      addBox(group, mats.wood, 1.68, 0.06, 0.06, x + 0.82, 0.55, -8.25, { cast: true });
    }
  }
  batchDirectMeshes(group);
  return group;
}

function makeStoneStele(mats: Materials): THREE.Group {
  const group = new THREE.Group();
  group.position.set(3.0, 0.115, 7.65);
  group.rotation.y = -0.1;
  addBox(group, mats.stoneD, 0.9, 0.14, 0.55, 0, 0.07, 0, { rounded: 0.025, cast: true });
  const stele = new THREE.Mesh(roundedBox(0.55, 1.2, 0.22, 0.05, 2), mats.stoneB);
  stele.position.set(0, 0.74, 0);
  stele.rotation.z = 0.02;
  stele.castShadow = true;
  stele.receiveShadow = true;
  group.add(stele);
  const label = makeSignMaterial('博麗神社', true, 150, 420);
  addPlane(group, label, 0.4, 0.95, 0, 0.74, 0.118, { cast: false });
  batchDirectMeshes(group);
  return group;
}

function makeHokora(mats: Materials): THREE.Group {
  const group = new THREE.Group();
  group.position.set(4.1, 0.78, -8.05);
  group.rotation.y = -0.18;
  group.scale.setScalar(0.8);
  addBox(group, mats.stoneB, 1.6, 0.18, 1.25, 0, 0.09, 0, { rounded: 0.03, cast: true });
  addBox(group, mats.stoneD, 1.85, 0.1, 1.45, 0, 0.03, 0, { rounded: 0.03, cast: false });
  // miniature honden
  addBox(group, mats.stoneC, 1.1, 0.45, 0.9, 0, 0.4, 0, { rounded: 0.03, cast: true });
  addBox(group, mats.woodDark, 0.85, 0.12, 0.75, 0, 0.68, 0, { rounded: 0.02, cast: true });
  addBox(group, mats.red, 0.68, 0.8, 0.56, 0, 1.1, 0, { rounded: 0.02, cast: true });
  addBox(group, mats.shoji, 0.34, 0.44, 0.57, 0, 1.1, 0.01, { cast: false });
  for (const side of [-1, 1] as const) {
    addBox(group, mats.roof, 0.92, 0.09, 0.48, 0, 1.58, side * 0.18, {
      rx: side * 0.56,
      rounded: 0.02,
      cast: true,
    });
  }
  addBox(group, mats.roofRidge, 1.02, 0.1, 0.12, 0, 1.8, 0, { rounded: 0.02, cast: true });
  const plaqueMat = makeSignMaterial('祠', true, 120, 200);
  addBox(group, mats.woodDark, 0.26, 0.36, 0.04, 0, 1.4, 0.3, { cast: true });
  addPlane(group, plaqueMat, 0.2, 0.28, 0, 1.4, 0.325, { cast: false });
  for (const side of [-1, 1] as const) {
    addCylinder(group, mats.stoneD, 0.22, 0.28, 0.12, side * 0.64, 0.22, -0.4, 6, { cast: true });
  }
  batchDirectMeshes(group);
  return group;
}

function makeBarrel(mats: Materials, x: number, y: number, z: number, scale = 1): THREE.Group {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  group.scale.setScalar(scale);
  addCylinder(group, mats.wood, 0.25, 0.3, 0.7, 0, 0.35, 0, 14, { cast: true });
  for (const yy of [0.12, 0.35, 0.58]) {
    addCylinder(group, mats.blackMetal, 0.292, 0.292, 0.025, 0, yy, 0, 14, { cast: false });
  }
  addCylinder(group, mats.woodDark, 0.27, 0.27, 0.02, 0, 0.71, 0, 14, { cast: false });
  return group;
}

export function buildProps(mats: Materials, shared: WaterUniforms): PropsAnimated {
  const group = new THREE.Group();
  const animated: PropsAnimated = {
    group,
    ema: [],
    omikuji: new THREE.Group(),
    shide: [],
    lanterns: [],
    water: shared,
  };

  group.add(makeTorii(mats, animated));
  group.add(makeStoneLantern(mats, animated, -2.72, 4.62, 1.0, 0.2));
  group.add(makeStoneLantern(mats, animated, 2.72, 4.62, 1.0, 2.1));
  group.add(makeStoneLantern(mats, animated, -4.9, 1.95, 0.8, 4.1, false));
  group.add(makeStoneLantern(mats, animated, 4.5, 1.15, 0.78, 1.1, false));
  group.add(makeStoneLantern(mats, animated, -2.15, 7.7, 0.55, 2.6, false));
  group.add(makeStoneLantern(mats, animated, 2.15, 7.7, 0.55, 5.2, false));
  group.add(makeChozuya(mats, animated, shared));
  group.add(makeOffice(mats));
  group.add(makeEmaRack(mats, animated));
  group.add(makeOmikujiRack(mats, animated));
  group.add(makeNoticeBoard(mats));
  group.add(makeFence(mats));
  group.add(makeStoneStele(mats));
  group.add(makeHokora(mats));

  // Barrels and small utility props around the office / shrine side.
  group.add(makeBarrel(mats, 4.95, 1.17, -1.15, 0.9));
  group.add(makeBarrel(mats, 5.15, 1.17, -1.8, 0.82));
  group.add(makeBarrel(mats, 7.55, 0.115, -0.7, 0.85));
  // A wooden notice / donation sign near the sando.
  group.add(
    (() => {
      const sign = new THREE.Group();
      sign.position.set(2.0, 0.115, 7.1);
      sign.rotation.y = -0.24;
      addBox(sign, mats.woodDark, 0.08, 1.12, 0.08, -0.42, 0.56, 0, { cast: true });
      addBox(sign, mats.woodDark, 0.08, 1.12, 0.08, 0.42, 0.56, 0, { cast: true });
      addBox(sign, mats.wood, 1.0, 0.52, 0.07, 0, 0.9, 0, { rounded: 0.02, cast: true });
      const mat = makeSignMaterial('奉納', false, 320, 150);
      addPlane(sign, mat, 0.9, 0.43, 0, 0.9, 0.045, { cast: false });
      return sign;
    })()
  );


  // A low bench in the cherry shade.
  const bench = new THREE.Group();
  bench.position.set(6.1, 0.115, 6.45);
  bench.rotation.y = -0.35;
  addBox(bench, mats.wood, 1.5, 0.09, 0.44, 0, 0.48, 0, { rounded: 0.02, cast: true });
  for (const x of [-0.58, 0.58]) {
    addBox(bench, mats.woodDark, 0.1, 0.42, 0.34, x, 0.25, 0, { cast: true });
  }
  addBox(bench, mats.woodPale, 1.34, 0.02, 0.1, 0, 0.535, 0.13, { cast: false });
  group.add(bench);

  // Soft contact blobs to seat props on the gravel.
  const shadowMat = mats.blobShadow;
  for (const [x, z, rx, rz] of [
    [0, 6.1, 2.6, 0.7],
    [-6.45, 2.05, 1.7, 1.35],
    [6.12, -2.76, 2.4, 1.85],
    [-5.35, 4.3, 1.6, 0.55],
    [5.18, 0.46, 1.1, 0.45],
    [0, -2.7, 6.3, 4.2],
  ] as Array<[number, number, number, number]>) {
    const blob = new THREE.Mesh(new THREE.PlaneGeometry(rx * 2, rz * 2), shadowMat.clone());
    (blob.material as THREE.MeshBasicMaterial).opacity = 0.26;
    blob.rotation.x = -Math.PI / 2;
    blob.position.set(x, 0.128, z);
    blob.renderOrder = 1;
    blob.layers.set(1);
    group.add(blob);
  }

  const rng = new RNG(5518);
  // Small stone cairns at the courtyard edges.
  for (const [cx, cz, n] of [
    [-7.35, 5.35, 4],
    [7.4, 7.1, 3],
    [-2.95, 7.95, 3],
  ] as Array<[number, number, number]>) {
    const pile = new THREE.Group();
    pile.position.set(cx, 0.125, cz);
    for (let i = 0; i < n; i++) {
      const rock = new THREE.Mesh(
        new THREE.DodecahedronGeometry(rng.range(0.1, 0.18) * (1 - i * 0.13), 0),
        rng.chance(0.5) ? mats.stoneC : mats.stoneMossy
      );
      rock.scale.set(1.15, 0.72, 1.0);
      rock.position.set(rng.range(-0.08, 0.08), 0.1 + i * 0.14, rng.range(-0.08, 0.08));
      rock.rotation.set(rng.range(0, 1), rng.range(0, 3), rng.range(0, 1));
      rock.castShadow = true;
      rock.receiveShadow = true;
      pile.add(rock);
    }
    group.add(pile);
  }

  // A few small mossy stones on the paths.
  for (let i = 0; i < 16; i++) {
    const x = rng.range(-8.2, 8.2);
    const z = rng.range(-8.4, 8.3);
    if (Math.abs(x) < 1.6 && z > 1.6) continue;
    const rock = new THREE.Mesh(
      new THREE.DodecahedronGeometry(rng.range(0.05, 0.16), 0),
      rng.chance(0.55) ? mats.stoneD : mats.stoneMossy
    );
    rock.scale.set(1.2, 0.5, 1.0);
    rock.position.set(x, 0.14, z);
    rock.castShadow = true;
    rock.receiveShadow = true;
    group.add(rock);
  }

  return animated;
}
