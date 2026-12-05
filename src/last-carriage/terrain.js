/* 最后一节车厢 · 底座、地形、溪流、石桥与村道 */
import * as THREE from 'three';
import { WORLD } from './config.js';
import { MAT } from './materials.js';
import { makeNoise, makeRng, smoothstep, shadowDisc, makeCanvas } from './utils.js';
import { nameplateTexture, groundTexture } from './textures.js';

const noise = makeNoise(8123);

const STREAM_POINTS = [
  [6.55, -5.55],
  [6.22, -4.2],
  [5.86, -2.6],
  [5.62, -1.0],
  [5.28, 0.8],
  [5.10, 2.0],
  [5.45, 3.55],
  [6.15, 5.6],
];

const LANE_POINTS = [
  [-6.55, 2.3],
  [-6.78, 1.1],
  [-6.62, -0.5],
  [-6.2, -2.1],
  [-5.35, -3.4],
  [-4.5, -4.1],
  [-3.1, -4.2],
  [-1.4, -4.2],
  [0.2, -4.18],
  [1.7, -4.35],
];

function catmull(points, closed = false) {
  return new THREE.CatmullRomCurve3(
    points.map(([x, z]) => new THREE.Vector3(x, 0, z)),
    closed,
    'catmullrom',
    0.5
  );
}

const streamCurve = catmull(STREAM_POINTS);
const laneCurve = catmull(LANE_POINTS);

function distanceToCurve(curve, x, z, samples = 160) {
  let best = Infinity;
  for (let i = 0; i <= samples; i++) {
    const p = curve.getPoint(i / samples);
    const d = (p.x - x) ** 2 + (p.z - z) ** 2;
    if (d < best) best = d;
  }
  return Math.sqrt(best);
}

export { streamCurve, laneCurve };

/** 地表高度：地形、轨道压平、溪谷与草坡都共用这一份 */
export function groundHeight(x, z) {
  let h = 0.13 + 0.045 * noise.fbm(x * 0.42 + 3.5, z * 0.42 - 1.2, 4);
  // 后侧村落台地
  h += 0.075 * smoothstep(2.4, 4.4, -z) * smoothstep(-6.4, -4.2, x);
  // 东侧隧道山脚的缓坡
  const hillMask = Math.exp(-(((x - 3.65) / 2.7) ** 2 + ((z + 2.35) / 2.1) ** 2));
  h += 0.38 * hillMask;
  // 溪谷
  const dStream = distanceToCurve(streamCurve, x, z, 90);
  h -= 0.62 * smoothstep(1.05, 0.28, dStream);
  h -= 0.24 * Math.exp(-(((x - 5.35) / 1.1) ** 2 + ((z - 1.9) / 1.5) ** 2));
  return h;
}

export function groundHeightWithTrack(track, x, z) {
  let h = groundHeight(x, z);
  const d = track.distanceTo(x, z);
  if (d < 2.4) {
    const t = smoothstep(3.0, 1.05, d);
    h = THREE.MathUtils.lerp(h, 0.205, t * t * (3 - 2 * t));
  }
  // 溪流必须切穿路基（桥下）
  const ds = distanceToCurve(streamCurve, x, z, 90);
  if (ds < 1.15) {
    const t = smoothstep(1.15, 0.38, ds);
    h -= 0.66 * t;
  }
  return h;
}

function perimeterPoints(w, d, steps = 26) {
  const pts = [];
  const x0 = -w / 2;
  const z0 = -d / 2;
  for (let i = 0; i < steps; i++) pts.push([x0 + (i / steps) * w, z0]);
  for (let i = 0; i < steps; i++) pts.push([w / 2, z0 + (i / steps) * d]);
  for (let i = 0; i < steps; i++) pts.push([w / 2 - (i / steps) * w, d / 2]);
  for (let i = 0; i < steps; i++) pts.push([x0, d / 2 - (i / steps) * d]);
  return pts;
}

