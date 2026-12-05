/* 最后一节车厢 · 镂空南瓜灯
 * 做法：完整南瓜壳 + 逐面遮罩（真实 discard 开口）+ 内壁 + 切口厚度的暖色边。
 * 开口不是贴上去的黑色三角，而是壳上真正透光的洞，能看见内壁与烛火。
 */
import * as THREE from 'three';
import { MAT, FY } from './materials.js';
import { HERO_PUMPKINS } from './config.js';
import { makeRng, makeCanvas, glowTexture } from './utils.js';

const TAU = Math.PI * 2;

/* ---------- 面孔遮罩 ---------- */
function mapX(theta) {
  return ((theta / TAU + 0.5) % 1) * 512;
}
function mapY(phi) {
  return (0.5 - phi / Math.PI) * 256;
}

function drawFaceMask(mood, seed) {
  const rng = makeRng(seed * 31 + 7);
  const { canvas, ctx } = makeCanvas(512, 256);
  ctx.clearRect(0, 0, 512, 256);
  // 黑色底 = 完好南瓜皮；绿色 = 切口/厚度边；白色 = 真正的洞
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, 512, 256);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const hole = (drawPath, rimWidth = 4.5) => {
    ctx.save();
    drawPath();
    ctx.strokeStyle = '#00ff00';
    ctx.lineWidth = rimWidth;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.restore();
  };
  const tooth = (drawPath) => {
    ctx.save();
    drawPath();
    ctx.fillStyle = '#00ff00';
    ctx.fill();
    ctx.restore();
  };
  const ellipse = (theta, phi, rx, ry, rot = 0) => {
    ctx.beginPath();
    ctx.ellipse(mapX(theta), mapY(phi), rx, ry, rot, 0, TAU);
  };

  if (mood === 'cat') {
    // 杏仁竖瞳眼
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(mapX(-0.45), mapY(0.08));
    ctx.quadraticCurveTo(mapX(-0.33), mapY(0.34), mapX(-0.18), mapY(0.09));
    ctx.quadraticCurveTo(mapX(-0.32), mapY(0.15), mapX(-0.45), mapY(0.08));
    hole(() => {});
    ctx.restore();
    // 用三角形更利落
    const tri = (cx, cy, w, h, flip = 1) => () => {
      ctx.beginPath();
      ctx.moveTo(mapX(cx - w / 2), mapY(cy - h / 2 * flip));
      ctx.lineTo(mapX(cx + w / 2), mapY(cy - h / 2 * flip));
      ctx.lineTo(mapX(cx), mapY(cy + h / 2 * flip));
      ctx.closePath();
    };
    hole(tri(-0.3, 0.1, 0.25, 0.2, 1), 6);
    hole(tri(0.3, 0.1, 0.25, 0.2, 1), 6);
    // 小鼻子
    hole(tri(0, -0.03, 0.11, 0.08, -1), 4);
    // 小小的 w 嘴
    hole(() => {
      ctx.beginPath();
      ctx.moveTo(mapX(-0.2), mapY(-0.28));
      ctx.quadraticCurveTo(mapX(-0.1), mapY(-0.22), mapX(0), mapY(-0.3));
      ctx.quadraticCurveTo(mapX(0.1), mapY(-0.22), mapX(0.2), mapY(-0.28));
      ctx.quadraticCurveTo(mapX(0.12), mapY(-0.38), mapX(0), mapY(-0.36));
      ctx.quadraticCurveTo(mapX(-0.12), mapY(-0.38), mapX(-0.2), mapY(-0.28));
      ctx.closePath();
    }, 5);
  } else if (mood === 'o') {
    hole(() => ellipse(-0.31, 0.12, 0.1 * 81.5, 0.12 * 81.5, 0), 6);
    hole(() => ellipse(0.31, 0.12, 0.1 * 81.5, 0.12 * 81.5, 0), 6);
    hole(() => ellipse(0, -0.3, 0.115 * 81.5, 0.15 * 81.5, 0), 6);
    hole(() => {
      ctx.beginPath();
      ctx.moveTo(mapX(-0.06), mapY(0.03));
      ctx.lineTo(mapX(0.06), mapY(0.03));
      ctx.lineTo(mapX(0), mapY(-0.04));
      ctx.closePath();
    }, 4);
  } else if (mood === 'sly') {
    hole(() => {
      ctx.beginPath();
      ctx.moveTo(mapX(-0.5), mapY(0.1));
      ctx.quadraticCurveTo(mapX(-0.3), mapY(0.3), mapX(-0.15), mapY(0.08));
      ctx.quadraticCurveTo(mapX(-0.32), mapY(0.2), mapX(-0.5), mapY(0.1));
      ctx.closePath();
    }, 6);
    hole(() => {
      ctx.beginPath();
      ctx.moveTo(mapX(0.5), mapY(0.1));
      ctx.quadraticCurveTo(mapX(0.3), mapY(0.3), mapX(0.15), mapY(0.08));
      ctx.quadraticCurveTo(mapX(0.32), mapY(0.2), mapX(0.5), mapY(0.1));
      ctx.closePath();
    }, 6);
    hole(() => {
      ctx.beginPath();
      ctx.moveTo(mapX(-0.06), mapY(0.04));
      ctx.lineTo(mapX(0.06), mapY(0.04));
      ctx.lineTo(mapX(0), mapY(-0.05));
      ctx.closePath();
    }, 4);
    // 斜笑的嘴
    hole(() => {
      ctx.beginPath();
      ctx.moveTo(mapX(-0.45), mapY(-0.22));
      ctx.quadraticCurveTo(mapX(-0.1), mapY(-0.42), mapX(0.42), mapY(-0.2));
      ctx.quadraticCurveTo(mapX(0.1), mapY(-0.3), mapX(-0.45), mapY(-0.22));
      ctx.closePath();
    }, 6);
  } else {
    // 主角：大三角眼 + 宽咧的牙嘴
    const tri = (cx, cy, w, h, tilt, flip = 1) => () => {
      ctx.beginPath();
      const p1 = [cx - w / 2, cy + h / 2 * flip];
      const p2 = [cx + w / 2, cy + h / 2 * flip];
      const p3 = [cx, cy - h / 2 * flip];
      ctx.moveTo(mapX(p1[0]), mapY(p1[1]));
      ctx.quadraticCurveTo(mapX(cx + tilt), mapY(cy + 0.08), mapX(p2[0]), mapY(p2[1]));
      ctx.quadraticCurveTo(mapX(cx + tilt * 0.4), mapY(cy - 0.04), mapX(p3[0]), mapY(p3[1]));
      ctx.closePath();
    };
    hole(tri(-0.32, 0.17, 0.34, 0.3, -0.06), 7);
    hole(tri(0.32, 0.17, 0.34, 0.3, 0.06), 7);
    // 鼻子
    hole(() => {
      ctx.beginPath();
      ctx.moveTo(mapX(-0.075), mapY(0.0));
      ctx.lineTo(mapX(0.075), mapY(0.0));
      ctx.lineTo(mapX(0), mapY(-0.1));
      ctx.closePath();
    }, 5);
    // 嘴：一条大弧 + 三颗保留的牙
    hole(() => {
      ctx.beginPath();
      ctx.moveTo(mapX(-0.56), mapY(-0.15));
      ctx.quadraticCurveTo(mapX(-0.28), mapY(-0.26), mapX(0), mapY(-0.28));
      ctx.quadraticCurveTo(mapX(0.28), mapY(-0.26), mapX(0.56), mapY(-0.15));
      ctx.quadraticCurveTo(mapX(0.36), mapY(-0.44), mapX(0), mapY(-0.47));
      ctx.quadraticCurveTo(mapX(-0.36), mapY(-0.44), mapX(-0.56), mapY(-0.15));
      ctx.closePath();
    }, 8);
    // 三颗牙
    tooth(() => {
      ctx.beginPath();
      ctx.moveTo(mapX(-0.22), mapY(-0.34));
      ctx.lineTo(mapX(-0.09), mapY(-0.34));
      ctx.lineTo(mapX(-0.155), mapY(-0.24));
      ctx.closePath();
    });
    tooth(() => {
      ctx.beginPath();
      ctx.moveTo(mapX(-0.045), mapY(-0.345));
      ctx.lineTo(mapX(0.09), mapY(-0.345));
      ctx.lineTo(mapX(0.0225), mapY(-0.25));
      ctx.closePath();
    });
    tooth(() => {
      ctx.beginPath();
      ctx.moveTo(mapX(0.15), mapY(-0.33));
      ctx.lineTo(mapX(0.28), mapY(-0.31));
      ctx.lineTo(mapX(0.21), mapY(-0.23));
      ctx.closePath();
    });
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

const WHITE_TEX = (() => {
  const { canvas, ctx } = makeCanvas(4, 4);
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, 4, 4);
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.NoColorSpace;
  return t;
})();

