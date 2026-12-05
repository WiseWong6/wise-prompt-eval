/* 最后一节车厢 · 站台、村庄与街景共用的小道具 */
import * as THREE from 'three';
import { MAT, FY } from './materials.js';
import { makeCanvas, makeRng, glowTexture, shadowDisc, textTexture, tubeAlong } from './utils.js';

const TAU = Math.PI * 2;

export function warmPaneMaterial(strength = 1) {
  const m = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0.78 * strength, 0.46 * strength, 0.18 * strength),
    toneMapped: false,
  });
  return m;
}

export function makeGlowSprite(color = 0xffc27a, size = 0.4, opacity = 0.45) {
  const tex = new THREE.CanvasTexture(glowTexture(128, '255,196,120'));
  const sp = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: tex,
      color,
      transparent: true,
      opacity,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    })
  );
  sp.scale.setScalar(size);
  return sp;
}

/**
 * 内凹窗：石/木窗框 + 窗台 + 窗格 + 玻璃。
 * orientation: 0 面向 +Z，Math.PI 面向 -Z，±PI/2 面向 ±X
 */
export function addWindow(parent, opts = {}) {
  const {
    x = 0,
    y = 1,
    z = 0,
    w = 0.28,
    h = 0.36,
    lit = true,
    pale = false,
    strength = 1,
    orientation = 0,
    frameMat = MAT.woodWarm,
    barred = false,
    sill = true,
    shutters = false,
    curtains = false,
  } = opts;
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = orientation;

  const recess = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, h + 0.08, 0.045), MAT.soot);
  recess.position.z = 0.006;
  g.add(recess);
  const frame = new THREE.Mesh(new THREE.BoxGeometry(w + 0.035, h + 0.035, 0.03), frameMat);
  frame.position.z = 0.03;
  g.add(frame);
  const inner = new THREE.Mesh(new THREE.PlaneGeometry(w, h), MAT.soot);
  inner.position.z = 0.021;
  g.add(inner);
  let paneMat;
  if (pale) {
    paneMat = FY.windowPale.clone();
    paneMat.color = new THREE.Color(0.72, 0.95, 1.0);
  } else if (lit) {
    paneMat = warmPaneMaterial(strength);
  } else {
    paneMat = new THREE.MeshBasicMaterial({
      color: 0x0b1119,
      toneMapped: false,
    });
  }
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.016, h - 0.016), paneMat);
  pane.position.z = 0.047;
  g.add(pane);
  // 玻璃反光
  const sheen = new THREE.Mesh(
    new THREE.PlaneGeometry(w * 0.5, h * 0.8),
    new THREE.MeshBasicMaterial({
      color: 0xaec4d2,
      transparent: true,
      opacity: 0.06,
      depthWrite: false,
      toneMapped: false,
    })
  );
  sheen.position.set(-w * 0.18, 0, 0.052);
  sheen.rotation.z = -0.22;
  g.add(sheen);
  // 窗格
  const barMat = MAT.woodWarm;
  const vbar = new THREE.Mesh(new THREE.BoxGeometry(0.012, h, 0.012), barMat);
  vbar.position.z = 0.052;
  g.add(vbar);
  const hbar = new THREE.Mesh(new THREE.BoxGeometry(w, 0.012, 0.012), barMat);
  hbar.position.z = 0.052;
  g.add(hbar);
  if (sill) {
    const sillMesh = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, 0.026, 0.07), MAT.stone);
    sillMesh.position.set(0, -h / 2 - 0.04, 0.035);
    g.add(sillMesh);
  }
  if (curtains) {
    for (const side of [-1, 1]) {
      const curtain = new THREE.Mesh(
        new THREE.PlaneGeometry(w * 0.22, h * 0.94),
        new THREE.MeshBasicMaterial({ color: 0x2a1712, toneMapped: true })
      );
      curtain.position.set(side * w * 0.35, 0, 0.05);
      g.add(curtain);
    }
  }
  if (shutters) {
    const shutterMat = MAT.oxbloodDeep;
    for (const side of [-1, 1]) {
      const shutter = new THREE.Mesh(new THREE.BoxGeometry(w * 0.32, h * 0.96, 0.025), shutterMat);
      shutter.position.set(side * (w * 0.5 + w * 0.18), 0, 0.035);
      shutter.rotation.y = side * 0.1;
      g.add(shutter);
      for (let i = 0; i < 4; i++) {
        const slat = new THREE.Mesh(new THREE.BoxGeometry(w * 0.26, 0.012, 0.008), MAT.wood);
        slat.position.set(side * (w * 0.5 + w * 0.18), -h * 0.35 + i * h * 0.22, 0.052);
        slat.rotation.y = side * 0.1;
        g.add(slat);
      }
    }
  }
  if (barred) {
    for (let i = 0; i < 4; i++) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.008, h, 0.008), MAT.iron);
      b.position.set(-w / 2 + 0.03 + i * (w / 4), 0, 0.065);
      g.add(b);
    }
  }
  parent.add(g);
  return { group: g, pane, paneMat };
}

