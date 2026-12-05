// 水箱与摄影棚：木底座、黄铜铭牌、玻璃、白色细边框、地层剖面（岩浆通道、小龙洞穴）、背景、地面、星空。
import * as THREE from 'three/webgpu';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import {
  Fn, If, Discard, uniform, texture, vec2, vec3, vec4, float, mix, smoothstep, sin, cos,
  fract, floor, pow, normalize, positionWorld, positionLocal, normalWorld, cameraPosition, screenUV,
} from 'three/tsl';
import { TANK, Y_BOT, Y_TOP } from './core.js';
import { U } from './uniforms.js';
import { fbm, cellular, hash21 } from './tsl-noise.js';
import {
  makeWoodTexture, makeBrassTexture, makeEnvTexture, makeContactShadow,
} from './textures.js';

export const CAVE = { x: -2.45, y: -1.95, rx: 0.5, ry: 0.32, r: 0.6 };
const VEIN_TOP = -1.55;
const GLASS_T = 0.12;

function c3(hex) {
  const c = new THREE.Color(hex);
  return vec3(c.r, c.g, c.b);
}

// ── 地层剖面材质 ───────────────────────────────────────────────────────
function makeStrataMaterial(hTex, useZ, veins, front, target) {
  const mat = new THREE.MeshBasicNodeMaterial({ fog: false });
  const uUseZ = uniform(useZ), uVeins = uniform(veins), uFront = uniform(front), uTarget = uniform(target);

  const veinGlow = Fn(([uc, y]) => {
    const total = vec3(0).toVar();
    const act = U.activity;
    const tn = y.sub(Y_BOT).div(VEIN_TOP - Y_BOT).clamp(0.0, 1.0).toVar();
    const fade = smoothstep(0.0, 0.14, tn).mul(smoothstep(1.0, 0.8, tn));
    const defs = [[-3.3, 0.5, 2.0, 0.3], [-0.2, 0.7, 3.1, 0.22], [2.1, 0.56, 1.5, 0.27], [4.1, 0.44, 2.4, 0.2]];
    defs.forEach(([u0, amp, freq, w], k) => {
      const meander = sin(tn.mul(freq * Math.PI).add(k * 1.7)).mul(amp).mul(sin(tn.mul(Math.PI)));
      const cx = uTarget.add(float(u0).sub(uTarget).mul(tn.oneMinus())).add(meander);
      const dxv = uc.sub(cx);
      const wN = float(w);
      const core = dxv.div(wN).pow(2).negate().exp();
      const halo = dxv.div(wN.mul(3.4)).pow(2).negate().exp();
      const bp = fract(tn.mul(4.0 + k).sub(U.time.mul(act.mul(1.2).add(0.2))).add(k * 0.37));
      const dot = smoothstep(0.7, 0.9, bp).mul(smoothstep(1.0, 0.93, bp));
      total.addAssign(
        vec3(1.0, 0.3, 0.05).mul(halo).mul(act.mul(1.0).add(0.35))
          .add(vec3(1.0, 0.58, 0.14).mul(core).mul(act.mul(3.4).add(0.9)))
          .add(vec3(1.0, 0.8, 0.45).mul(core).mul(dot).mul(act.mul(3.0).add(0.7)))
          .mul(fade),
      );
    });
    return total.mul(U.glow).mul(uVeins);
  });

  mat.userData.uTarget = uTarget;
  mat.colorNode = Fn(() => {
    const p = positionWorld;
    const y = p.y;
    const uc = mix(p.x, p.z, uUseZ).toVar();
    const uvT = p.xz.add(TANK).mul(1 / (TANK * 2));
    const hs = texture(hTex, uvT).r;
    If(y.greaterThan(hs), () => { Discard(); });

    // 洞穴开口（仅前侧）
    const cdx = uc.sub(CAVE.x).div(CAVE.rx);
    const cdy = y.sub(CAVE.y).div(CAVE.ry);
    const cd = cdx.mul(cdx).add(cdy.mul(cdy));
    If(uFront.greaterThan(0.5).and(cd.lessThan(1.0)), () => { Discard(); });

    const warp = fbm(vec2(uc.mul(1.1), y.mul(0.7)), 3.1, 3).mul(0.2);
    const layer = y.add(warp).mul(6.5);
    const li = fract(layer);
    const bandId = floor(layer);
    const band = hash21(vec2(bandId, 3.0));
    const base = mix(mix(c3('#c2733f'), c3('#8f4a2b'), stepf(band, 0.5)), c3('#d98a4a'), smoothstep(0.5, 1.0, band).mul(0.6));
    const seam = smoothstep(0.0, 0.09, li).mul(smoothstep(1.0, 0.9, li));
    const spots = smoothstep(0.42, 0.5, fbm(vec2(uc.mul(7.0), y.mul(7.0)), 9.0, 3));
    let col = base.mul(seam.mul(0.45).add(0.55)).mul(spots.oneMinus().mul(0.68).add(0.32));
    col.mulAssign(fbm(vec2(uc, y).mul(38.0), 2.0, 2).mul(0.12).add(1.0));

    // 嵌入卵石
    const cell = cellular(vec2(uc, y).mul(4.2), 4.0);
    const pr = fract(cell.y.mul(7.3)).mul(0.16).add(0.22);
    const peb = smoothstep(pr, pr.sub(0.07), cell.x);
    const pebShade = cell.x.div(pr).mul(0.45).add(0.55);
    const pebCol = mix(mix(c3('#9a938a'), c3('#c7b598'), fract(cell.y.mul(3.7))), c3('#b0704f'), fract(cell.y.mul(5.1))).mul(pebShade);
    col = mix(col, pebCol, peb);

    // 顶部沙层
    const depthBelow = hs.sub(y);
    const sandEdge = depthBelow.sub(0.2).add(fbm(vec2(uc.mul(6.0), 1.0), 1.0, 2).mul(0.05));
    const sand = smoothstep(0.02, -0.02, sandEdge);
    const sandCol = mix(c3('#dcc68a'), c3('#c9b67e'), fbm(vec2(uc.mul(14.0), y.mul(14.0)), 6.0, 2).mul(0.5).add(0.5)).mul(fbm(vec2(uc, y).mul(60.0), 12.0, 2).mul(0.16).add(0.94));
    col = mix(col, sandCol, sand);

    // 底部压暗、洞穴边缘压暗
    col.mulAssign(mix(0.5, 1.0, smoothstep(Y_BOT, Y_BOT + 1.0, y)));
    col.mulAssign(smoothstep(1.0, 1.7, cd).mul(0.5).add(0.5).mul(uFront).add(uFront.oneMinus()));
    // 随昼夜
    col.mulAssign(U.ambient);

    // 岩浆通道
    col.addAssign(veinGlow(uc, y));
    return vec4(col, 1.0);
  })();
  return mat;
}