const FACE_RIM = new THREE.Color(0x6e3414);

function patchFaceMaterial(mat, maskTex, { rim = true, rimStrength = 0.75 } = {}) {
  if (!mat.map) mat.map = WHITE_TEX;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uFaceMask = { value: maskTex };
    shader.uniforms.uFaceRim = { value: FACE_RIM };
    shader.fragmentShader =
      'uniform sampler2D uFaceMask;\nuniform vec3 uFaceRim;\n' + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_fragment>',
      `#include <map_fragment>
       vec2 fm = texture2D(uFaceMask, vMapUv).rg;
       if (fm.r > 0.5) discard;
       float rimA = smoothstep(0.06, 0.55, fm.g);
       rimA *= 1.0 - smoothstep(0.9, 1.0, fm.g);
       diffuseColor.rgb = mix(diffuseColor.rgb, uFaceRim, rimA * ${rimStrength.toFixed(2)});`
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
       totalEmissiveRadiance += uFaceRim * rimA * 0.12;`
    );
  };
  mat.customProgramCacheKey = () => `pumpkin-face-${rim ? 'rim' : 'cut'}-${rimStrength}`;
  mat.needsUpdate = true;
  return mat;
}

/* ---------- 几何 ---------- */
export function buildPumpkinMesh(radius, mood, seed, res = 1) {
  const rng = makeRng(seed * 977 + 13);
  const LON = Math.round(104 * res);
  const LAT = Math.round(70 * res);
  const ribCount = 10 + Math.floor(rng() * 3);
  const ribDepth = 0.05 + rng() * 0.018;
  const squash = 0.78 + rng() * 0.06;
  const tiltZ = (rng() - 0.5) * 0.05;

  const positions = [];
  const uvs = [];
  const indices = [];
  for (let la = 0; la <= LAT; la++) {
    const phi = -Math.PI / 2 + (la / LAT) * Math.PI;
    const sp = Math.sin(phi);
    const cp = Math.cos(phi);
    for (let lo = 0; lo <= LON; lo++) {
      const theta = (lo / LON) * TAU;
      const st = Math.sin(theta);
      const ct = Math.cos(theta);
      const rib = 1 + ribDepth * Math.cos(ribCount * theta) + ribDepth * 0.3 * Math.cos(ribCount * 2 * theta + 0.7);
      const dimple = 0.24 * Math.pow(Math.max(0, (sp - 0.4) / 0.6), 2);
      const bottomTuck = 0.08 * Math.pow(Math.max(0, (-sp - 0.52) / 0.48), 2);
      const asym = 1 + 0.035 * Math.sin(theta * 2 + 0.6) + 0.02 * Math.sin(phi * 3.0);
      const rr = radius * rib * asym * (1 - dimple - bottomTuck);
      const x = st * cp * rr * 1.03 + tiltZ * radius * 0.2 * sp;
      const y = sp * radius * squash;
      const z = ct * cp * rr * 0.97;
      positions.push(x, y, z);
      const u = (((theta + Math.PI) % TAU) / TAU);
      const v = 0.5 + phi / Math.PI;
      uvs.push(u, v);
    }
  }
  for (let la = 0; la < LAT; la++) {
    for (let lo = 0; lo < LON; lo++) {
      const a = la * (LON + 1) + lo;
      const b = a + 1;
      const c = a + LON + 1;
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const mask = drawFaceMask(mood, seed);
  const group = new THREE.Group();

  const skin = MAT.pumpkin.clone();
  const l = 0.95 + rng() * 0.1;
  skin.color = new THREE.Color(0.92 * l, 0.78 * l, 0.64 * l);
  skin.roughness = 0.68;
  skin.envMapIntensity = 0.3;
  patchFaceMaterial(skin, mask, { rim: true, rimStrength: 0.55 });
  skin.userData.faceMask = mask;
  skin.userData.maskCanvas = mask.image;
  const outer = new THREE.Mesh(geo, skin);
  outer.userData.role = 'pumpkin-outer';
  outer.userData.mask = mask;
  outer.castShadow = true;
  outer.receiveShadow = true;
  group.add(outer);

  const innerMat = new THREE.MeshStandardMaterial({
    color: 0x1a0803,
    roughness: 1.0,
    metalness: 0,
    emissive: 0x2a0a02,
    emissiveIntensity: 0.35,
    side: THREE.BackSide,
    envMapIntensity: 0.05,
  });
  const inner = new THREE.Mesh(geo, innerMat);
  inner.scale.setScalar(0.84);
  group.add(inner);

  // 干枯弯曲的茎
  const stemGroup = new THREE.Group();
  const baseY = radius * squash * 0.75;
  const curvePts = [
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(radius * 0.02, radius * 0.1, radius * 0.01),
    new THREE.Vector3(radius * 0.1, radius * 0.19, -radius * 0.02),
    new THREE.Vector3(radius * 0.2, radius * 0.25, -radius * 0.01),
    new THREE.Vector3(radius * 0.24, radius * 0.19, -radius * 0.04),
    new THREE.Vector3(radius * 0.29, radius * 0.14, -radius * 0.09),
  ];
  const stemCurve = new THREE.CatmullRomCurve3(curvePts);
  const stemSteps = 18;
  const rings = 7;
  const stemPos = [];
  const stemUv = [];
  const stemIdx = [];
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i <= stemSteps; i++) {
    const t = i / stemSteps;
    const p = stemCurve.getPoint(t);
    const tangent = stemCurve.getTangent(t).normalize();
    const side = new THREE.Vector3().crossVectors(tangent, up).normalize();
    if (side.lengthSq() < 0.001) side.set(1, 0, 0);
    const binormal = new THREE.Vector3().crossVectors(tangent, side).normalize();
    const rr = radius * (0.12 * Math.pow(1 - t, 0.8) + 0.022);
    for (let j = 0; j < rings; j++) {
      const a = (j / rings) * TAU;
      stemPos.push(
        p.x + (side.x * Math.cos(a) + binormal.x * Math.sin(a)) * rr,
        p.y + (side.y * Math.cos(a) + binormal.y * Math.sin(a)) * rr,
        p.z + (side.z * Math.cos(a) + binormal.z * Math.sin(a)) * rr
      );
      stemUv.push(j / rings, t * 3);
    }
  }
  for (let i = 0; i < stemSteps; i++) {
    for (let j = 0; j < rings; j++) {
      const a = i * rings + j;
      const b = i * rings + ((j + 1) % rings);
      const c = (i + 1) * rings + j;
      const d = (i + 1) * rings + ((j + 1) % rings);
      stemIdx.push(a, c, b, b, c, d);
    }
  }
  const stemGeo = new THREE.BufferGeometry();
  stemGeo.setAttribute('position', new THREE.Float32BufferAttribute(stemPos, 3));
  stemGeo.setAttribute('uv', new THREE.Float32BufferAttribute(stemUv, 2));
  stemGeo.setIndex(stemIdx);
  stemGeo.computeVertexNormals();
  const stemMesh = new THREE.Mesh(stemGeo, MAT.stem);
  stemMesh.position.y = baseY;
  stemMesh.castShadow = true;
  stemGroup.add(stemMesh);
  const stemCap = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.026, 6, 5), MAT.stem);
  stemCap.position.set(curvePts[curvePts.length - 1].x, baseY + curvePts[curvePts.length - 1].y, curvePts[curvePts.length - 1].z);
  stemGroup.add(stemCap);
  const dryLeaf = new THREE.Mesh(
    new THREE.PlaneGeometry(radius * 0.16, radius * 0.22),
    new THREE.MeshStandardMaterial({ color: 0x8a5a2c, roughness: 0.9, side: THREE.DoubleSide })
  );
  dryLeaf.position.set(radius * 0.1, baseY + radius * 0.08, radius * 0.05);
  dryLeaf.rotation.set(0.9, 0.8, 0.4);
  stemGroup.add(dryLeaf);
  group.add(stemGroup);

  // 蜡烛与两层柔光
  const candle = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.07, radius * 0.085, radius * 0.24, 10, 1),
    MAT.wax
  );
  candle.position.y = -radius * 0.28;
  group.add(candle);
  const flame = new THREE.Group();
  const glow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: new THREE.CanvasTexture(glowTexture(128, '255,190,110')),
      color: 0xffb45f,
      transparent: true,
      opacity: 0.4,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    })
  );
  glow.scale.setScalar(radius * 0.95);
  flame.add(glow);
  const core = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: new THREE.CanvasTexture(glowTexture(64, '255,236,190')),
      color: 0xffe6b8,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    })
  );
  core.scale.setScalar(radius * 0.25);
  core.position.y = radius * 0.05;
  flame.add(core);
  flame.position.y = -radius * 0.1;
  group.add(flame);
  // 洞里的烛芯：小小一簇，透过嘴部可见
  const innerFlame = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: new THREE.CanvasTexture(glowTexture(64, '255,190,110')),
      color: 0xffb45f,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    })
  );
  innerFlame.scale.setScalar(radius * 0.22);
  innerFlame.position.set(0, -radius * 0.42, radius * 0.04);
  group.add(innerFlame);

  return { group, radius, flame, glow, core, innerFlame, skin, phase: rng() * 20 };
}

/* ---------- 场景中的南瓜 ---------- */
export class PumpkinPatch {
  constructor(scene, terrain) {
    this.group = new THREE.Group();
    this.group.name = 'pumpkins';
    this.items = [];
    this.lights = [];
    this.time = 0;
    scene.add(this.group);
    this.terrain = terrain;
  }

  add(x, z, radius, options = {}) {
    const {
      mood = 'grin',
      seed = 1,
      faceX = 0.5,
      faceZ = 0.9,
      light = false,
      lightIntensity = 1.1,
      lightDistance = 2.4,
      y = null,
      lean = 0,
    } = options;
    const built = buildPumpkinMesh(radius, mood, seed, radius > 0.35 ? 1.1 : 0.8);
    const gy = y == null ? this.terrain(x, z) : y;
    const g = built.group;
    g.position.set(x, gy + radius * 0.78 + 0.004, z);
    const yaw = Math.atan2(faceX, faceZ);
    g.rotation.y = yaw + (options.yaw || 0);
    g.rotation.z = lean;
    g.rotation.x = options.pitch || 0;
    this.group.add(g);

    const item = {
      group: g,
      x,
      z,
      gy,
      radius,
      phase: built.phase,
      flame: built.flame,
      glow: built.glow,
      core: built.core,
      innerFlame: built.innerFlame,
      baseIntensity: lightIntensity,
      mood,
    };

    const poolMat = new THREE.MeshBasicMaterial({
      map: new THREE.CanvasTexture(glowTexture(128, '255,170,90')),
      transparent: true,
      opacity: radius > 0.32 ? 0.24 : 0.14,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(radius * 5.8, radius * 5.4), poolMat);
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(x, gy + 0.012, z);
    this.group.add(pool);
    item.pool = pool;

    if (light) {
      const pl = new THREE.PointLight(0xffa64e, lightIntensity, lightDistance, 2);
      pl.position.set(x, gy + radius * 0.62, z);
      pl.castShadow = false;
      this.group.add(pl);
      this.lights.push({ light: pl, item, base: lightIntensity });
    }

    this.items.push(item);
    return item;
  }

  addHeroes() {
    for (const p of HERO_PUMPKINS) {
      this.add(p.pos[0], p.pos[1], p.radius, {
        mood: p.mood,
        seed: p.seed,
        faceX: p.face[0],
        faceZ: p.face[1],
        light: true,
        lightIntensity: p.radius > 0.4 ? 2.6 : 1.8,
        lightDistance: 2.6,
        lean: (p.seed % 3 - 1) * 0.02,
      });
    }
  }

  update(dt, time, beat) {
    this.time = time;
    for (const item of this.items) {
      const p = item.phase;
      const flick =
        0.82 +
        0.11 * Math.sin(time * 3.1 + p) +
        0.05 * Math.sin(time * 6.7 + p * 2.3) +
        0.02 * Math.sin(time * 12.3 + p * 0.7);
      item.flame.scale.setScalar(0.92 + flick * 0.14);
      item.flame.position.y = -item.radius * 0.1 + flick * 0.005;
      item.core.material.opacity = 0.7 + flick * 0.25;
      if (item.innerFlame) item.innerFlame.material.opacity = 0.55 + flick * 0.35;
      const lean = beat && Number.isFinite(beat.flameLean) ? beat.flameLean * (item.radius > 0.3 ? 1 : 0.4) : 0;
      item.flame.rotation.z = lean * 0.9;
      item.flame.position.x = lean * item.radius * 0.12;
      if (item.pool) item.pool.material.opacity = (item.radius > 0.32 ? 0.24 : 0.14) * (0.72 + flick * 0.32);
    }
    for (const l of this.lights) {
      const item = l.item;
      const p = item.phase;
      const flick =
        0.86 +
        0.09 * Math.sin(time * 3.1 + p) +
        0.04 * Math.sin(time * 6.7 + p * 2.3);
      const beatDim = beat && Number.isFinite(beat.lampDim) ? beat.lampDim : 1;
      l.light.intensity = l.base * flick * beatDim;
    }
  }
}

/** 供列车与道具复用的小南瓜灯 */
export function createCarvedPumpkin(radius, mood = 'grin', seed = 3, res = 0.7) {
  return buildPumpkinMesh(radius, mood, seed, res);
}