export function addDoor(parent, opts = {}) {
  const {
    x = 0,
    y = 0,
    z = 0,
    w = 0.36,
    h = 0.58,
    orientation = 0,
    canopy = true,
    steps = 1,
    wreath = false,
  } = opts;
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = orientation;
  const surround = new THREE.Mesh(new THREE.BoxGeometry(w + 0.09, h + 0.07, 0.05), MAT.stone);
  surround.position.set(0, h / 2, 0.015);
  g.add(surround);
  const panel = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.035), MAT.wood);
  panel.position.set(0, h / 2, 0.05);
  g.add(panel);
  for (const yy of [0.2, 0.62]) {
    const inset = new THREE.Mesh(new THREE.BoxGeometry(w * 0.62, h * 0.24, 0.01), MAT.woodWarm);
    inset.position.set(0, h * yy, 0.07);
    g.add(inset);
  }
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.012, 6, 5), MAT.brass);
  knob.position.set(w * 0.32, h * 0.5, 0.085);
  g.add(knob);
  // 门缝暖光
  const spill = new THREE.Mesh(
    new THREE.PlaneGeometry(w * 0.96, 0.014),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(1.1, 0.7, 0.35), toneMapped: false })
  );
  spill.position.set(0, 0.008, 0.071);
  g.add(spill);
  for (let i = 0; i < steps; i++) {
    const st = new THREE.Mesh(new THREE.BoxGeometry(w + 0.16, 0.055, 0.16), MAT.stone);
    st.position.set(0, -0.025 - i * 0.05, 0.12 + i * 0.1);
    st.receiveShadow = true;
    g.add(st);
  }
  if (canopy) {
    const hood = new THREE.Mesh(new THREE.BoxGeometry(w + 0.24, 0.035, 0.28), MAT.slate);
    hood.position.set(0, h + 0.14, 0.14);
    hood.rotation.x = 0.12;
    g.add(hood);
    for (const sx of [-1, 1]) {
      const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.2, 0.02), MAT.iron);
      bracket.position.set(sx * (w / 2 + 0.03), h + 0.02, 0.05);
      g.add(bracket);
    }
  }
  if (wreath) {
    g.add(makeWreath());
  }
  parent.add(g);
  return g;
}

export function makeWreath(radius = 0.1) {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, radius * 0.16, 6, 18), MAT.copper);
  g.add(ring);
  const rng = makeRng(55);
  const leafMat = new THREE.MeshStandardMaterial({ color: 0xa45c2c, roughness: 0.8, envMapIntensity: 0.3 });
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU;
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.14, 4, 3), leafMat);
    leaf.position.set(Math.cos(a) * radius * 1.15, Math.sin(a) * radius * 1.15, 0);
    leaf.scale.set(1.3, 0.7, 0.4);
    leaf.rotation.z = a;
    g.add(leaf);
  }
  for (let i = 0; i < 5; i++) {
    const a = rng() * TAU;
    const berry = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.05, 4, 3), MAT.oxblood);
    berry.position.set(Math.cos(a) * radius, Math.sin(a) * radius, 0.01);
    g.add(berry);
  }
  const bow = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.18, radius * 0.04, 5, 8, Math.PI), MAT.oxblood);
  bow.position.set(0, -radius * 1.28, 0.01);
  g.add(bow);
  return g;
}

