import * as THREE from 'three';
import { MaterialPalette } from '../materials/toonMaterials';
import {
  SeededRNG,
  createOrganicBlob,
  createTaperedTube,
  enableShadows,
} from '../utils/rng';
import { makeFernGeometry } from '../utils/builders';

/**
 * Build a sculpted 3D fern rosette (6-9 arching leafy fronds)
 */
export function createFernCluster(
  mats: MaterialPalette,
  rng: SeededRNG,
  scale = 1.0
): THREE.Group {
  const fern = new THREE.Group();
  const count = rng.int(2, 3);
  for (let i = 0; i < count; i++) {
    const geo = makeFernGeometry(rng.int(1, 9999));
    const mesh = new THREE.Mesh(
      geo,
      i === 1 ? mats.leafCanopyLight : mats.leafFern
    );
    mesh.scale.setScalar(scale * rng.range(0.7, 1.05));
    mesh.rotation.y = rng.range(0, Math.PI * 2);
    mesh.position.set(rng.range(-0.16, 0.16) * scale, 0, rng.range(-0.16, 0.16) * scale);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    fern.add(mesh);
  }
  return fern;
}

/**
 * Build a charming miniature wildflower tuft (stems + bright blossom heads)
 */
export function createWildflowerTuft(
  mats: MaterialPalette,
  rng: SeededRNG,
  count = 5,
  scale = 1.0
): THREE.Group {
  const g = new THREE.Group();
  const flowerMats = [mats.flowerYellow, mats.flowerWhite, mats.flowerLavender];
  for (let i = 0; i < count; i++) {
    const h = rng.range(0.18, 0.36) * scale;
    const ox = rng.range(-0.18, 0.18) * scale;
    const oz = rng.range(-0.18, 0.18) * scale;
    const stem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.009 * scale, 0.012 * scale, h, 4),
      mats.mossDeep
    );
    stem.position.set(ox, h / 2, oz);
    stem.rotation.set(rng.range(-0.2, 0.2), 0, rng.range(-0.2, 0.2));
    g.add(stem);

    const head = new THREE.Mesh(
      new THREE.DodecahedronGeometry(rng.range(0.045, 0.072) * scale, 0),
      rng.pick(flowerMats)
    );
    head.position.set(ox, h + 0.02 * scale, oz);
    head.scale.y = 0.65;
    g.add(head);
  }
  return g;
}