function stepf(a, b) { return a.lessThan(b).select(0.0, 1.0); }

// ── 洞穴内壁：暗，深处透出暖橙光 ───────────────────────────────────────
function makeCaveMaterial() {
  const mat = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide, fog: false });
  mat.colorNode = Fn(() => {
    const lp = positionLocal.div(CAVE.r);
    const back = smoothstep(-0.25, -0.98, lp.z).mul(smoothstep(1.0, 0.35, lp.x.mul(lp.x).add(lp.y.mul(lp.y))));
    const flicker = sin(U.time.mul(1.3)).mul(0.08).add(sin(U.time.mul(3.1)).mul(0.04));
    const glow = back.mul(back).mul(0.95).add(flicker.mul(back));
    return vec4(vec3(0.008, 0.006, 0.005).add(vec3(1.0, 0.36, 0.07).mul(glow).mul(back.mul(0.85).add(0.15))).mul(U.glow.mul(0.85).add(0.15)), 1.0);
  })();
  return mat;
}

// ── 玻璃 ───────────────────────────────────────────────────────────────
function makeGlassMaterial() {
  const mat = new THREE.MeshStandardNodeMaterial({
    transparent: true, roughness: 0.04, metalness: 0, depthWrite: false, envMapIntensity: 1.1,
  });
  const vDir = positionWorld.sub(cameraPosition).normalize();
  const fres = vDir.dot(normalWorld).abs().oneMinus().pow(5.0);
  const p = positionWorld;
  const band = smoothstep(0.75, 0.0, p.y.sub(p.x.mul(0.22)).sub(1.1).abs());
  mat.colorNode = vec3(0.0);
  mat.emissiveNode = vec3(1.0, 0.98, 0.94).mul(band).mul(0.045).mul(U.ambient);
  mat.opacityNode = fres.mul(0.2).add(0.02);
  return mat;
}

