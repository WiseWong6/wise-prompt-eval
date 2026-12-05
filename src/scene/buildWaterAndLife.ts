import * as THREE from 'three';
import { MaterialPalette, SharedAnimeUniforms } from '../materials/toonMaterials';
import { createAnimeWaterMaterial } from '../materials/customShaders';
import {
  SeededRNG,
  createOrganicBlob,
  enableShadows,
  setLayerRecursive,
} from '../utils/rng';
import { computeRoadElevation } from './buildBase';

export interface AnimatedFish {
  group: THREE.Group;
  tail: THREE.Mesh;
  centerX: number;
  centerZ: number;
  baseY: number;
  radiusX: number;
  radiusZ: number;
  speed: number;
  phase: number;
  figureEight: boolean;
}

export interface WaterAndLifeResult {
  solidGroup: THREE.Group;
  transparentGroup: THREE.Group;
  update: (elapsed: number) => void;
}

function createFishMesh(
  bodyMat: THREE.Material,
  accentMat: THREE.Material,
  scale = 1.0
): { group: THREE.Group; tail: THREE.Mesh } {
  const g = new THREE.Group();

  // Plump stylized anime medaka / tiny koi body oriented facing +Z
  const bodyGeo = new THREE.SphereGeometry(0.11 * scale, 10, 8);
  bodyGeo.scale(0.68, 0.72, 1.85);
  const body = new THREE.Mesh(bodyGeo, bodyMat);
  g.add(body);

  // Cute accent dorsal spot
  const spot = new THREE.Mesh(
    new THREE.SphereGeometry(0.065 * scale, 8, 6),
    accentMat
  );
  spot.scale.set(0.85, 0.45, 1.15);
  spot.position.set(0, 0.055 * scale, 0.03 * scale);
  g.add(spot);

  // Delicate pectoral fins
  for (const side of [-1, 1]) {
    const fin = new THREE.Mesh(
      new THREE.BoxGeometry(0.11 * scale, 0.015 * scale, 0.07 * scale),
      accentMat
    );
    fin.position.set(side * 0.08 * scale, -0.01 * scale, 0.04 * scale);
    fin.rotation.y = side * -0.45;
    g.add(fin);
  }

  // Animated fanning tail fin
  const tailShape = new THREE.Shape();
  tailShape.moveTo(0, 0);
  tailShape.lineTo(-0.14 * scale, 0.095 * scale);
  tailShape.lineTo(-0.1 * scale, 0);
  tailShape.lineTo(-0.14 * scale, -0.095 * scale);
  tailShape.closePath();
  const tailGeo = new THREE.ShapeGeometry(tailShape);
  tailGeo.rotateY(Math.PI / 2);
  const tail = new THREE.Mesh(tailGeo, accentMat);
  tail.position.set(0, 0, -0.17 * scale);
  g.add(tail);

  return { group: g, tail };
}