/** 铁艺灯笼（可带点光源） */
export function addLantern(parent, opts = {}) {
  const {
    x = 0,
    y = 1.5,
    z = 0,
    scale = 1,
    hanging = false,
    light = false,
    lightIntensity = 2.2,
    lightDistance = 2.2,
    color = 0xffb264,
    glassScale = 1,
  } = opts;
  const g = new THREE.Group();
  g.position.set(x, y, z);
  const iron = MAT.iron;
  if (hanging) {
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.18 * scale, 4), iron);
    chain.position.y = 0.2 * scale;
    g.add(chain);
  } else {
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.07 * scale, 0.06 * scale, 8), iron);
    cap.position.y = 0.11 * scale;
    g.add(cap);
    const loop = new THREE.Mesh(new THREE.TorusGeometry(0.017 * scale, 0.004 * scale, 4, 8), iron);
    loop.position.y = 0.16 * scale;
    g.add(loop);
    const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.2 * scale, 0.012 * scale, 0.012 * scale), iron);
    bracket.position.set(-0.1 * scale, 0.14 * scale, 0);
    g.add(bracket);
  }
  const glassMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(1.35, 0.86, 0.45),
    toneMapped: false,
  });
  const glass = new THREE.Mesh(new THREE.BoxGeometry(0.075 * scale * glassScale, 0.11 * scale, 0.075 * scale * glassScale), glassMat);
  glass.position.y = 0.03 * scale;
  g.add(glass);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.008 * scale, 0.13 * scale, 0.008 * scale), iron);
      post.position.set(sx * 0.04 * scale, 0.03 * scale, sz * 0.04 * scale);
      g.add(post);
    }
  }
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.085 * scale, 0.014 * scale, 0.085 * scale), iron);
  base.position.y = -0.035 * scale;
  g.add(base);
  const glow = makeGlowSprite(0xffb264, 0.62 * scale, 0.34);
  glow.position.y = 0.03 * scale;
  g.add(glow);
  parent.add(g);
  let lightObj = null;
  if (light) {
    lightObj = new THREE.PointLight(color, lightIntensity, lightDistance, 2);
    lightObj.position.set(x, y + 0.03 * scale, z);
    lightObj.castShadow = false;
    parent.add(lightObj);
  }
  return { group: g, glass, glassMat, glow, light: lightObj };
}

export function addBench(parent, x, y, z, rot = 0, scale = 1) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rot;
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.62 * scale, 0.035 * scale, 0.19 * scale), MAT.woodWarm);
  seat.position.y = 0.22 * scale;
  g.add(seat);
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.62 * scale, 0.18 * scale, 0.025 * scale), MAT.woodWarm);
  back.position.set(0, 0.35 * scale, -0.085 * scale);
  back.rotation.x = -0.1;
  g.add(back);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.025 * scale, 0.22 * scale, 0.025 * scale), MAT.iron);
      leg.position.set(sx * 0.27 * scale, 0.1 * scale, sz * 0.07 * scale);
      g.add(leg);
    }
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.025 * scale, 0.02 * scale, 0.2 * scale), MAT.iron);
    arm.position.set(sx * 0.29 * scale, 0.34 * scale, 0);
    g.add(arm);
  }
  parent.add(g);
  return g;
}

export function addLuggage(parent, x, y, z, rot = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rot;
  const trunk = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.16, 0.16), MAT.woodWarm);
  trunk.position.y = 0.08;
  g.add(trunk);
  for (const yy of [0.05, 0.13]) {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.265, 0.012, 0.165), MAT.brassAged);
    strap.position.y = yy;
    g.add(strap);
  }
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.007, 4, 8, Math.PI), MAT.wood);
  handle.position.set(0, 0.17, 0);
  handle.rotation.x = Math.PI / 2;
  g.add(handle);
  const small = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.11, 0.13), MAT.wreath || MAT.wood);
  small.position.set(0.12, 0.055, 0.12);
  small.rotation.y = 0.4;
  g.add(small);
  parent.add(g);
  return g;
}

