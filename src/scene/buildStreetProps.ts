import * as THREE from 'three';
import { MaterialPalette } from '../materials/toonMaterials';
import { createAnimeGlassMaterial } from '../materials/customShaders';
import {
  SeededRNG,
  createOrganicBlob,
  createTaperedTube,
  createAnimeLeafGeo,
  enableShadows,
  setLayerRecursive,
} from '../utils/rng';
import { createFernCluster, createWildflowerTuft } from './buildInterior';

export interface StreetPropsResult {
  group: THREE.Group;
  transparentGroup: THREE.Group;
}

/**
 * Helper: build a sagging catenary power wire covered in climbing vine garlands!
 */
function addVineDrapedWire(
  parent: THREE.Group,
  mats: MaterialPalette,
  rng: SeededRNG,
  start: THREE.Vector3,
  end: THREE.Vector3,
  sag: number,
  vineDensity = 1.0
): void {
  const pts: THREE.Vector3[] = [];
  const steps = 12;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const p = new THREE.Vector3().lerpVectors(start, end, t);
    p.y -= Math.sin(t * Math.PI) * sag;
    pts.push(p);
  }
  const wire = new THREE.Mesh(
    createTaperedTube(pts, 0.018, 0.018, 16, 4),
    mats.wireDark
  );
  parent.add(wire);

  // Vines using the sagging power line as a trellis!
  const curve = new THREE.CatmullRomCurve3(pts);
  const count = Math.floor(14 * vineDensity);
  const leafGeo = createAnimeLeafGeo(0.16);

  for (let i = 1; i < count; i++) {
    const t = i / count;
    const pt = curve.getPointAt(t);

    // Leaf cluster hugging the wire
    for (let k = 0; k < 2; k++) {
      const leaf = new THREE.Mesh(
        leafGeo,
        rng.chance(0.4) ? mats.leafCanopyLight : mats.leafVine
      );
      leaf.position.copy(pt).add(
        new THREE.Vector3(rng.range(-0.1, 0.1), rng.range(-0.12, 0.06), rng.range(-0.1, 0.1))
      );
      leaf.scale.set(1.15, 0.55, 0.85);
      leaf.rotation.set(rng.range(0, 3), rng.range(0, 3), rng.range(0, 3));
      parent.add(leaf);
    }

    // Occasional hanging vine tendril trailing down from the wire
    if (rng.chance(0.45)) {
      const dropLen = rng.range(0.55, 1.35);
      const tPts = [
        pt.clone(),
        pt.clone().add(new THREE.Vector3(rng.range(-0.08, 0.08), -dropLen * 0.5, rng.range(-0.08, 0.08))),
        pt.clone().add(new THREE.Vector3(rng.range(-0.12, 0.12), -dropLen, rng.range(-0.12, 0.12))),
      ];
      const tendril = new THREE.Mesh(
        createTaperedTube(tPts, 0.016, 0.008, 6, 4),
        mats.mossDeep
      );
      parent.add(tendril);
      for (let l = 1; l <= 4; l++) {
        const lp = new THREE.Vector3().lerpVectors(tPts[0], tPts[2], l / 4);
        const ll = new THREE.Mesh(
          leafGeo,
          rng.chance(0.18) ? mats.bougainvilleaB : mats.leafVine
        );
        ll.position.copy(lp).add(new THREE.Vector3(rng.range(-0.06, 0.06), 0, rng.range(-0.06, 0.06)));
        ll.scale.set(0.85, 0.45, 0.75);
        ll.rotation.set(rng.range(0, 3), rng.range(0, 3), rng.range(0, 3));
        parent.add(ll);
      }
    }
  }
}