export function buildBuildingInterior(mats: MaterialPalette): THREE.Group {
  const group = new THREE.Group();
  const rng = new SeededRNG(303);
  const f1Y = 0.29;
  const f2Y = 3.40;

  // =========================================================================
  // 1. OLD UPRIGHT PIANO (Hero sunlit centerpiece on Floor 1!)
  // =========================================================================
  const piano = new THREE.Group();
  // Main upright cabinet
  const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.72, 0.56), mats.pianoBody);
  lowerBody.position.set(0, 0.36, 0);
  piano.add(lowerBody);

  const upperBody = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.62, 0.38), mats.pianoBody);
  upperBody.position.set(0, 1.02, -0.09);
  piano.add(upperBody);

  // Half-propped top lid
  const lid = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.05, 0.42), mats.pianoBody);
  lid.position.set(0, 1.37, -0.08);
  lid.rotation.x = -0.14;
  piano.add(lid);

  // Keybed shelf + realistic painted ivory/black keyboard
  const keyBed = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.08, 0.32), mats.pianoBody);
  keyBed.position.set(0, 0.72, 0.22);
  piano.add(keyBed);

  const keys = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.04, 0.22), mats.pianoKeys);
  keys.position.set(0, 0.78, 0.24);
  piano.add(keys);

  // Side cheek blocks & front support legs
  for (const sx of [-0.69, 0.69]) {
    const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.22, 0.32), mats.pianoBody);
    cheek.position.set(sx, 0.83, 0.22);
    piano.add(cheek);
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.7, 0.07), mats.pianoBody);
    leg.position.set(sx * 0.94, 0.35, 0.33);
    piano.add(leg);
  }

  // Brass foot pedals
  for (const px of [-0.14, 0, 0.14]) {
    const pedal = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.03, 0.14), mats.brassGold);
    pedal.position.set(px, 0.08, 0.28);
    piano.add(pedal);
  }

  // Open music stand with yellowed sheet music pages
  const sheetL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.3, 0.015), mats.paperCream);
  sheetL.position.set(-0.13, 1.06, 0.14);
  sheetL.rotation.set(-0.22, 0.14, 0.04);
  piano.add(sheetL);
  const sheetR = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.3, 0.015), mats.paperCream);
  sheetR.position.set(0.13, 1.06, 0.14);
  sheetR.rotation.set(-0.22, -0.14, -0.06);
  piano.add(sheetR);

  // Moss cushion & tiny wildflowers growing on top of the piano!
  const pianoMoss = new THREE.Mesh(createOrganicBlob(0.32, 0.1, 0.22, 1, 0.26, 12), mats.mossBright);
  pianoMoss.position.set(-0.42, 1.4, -0.05);
  piano.add(pianoMoss);
  const pianoFlower = createWildflowerTuft(mats, rng, 4, 0.72);
  pianoFlower.position.set(-0.4, 1.42, -0.05);
  piano.add(pianoFlower);

  // Matching wooden piano bench slightly askew in front
  const bench = new THREE.Group();
  const benchTop = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.07, 0.36), mats.woodDark);
  benchTop.position.y = 0.46;
  bench.add(benchTop);
  for (const bx of [-0.32, 0.32]) {
    for (const bz of [-0.13, 0.13]) {
      const bLeg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.45, 0.05), mats.woodDark);
      bLeg.position.set(bx, 0.225, bz);
      bench.add(bLeg);
    }
  }
  bench.position.set(0.12, 0, 0.88);
  bench.rotation.y = 0.28;
  piano.add(bench);

  // Hero placement: just inside the broken shop window, so the keys catch the
  // afternoon light and the piano reads from both the street and the high view.
  piano.position.set(-0.9, f1Y + 0.015, -0.45);
  piano.rotation.y = 0.08;
  group.add(piano);

  // A worn oval rug anchors the little café corner.
  const rugUnder = new THREE.Mesh(new THREE.CircleGeometry(1.65, 28), mats.sofaFabric);
  rugUnder.rotation.x = -Math.PI / 2;
  rugUnder.scale.z = 0.7;
  rugUnder.position.set(-0.9, f1Y + 0.016, 0.15);
  rugUnder.receiveShadow = true;
  group.add(rugUnder);
  const rugBorder = new THREE.Mesh(new THREE.RingGeometry(1.45, 1.64, 28), mats.paperCream);
  rugBorder.rotation.x = -Math.PI / 2;
  rugBorder.scale.y = 0.7;
  rugBorder.position.set(-0.9, f1Y + 0.022, 0.15);
  rugBorder.receiveShadow = true;
  group.add(rugBorder);

  // A warm pendant lamp still glows above the piano — the emotional light of the secret base.
  const pendantGlowGroup = new THREE.Group();
  const pendantCord = new THREE.Mesh(
    new THREE.CylinderGeometry(0.008, 0.008, 0.5, 5),
    mats.wireDark
  );
  pendantCord.position.y = -0.25;
  pendantGlowGroup.add(pendantCord);
  const pendantShade = new THREE.Mesh(
    new THREE.ConeGeometry(0.27, 0.18, 16, 1, true),
    mats.brassGold
  );
  pendantShade.rotation.x = Math.PI;
  pendantShade.position.y = -0.55;
  pendantGlowGroup.add(pendantShade);
  const pendantBulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.065, 10, 8),
    new THREE.MeshBasicMaterial({ color: 0xffe9b2 })
  );
  pendantBulb.position.y = -0.64;
  pendantGlowGroup.add(pendantBulb);
  const pendantHalo = new THREE.Mesh(
    new THREE.SphereGeometry(0.18, 12, 8),
    new THREE.MeshBasicMaterial({
      color: 0xffcf78,
      transparent: true,
      opacity: 0.17,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  pendantHalo.position.y = -0.64;
  pendantHalo.layers.set(1);
  pendantGlowGroup.add(pendantHalo);
  const pendantLight = new THREE.PointLight(0xffcf89, 3.4, 5.8, 1.9);
  pendantLight.position.y = -0.7;
  pendantGlowGroup.add(pendantLight);
  pendantGlowGroup.position.set(-0.85, 3.02, -0.3);
  group.add(pendantGlowGroup);

  // =========================================================================
  // 2. DUSTY VINTAGE SOFA (積灰的沙发)
  // =========================================================================
  const sofa = new THREE.Group();
  const sofaBase = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.32, 0.82), mats.woodDark);
  sofaBase.position.y = 0.2;
  sofa.add(sofaBase);
  const sofaBack = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.65, 0.22), mats.sofaFabric);
  sofaBack.position.set(0, 0.64, -0.3);
  sofaBack.rotation.x = -0.1;
  sofa.add(sofaBack);
  for (const sx of [-0.78, 0.78]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.48, 0.82), mats.sofaFabric);
    arm.position.set(sx, 0.48, 0);
    sofa.add(arm);
  }
  // Two plush cushions (one slightly dislodged & mossy!)
  const cush1 = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.16, 0.62), mats.sofaFabric);
  cush1.position.set(-0.36, 0.44, 0.06);
  sofa.add(cush1);
  const cush2 = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.16, 0.62), mats.sofaFabric);
  cush2.position.set(0.38, 0.46, 0.14);
  cush2.rotation.set(0.08, 0.18, -0.06);
  sofa.add(cush2);
  // Moss patch hugging the sofa arm
  const sofaMoss = new THREE.Mesh(createOrganicBlob(0.24, 0.12, 0.28, 1, 0.24, 24), mats.mossLush);
  sofaMoss.position.set(-0.78, 0.74, 0.1);
  sofa.add(sofaMoss);

  sofa.position.set(-5.25, f1Y, -3.55);
  sofa.rotation.y = Math.PI / 2 - 0.08;
  group.add(sofa);

  // =========================================================================
  // 3. RUSTED SHOP ICE CREAM / BEVERAGE FREEZER (锈蚀的冰柜)
  // =========================================================================
  const freezer = new THREE.Group();
  const fBody = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.78, 0.76), mats.freezerWhite);
  fBody.position.y = 0.42;
  freezer.add(fBody);
  // Rusted lower kickplate & corner wear strips
  const fRust = new THREE.Mesh(new THREE.BoxGeometry(1.41, 0.2, 0.79), mats.rustRed);
  fRust.position.y = 0.12;
  freezer.add(fRust);
  // Dark interior cavity visible under crooked sliding lid
  const fHole = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.06, 0.6), mats.soilDark);
  fHole.position.y = 0.8;
  freezer.add(fHole);
  // Crooked half-open freezer lid
  const fLid = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.05, 0.64), mats.freezerWhite);
  fLid.position.set(-0.32, 0.84, 0.02);
  fLid.rotation.set(0.08, 0.12, -0.08);
  freezer.add(fLid);
  // Lush moss & fern growing straight out of the rusted freezer!
  const freezerMoss = new THREE.Mesh(createOrganicBlob(0.32, 0.14, 0.28, 1, 0.28, 36), mats.mossBright);
  freezerMoss.position.set(0.26, 0.85, 0.0);
  freezer.add(freezerMoss);
  const freezerFern = createFernCluster(mats, rng, 0.85);
  freezerFern.position.set(0.26, 0.86, 0.02);
  freezer.add(freezerFern);

  freezer.position.set(-5.05, f1Y, -0.72);
  freezer.rotation.y = Math.PI / 2 + 0.12;
  group.add(freezer);

  // =========================================================================
  // 4. COLLAPSED RETAIL / BOOK SHELVES (倒塌的货架)
  // =========================================================================
  const buildShelf = (tipped: boolean): THREE.Group => {
    const s = new THREE.Group();
    const w = 1.45;
    const h = 1.9;
    const d = 0.44;
    for (const sx of [-w / 2, w / 2]) {
      for (const sz of [-d / 2, d / 2]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.05, h, 0.05), mats.rustDark);
        post.position.set(sx, h / 2, sz);
        s.add(post);
      }
    }
    const bookColors = [mats.rustRed, mats.steelTeal, mats.tactileYellow, mats.woodWarm, mats.paperCream];
    for (let row = 0; row < 4; row++) {
      const sy = 0.18 + row * 0.52;
      const plank = new THREE.Mesh(new THREE.BoxGeometry(w, 0.045, d), mats.woodWarm);
      plank.position.y = sy;
      s.add(plank);
      // Items on shelves
      if (!tipped || row < 2) {
        for (let b = 0; b < 5; b++) {
          const item = new THREE.Mesh(
            new THREE.BoxGeometry(rng.range(0.08, 0.15), rng.range(0.18, 0.28), rng.range(0.14, 0.22)),
            rng.pick(bookColors)
          );
          item.position.set(-0.5 + b * 0.24 + rng.range(-0.04, 0.04), sy + 0.14, rng.range(-0.06, 0.06));
          item.rotation.z = rng.range(-0.22, 0.22);
          s.add(item);
        }
      }
    }
    return s;
  };

  // Toppled shelf leaning diagonally against the back-right wall
  const shelfFallen = buildShelf(true);
  shelfFallen.position.set(-5.72, f1Y + 0.28, -4.7);
  shelfFallen.rotation.set(0.74, -0.35, 0.48);
  group.add(shelfFallen);

  // Second crooked standing shelf beside it
  const shelfTilted = buildShelf(false);
  shelfTilted.position.set(0.45, f1Y, -5.5);
  shelfTilted.rotation.set(0.06, -0.12, -0.1);
  group.add(shelfTilted);

  // =========================================================================
  // 5. OVERTURNED CAFE TABLES & CHAIRS (翻倒的桌椅)
  // =========================================================================
  const buildCafeTable = (): THREE.Group => {
    const t = new THREE.Group();
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.06, 14), mats.woodWarm);
    top.position.y = 0.72;
    t.add(top);
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, 0.7, 8), mats.rustDark);
    ped.position.y = 0.36;
    t.add(ped);
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.05, 10), mats.rustDark);
    foot.position.y = 0.025;
    t.add(foot);
    return t;
  };

  const buildChair = (): THREE.Group => {
    const c = new THREE.Group();
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.05, 0.42), mats.woodWarm);
    seat.position.y = 0.44;
    c.add(seat);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.44, 0.05), mats.woodWarm);
    back.position.set(0, 0.68, -0.19);
    c.add(back);
    for (const cx of [-0.17, 0.17]) {
      for (const cz of [-0.17, 0.17]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.44, 5), mats.woodDark);
        leg.position.set(cx, 0.22, cz);
        c.add(leg);
      }
    }
    return c;
  };

  // Overturned table lying on its side near front window
  const tableOverturned = buildCafeTable();
  tableOverturned.position.set(-3.4, f1Y + 0.42, 0.2);
  tableOverturned.rotation.set(1.42, 0.55, 0.22);
  group.add(tableOverturned);

  // Standing table + overturned chair near right opening
  const tableUpright = buildCafeTable();
  tableUpright.position.set(0.15, f1Y, -2.55);
  tableUpright.rotation.z = 0.06;
  group.add(tableUpright);
  // Mossy ceramic coffee cup still resting on the upright cafe table!
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.1, 10), mats.paperCream);
  cup.position.set(0.22, f1Y + 0.8, -2.48);
  group.add(cup);

  const chair1 = buildChair();
  chair1.position.set(-0.55, f1Y + 0.2, -2.25);
  chair1.rotation.set(1.52, 0.8, 0.35);
  group.add(chair1);

  const chair2 = buildChair();
  chair2.position.set(-2.95, f1Y + 0.22, -0.25);
  chair2.rotation.set(-1.45, -0.6, 0.4);
  group.add(chair2);

  // =========================================================================
  // 6. FALLEN CHANDELIER (坠落的吊灯 — half resting in Floor 1 shallow water!)
  // =========================================================================
  const chand = new THREE.Group();
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 0.24, 10), mats.brassGold);
  chand.add(hub);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.028, 7, 18), mats.brassGold);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.04;
  chand.add(ring);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.48, 5), mats.brassGold);
    arm.rotation.z = Math.PI / 2;
    arm.rotation.y = a;
    arm.position.set(Math.cos(a) * 0.24, 0.02, Math.sin(a) * 0.24);
    chand.add(arm);
    // Warm cream-amber bulb globe (some intact, one missing)
    if (i !== 2) {
      const shade = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), mats.paperCream);
      shade.position.set(Math.cos(a) * 0.46, 0.12, Math.sin(a) * 0.46);
      chand.add(shade);
    }
  }
  chand.position.set(-3.2, f1Y + 0.16, -1.2);
  chand.rotation.set(0.36, 0.5, -0.24);
  group.add(chand);

  // Severed brass chain & electrical wire dangling down from Floor 2 ceiling beam above!
  const danglingCord = new THREE.Mesh(
    createTaperedTube(
      [
        new THREE.Vector3(-1.35, 3.16, -1.2),
        new THREE.Vector3(-1.28, 2.35, -1.08),
        new THREE.Vector3(-1.15, 1.65, -0.95),
      ],
      0.02,
      0.016,
      10,
      5
    ),
    mats.brassGold
  );
  group.add(danglingCord);

  // =========================================================================
  // 7. CROOKED WALL CLOCK & FRAMED PAINTINGS (墙上歪斜的时钟与相框)
  // =========================================================================
  const clockGroup = new THREE.Group();
  const clockRim = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.07, 16), mats.woodDark);
  clockRim.rotation.x = Math.PI / 2;
  clockGroup.add(clockRim);
  const clockDial = new THREE.Mesh(new THREE.CircleGeometry(0.28, 16), mats.clockFace);
  clockDial.position.z = 0.04;
  clockGroup.add(clockDial);
  clockGroup.position.set(-2.05, 2.28, -5.84);
  clockGroup.rotation.z = -0.32;
  group.add(clockGroup);

  const buildFrame = (
    w: number,
    h: number,
    artMat: THREE.Material
  ): THREE.Group => {
    const f = new THREE.Group();
    const border = new THREE.Mesh(new THREE.BoxGeometry(w + 0.1, h + 0.1, 0.05), mats.woodDark);
    f.add(border);
    const canvas = new THREE.Mesh(new THREE.PlaneGeometry(w, h), artMat);
    canvas.position.z = 0.03;
    f.add(canvas);
    return f;
  };

  const frame1 = buildFrame(0.88, 0.64, mats.paintingA);
  frame1.position.set(-5.84, 2.05, -1.85);
  frame1.rotation.y = Math.PI / 2;
  frame1.rotation.z = 0.2;
  group.add(frame1);

  const frame2 = buildFrame(0.58, 0.78, mats.paintingB);
  frame2.position.set(-5.15, 2.18, -5.84);
  frame2.rotation.z = -0.24;
  group.add(frame2);

  // =========================================================================
  // 8. CORNER WOODEN CRATES & SCATTERED BOOK PAGES (角落的木箱与散落书页)
  // =========================================================================
  const buildCrate = (size: number): THREE.Group => {
    const c = new THREE.Group();
    const core = new THREE.Mesh(new THREE.BoxGeometry(size, size, size), mats.woodCrate);
    core.position.y = size / 2;
    c.add(core);
    for (const y of [0.18, 0.5, 0.82]) {
      const slat = new THREE.Mesh(
        new THREE.BoxGeometry(size + 0.03, size * 0.16, size + 0.03),
        mats.woodWarm
      );
      slat.position.y = size * y;
      c.add(slat);
    }
    return c;
  };

  const crate1 = buildCrate(0.68);
  crate1.position.set(-5.38, f1Y, -5.32);
  crate1.rotation.y = 0.18;
  group.add(crate1);

  const crate2 = buildCrate(0.54);
  crate2.position.set(-5.3, f1Y + 0.68, -5.28);
  crate2.rotation.y = -0.32;
  group.add(crate2);

  const crate3 = buildCrate(0.6);
  crate3.position.set(-4.65, f1Y, -5.38);
  crate3.rotation.y = 0.4;
  group.add(crate3);

  const crate4 = buildCrate(0.56);
  crate4.position.set(-5.35, f1Y, 0.42);
  crate4.rotation.y = -0.24;
  group.add(crate4);

  // Scattered book pages & open books across Floor 1 & crates!
  const pageSpots: [number, number, number][] = [
    [-4.2, f1Y + 0.02, -4.6],
    [-3.85, f1Y + 0.02, -4.15],
    [-4.45, f1Y + 0.02, -2.5],
    [-3.1, f1Y + 0.02, -0.3],
    [-2.2, f1Y + 0.02, 0.45],
    [-0.95, f1Y + 0.02, -3.55],
    [-0.1, f1Y + 0.02, -3.85],
    [0.35, f1Y + 0.02, -1.65],
    [-4.65, f1Y + 0.62, -5.38],
    [-5.35, f1Y + 0.58, 0.42],
    [-1.4, f1Y + 0.02, -3.9],
    [-4.1, f1Y + 0.02, 0.55],
  ];
  for (const [px, py, pz] of pageSpots) {
    const page = new THREE.Mesh(
      new THREE.PlaneGeometry(rng.range(0.16, 0.25), rng.range(0.22, 0.3)),
      mats.paperCream
    );
    page.rotation.x = -Math.PI / 2 + rng.range(-0.12, 0.12);
    page.rotation.z = rng.range(0, Math.PI * 2);
    page.position.set(px, py, pz);
    group.add(page);
  }

  // =========================================================================
  // 9. FLOOR 2 INTERIOR STORYTELLING PROPS (Study Desk, Bookshelf, Framed Art)
  // =========================================================================
  // Study desk & tilted chair visible cleanly on Floor 2 rear-left
  const desk = new THREE.Group();
  const dTop = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.07, 0.68), mats.woodWarm);
  dTop.position.y = 0.74;
  desk.add(dTop);
  const dDrawer = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.68, 0.62), mats.woodDark);
  dDrawer.position.set(0.38, 0.36, 0);
  desk.add(dDrawer);
  for (const dz of [-0.28, 0.28]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.72, 0.06), mats.woodDark);
    leg.position.set(-0.56, 0.36, dz);
    desk.add(leg);
  }
  // Vintage desk lamp + books on desk
  const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.04, 10), mats.steelTeal);
  lampBase.position.set(-0.4, 0.79, -0.15);
  desk.add(lampBase);
  const lampShade = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.14, 10), mats.steelTeal);
  lampShade.position.set(-0.32, 1.02, -0.12);
  lampShade.rotation.z = -0.6;
  desk.add(lampShade);
  desk.position.set(-4.65, f2Y, -4.65);
  desk.rotation.y = 0.25;
  group.add(desk);

  const f2Chair = buildChair();
  f2Chair.position.set(-4.35, f2Y + 0.19, -3.75);
  f2Chair.rotation.set(1.46, -0.45, 0.2);
  group.add(f2Chair);

  const f2Shelf = buildShelf(false);
  f2Shelf.position.set(-5.55, f2Y, -1.45);
  f2Shelf.rotation.y = Math.PI / 2;
  f2Shelf.rotation.z = -0.06;
  group.add(f2Shelf);

  const f2Frame = buildFrame(0.75, 0.56, mats.paintingA);
  f2Frame.position.set(-4.4, f2Y + 1.55, -5.84);
  f2Frame.rotation.z = 0.18;
  group.add(f2Frame);

  // =========================================================================
  // 10. INTERIOR PLANTS: FERNS, MOSS CARPETS & WILDFLOWERS ALONG WALLS & WINDOWS!
  // =========================================================================
  const interiorGreenSpots: [number, number, number, number][] = [
    // Spreading inward from broken front (+Z) & right (+X) storefront windows!
    [-3.6, f1Y + 0.5, 1.02, 0.9],
    [-1.7, f1Y + 0.5, 1.02, 0.85],
    [-0.1, f1Y + 0.02, 0.95, 1.05],
    [0.95, f1Y + 0.5, -1.2, 0.9],
    [0.95, f1Y + 0.5, -2.9, 0.85],
    // Lining interior back & side wall roots
    [-5.7, f1Y + 0.02, -2.2, 1.1],
    [-5.65, f1Y + 0.02, -4.6, 0.95],
    [-4.1, f1Y + 0.02, -5.65, 1.0],
    [-1.75, f1Y + 0.02, -5.65, 1.05],
    [0.55, f1Y + 0.02, -4.1, 0.9],
    // Floor 2 lush balcony & wall-base ferns!
    [-3.4, f2Y + 0.02, 0.85, 1.0],
    [-2.0, f2Y + 0.02, 0.65, 0.9],
    [-5.5, f2Y + 0.02, -3.1, 0.95],
    [-2.4, f2Y + 0.02, -5.5, 0.9],
    // Floor 3 sunlit moss & fern ledge
    [-4.6, 6.12, -3.8, 1.0],
    [-3.8, 6.12, -1.1, 0.9],
  ];

  interiorGreenSpots.forEach(([gx, gy, gz, sc], idx) => {
    const moss = new THREE.Mesh(
      createOrganicBlob(0.42 * sc, 0.14 * sc, 0.36 * sc, 2, 0.25, idx + 500),
      idx % 2 === 0 ? mats.mossBright : mats.mossLush
    );
    moss.position.set(gx, gy, gz);
    group.add(moss);

    const fern = createFernCluster(mats, rng, sc * 0.95);
    fern.position.set(gx, gy + 0.04, gz);
    group.add(fern);

    if (idx % 2 === 0) {
      const flowers = createWildflowerTuft(mats, rng, 5, sc * 0.95);
      flowers.position.set(gx + rng.range(-0.18, 0.18), gy + 0.06, gz + rng.range(-0.18, 0.18));
      group.add(flowers);
    }
  });

  enableShadows(group, true, true);
  return group;
}