export function addGhost(parent, opts = {}) {
  const { x = 0, y = 1.6, z = 0, scale = 1, phase = 0 } = opts;
  const g = new THREE.Group();
  g.position.set(x, y, z);
  const mat = new THREE.MeshStandardMaterial({
    color: 0xd7d9cf,
    roughness: 0.9,
    transparent: true,
    opacity: 0.52,
    depthWrite: false,
    emissive: 0x30302a,
    emissiveIntensity: 0.3,
    side: THREE.DoubleSide,
  });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.057 * scale, 10, 8, 0, TAU, 0, Math.PI * 0.72), mat);
  body.position.y = 0.02 * scale;
  g.add(body);
  const skirt = new THREE.Mesh(new THREE.ConeGeometry(0.055 * scale, 0.09 * scale, 9, 1, true), mat);
  skirt.position.y = -0.045 * scale;
  skirt.rotation.x = Math.PI;
  g.add(skirt);
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x14161a, toneMapped: false });
  for (const sx of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.0075 * scale, 5, 4), eyeMat);
    eye.position.set(sx * 0.017 * scale, 0.05 * scale, 0.052 * scale);
    g.add(eye);
  }
  const string = new THREE.Mesh(new THREE.CylinderGeometry(0.0015, 0.0015, 0.22 * scale, 3), MAT.iron);
  string.position.y = 0.19 * scale;
  g.add(string);
  g.userData.phase = phase;
  g.userData.baseRot = 0;
  parent.add(g);
  return g;
}

export function addCat(parent, x, y, z, rot = 0, scale = 1) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rot;
  const mat = MAT.darkCloth;
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.045 * scale, 10, 8), mat);
  body.scale.set(0.72, 1.15, 1.0);
  body.position.y = 0.05 * scale;
  g.add(body);
  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.035 * scale, 9, 7), mat);
  chest.position.set(0, 0.085 * scale, 0.02 * scale);
  chest.scale.set(0.75, 1.0, 0.8);
  g.add(chest);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.032 * scale, 10, 8), mat);
  head.position.set(0, 0.145 * scale, 0.025 * scale);
  g.add(head);
  for (const sx of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.014 * scale, 0.03 * scale, 4), mat);
    ear.position.set(sx * 0.02 * scale, 0.172 * scale, 0.02 * scale);
    ear.rotation.z = sx * 0.18;
    g.add(ear);
    const eye = new THREE.Mesh(
      new THREE.SphereGeometry(0.0045 * scale, 5, 4),
      new THREE.MeshBasicMaterial({ color: 0xffc46a, toneMapped: false })
    );
    eye.position.set(sx * 0.012 * scale, 0.149 * scale, 0.052 * scale);
    g.add(eye);
  }
  const tailPts = [
    new THREE.Vector3(0, 0.02 * scale, -0.03 * scale),
    new THREE.Vector3(0.04 * scale, 0.03 * scale, -0.08 * scale),
    new THREE.Vector3(0.07 * scale, 0.09 * scale, -0.1 * scale),
    new THREE.Vector3(0.05 * scale, 0.14 * scale, -0.08 * scale),
  ];
  const tail = new THREE.Mesh(tubeAlong(tailPts, 0.007 * scale, 4), mat);
  g.add(tail);
  parent.add(g);
  g.userData.tail = tail;
  return g;
}