export function buildStreetProps(mats: MaterialPalette): StreetPropsResult {
  const group = new THREE.Group();
  const transparentGroup = new THREE.Group();
  const rng = new SeededRNG(606);
  const glassMat = createAnimeGlassMaterial();

  // =========================================================================
  // 1. BROKEN PEDESTRIAN OVERPASS SEGMENT (断裂的天桥残段 — 歩道橋)
  // =========================================================================
  const overpass = new THREE.Group();
  const deckY = 4.2;
  const deckLen = 5.4;

  // Main concrete-and-steel snapped walkway deck spanning x in [1.9, 7.3] at z = -4.65
  const deckSlab = new THREE.Mesh(
    new THREE.BoxGeometry(deckLen, 0.34, 1.85),
    mats.concreteDark
  );
  deckSlab.position.set(4.55, deckY, -4.65);
  deckSlab.rotation.z = -0.04; // sagging slightly toward the broken right end!
  overpass.add(deckSlab);

  // Steel I-beam girders underneath deck (protruding past the snapped concrete break!)
  for (const bz of [-5.25, -4.05]) {
    const beam = new THREE.Mesh(
      new THREE.BoxGeometry(deckLen + 0.55, 0.28, 0.16),
      mats.steelTeal
    );
    beam.position.set(4.78, deckY - 0.25, bz);
    beam.rotation.z = -0.04;
    overpass.add(beam);
  }

  // Supporting steel H-pillar grounded on sidewalk at (2.45, 0.24, -4.65)
  const pierCol = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, deckY - 0.35, 0.46),
    mats.steelTeal
  );
  pierCol.position.set(2.45, (deckY - 0.35) / 2 + 0.24, -4.65);
  overpass.add(pierCol);
  const pierCap = new THREE.Mesh(
    new THREE.BoxGeometry(0.68, 0.32, 1.75),
    mats.concrete
  );
  pierCap.position.set(2.45, deckY - 0.35, -4.65);
  overpass.add(pierCap);
  const pierFoot = new THREE.Mesh(
    new THREE.BoxGeometry(0.75, 0.36, 0.75),
    mats.concreteDark
  );
  pierFoot.position.set(2.45, 0.42, -4.65);
  overpass.add(pierFoot);

  // Rusted teal Japanese overpass railings along both sides (broken & bent at right end!)
  for (const rz of [-5.52, -3.78]) {
    const topRail = new THREE.Mesh(
      new THREE.BoxGeometry(deckLen - 0.3, 0.07, 0.07),
      mats.steelTeal
    );
    topRail.position.set(4.42, deckY + 0.92, rz);
    topRail.rotation.z = -0.05;
    overpass.add(topRail);

    const midRail = new THREE.Mesh(
      new THREE.BoxGeometry(deckLen - 0.6, 0.05, 0.05),
      mats.rustRed
    );
    midRail.position.set(4.3, deckY + 0.48, rz);
    midRail.rotation.z = -0.05;
    overpass.add(midRail);

    for (let rx = 2.0; rx <= 6.8; rx += 0.68) {
      const post = new THREE.Mesh(
        new THREE.BoxGeometry(0.055, 0.9, 0.055),
        mats.steelTeal
      );
      post.position.set(rx, deckY + 0.46 - (rx - 4.5) * 0.04, rz);
      if (rx > 6.2) post.rotation.z = -0.25;
      overpass.add(post);
    }
  }

  // Jagged broken concrete cap + exposed bent rebar at the snapped mid-air right end (x ~ 7.25)
  for (let k = 0; k < 7; k++) {
    const rz = -5.4 + k * 0.25;
    const len = rng.range(0.45, 1.05);
    const p0 = new THREE.Vector3(7.15, deckY - 0.1, rz);
    const p1 = new THREE.Vector3(7.15 + len * 0.55, deckY - 0.15, rz + rng.range(-0.08, 0.08));
    const p2 = new THREE.Vector3(7.15 + len, deckY - rng.range(0.35, 0.68), rz + rng.range(-0.14, 0.14));
    overpass.add(new THREE.Mesh(createTaperedTube([p0, p1, p2], 0.025, 0.02, 7, 5), mats.rebarRust));
  }

  // Moss carpet & trailing vines draping right off the snapped overpass deck!
  for (let m = 0; m < 5; m++) {
    const mx = 2.5 + m * 1.1;
    const moss = new THREE.Mesh(
      createOrganicBlob(0.55, 0.16, 0.48, 2, 0.26, m + 90),
      m % 2 === 0 ? mats.mossBright : mats.mossLush
    );
    moss.position.set(mx, deckY + 0.2 - (mx - 4.5) * 0.04, -4.65 + rng.range(-0.4, 0.4));
    overpass.add(moss);
  }
  // Trailing vines hanging from the broken overpass edge
  for (let v = 0; v < 5; v++) {
    const vx = 3.2 + v * 0.98;
    const vz = v % 2 === 0 ? -3.76 : -5.54;
    const drop = rng.range(1.2, 2.6);
    const pts = [
      new THREE.Vector3(vx, deckY + 0.1, vz),
      new THREE.Vector3(vx + rng.range(-0.15, 0.15), deckY - drop * 0.5, vz + (vz > -4.6 ? 0.15 : -0.15)),
      new THREE.Vector3(vx + rng.range(-0.2, 0.2), deckY - drop, vz + (vz > -4.6 ? 0.22 : -0.22)),
    ];
    overpass.add(new THREE.Mesh(createTaperedTube(pts, 0.03, 0.012, 8, 5), mats.mossDeep));
    const curve = new THREE.CatmullRomCurve3(pts);
    for (let l = 1; l <= 7; l++) {
      const lf = new THREE.Mesh(
        createAnimeLeafGeo(0.2),
        l % 3 === 0 ? mats.bougainvilleaA : mats.leafVine
      );
      lf.position.copy(curve.getPointAt(l / 7));
      lf.scale.set(1.15, 0.55, 0.9);
      lf.rotation.set(rng.range(0, 3), rng.range(0, 3), rng.range(0, 3));
      overpass.add(lf);
    }
  }
  group.add(overpass);

  // =========================================================================
  // 2. TILTED TRAFFIC LIGHT & STREETLAMP (歪斜的路灯与红绿灯，灯罩碎裂仍高悬)
  // =========================================================================
  const trafficGroup = new THREE.Group();
  const mainPole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.085, 0.125, 5.9, 10),
    mats.steelPole
  );
  mainPole.position.y = 2.95;
  trafficGroup.add(mainPole);

  // Rust collar at base
  const poleBase = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.35, 10), mats.rustRed);
  poleBase.position.y = 0.175;
  trafficGroup.add(poleBase);

  // Horizontal cantilevered traffic light arm extending out over the corner intersection
  const sigArm = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 2.35, 8), mats.steelPole);
  sigArm.rotation.z = -Math.PI / 2;
  sigArm.position.set(1.15, 4.45, 0);
  trafficGroup.add(sigArm);

  // Japanese 3-light horizontal signal box
  const sigBox = new THREE.Group();
  const housing = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.42, 0.3), mats.steelPole);
  sigBox.add(housing);
  const backPlate = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.32, 0.04), mats.tireRubber);
  backPlate.position.z = 0.15;
  sigBox.add(backPlate);

  // 3 dark unlit signal lenses + hoods (middle visor cracked & right lens dangling down!)
  const lensColors = [0x2a544a, 0x6b5c2d, 0x6b322e];
  for (let i = 0; i < 3; i++) {
    const lx = -0.36 + i * 0.36;
    const lensMat = mats.tireRubber;
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.05, 12), lensMat);
    lens.rotation.x = Math.PI / 2;
    lens.position.set(lx, 0, 0.16);
    sigBox.add(lens);

    // Visor hood
    const hood = new THREE.Mesh(
      new THREE.CylinderGeometry(0.125, 0.125, 0.2, 10, 1, true, -Math.PI * 0.2, Math.PI * 1.4),
      mats.steelPole
    );
    hood.rotation.x = Math.PI / 2;
    hood.rotation.z = i === 2 ? 0.42 : 0; // bent cracked visor on right lens!
    hood.position.set(lx, 0.02, 0.24);
    sigBox.add(hood);
  }
  // Moss tuft on top of traffic signal box!
  const sigMoss = new THREE.Mesh(createOrganicBlob(0.38, 0.1, 0.16, 1, 0.24, 15), mats.mossBright);
  sigMoss.position.set(-0.2, 0.24, 0);
  sigBox.add(sigMoss);

  sigBox.position.set(1.65, 4.42, 0.14);
  sigBox.rotation.z = -0.09; // slightly sagging box
  trafficGroup.add(sigBox);

  // Pedestrian signal box mounted lower on the pole
  const pedBox = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.62, 0.24), mats.steelPole);
  pedBox.position.set(0.24, 3.15, 0.12);
  pedBox.rotation.y = 0.35;
  trafficGroup.add(pedBox);

  // Curved upper streetlamp neck extending from top of pole (y = 5.9)
  const lampNeck = new THREE.Mesh(
    createTaperedTube(
      [
        new THREE.Vector3(0, 5.75, 0),
        new THREE.Vector3(0.45, 6.28, 0.45),
        new THREE.Vector3(1.12, 6.22, 1.12),
      ],
      0.055,
      0.04,
      10,
      6
    ),
    mats.steelPole
  );
  trafficGroup.add(lampNeck);

  // Streetlamp head with SHATTERED LAMP COVER still hanging crookedly by a wire!
  const lampHead = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.14, 0.32), mats.rustRed);
  lampHead.position.set(1.16, 6.18, 1.16);
  lampHead.rotation.y = -Math.PI / 4;
  trafficGroup.add(lampHead);

  // Dangling cracked translucent lamp cover hanging down underneath on Layer 1
  const lampWire = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.38, 4), mats.wireDark);
  lampWire.position.set(1.22, 5.95, 1.22);
  lampWire.rotation.z = 0.25;
  trafficGroup.add(lampWire);

  const danglingCover = new THREE.Mesh(
    new THREE.SphereGeometry(0.18, 10, 8, 0, Math.PI * 1.55, 0, Math.PI * 0.72),
    glassMat
  );
  // Position in world-relative space inside transparentGroup after applying trafficGroup transform:
  // Actually let's use a crisp solid-edge pale cel-glass material on Layer 0 or compute world matrix!
  // Let's mount the dangling broken cover inside trafficGroup using Layer 1!
  danglingCover.position.set(1.26, 5.74, 1.26);
  danglingCover.rotation.set(0.65, 0.4, 0.42);
  setLayerRecursive(danglingCover, 1);
  trafficGroup.add(danglingCover);

  trafficGroup.position.set(2.55, 0.24, 2.45);
  trafficGroup.rotation.set(0.08, -0.35, -0.16); // unmistakable poetic tilt!
  group.add(trafficGroup);

  // Second leaning vintage Japanese streetlamp on the front-left sidewalk (-5.45, 0.24, 2.05)
  const lamp2 = new THREE.Group();
  const l2Pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.095, 4.4, 8), mats.steelTeal);
  l2Pole.position.y = 2.2;
  lamp2.add(l2Pole);
  const l2Arm = new THREE.Mesh(
    createTaperedTube(
      [new THREE.Vector3(0, 4.35, 0), new THREE.Vector3(0, 4.75, 0.45), new THREE.Vector3(0, 4.65, 0.95)],
      0.045,
      0.032,
      8,
      6
    ),
    mats.steelTeal
  );
  lamp2.add(l2Arm);
  const l2Cap = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.16, 10), mats.rustRed);
  l2Cap.position.set(0, 4.62, 0.95);
  l2Cap.rotation.x = 0.3;
  lamp2.add(l2Cap);
  lamp2.position.set(-5.35, 0.24, 2.04);
  lamp2.rotation.set(0.11, 0.08, 0.14);
  group.add(lamp2);

  // =========================================================================
  // 3. RUSTED JAPANESE BUS STOP SIGN (锈蚀的公交站牌 — バス停)
  // =========================================================================
  const busStop = new THREE.Group();
  const bsBase = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.16, 12), mats.rustDark);
  bsBase.position.y = 0.08;
  busStop.add(bsBase);
  const bsPole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 2.25, 8), mats.rustRed);
  bsPole.position.y = 1.15;
  busStop.add(bsPole);
  const bsDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.045, 20), mats.busStopSign);
  bsDisc.rotation.x = Math.PI / 2;
  bsDisc.rotation.y = Math.PI / 2; // face +Z
  bsDisc.position.y = 2.15;
  busStop.add(bsDisc);
  const bsBox = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.56, 0.12), mats.concreteDark);
  bsBox.position.y = 1.25;
  busStop.add(bsBox);
  const bsWeed = createWildflowerTuft(mats, rng, 5, 0.9);
  bsWeed.position.set(0.18, 0.04, 0.12);
  busStop.add(bsWeed);

  busStop.position.set(1.88, 0.24, -0.65);
  busStop.rotation.set(0.06, Math.PI / 2 + 0.1, -0.11);
  group.add(busStop);

  // =========================================================================
  // 4. VENDING MACHINE WITH SHATTERED GLASS & WEEDS GROWING INSIDE! (自动贩卖机)
  // =========================================================================
  const vend = new THREE.Group();
  const vBox = new THREE.Mesh(new THREE.BoxGeometry(1.06, 1.92, 0.72), mats.vendingRed);
  vBox.position.y = 0.96;
  vend.add(vBox);
  const vFront = new THREE.Mesh(new THREE.PlaneGeometry(1.02, 1.88), mats.vendingFront);
  vFront.position.set(0, 0.96, 0.365);
  vend.add(vFront);
  // Moss mound on vending machine roof
  const vRoofMoss = new THREE.Mesh(createOrganicBlob(0.46, 0.14, 0.34, 1, 0.26, 44), mats.mossBright);
  vRoofMoss.position.set(-0.08, 1.96, 0);
  vend.add(vRoofMoss);

  // Lush weeds, fern fronds & wildflowers bursting RIGHT OUT OF THE SHATTERED DISPLAY WINDOW!
  const vFernWin = createFernCluster(mats, rng, 0.78);
  vFernWin.position.set(0.04, 1.18, 0.35);
  vFernWin.rotation.x = 0.72;
  vend.add(vFernWin);

  const vFlowerWin = createWildflowerTuft(mats, rng, 6, 0.85);
  vFlowerWin.position.set(0.02, 1.12, 0.42);
  vFlowerWin.rotation.x = 0.55;
  vend.add(vFlowerWin);

  // Weeds also poking out of the lower beverage pickup flap!
  const vFernSlot = createFernCluster(mats, rng, 0.55);
  vFernSlot.position.set(-0.1, 0.28, 0.38);
  vFernSlot.rotation.x = 0.65;
  vend.add(vFernSlot);

  // Two spilled colorful drink cans resting on the sidewalk in front
  for (let c = 0; c < 2; c++) {
    const can = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.045, 0.13, 8),
      c === 0 ? mats.steelTeal : mats.tactileYellow
    );
    can.rotation.z = Math.PI / 2;
    can.rotation.y = c === 0 ? 0.5 : -0.8;
    can.position.set(-0.2 + c * 0.45, 0.045, 0.58 + c * 0.14);
    vend.add(can);
  }

  // Moved to the right-hand street frontage so the café storefront stays readable
  vend.position.set(1.62, 0.24, -3.05);
  vend.rotation.y = Math.PI / 2;
  vend.rotation.set(0.03, 0.06, -0.055);
  group.add(vend);

  // =========================================================================
  // 5. VINE-SWALLOWED NEWSSTAND / KIOSK (被藤蔓吞没的报刊亭)
  // =========================================================================
  const kiosk = new THREE.Group();
  const kBase = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.96, 1.25), mats.woodDark);
  kBase.position.y = 0.48;
  kiosk.add(kBase);
  const kCounter = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.08, 1.38), mats.woodWarm);
  kCounter.position.y = 0.98;
  kiosk.add(kCounter);
  // Corner pillars supporting roof
  for (const kx of [-0.72, 0.72]) {
    for (const kz of [-0.56, 0.56]) {
      const kp = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.25, 0.08), mats.rustDark);
      kp.position.set(kx, 1.6, kz);
      kiosk.add(kp);
    }
  }
  const kRoof = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.14, 1.48), mats.rustRed);
  kRoof.position.y = 2.24;
  kRoof.rotation.x = 0.08;
  kiosk.add(kRoof);
  // Torn sagging striped awning projecting out front
  const kAwning = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.05, 0.68), mats.kioskAwning);
  kAwning.position.set(0, 2.02, 0.92);
  kAwning.rotation.x = 0.44;
  kiosk.add(kAwning);
  // Stacks of faded magazines & newspapers on the counter
  for (let m = 0; m < 4; m++) {
    const stack = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, rng.range(0.08, 0.18), 0.34),
      m % 2 === 0 ? mats.paperCream : mats.tactileYellow
    );
    stack.position.set(-0.48 + m * 0.32, 1.08, 0.22 + rng.range(-0.1, 0.1));
    stack.rotation.y = rng.range(-0.3, 0.3);
    kiosk.add(stack);
  }
  // Thick green blanket of swallowing vines, moss mounds & pink bougainvillea!
  const kMossCoords: [number, number, number, number][] = [
    [0, 2.38, 0, 0.78],
    [-0.65, 2.25, 0.35, 0.52],
    [0.62, 2.2, 0.48, 0.48],
    [-0.78, 1.35, 0.2, 0.46],
    [0.76, 1.45, -0.1, 0.45],
    [0.15, 2.15, 0.95, 0.42],
  ];
  kMossCoords.forEach(([x, y, z, r], i) => {
    const puff = new THREE.Mesh(
      createOrganicBlob(r, r * 0.55, r * 0.85, 2, 0.28, i + 210),
      i % 2 === 0 ? mats.leafCanopyMid : mats.mossBright
    );
    puff.position.set(x, y, z);
    kiosk.add(puff);
  });
  // Cascading vines & bougainvillea blossoms swallowing the kiosk front & sides
  for (let i = 0; i < 8; i++) {
    const vx = -0.78 + i * 0.22;
    const vz = 0.68 + (i % 2) * 0.22;
    const pts = [
      new THREE.Vector3(vx, 2.22, vz),
      new THREE.Vector3(vx + rng.range(-0.1, 0.1), 1.45, vz + 0.14),
      new THREE.Vector3(vx + rng.range(-0.12, 0.12), 0.55, vz + 0.1),
    ];
    kiosk.add(new THREE.Mesh(createTaperedTube(pts, 0.024, 0.01, 7, 4), mats.mossDeep));
    for (let l = 0; l < 6; l++) {
      const lp = new THREE.Vector3().lerpVectors(pts[0], pts[2], l / 5.5);
      const leaf = new THREE.Mesh(
        createAnimeLeafGeo(0.19),
        l % 3 === 0 ? mats.bougainvilleaA : mats.leafVine
      );
      leaf.position.copy(lp).add(new THREE.Vector3(rng.range(-0.08, 0.08), 0, rng.range(-0.06, 0.08)));
      leaf.scale.set(1.15, 0.6, 0.9);
      kiosk.add(leaf);
    }
  }
  kiosk.position.set(-6.65, 0.24, 2.12);
  kiosk.rotation.y = 0.22;
  group.add(kiosk);

  // =========================================================================
  // 6. FALLEN PYLON BILLBOARD & DEAD NEON SIGN WRECKAGE
  // =========================================================================
  // Fallen pylon billboard toppled across front-left asphalt
  const pylon = new THREE.Group();
  const pylonPost = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 2.6, 8), mats.rustDark);
  pylonPost.rotation.z = Math.PI / 2;
  pylonPost.position.set(-0.9, 0.12, 0);
  pylon.add(pylonPost);
  // Shattered concrete footing block still stuck to the base of the fallen post
  const footing = new THREE.Mesh(createOrganicBlob(0.32, 0.28, 0.32, 1, 0.3, 66), mats.concreteBroken);
  footing.position.set(-2.1, 0.22, 0);
  pylon.add(footing);
  // Retro Japanese café billboard panel resting crookedly
  const boardFrame = new THREE.Mesh(new THREE.BoxGeometry(2.35, 1.18, 0.14), mats.rustRed);
  boardFrame.position.set(0.85, 0.22, 0);
  boardFrame.rotation.x = -1.28;
  pylon.add(boardFrame);
  const boardFace = new THREE.Mesh(new THREE.PlaneGeometry(2.22, 1.06), mats.billboard);
  boardFace.position.set(0.85, 0.3, 0.04);
  boardFace.rotation.x = -1.28;
  pylon.add(boardFace);
  // Moss & wildflowers growing across the fallen billboard
  const pMoss = new THREE.Mesh(createOrganicBlob(0.45, 0.14, 0.35, 1, 0.26, 77), mats.mossLush);
  pMoss.position.set(0.2, 0.26, 0.32);
  pylon.add(pMoss);
  const pFl = createWildflowerTuft(mats, rng, 5, 0.9);
  pFl.position.set(1.6, 0.12, 0.45);
  pylon.add(pFl);

  pylon.position.set(-4.65, 0.04, 5.45);
  pylon.rotation.y = 0.48;
  group.add(pylon);

  // Dead vertical Japanese neon sign bolted crookedly at 2nd-3rd floor street corner!
  const neonVert = new THREE.Group();
  const nvBox = new THREE.Mesh(new THREE.BoxGeometry(0.66, 2.25, 0.22), mats.neonSignA);
  neonVert.add(nvBox);
  // Mounting brackets
  for (const by of [-0.75, 0.75]) {
    const br = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.08, 0.08), mats.rustDark);
    br.position.set(-0.48, by, 0);
    neonVert.add(br);
  }
  // Bent unlit pale-glass neon tubing dangling off the side
  const deadTube = new THREE.Mesh(
    createTaperedTube(
      [
        new THREE.Vector3(0.22, 0.7, 0.14),
        new THREE.Vector3(0.46, 0.15, 0.25),
        new THREE.Vector3(0.18, -0.55, 0.22),
        new THREE.Vector3(0.42, -1.05, 0.16),
      ],
      0.022,
      0.02,
      10,
      5
    ),
    mats.paperCream
  );
  neonVert.add(deadTube);
  neonVert.position.set(1.62, 4.95, 1.38);
  neonVert.rotation.set(0.06, Math.PI / 4, -0.18);
  group.add(neonVert);

  // Crashed dead horizontal neon sign wreckage on the right sidewalk rubble!
  const neonCrash = new THREE.Group();
  const ncFrame = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.72, 0.18), mats.neonSignB);
  neonCrash.add(ncFrame);
  const ncTube = new THREE.Mesh(
    createTaperedTube(
      [
        new THREE.Vector3(-0.6, 0.12, 0.12),
        new THREE.Vector3(-0.1, 0.25, 0.16),
        new THREE.Vector3(0.42, -0.12, 0.22),
      ],
      0.02,
      0.018,
      8,
      5
    ),
    mats.paperCream
  );
  neonCrash.add(ncTube);
  neonCrash.position.set(1.78, 0.42, -2.55);
  neonCrash.rotation.set(-0.78, 1.25, 0.22);
  group.add(neonCrash);

  // =========================================================================
  // 7. RUSTED BICYCLE & STACKED TIRES (生锈的自行车与堆叠轮胎)
  // =========================================================================
  const bike = new THREE.Group();
  const buildWheel = (x: number) => {
    const w = new THREE.Group();
    const tire = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.036, 7, 18), mats.tireRubber);
    w.add(tire);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.018, 6, 16), mats.rustRed);
    w.add(rim);
    for (let s = 0; s < 6; s++) {
      const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.56, 4), mats.steelPole);
      spoke.rotation.z = (s / 6) * Math.PI;
      w.add(spoke);
    }
    w.position.set(x, 0.34, 0);
    return w;
  };
  bike.add(buildWheel(-0.48));
  bike.add(buildWheel(0.48));

  // Vintage bicycle tubular frame
  const addTube = (a: [number, number, number], b: [number, number, number], r = 0.022) => {
    const va = new THREE.Vector3(...a);
    const vb = new THREE.Vector3(...b);
    const dir = vb.clone().sub(va);
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(r, r, dir.length(), 6), mats.rustRed);
    cyl.position.copy(va).addScaledVector(dir, 0.5);
    cyl.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    bike.add(cyl);
  };
  addTube([-0.48, 0.34, 0], [-0.08, 0.34, 0]);
  addTube([-0.48, 0.34, 0], [-0.14, 0.72, 0]);
  addTube([-0.08, 0.34, 0], [-0.14, 0.78, 0]);
  addTube([-0.08, 0.34, 0], [0.34, 0.78, 0]);
  addTube([-0.14, 0.7, 0], [0.34, 0.78, 0]);
  addTube([0.48, 0.34, 0], [0.32, 0.94, 0]);
  // Handlebars
  addTube([0.32, 0.94, -0.24], [0.32, 0.94, 0.24], 0.018);
  // Saddle
  const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.06, 0.12), mats.woodDark);
  saddle.position.set(-0.16, 0.82, 0);
  bike.add(saddle);
  // Front wire basket with a tiny wildflower sprouting inside!
  const basket = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 0.3), mats.rustDark);
  basket.position.set(0.52, 0.82, 0);
  bike.add(basket);
  const bFlower = createWildflowerTuft(mats, rng, 3, 0.65);
  bFlower.position.set(0.52, 0.92, 0);
  bike.add(bFlower);

  bike.position.set(1.72, 0.24, -1.28);
  bike.rotation.y = 1.18;
  bike.rotation.set(-0.24, -0.18, 0.06); // leaning naturally toward the curb/planter!
  group.add(bike);

  // Stack of 4 weathered rubber tires with greenery sprouting from the center
  const tireStack = new THREE.Group();
  for (let t = 0; t < 4; t++) {
    const tire = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.13, 10, 18), mats.tireRubber);
    tire.rotation.x = Math.PI / 2;
    tire.position.set(
      t === 3 ? 0.18 : rng.range(-0.04, 0.04),
      0.13 + t * 0.24,
      t === 3 ? -0.12 : rng.range(-0.04, 0.04)
    );
    if (t === 3) tire.rotation.y = 0.25;
    tireStack.add(tire);
  }
  const tireFern = createFernCluster(mats, rng, 0.8);
  tireFern.position.set(0.05, 0.85, 0);
  tireStack.add(tireFern);
  const tireFl = createWildflowerTuft(mats, rng, 5, 0.85);
  tireFl.position.set(0.1, 0.88, 0.05);
  tireStack.add(tireFl);
  tireStack.position.set(6.15, 0.035, -3.35);
  group.add(tireStack);

  // =========================================================================
  // 8. OVERTURNED ROAD BARRICADES & TRAFFIC CONES (翻倒的路障)
  // =========================================================================
  const buildBarricade = (): THREE.Group => {
    const b = new THREE.Group();
    const board = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.34, 0.07), mats.hazardStripes);
    board.position.y = 0.66;
    b.add(board);
    for (const bx of [-0.52, 0.52]) {
      for (const tilt of [-0.22, 0.22]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.86, 6), mats.steelPole);
        leg.position.set(bx, 0.42, tilt * 0.7);
        leg.rotation.x = tilt;
        b.add(leg);
      }
    }
    return b;
  };

  const bar1 = buildBarricade();
  bar1.position.set(-1.1, 0.12, 5.4);
  bar1.rotation.set(1.42, 0.38, 0.12);
  group.add(bar1);

  const bar2 = buildBarricade();
  bar2.position.set(5.45, 0.12, 2.25);
  bar2.rotation.set(-1.38, -0.72, -0.1);
  group.add(bar2);

  // Knocked-over orange Japanese road cones
  for (const [cx, cz, ry] of [
    [-0.1, 5.95, 0.6],
    [4.4, 2.65, -0.9],
  ] as [number, number, number][]) {
    const cone = new THREE.Group();
    const cBase = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.04, 0.32), mats.coneOrange);
    cone.add(cBase);
    const cTop = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.56, 10), mats.coneOrange);
    cTop.position.y = 0.29;
    cone.add(cTop);
    const cStripe = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.095, 0.12, 10), mats.paperCream);
    cStripe.position.y = 0.32;
    cone.add(cStripe);
    cone.position.set(cx, 0.12, cz);
    cone.rotation.set(1.38, ry, 0.1);
    group.add(cone);
  }

  // =========================================================================
  // 9. MOSS-COVERED STONE STEPS & STREET PLANTERS (苔藓覆盖的石阶与花坛)
  // =========================================================================
  const buildPlanter = (w: number, d: number, x: number, z: number) => {
    const pl = new THREE.Group();
    const rim = new THREE.Mesh(new THREE.BoxGeometry(w, 0.42, d), mats.curb);
    rim.position.y = 0.21;
    pl.add(rim);
    const soil = new THREE.Mesh(new THREE.BoxGeometry(w - 0.16, 0.38, d - 0.16), mats.soilDark);
    soil.position.y = 0.23;
    pl.add(soil);
    const moss = new THREE.Mesh(
      createOrganicBlob(w * 0.48, 0.22, d * 0.48, 2, 0.26, x * 11 + z),
      mats.mossBright
    );
    moss.position.y = 0.46;
    pl.add(moss);
    const fern = createFernCluster(mats, rng, 0.95);
    fern.position.set(-w * 0.18, 0.48, 0);
    pl.add(fern);
    const flowers = createWildflowerTuft(mats, rng, 7, 1.0);
    flowers.position.set(w * 0.18, 0.5, 0.05);
    pl.add(flowers);
    pl.position.set(x, 0.24, z);
    group.add(pl);
  };

  buildPlanter(1.75, 0.72, -0.35, 1.56);
  buildPlanter(0.72, 1.75, 1.56, -1.15);

  // Cracked mossy stone entry steps leading into the ruined corner doorway (1.58, 0.24, 0.42)
  for (let s = 0; s < 3; s++) {
    const step = new THREE.Mesh(
      new THREE.BoxGeometry(0.42 + s * 0.16, 0.12, 1.32 - s * 0.1),
      mats.curb
    );
    step.position.set(1.42 + (2 - s) * 0.22, 0.24 + s * 0.08, 0.42);
    step.rotation.y = rng.range(-0.04, 0.04);
    group.add(step);
    const sMoss = new THREE.Mesh(
      createOrganicBlob(0.24, 0.07, 0.3, 1, 0.24, s + 99),
      mats.mossLush
    );
    sMoss.position.set(1.42 + (2 - s) * 0.22, 0.31 + s * 0.08, 0.85 - s * 0.35);
    group.add(sMoss);
  }
  // Stone steps beside the overpass pier
  for (let s = 0; s < 3; s++) {
    const step = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 0.14, 0.38),
      mats.curb
    );
    step.position.set(1.85, 0.28 + s * 0.14, -3.15 - s * 0.34);
    group.add(step);
  }

  // =========================================================================
  // 10. DISLODGED CAST-IRON MANHOLE COVER (被顶开的井盖)
  // =========================================================================
  const manholeGroup = new THREE.Group();
  // Dark recessed circular shaft hole & iron collar
  const mhCollar = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.055, 8, 20), mats.rustDark);
  mhCollar.rotation.x = Math.PI / 2;
  mhCollar.position.y = 0.02;
  manholeGroup.add(mhCollar);

  const mhHole = new THREE.Mesh(new THREE.CircleGeometry(0.42, 18), mats.soilDark);
  mhHole.rotation.x = -Math.PI / 2;
  mhHole.position.y = -0.02;
  manholeGroup.add(mhHole);

  // Heavy cast-iron patterned lid shoved aside & tilted up at 34° by a rising gnarled banyan root!
  const mhLid = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.065, 20), mats.manhole);
  mhLid.position.set(0.26, 0.16, 0.22);
  mhLid.rotation.set(0.46, 0.3, -0.35);
  manholeGroup.add(mhLid);

  // Thick gnarled banyan root bursting straight up out of the manhole & pushing the lid!
  const mhRoot = new THREE.Mesh(
    createTaperedTube(
      [
        new THREE.Vector3(-0.15, -0.35, -0.15),
        new THREE.Vector3(0.04, 0.16, 0.04),
        new THREE.Vector3(0.32, 0.08, -0.28),
      ],
      0.13,
      0.045,
      10,
      6
    ),
    mats.barkRoot
  );
  manholeGroup.add(mhRoot);

  manholeGroup.position.set(2.42, -0.04, 3.6);
  group.add(manholeGroup);

  // =========================================================================
  // 11. HALF-BURIED RETRO JAPANESE CAR WITH SHRUBS & WILDFLOWERS ON ROOF! (半埋入土中的旧汽车)
  // =========================================================================
  const car = new THREE.Group();

  // Lower car body chassis (compact 80s Japanese hatchback proportions)
  const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.56, 3.22), mats.carPaint);
  lowerBody.position.y = 0.52;
  car.add(lowerBody);

  // Rust lower rocker trim & crooked front/rear bumpers
  const fBumper = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.18, 0.22), mats.rustDark);
  fBumper.position.set(0, 0.32, 1.66);
  fBumper.rotation.z = -0.08;
  car.add(fBumper);
  const rBumper = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.18, 0.2), mats.rustDark);
  rBumper.position.set(0, 0.34, -1.64);
  car.add(rBumper);

  // Upper greenhouse cabin (pillars + roof panel, leaving open window bays!)
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.12, 1.62), mats.carPaint);
  roof.position.set(0, 1.24, -0.18);
  car.add(roof);
  const darkCabin = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.44, 1.46), mats.soilDark);
  darkCabin.position.set(0, 0.96, -0.18);
  car.add(darkCabin);
  // Slanted corner window pillars
  for (const px of [-0.66, 0.66]) {
    const aPillar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.56, 0.08), mats.carPaint);
    aPillar.position.set(px, 1.0, 0.68);
    aPillar.rotation.x = -0.38;
    car.add(aPillar);
    const cPillar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.54, 0.12), mats.carPaint);
    cPillar.position.set(px, 1.0, -1.04);
    cPillar.rotation.x = 0.26;
    car.add(cPillar);
  }
  // Shattered translucent windshield on Layer 1
  const windshield = new THREE.Mesh(new THREE.PlaneGeometry(1.32, 0.52), glassMat);
  windshield.position.set(0, 1.02, 0.72);
  windshield.rotation.x = -0.42;
  setLayerRecursive(windshield, 1);
  car.add(windshield);

  // Retro front grille + circular headlights (one crooked!)
  const grille = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.22, 0.06), mats.tireRubber);
  grille.position.set(0, 0.54, 1.62);
  car.add(grille);
  for (const hx of [-0.58, 0.58]) {
    const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.08, 12), mats.paperCream);
    hl.rotation.x = Math.PI / 2;
    hl.position.set(hx, 0.56, 1.63);
    car.add(hl);
  }
  // Red rear taillights
  for (const tx of [-0.58, 0.58]) {
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.06), mats.rustRed);
    tl.position.set(tx, 0.58, -1.62);
    car.add(tl);
  }
  // 4 partially buried wheels
  for (const wx of [-0.82, 0.82]) {
    for (const wz of [-0.95, 0.95]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.22, 14), mats.tireRubber);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(wx, 0.32, wz);
      car.add(wheel);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.24, 10), mats.rustRed);
      hub.rotation.z = Math.PI / 2;
      hub.position.set(wx, 0.32, wz);
      car.add(hub);
    }
  }

  // Earth/moss berm partially burying the car's front & lower flanks!
  const dirtBerm1 = new THREE.Mesh(createOrganicBlob(1.35, 0.42, 1.45, 2, 0.25, 31), mats.soilDark);
  dirtBerm1.position.set(0.35, 0.22, 0.95);
  car.add(dirtBerm1);
  const dirtBerm2 = new THREE.Mesh(createOrganicBlob(1.15, 0.36, 1.25, 2, 0.26, 32), mats.mossLush);
  dirtBerm2.position.set(-0.35, 0.26, 0.55);
  car.add(dirtBerm2);

  // SOIL MOUND ON THE CAR ROOF & HOOD SPROUTING LUSH SHRUBS & WILDFLOWERS!
  const roofSoil = new THREE.Mesh(createOrganicBlob(0.76, 0.26, 0.86, 2, 0.26, 33), mats.soilDark);
  roofSoil.position.set(0.02, 1.34, -0.18);
  car.add(roofSoil);
  const roofMoss = new THREE.Mesh(createOrganicBlob(0.8, 0.22, 0.9, 2, 0.28, 34), mats.mossBright);
  roofMoss.position.set(0.02, 1.44, -0.16);
  car.add(roofMoss);
  // Lush miniature green shrubs sprouting on the car roof!
  for (let s = 0; s < 5; s++) {
    const sh = new THREE.Mesh(
      createOrganicBlob(rng.range(0.26, 0.42), rng.range(0.24, 0.38), rng.range(0.26, 0.4), 2, 0.25, s + 55),
      s % 2 === 0 ? mats.leafCanopyLight : mats.leafCanopyMid
    );
    sh.position.set(rng.range(-0.38, 0.38), 1.66 + rng.range(0, 0.16), -0.18 + rng.range(-0.42, 0.42));
    car.add(sh);
  }
  const roofFlowers1 = createWildflowerTuft(mats, rng, 8, 1.05);
  roofFlowers1.position.set(-0.18, 1.56, 0.08);
  car.add(roofFlowers1);
  const roofFlowers2 = createWildflowerTuft(mats, rng, 7, 0.95);
  roofFlowers2.position.set(0.28, 1.54, -0.35);
  car.add(roofFlowers2);

  // Ferns & wildflowers also sprouting from the mossy car hood!
  const hoodMoss = new THREE.Mesh(createOrganicBlob(0.55, 0.16, 0.48, 2, 0.25, 39), mats.mossLush);
  hoodMoss.position.set(-0.15, 0.84, 1.08);
  car.add(hoodMoss);
  const hoodFern = createFernCluster(mats, rng, 0.72);
  hoodFern.position.set(-0.18, 0.88, 1.08);
  car.add(hoodFern);
  const hoodFlowers = createWildflowerTuft(mats, rng, 5, 0.85);
  hoodFlowers.position.set(0.24, 0.86, 1.15);
  car.add(hoodFlowers);

  car.position.set(5.32, -0.18, -1.05);
  car.rotation.set(0.16, -0.42, -0.14); // sunk half-tilted into mossy earth & asphalt!
  group.add(car);

  // =========================================================================
  // 12. JAPANESE UTILITY POLES (電柱) & VINE-DRAPED SAGGING POWER LINES!
  // =========================================================================
  const buildUtilityPole = (
    x: number,
    y: number,
    z: number,
    rotY: number,
    tiltX: number,
    tiltZ: number,
    withTransformer: boolean
  ): THREE.Vector3[] => {
    const pole = new THREE.Group();
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.16, 7.6, 10),
      mats.concrete
    );
    shaft.position.y = 3.8;
    pole.add(shaft);

    // Two horizontal steel crossarms with white ceramic insulators
    const attachPts: THREE.Vector3[] = [];
    for (const cy of [6.45, 7.15]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.08, 0.08), mats.rustDark);
      arm.position.y = cy;
      pole.add(arm);
      for (const ix of [-0.62, 0.62]) {
        const ins = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.12, 8), mats.paperCream);
        ins.position.set(ix, cy + 0.08, 0);
        pole.add(ins);
      }
    }

    // Iconic Japanese pole-mounted cylindrical transformer drum
    if (withTransformer) {
      const trans = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.78, 12), mats.steelPole);
      trans.position.set(0.32, 5.55, 0.12);
      pole.add(trans);
      const tMoss = new THREE.Mesh(createOrganicBlob(0.24, 0.1, 0.24, 1, 0.24, 17), mats.mossBright);
      tMoss.position.set(0.32, 5.96, 0.12);
      pole.add(tMoss);
    }

    pole.position.set(x, y, z);
    pole.rotation.set(tiltX, rotY, tiltZ);
    group.add(pole);
    pole.updateMatrixWorld(true);

    // Compute world attachment positions for wires
    for (const local of [
      new THREE.Vector3(-0.62, 7.22, 0),
      new THREE.Vector3(0.62, 7.22, 0),
      new THREE.Vector3(-0.55, 6.52, 0),
      new THREE.Vector3(0.55, 6.52, 0),
    ]) {
      attachPts.push(local.clone().applyMatrix4(pole.matrixWorld));
    }
    return attachPts;
  };

  const poleA = buildUtilityPole(6.65, 0.0, -6.35, -0.55, 0.06, -0.05, true);
  const poleB = buildUtilityPole(-6.55, 0.18, 6.6, 0.72, -0.05, 0.08, false);

  // Sagging power wires strung across the street corner & heavily draped with climbing vines!
  // 1) Utility pole A (back-right) -> Corner building roof/wall bracket
  addVineDrapedWire(group, mats, rng, poleA[0], new THREE.Vector3(1.15, 6.2, -5.8), 0.75, 1.15);
  addVineDrapedWire(group, mats, rng, poleA[2], new THREE.Vector3(1.22, 5.5, -4.9), 0.95, 1.0);
  // 2) Utility pole A -> Tilted street corner traffic light pole!
  addVineDrapedWire(group, mats, rng, poleA[1], new THREE.Vector3(2.85, 5.55, 2.2), 1.35, 1.35);
  addVineDrapedWire(group, mats, rng, poleA[3], new THREE.Vector3(2.75, 4.95, 2.15), 1.55, 1.1);
  // 3) Tilted corner traffic pole -> Utility pole B (front-left)!
  addVineDrapedWire(group, mats, rng, new THREE.Vector3(2.85, 5.55, 2.2), poleB[1], 1.45, 1.4);
  addVineDrapedWire(group, mats, rng, new THREE.Vector3(2.75, 4.95, 2.15), poleB[3], 1.7, 1.15);
  // 4) Utility pole B -> Corner building front facade & leaning streetlamp
  addVineDrapedWire(group, mats, rng, poleB[0], new THREE.Vector3(-5.8, 5.95, 1.25), 0.9, 1.2);
  addVineDrapedWire(group, mats, rng, poleB[2], new THREE.Vector3(-4.9, 4.75, 2.4), 0.85, 1.0);

  // Extra street-side wildflower tufts & road crack weeds to make the corner burst with life!
  const crackWeeds: [number, number, number][] = [
    [-3.1, 0.03, 3.8],
    [-0.4, 0.03, 4.3],
    [1.3, 0.03, 6.6],
    [6.6, 0.03, 1.2],
    [3.8, 0.03, -2.8],
    [6.8, 0.03, -3.5],
    [-6.6, 0.25, -4.4],
  ];
  crackWeeds.forEach(([wx, wy, wz]) => {
    const tuft = createWildflowerTuft(mats, rng, 5, 0.95);
    tuft.position.set(wx, wy, wz);
    group.add(tuft);
  });

  enableShadows(group, true, true);
  return { group, transparentGroup };
}