export function createTerrain(scene, track) {
  const group = new THREE.Group();
  group.name = 'terrain';
  const W = WORLD.baseW;
  const D = WORLD.baseD;
  const segX = 190;
  const segZ = 142;

  const positions = [];
  const colors = [];
  const uvs = [];
  const indices = [];
  const tmpColor = new THREE.Color();
  const moss = new THREE.Color(0x7c8552);
  const mossDry = new THREE.Color(0xa08f5e);
  const earth = new THREE.Color(0x6b503a);
  const mud = new THREE.Color(0x4a3c2c);
  const hillTone = new THREE.Color(0x7c7660);

  for (let iz = 0; iz <= segZ; iz++) {
    const z = -D / 2 + (iz / segZ) * D;
    for (let ix = 0; ix <= segX; ix++) {
      const x = -W / 2 + (ix / segX) * W;
      const h = groundHeightWithTrack(track, x, z);
      positions.push(x, h, z);
      const n = noise.fbm(x * 1.6 + 7, z * 1.6 - 2, 3);
      const n2 = noise.fbm(x * 5.2 - 4, z * 5.2 + 9, 2);
      const ds = distanceToCurve(streamCurve, x, z, 70);
      const hill = Math.exp(-(((x - 3.65) / 2.5) ** 2 + ((z + 2.35) / 2.0) ** 2));
      tmpColor.copy(moss);
      tmpColor.lerp(mossDry, smoothstep(0.1, 0.7, n * 0.5 + 0.5));
      tmpColor.lerp(earth, smoothstep(0.45, 0.15, n2 * 0.5 + 0.5) * 0.35);
      tmpColor.lerp(hillTone, hill * 0.55);
      if (ds < 1.1) tmpColor.lerp(mud, smoothstep(1.1, 0.3, ds) * 0.85);
      // 村落台地更干、更暖
      if (z < -3.4) tmpColor.lerp(new THREE.Color(0x9a8051), 0.28);
      const shade = 0.92 + n2 * 0.16;
      colors.push(tmpColor.r * shade, tmpColor.g * shade, tmpColor.b * shade);
      uvs.push(x * 0.3, z * 0.3);
    }
  }
  for (let iz = 0; iz < segZ; iz++) {
    for (let ix = 0; ix < segX; ix++) {
      const a = iz * (segX + 1) + ix;
      const b = a + 1;
      const c = a + segX + 1;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const terrainMat = new THREE.MeshStandardMaterial({
    map: groundTexture(),
    vertexColors: true,
    roughness: 0.93,
    metalness: 0.03,
    envMapIntensity: 0.3,
  });
  const terrain = new THREE.Mesh(geo, terrainMat);
  terrain.receiveShadow = true;
  group.add(terrain);

  // ---- 土壤剖面裙边 ----
  const rim = perimeterPoints(W, D, 30);
  const layers = [
    { y: 0, color: new THREE.Color(0x39412a), jitter: 0.0 },
    { y: -0.1, color: new THREE.Color(0x2f2a1c), jitter: 0.02 },
    { y: -0.32, color: new THREE.Color(0x4a3826), jitter: 0.03 },
    { y: -0.55, color: new THREE.Color(0x34302a), jitter: 0.02 },
    { y: -0.72, color: new THREE.Color(0x252728), jitter: 0.02 },
  ];
  const skirtPos = [];
  const skirtCol = [];
  const skirtIdx = [];
  for (let i = 0; i < rim.length; i++) {
    const [x, z] = rim[i];
    const top = groundHeightWithTrack(track, x, z);
    for (let j = 0; j < layers.length; j++) {
      const l = layers[j];
      const yy = j === 0 ? top : Math.min(top - 0.015, l.y);
      skirtPos.push(x + (j === 0 ? 0 : (i % 2 ? 0.012 : -0.008)), yy, z);
      const nn = 0.85 + ((i * 13 + j * 7) % 9) * 0.02;
      skirtCol.push(l.color.r * nn, l.color.g * nn, l.color.b * nn);
    }
  }
  for (let i = 0; i < rim.length; i++) {
    const ni = (i + 1) % rim.length;
    for (let j = 0; j < layers.length - 1; j++) {
      const a = i * layers.length + j;
      const b = ni * layers.length + j;
      skirtIdx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const skirtGeo = new THREE.BufferGeometry();
  skirtGeo.setAttribute('position', new THREE.Float32BufferAttribute(skirtPos, 3));
  skirtGeo.setAttribute('color', new THREE.Float32BufferAttribute(skirtCol, 3));
  skirtGeo.setIndex(skirtIdx);
  skirtGeo.computeVertexNormals();
  const skirt = new THREE.Mesh(
    skirtGeo,
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.97,
      metalness: 0.02,
      envMapIntensity: 0.18,
      side: THREE.DoubleSide,
    })
  );
  skirt.receiveShadow = true;
  group.add(skirt);

  // ---- 胡桃木底座 + 铜牌 ----
  const plinthShape = new THREE.Shape();
  const pw = W + 0.5;
  const pd = D + 0.5;
  const r = 0.16;
  plinthShape.moveTo(-pw / 2 + r, -pd / 2);
  plinthShape.lineTo(pw / 2 - r, -pd / 2);
  plinthShape.quadraticCurveTo(pw / 2, -pd / 2, pw / 2, -pd / 2 + r);
  plinthShape.lineTo(pw / 2, pd / 2 - r);
  plinthShape.quadraticCurveTo(pw / 2, pd / 2, pw / 2 - r, pd / 2);
  plinthShape.lineTo(-pw / 2 + r, pd / 2);
  plinthShape.quadraticCurveTo(-pw / 2, pd / 2, -pw / 2, pd / 2 - r);
  plinthShape.lineTo(-pw / 2, -pd / 2 + r);
  plinthShape.quadraticCurveTo(-pw / 2, -pd / 2, -pw / 2 + r, -pd / 2);
  const plinthGeo = new THREE.ExtrudeGeometry(plinthShape, {
    depth: 0.44,
    bevelEnabled: true,
    bevelThickness: 0.035,
    bevelSize: 0.035,
    bevelSegments: 2,
  });
  plinthGeo.rotateX(-Math.PI / 2);
  plinthGeo.translate(0, -1.18, 0);
  const plinth = new THREE.Mesh(plinthGeo, MAT.wood);
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  group.add(plinth);

  const trim = new THREE.Mesh(
    new THREE.BoxGeometry(pw + 0.02, 0.02, pd + 0.02),
    MAT.brassAged
  );
  trim.position.y = -0.745;
  group.add(trim);

  const plate = new THREE.Mesh(
    new THREE.PlaneGeometry(2.05, 0.51),
    new THREE.MeshStandardMaterial({
      map: nameplateTexture(),
      roughness: 0.36,
      metalness: 0.85,
      envMapIntensity: 1.15,
    })
  );
  plate.position.set(-0.8, -0.93, pd / 2 + 0.005);
  group.add(plate);
  const plate2 = plate.clone();
  plate2.position.set(pw / 2 + 0.005, -0.96, -1.0);
  plate2.rotation.y = Math.PI / 2;
  plate2.scale.set(0.75, 0.75, 0.75);
  group.add(plate2);

  // ---- 溪流 ----
  const waterPts = [];
  const waterSamples = 160;
  for (let i = 0; i <= waterSamples; i++) {
    const p = streamCurve.getPoint(i / waterSamples);
    waterPts.push(new THREE.Vector3(p.x, -0.29, p.z));
  }
  const waterCurve = new THREE.CatmullRomCurve3(waterPts);
  const width = 0.62;
  const wpos = [];
  const wuv = [];
  const widx = [];
  for (let i = 0; i <= waterSamples; i++) {
    const t = i / waterSamples;
    const p = waterCurve.getPoint(t);
    const tan = waterCurve.getTangent(t).setY(0).normalize();
    const nrm = new THREE.Vector3(-tan.z, 0, tan.x);
    const w = width * (0.75 + 0.25 * Math.sin(t * 17));
    wpos.push(p.x + nrm.x * w, -0.29, p.z + nrm.z * w);
    wpos.push(p.x - nrm.x * w, -0.29, p.z - nrm.z * w);
    wuv.push(0, t * 18, 1, t * 18);
  }
  for (let i = 0; i < waterSamples; i++) {
    const a = i * 2;
    widx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
  }
  const waterGeo = new THREE.BufferGeometry();
  waterGeo.setAttribute('position', new THREE.Float32BufferAttribute(wpos, 3));
  waterGeo.setAttribute('uv', new THREE.Float32BufferAttribute(wuv, 2));
  waterGeo.setIndex(widx);
  waterGeo.computeVertexNormals();
  const water = new THREE.Mesh(waterGeo, MAT.water);
  water.receiveShadow = true;
  group.add(water);
  // 桥下与铁轨旁的薄雾
  const bridgeMist = new THREE.Mesh(
    new THREE.PlaneGeometry(3.6, 1.2),
    new THREE.MeshBasicMaterial({
      map: (() => {
        const { canvas, ctx } = makeCanvas(256, 128);
        const g = ctx.createRadialGradient(128, 64, 2, 128, 64, 120);
        g.addColorStop(0, 'rgba(154,177,198,0.22)');
        g.addColorStop(0.55, 'rgba(154,177,198,0.09)');
        g.addColorStop(1, 'rgba(154,177,198,0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 256, 128);
        const t = new THREE.CanvasTexture(canvas);
        t.colorSpace = THREE.SRGBColorSpace;
        return t;
      })(),
      transparent: true,
      opacity: 0.18,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      toneMapped: false,
    })
  );
  bridgeMist.rotation.x = -Math.PI / 2 + 0.1;
  bridgeMist.position.set(5.1, 0.05, 2.1);
  bridgeMist.rotation.z = -1.2;
  group.add(bridgeMist);

  // ---- 村道 ----
  group.add(buildLane(track));

  // ---- 水洼 ----
  const puddleRng = makeRng(771);
  for (let i = 0; i < 7; i++) {
    const t = 0.25 + puddleRng() * 0.5;
    const p = streamCurve.getPoint(t);
    const g = new THREE.Mesh(
      new THREE.CircleGeometry(0.18 + puddleRng() * 0.2, 20),
      MAT.water
    );
    g.rotation.x = -Math.PI / 2;
    g.position.set(p.x + (puddleRng() - 0.5) * 0.8, -0.13, p.z + (puddleRng() - 0.5) * 0.5);
    g.scale.set(1.6, 0.8, 1);
    group.add(g);
  }

  // 底座阴影
  const shadow = shadowDisc(9.0, 0.4);
  shadow.position.y = -1.2;
  group.add(shadow);

  scene.add(group);
  return group;
}

function buildViaduct(track) {
  const group = new THREE.Group();
  const s = track.sViaduct;
  const { pos, tangent } = track.sample(s);
  const yaw = Math.atan2(-tangent.z, tangent.x);
  group.position.set(pos.x, 0, pos.z);
  group.rotation.y = yaw;

  const wall = new THREE.Shape();
  wall.moveTo(-1.26, -0.62);
  wall.lineTo(-0.44, -0.62);
  wall.lineTo(-0.44, -0.28);
  wall.absarc(0, -0.28, 0.44, Math.PI, 0, true);
  wall.lineTo(0.44, -0.62);
  wall.lineTo(1.26, -0.62);
  wall.lineTo(1.26, 0.29);
  wall.lineTo(-1.26, 0.29);
  wall.closePath();
  const geo = new THREE.ExtrudeGeometry(wall, {
    depth: 1.05,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.015,
    bevelSegments: 1,
  });
  geo.translate(0, 0, -0.525);
  const mesh = new THREE.Mesh(geo, MAT.stoneCold);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);

  // 拱券石（两侧立面）
  const voussoirGeo = new THREE.BoxGeometry(0.11, 0.17, 0.06);
  const ringMat = MAT.wetStone;
  for (const side of [-1, 1]) {
    for (let i = 0; i <= 12; i++) {
      const a = Math.PI - (i / 12) * Math.PI;
      const x = Math.cos(a) * 0.49;
      const y = -0.28 + Math.sin(a) * 0.49;
      const st = new THREE.Mesh(voussoirGeo, ringMat);
      st.position.set(x, y, side * 0.55);
      st.rotation.z = a - Math.PI / 2;
      group.add(st);
    }
  }
  const keystone = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22, 0.08), MAT.wetStone);
  keystone.position.set(0, 0.24, 0.56);
  group.add(keystone);
  const keystone2 = keystone.clone();
  keystone2.position.z = -0.56;
  group.add(keystone2);

  // 桥上的小灯（只发光，不额外增加光源）
  for (const side of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.016, 0.24, 5), MAT.iron);
    post.position.set(0.78, 0.62, side * 0.58);
    group.add(post);
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(0.075, 0.1, 0.075),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(1.1, 0.68, 0.34), toneMapped: false })
    );
    box.position.set(0.78, 0.76, side * 0.58);
    group.add(box);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.05, 4), MAT.iron);
    cap.position.set(0.78, 0.835, side * 0.58);
    group.add(cap);
    const glow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: (() => {
          const { canvas, ctx } = makeCanvas(64, 64);
          const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
          g.addColorStop(0, 'rgba(255,190,110,0.8)');
          g.addColorStop(1, 'rgba(255,190,110,0)');
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, 64, 64);
          const t = new THREE.CanvasTexture(canvas);
          t.colorSpace = THREE.SRGBColorSpace;
          return t;
        })(),
        color: 0xffb264,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      })
    );
    glow.scale.setScalar(0.62);
    glow.position.set(0.78, 0.76, side * 0.58);
    group.add(glow);
  }

  // 桥面与护栏
  const deck = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.07, 1.18), MAT.stoneCold);
  deck.position.y = 0.3;
  deck.rotation.y = 0;
  deck.castShadow = true;
  deck.receiveShadow = true;
  group.add(deck);
  for (const side of [-1, 1]) {
    const parapet = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.16, 0.07), MAT.stoneCold);
    parapet.position.set(0, 0.4, side * 0.56);
    parapet.castShadow = true;
    group.add(parapet);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(2.64, 0.035, 0.1), MAT.wetStone);
    cap.position.set(0, 0.49, side * 0.56);
    group.add(cap);
  }
  // 桥两端墩
  for (const sx of [-1.15, 1.15]) {
    const abut = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.95, 1.1), MAT.stoneCold);
    abut.position.set(sx, -0.1, 0);
    abut.castShadow = true;
    abut.receiveShadow = true;
    group.add(abut);
  }
  // 苔藓
  const mossGeo = new THREE.SphereGeometry(0.2, 7, 5);
  const mossMat = MAT.mossDark;
  for (let i = 0; i < 8; i++) {
    const m = new THREE.Mesh(mossGeo, mossMat);
    m.position.set(-1.0 + (i % 4) * 0.65, 0.33 + (i > 3 ? 0.1 : 0), (i % 2 ? 1 : -1) * 0.6);
    m.scale.set(1.4, 0.35, 0.7);
    group.add(m);
  }
  return group;
}