export function addCobweb(parent, opts = {}) {
  const { x = 0, y = 1.5, z = 0, size = 0.3, rotationY = 0, opacity = 0.2 } = opts;
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotationY;
  const mat = new THREE.LineBasicMaterial({
    color: 0xc9d3ce,
    transparent: true,
    opacity,
    depthWrite: false,
    toneMapped: false,
  });
  const pts = [];
  const spokes = 7;
  for (let i = 0; i < spokes; i++) {
    const a = -Math.PI * 0.5 + (i / (spokes - 1)) * Math.PI;
    pts.push(new THREE.Vector3(0, 0, 0), new THREE.Vector3(Math.cos(a) * size, Math.sin(a) * size, 0));
  }
  for (let ring = 1; ring <= 3; ring++) {
    const r = (ring / 4) * size;
    for (let i = 0; i < spokes - 1; i++) {
      const a = -Math.PI * 0.5 + (i / (spokes - 1)) * Math.PI;
      const b = -Math.PI * 0.5 + ((i + 1) / (spokes - 1)) * Math.PI;
      pts.push(
        new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, 0),
        new THREE.Vector3(Math.cos(b) * r, Math.sin(b) * r, 0)
      );
    }
  }
  const geo = new THREE.BufferGeometry().setFromPoints(pts);
  const lines = new THREE.LineSegments(geo, mat);
  g.add(lines);
  parent.add(g);
  return g;
}

export function addFence(parent, opts = {}) {
  const { x = 0, y = 0, z = 0, length = 1.4, rot = 0, height = 0.32, stoneBase = true } = opts;
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rot;
  if (stoneBase) {
    const base = new THREE.Mesh(new THREE.BoxGeometry(length, 0.1, 0.12), MAT.stone);
    base.position.y = 0.05;
    base.receiveShadow = true;
    g.add(base);
  }
  const n = Math.round(length / 0.11);
  for (let i = 0; i <= n; i++) {
    const px = -length / 2 + (i / n) * length;
    const rod = new THREE.Mesh(new THREE.BoxGeometry(0.009, height, 0.009), MAT.ironFence);
    rod.position.set(px, height / 2 + 0.1, 0);
    g.add(rod);
    const finial = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.035, 4), MAT.ironFence);
    finial.position.set(px, height + 0.115, 0);
    g.add(finial);
  }
  for (const yy of [0.16, height + 0.03]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(length, 0.012, 0.012), MAT.ironFence);
    rail.position.set(0, yy, 0);
    g.add(rail);
  }
  parent.add(g);
  return g;
}

export function addStoneWall(parent, x, y, z, length, rot = 0, height = 0.2) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rot;
  const rng = makeRng(Math.round(length * 1000) + 7);
  const n = Math.max(3, Math.round(length / 0.18));
  for (let i = 0; i < n; i++) {
    const w = length / n - 0.01;
    const stone = new THREE.Mesh(new THREE.BoxGeometry(w, height, 0.13), MAT.stone);
    stone.position.set(-length / 2 + (i + 0.5) * (length / n), height / 2 + (rng() - 0.5) * 0.02, (rng() - 0.5) * 0.012);
    stone.rotation.y = (rng() - 0.5) * 0.02;
    stone.rotation.z = (rng() - 0.5) * 0.02;
    stone.castShadow = true;
    stone.receiveShadow = true;
    g.add(stone);
  }
  const cap = new THREE.Mesh(new THREE.BoxGeometry(length + 0.02, 0.025, 0.16), MAT.stoneCold);
  cap.position.y = height + 0.012;
  g.add(cap);
  parent.add(g);
  return g;
}