export function buildTank(scene, world, hTex, seed, V) {
  const H = Y_TOP - Y_BOT;
  const out = {};

  // 背景球
  const bgMat = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide, fog: false, depthWrite: false });
  bgMat.colorNode = mix(U.bgBottom, U.bgTop, smoothstep(-0.14, 0.8, normalize(positionLocal).y));
  const bg = new THREE.Mesh(new THREE.SphereGeometry(260, 32, 16), bgMat);
  bg.renderOrder = -10;
  bg.frustumCulled = false;
  scene.add(bg);

  // 星空
  const starN = 1100;
  const sp = new Float32Array(starN * 3);
  let s = 12345;
  const rnd = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  for (let i = 0; i < starN; i++) {
    const a = rnd() * Math.PI * 2, e = Math.asin(rnd() * 0.98 + 0.02), r = 240;
    sp[i * 3] = Math.cos(a) * Math.cos(e) * r;
    sp[i * 3 + 1] = Math.sin(e) * r;
    sp[i * 3 + 2] = Math.sin(a) * Math.cos(e) * r;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  const starMat = new THREE.PointsNodeMaterial({ size: 2.2, sizeAttenuation: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  starMat.colorNode = vec3(0.85, 0.9, 1.0);
  starMat.opacityNode = U.night.mul(sin(U.time.mul(1.7).add(positionLocal.x)).mul(0.3).add(0.7));
  starMat.fog = false;
  const stars = new THREE.Points(starGeo, starMat);
  stars.frustumCulled = false;
  scene.add(stars);

  // 地面：近处是深色摄影棚地面（接收长阴影），远处渐隐成屏幕空间的灰阶背景
  const floorY = Y_BOT - 0.78;
  const floorMat = new THREE.MeshStandardNodeMaterial({ roughness: 1.0, metalness: 0, envMapIntensity: 0 });
  floorMat.fog = false;
  {
    const fade = smoothstep(8.0, 30.0, positionWorld.xz.length());
    const bgGrad = mix(U.bgBottom, U.bgTop, smoothstep(0.06, 0.98, screenUV.y));
    floorMat.colorNode = vec3(0.0125, 0.013, 0.0175).mul(fade.oneMinus());
    floorMat.emissiveNode = bgGrad.mul(fade);
  }
  const floor = new THREE.Mesh(new THREE.CircleGeometry(400, 64), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = floorY;
  floor.receiveShadow = true;
  scene.add(floor);
  const contact = new THREE.Mesh(
    new THREE.PlaneGeometry(17, 17),
    new THREE.MeshBasicNodeMaterial({ map: makeContactShadow(), transparent: true, depthWrite: false, color: 0x000000, opacity: 0.8 }),
  );
  contact.rotation.x = -Math.PI / 2;
  contact.position.y = floorY + 0.004;
  contact.renderOrder = -5;
  scene.add(contact);

  // 木底座 + 脚 + 铭牌
  const wood = makeWoodTexture();
  const baseMat = new THREE.MeshStandardNodeMaterial({ map: wood, roughness: 0.62, metalness: 0.0 });
  const base = new THREE.Mesh(new RoundedBoxGeometry(10.9, 0.7, 10.9, 4, 0.1), baseMat);
  base.position.y = Y_BOT - 0.33;
  base.castShadow = true; base.receiveShadow = true;
  world.add(base);
  const foot = new THREE.Mesh(new THREE.BoxGeometry(11.1, 0.12, 11.1), new THREE.MeshStandardNodeMaterial({ color: 0x15100d, roughness: 0.8 }));
  foot.position.y = Y_BOT - 0.72;
  foot.castShadow = true; foot.receiveShadow = true;
  world.add(foot);
  const plate = new THREE.Mesh(
    new THREE.PlaneGeometry(2.3, 0.5),
    new THREE.MeshStandardNodeMaterial({ map: makeBrassTexture(seed), metalness: 0.72, roughness: 0.34 }),
  );
  plate.position.set(0, Y_BOT - 0.35, 5.45 + 0.006);
  world.add(plate);
  out.plate = plate;

  // 玻璃：内外两层平面，按距离正确排序
  const glassMat = makeGlassMaterial();
  const glassGeoIn = new THREE.PlaneGeometry(TANK * 2, H);
  const glassGeoOut = new THREE.PlaneGeometry(TANK * 2 + GLASS_T * 2, H);
  const midY = (Y_TOP + Y_BOT) / 2;
  const walls = [
    { axis: 'z', sign: 1 }, { axis: 'z', sign: -1 }, { axis: 'x', sign: 1 }, { axis: 'x', sign: -1 },
  ];
  for (const w of walls) {
    const inner = new THREE.Mesh(glassGeoIn, glassMat);
    const outer = new THREE.Mesh(glassGeoOut, glassMat);
    inner.renderOrder = 30; outer.renderOrder = 30;
    // 内层面朝箱内，外层面朝箱外
    inner.rotation.y = w.axis === 'z' ? (w.sign > 0 ? Math.PI : 0) : (w.sign > 0 ? -Math.PI / 2 : Math.PI / 2);
    outer.rotation.y = inner.rotation.y + Math.PI;
    inner.position.y = midY; outer.position.y = midY;
    if (w.axis === 'z') { inner.position.z = TANK * w.sign; outer.position.z = (TANK + GLASS_T) * w.sign; }
    else { inner.position.x = TANK * w.sign; outer.position.x = (TANK + GLASS_T) * w.sign; }
    world.add(inner, outer);
  }

  // 白色细边框
  const frameMat = new THREE.MeshStandardNodeMaterial({ color: 0xd9d6d0, roughness: 0.42, metalness: 0 });
  frameMat.emissiveNode = vec3(1.0).mul(0.03);
  const fw = 0.075, off = TANK + GLASS_T / 2;
  const barX = new THREE.BoxGeometry(TANK * 2 + GLASS_T + fw, fw, fw);
  const barZ = new THREE.BoxGeometry(fw, fw, TANK * 2 + GLASS_T + fw);
  const barV = new THREE.BoxGeometry(fw, H + fw, fw);
  for (const yy of [Y_BOT, Y_TOP]) {
    for (const sgn of [1, -1]) {
      const a = new THREE.Mesh(barX, frameMat); a.position.set(0, yy, off * sgn);
      const b = new THREE.Mesh(barZ, frameMat); b.position.set(off * sgn, yy, 0);
      world.add(a, b);
    }
  }
  for (const sx of [1, -1]) for (const sz of [1, -1]) {
    const v = new THREE.Mesh(barV, frameMat);
    v.position.set(off * sx, midY, off * sz);
    world.add(v);
  }

  // 地层剖面：前 / 右带岩浆通道，前侧有洞穴
  const faceGeo = new THREE.PlaneGeometry(TANK * 2, H);
  const faces = [
    { pos: [0, midY, TANK], rotY: 0, useZ: 0, veins: 1, front: 1, target: V.x },
    { pos: [TANK, midY, 0], rotY: Math.PI / 2, useZ: 1, veins: 1, front: 0, target: V.z },
    { pos: [-TANK, midY, 0], rotY: -Math.PI / 2, useZ: 1, veins: 0, front: 0, target: V.z },
    { pos: [0, midY, -TANK], rotY: Math.PI, useZ: 0, veins: 0, front: 0, target: V.x },
  ];
  out.strataTargets = [];
  for (const f of faces) {
    const mat = makeStrataMaterial(hTex, f.useZ, f.veins, f.front, f.target);
    out.strataTargets.push({ mat, f });
    const m = new THREE.Mesh(faceGeo, mat);
    m.position.set(...f.pos);
    m.rotation.y = f.rotY;
    m.receiveShadow = false;
    world.add(m);
  }

  // 洞穴内壁（只保留朝里的半球）
  const cave = new THREE.Mesh(new THREE.SphereGeometry(CAVE.r, 28, 18, Math.PI, Math.PI), makeCaveMaterial());
  cave.position.set(CAVE.x, CAVE.y, TANK - 0.01);
  world.add(cave);

  // 换岛后岩浆通道的汇聚点跟着火山口走
  out.setVolcano = (v) => {
    for (const t of out.strataTargets) t.mat.userData.uTarget.value = t.f.useZ ? v.z : v.x;
  };
  out.env = makeEnvTexture();
  return out;
}