function buildLane(track) {
  const group = new THREE.Group();
  const N = 200;
  const positions = [];
  const uvs = [];
  const idx = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const p = laneCurve.getPoint(t);
    const tan = laneCurve.getTangent(t).setY(0).normalize();
    const nrm = new THREE.Vector3(-tan.z, 0, tan.x);
    const w = 0.27;
    for (const side of [-1, 1]) {
      const x = p.x + nrm.x * side * w;
      const z = p.z + nrm.z * side * w;
      positions.push(x, groundHeightWithTrack(track, x, z) + 0.018, z);
      uvs.push(side * 0.5 + 0.5, t * 30);
    }
  }
  for (let i = 0; i < N; i++) {
    const a = i * 2;
    idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  const laneMat = new THREE.MeshStandardMaterial({
    color: 0x2d2822,
    roughness: 0.72,
    metalness: 0.08,
    envMapIntensity: 0.5,
  });
  const lane = new THREE.Mesh(g, laneMat);
  lane.receiveShadow = true;
  group.add(lane);

  // 铺路石
  const rng = makeRng(9012);
  const cobbleGeo = new THREE.BoxGeometry(0.105, 0.035, 0.08);
  const cobbleMat = new THREE.MeshStandardMaterial({
    color: 0x50483e,
    roughness: 0.9,
    metalness: 0.0,
    envMapIntensity: 0.08,
  });
  const count = 560;
  const stones = new THREE.InstancedMesh(cobbleGeo, cobbleMat, count);
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const t = (i / count) * 0.995;
    const p = laneCurve.getPoint(t);
    const tan = laneCurve.getTangent(t).setY(0).normalize();
    const nrm = new THREE.Vector3(-tan.z, 0, tan.x);
    const off = (rng() - 0.5) * 0.64;
    const x = p.x + nrm.x * off;
    const z = p.z + nrm.z * off;
    dummy.position.set(x, groundHeightWithTrack(track, x, z) + 0.033, z);
    dummy.rotation.set(0, Math.atan2(tan.x, tan.z) + (rng() - 0.5) * 0.4, 0);
    const sc = 0.8 + rng() * 0.9;
    dummy.scale.set(sc, 1, 0.7 + rng() * 0.8);
    dummy.updateMatrix();
    stones.setMatrixAt(i, dummy.matrix);
    const n = 0.55 + rng() * 0.4;
    col.setRGB(0.26 * n, 0.25 * n, 0.23 * n);
    stones.setColorAt(i, col);
  }
  stones.castShadow = false;
  stones.receiveShadow = true;
  group.add(stones);

  return group;
}