export function addBanner(parent, x, y, z, rot = 0, width = 1.5, height = 0.55) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rot;
  const tex = (() => {
    const { canvas, ctx } = makeCanvas(512, 256);
    const rng = makeRng(70);
    ctx.fillStyle = '#7d5c3a';
    ctx.fillRect(0, 0, 512, 256);
    for (let i = 0; i < 50; i++) {
      ctx.fillStyle = `rgba(${rng() > 0.5 ? '30,20,10' : '220,190,140'},${0.04 + rng() * 0.08})`;
      ctx.fillRect(0, rng() * 256, 512, 1 + rng() * 18);
    }
    ctx.strokeStyle = 'rgba(50,30,14,0.5)';
    ctx.lineWidth = 6;
    ctx.strokeRect(12, 12, 488, 232);
    ctx.fillStyle = '#e8d4ac';
    ctx.textAlign = 'center';
    ctx.font = '600 56px Georgia, serif';
    ctx.fillText('HARVEST', 256, 112);
    ctx.font = '600 25px Georgia, serif';
    ctx.fillText('F E S T I V A L', 256, 155);
    ctx.font = 'italic 20px Georgia, serif';
    ctx.fillText('ALL HALLOWS EVE', 256, 194);
    ctx.fillStyle = 'rgba(20,12,8,0.42)';
    ctx.beginPath();
    ctx.moveTo(512, 0);
    ctx.lineTo(482, 36);
    ctx.lineTo(512, 70);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(120,60,24,0.45)';
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.ellipse(70 + i * 24, 60 + (i % 2) * 12, 14, 10, 0.4, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(238,220,180,0.5)';
    ctx.beginPath();
    ctx.arc(420, 65, 26, 0, TAU);
    ctx.fill();
    return new THREE.CanvasTexture(canvas);
  })();
  tex.colorSpace = THREE.SRGBColorSpace;
  const cloth = new THREE.Mesh(
    new THREE.PlaneGeometry(width, height, 12, 1),
    new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.9,
      side: THREE.DoubleSide,
      envMapIntensity: 0.2,
    })
  );
  // 轻微下垂
  const pos = cloth.geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    pos.setY(i, pos.getY(i) - Math.cos((x / width) * Math.PI) * 0.035 * (pos.getY(i) < 0 ? 1 : 0));
  }
  cloth.geometry.computeVertexNormals();
  g.add(cloth);
  for (const sx of [-1, 1]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.015, 2.2, 6), MAT.wood);
    pole.position.set(sx * (width / 2 + 0.03), 0.0, 0);
    g.add(pole);
    const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.07, 4), MAT.ironRope || MAT.iron);
    rope.position.set(sx * width / 2, height / 2 + 0.035, 0);
    g.add(rope);
  }
  parent.add(g);
  return g;
}

export function addCart(parent, x, y, z, rot = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rot;
  const bed = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.05, 0.34), MAT.woodWarm);
  bed.position.y = 0.19;
  g.add(bed);
  for (const sx of [-1, 1]) {
    const side = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.14, 0.02), MAT.wood);
    side.position.set(0, 0.27, sx * 0.16);
    g.add(side);
  }
  for (const sz of [-1, 1]) {
    const side = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.14, 0.34), MAT.wood);
    side.position.set(sz * 0.3, 0.27, 0);
    g.add(side);
  }
  const wheelMat = MAT.wood;
  for (const sz of [-1, 1]) {
    const wheel = new THREE.Group();
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.014, 5, 14), wheelMat);
    rim.rotation.y = Math.PI / 2;
    wheel.add(rim);
    for (let i = 0; i < 6; i++) {
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.2, 0.008), wheelMat);
      spoke.rotation.x = (i / 6) * TAU;
      wheel.add(spoke);
    }
    wheel.position.set(0, 0.13, sz * 0.42);
    g.add(wheel);
  }
  for (const sx of [-1, 1]) {
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.42, 6), MAT.wood);
    handle.rotation.z = 0.5;
    handle.position.set(sx * 0.42, 0.35, 0.25);
    g.add(handle);
  }
  parent.add(g);
  return { group: g, bedY: y + 0.22 };
}

/** 一块可以发光的远窗（故事用） */
export function addStoryWindow(parent, opts) {
  const { x, y, z, w = 0.2, h = 0.26, orientation = 0 } = opts;
  const frame = new THREE.Group();
  frame.position.set(x, y, z);
  frame.rotation.y = orientation;
  const border = new THREE.Mesh(new THREE.BoxGeometry(w + 0.05, h + 0.05, 0.03), MAT.wood);
  frame.add(border);
  const mat = new THREE.MeshBasicMaterial({ color: 0x070a0e, toneMapped: false });
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  pane.position.z = 0.018;
  frame.add(pane);
  const bar = new THREE.Mesh(new THREE.BoxGeometry(0.01, h, 0.01), MAT.wood);
  bar.position.z = 0.024;
  frame.add(bar);
  parent.add(frame);
  return { group: frame, pane, mat };
}