export function buildWaterAndLife(
  mats: MaterialPalette,
  shared: SharedAnimeUniforms
): WaterAndLifeResult {
  const solidGroup = new THREE.Group();
  const transparentGroup = new THREE.Group();
  const rng = new SeededRNG(707);

  // =========================================================================
  // 1. SMOOTH RIVER COBBLESTONES / PEBBLES (鹅卵石) IN & AROUND THE POND
  // =========================================================================
  const pebbleMats = [mats.stonePebbleA, mats.stonePebbleB, mats.stonePebbleC];

  // Rim & shore cobblestones framing the clear street pond + spring creek
  const shoreCenters: [number, number][] = [];
  for (let i = 0; i < 34; i++) {
    const a = (i / 34) * Math.PI * 2;
    const rx = 2.05 + rng.range(-0.22, 0.25);
    const rz = 1.65 + rng.range(-0.22, 0.25);
    const px = 4.55 + Math.cos(a) * rx;
    const pz = 5.15 + Math.sin(a) * rz;
    if (px > 7.75 || pz > 7.75) continue;
    shoreCenters.push([px, pz]);
  }
  // Extra pebbles along the spring creek from manhole (2.4, 3.6) to pond
  for (let i = 0; i < 12; i++) {
    const t = i / 11;
    const side = i % 2 === 0 ? 1 : -1;
    shoreCenters.push([
      2.5 + t * 1.7 + rng.range(-0.18, 0.18),
      3.65 + t * 1.15 + side * rng.range(0.32, 0.56),
    ]);
  }
  // Submerged pebbles resting across the sunken pond floor!
  for (let i = 0; i < 24; i++) {
    const a = rng.range(0, Math.PI * 2);
    const r = rng.range(0.1, 1.55);
    shoreCenters.push([4.55 + Math.cos(a) * r, 5.15 + Math.sin(a) * r * 0.8]);
  }

  shoreCenters.forEach(([px, pz], idx) => {
    const groundY = computeRoadElevation(px, pz);
    const rad = rng.range(0.11, 0.27);
    const pebble = new THREE.Mesh(
      createOrganicBlob(rad, rad * rng.range(0.45, 0.65), rad * rng.range(0.8, 1.25), 2, 0.14, idx + 800),
      rng.pick(pebbleMats)
    );
    pebble.position.set(px, groundY + rad * 0.26, pz);
    pebble.rotation.y = rng.range(0, Math.PI * 2);
    solidGroup.add(pebble);
  });

  // =========================================================================
  // 2. AQUATIC PLANTS: WATER REEDS, CATTAILS & FLOATING LILY PADS (水生植物)
  // =========================================================================
  const reedClusters: [number, number, number][] = [
    [2.95, 5.85, 9],
    [3.55, 6.55, 7],
    [6.15, 3.95, 9],
    [6.45, 6.15, 8],
    [2.75, 4.35, 6],
    [5.35, 3.65, 7],
  ];

  for (const [rx, rz, blades] of reedClusters) {
    const baseY = computeRoadElevation(rx, rz);
    for (let b = 0; b < blades; b++) {
      const h = rng.range(0.65, 1.38);
      const bx = rx + rng.range(-0.28, 0.28);
      const bz = rz + rng.range(-0.28, 0.28);
      const blade = new THREE.Mesh(
        new THREE.ConeGeometry(0.032, h, 5),
        b % 2 === 0 ? mats.leafFern : mats.leafCanopyMid
      );
      blade.position.set(bx, baseY + h / 2, bz);
      blade.rotation.set(rng.range(-0.22, 0.22), rng.range(0, Math.PI), rng.range(-0.22, 0.22));
      solidGroup.add(blade);

      // Cute brown cattail spike on select tall reeds!
      if (b % 4 === 0 && h > 0.95) {
        const cattail = new THREE.Mesh(
          new THREE.CapsuleGeometry(0.038, 0.18, 4, 7),
          mats.woodDark
        );
        cattail.position.set(bx, baseY + h - 0.18, bz);
        solidGroup.add(cattail);
      }
    }
  }

  // Floating notched emerald lily pads + dainty water lily blossoms on the clear street pond!
  const lilySpecs: [number, number, number, boolean][] = [
    [3.65, 4.75, 0.3, true],
    [3.95, 4.45, 0.22, false],
    [5.45, 5.75, 0.34, true],
    [5.78, 5.45, 0.24, false],
    [4.95, 4.18, 0.26, false],
    [3.88, 6.08, 0.27, false],
  ];
  const lilyPads: THREE.Mesh[] = [];
  for (const [lx, lz, lr, hasFlower] of lilySpecs) {
    const padGeo = new THREE.CylinderGeometry(lr, lr, 0.025, 14, 1, false, 0.35, Math.PI * 1.85);
    const pad = new THREE.Mesh(padGeo, mats.mossBright);
    pad.position.set(lx, -0.055, lz);
    pad.rotation.y = rng.range(0, Math.PI * 2);
    solidGroup.add(pad);
    lilyPads.push(pad);

    if (hasFlower) {
      const flGroup = new THREE.Group();
      for (let p = 0; p < 6; p++) {
        const ang = (p / 6) * Math.PI * 2;
        const petal = new THREE.Mesh(
          new THREE.ConeGeometry(0.042, 0.13, 5),
          p % 2 === 0 ? mats.bougainvilleaB : mats.flowerWhite
        );
        petal.position.set(Math.cos(ang) * 0.05, 0.045, Math.sin(ang) * 0.05);
        petal.rotation.z = -Math.cos(ang) * 0.65;
        petal.rotation.x = Math.sin(ang) * 0.65;
        flGroup.add(petal);
      }
      const center = new THREE.Mesh(new THREE.SphereGeometry(0.036, 7, 6), mats.flowerYellow);
      center.position.y = 0.04;
      flGroup.add(center);
      flGroup.position.set(lx, -0.04, lz);
      solidGroup.add(flGroup);
    }
  }

  // =========================================================================
  // 3. SWIMMING SMALL FISH (几尾小鱼 — lively orange, gold & white medaka/koi!)
  // =========================================================================
  const fishes: AnimatedFish[] = [];
  const fishConfigs: {
    cx: number;
    cz: number;
    y: number;
    rx: number;
    rz: number;
    speed: number;
    phase: number;
    scale: number;
    fig8: boolean;
    bodyMat: THREE.Material;
    accentMat: THREE.Material;
  }[] = [
    { cx: 4.5, cz: 5.1, y: -0.26, rx: 1.05, rz: 0.72, speed: 0.52, phase: 0.0, scale: 1.05, fig8: false, bodyMat: mats.fishOrange, accentMat: mats.fishWhite },
    { cx: 4.75, cz: 5.25, y: -0.22, rx: 0.85, rz: 0.58, speed: -0.46, phase: 2.1, scale: 0.92, fig8: true, bodyMat: mats.fishGold, accentMat: mats.fishWhite },
    { cx: 4.2, cz: 4.95, y: -0.28, rx: 0.72, rz: 0.82, speed: 0.58, phase: 4.2, scale: 0.88, fig8: false, bodyMat: mats.fishWhite, accentMat: mats.fishOrange },
    { cx: 5.05, cz: 4.85, y: -0.23, rx: 0.68, rz: 0.52, speed: 0.62, phase: 1.3, scale: 0.82, fig8: false, bodyMat: mats.fishOrange, accentMat: mats.fishGold },
    { cx: 4.35, cz: 5.55, y: -0.24, rx: 0.88, rz: 0.48, speed: -0.55, phase: 3.6, scale: 0.85, fig8: false, bodyMat: mats.fishGold, accentMat: mats.fishOrange },
    { cx: 4.65, cz: 5.05, y: -0.3, rx: 0.55, rz: 0.45, speed: 0.68, phase: 5.1, scale: 0.78, fig8: true, bodyMat: mats.fishOrange, accentMat: mats.fishWhite },
  ];

  for (const cfg of fishConfigs) {
    const { group: fg, tail } = createFishMesh(cfg.bodyMat, cfg.accentMat, cfg.scale);
    solidGroup.add(fg);
    fishes.push({
      group: fg,
      tail,
      centerX: cfg.cx,
      centerZ: cfg.cz,
      baseY: cfg.y,
      radiusX: cfg.rx,
      radiusZ: cfg.rz,
      speed: cfg.speed,
      phase: cfg.phase,
      figureEight: cfg.fig8,
    });
  }

  // =========================================================================
  // 4. CRYSTAL-CLEAR WATER SURFACES (Layer 1 — Street Pond, Stream, Spillover & Interior Pond!)
  // =========================================================================
  // Street pond & stream water surface filling the exact recessed geometry cleanly!
  const pondWaterMat = createAnimeWaterMaterial(shared, {
    deepColor: 0x1f8f89,
    shallowColor: 0x9cecdf,
    opacity: 0.4,
    flowSpeed: 0.72,
    ripples: true,
    sparkle: 1.25,
  });

  // Main street clear pond plane
  const streetPondGeo = new THREE.PlaneGeometry(4.85, 4.1, 24, 24);
  streetPondGeo.rotateX(-Math.PI / 2);
  const streetPondMesh = new THREE.Mesh(streetPondGeo, pondWaterMat);
  streetPondMesh.position.set(4.65, -0.075, 5.15);
  setLayerRecursive(streetPondMesh, 1);
  transparentGroup.add(streetPondMesh);

  // Spring stream strip running from dislodged manhole (2.4, 3.6) into pond
  const streamInGeo = new THREE.PlaneGeometry(2.65, 1.25, 14, 8);
  streamInGeo.rotateX(-Math.PI / 2);
  const streamInMesh = new THREE.Mesh(streamInGeo, pondWaterMat);
  streamInMesh.position.set(3.22, -0.07, 4.15);
  streamInMesh.rotation.y = -0.58;
  setLayerRecursive(streamInMesh, 1);
  transparentGroup.add(streamInMesh);

  // Outflow stream reaching the front-right plinth edge (x = 8.0, z = 5.6)
  const streamOutGeo = new THREE.PlaneGeometry(2.4, 1.05, 12, 8);
  streamOutGeo.rotateX(-Math.PI / 2);
  const streamOutMesh = new THREE.Mesh(streamOutGeo, pondWaterMat);
  streamOutMesh.position.set(6.85, -0.08, 5.52);
  streamOutMesh.rotation.y = -0.18;
  setLayerRecursive(streamOutMesh, 1);
  transparentGroup.add(streamOutMesh);

  // Delicate glistening miniature waterfall spilling off the right plinth cutaway edge!
  const waterfallMat = createAnimeWaterMaterial(shared, {
    deepColor: 0x72e6e0,
    shallowColor: 0xe6fffc,
    opacity: 0.65,
    flowSpeed: 2.2,
    ripples: false,
    sparkle: 1.4,
  });
  const waterfallGeo = new THREE.PlaneGeometry(0.55, 2.2, 6, 16);
  // Subtle outward curve at top lip
  const wfPos = waterfallGeo.attributes.position;
  for (let i = 0; i < wfPos.count; i++) {
    const py = wfPos.getY(i);
    const t = (1.1 - py) / 2.2; // 0 at top, 1 at bottom
    wfPos.setZ(i, Math.sin(t * Math.PI * 0.5) * 0.14);
  }
  waterfallGeo.computeVertexNormals();
  const waterfall = new THREE.Mesh(waterfallGeo, waterfallMat);
  waterfall.rotation.y = Math.PI / 2;
  waterfall.position.set(8.02, -1.16, 5.68);
  setLayerRecursive(waterfall, 1);
  transparentGroup.add(waterfall);

  // INTERIOR FLOOR 1 SHALLOW POND (室内地面积水成浅塘)
  const interiorWaterMat = createAnimeWaterMaterial(shared, {
    deepColor: 0x3b9990,
    shallowColor: 0xc4f1e6,
    opacity: 0.28,
    flowSpeed: 0.36,
    ripples: true,
    sparkle: 1.15,
  });
  // Irregular, shallow puddle hugging the broken café tiles instead of a giant bubble.
  const pondShape = new THREE.Shape();
  const pondPoints: [number, number][] = [];
  for (let i = 0; i <= 30; i++) {
    const a = (i / 30) * Math.PI * 2;
    const wobble =
      1 +
      Math.sin(a * 3 + 1.2) * 0.17 +
      Math.cos(a * 5 - 0.7) * 0.08;
    const px = Math.cos(a) * 2.35 * wobble;
    const pz = Math.sin(a) * 1.55 * wobble;
    pondPoints.push([px, pz]);
    if (i === 0) pondShape.moveTo(px, pz);
    else pondShape.lineTo(px, pz);
  }
  const interiorPondGeo = new THREE.ShapeGeometry(pondShape, 24);
  interiorPondGeo.rotateX(-Math.PI / 2);
  const interiorPondMesh = new THREE.Mesh(interiorPondGeo, interiorWaterMat);
  interiorPondMesh.position.set(-1.35, 0.304, -1.55);
  setLayerRecursive(interiorPondMesh, 1);
  transparentGroup.add(interiorPondMesh);

  enableShadows(solidGroup, true, true);

  const update = (elapsed: number) => {
    for (const f of fishes) {
      const t = elapsed * f.speed + f.phase;
      const x = f.centerX + Math.cos(t) * f.radiusX;
      const z = f.figureEight
        ? f.centerZ + Math.sin(t * 2) * f.radiusZ * 0.72
        : f.centerZ + Math.sin(t) * f.radiusZ;

      // Tangent direction for smooth heading alignment
      const dx = -Math.sin(t) * f.radiusX * f.speed;
      const dz = f.figureEight
        ? Math.cos(t * 2) * 2 * f.radiusZ * 0.72 * f.speed
        : Math.cos(t) * f.radiusZ * f.speed;

      f.group.position.set(x, f.baseY + Math.sin(elapsed * 2.2 + f.phase) * 0.018, z);
      f.group.rotation.y = Math.atan2(dx, dz);
      // Lively tail wag!
      f.tail.rotation.y = Math.sin(elapsed * 9.5 + f.phase * 3) * 0.38;
    }

    // Subtle gentle float on lily pads
    lilyPads.forEach((pad, idx) => {
      pad.position.y = -0.055 + Math.sin(elapsed * 1.4 + idx * 1.1) * 0.008;
    });
  };

  return { solidGroup, transparentGroup, update };
}
