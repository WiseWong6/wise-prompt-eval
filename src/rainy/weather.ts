import * as THREE from 'three';
import { RainyMats, GLOW_TEX, STREAK_TEX } from './materials';
import { SharedAnimeUniforms } from '../materials/toonMaterials';
import { HALF, STORE, ROAD, WALK } from './config';

export interface WeatherResult {
  group: THREE.Group;
  update: (t: number) => void;
}

function rndFactory(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

/** 玻璃上的雨痕贴图 */
function makeDropletTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 512);
  const rnd = rndFactory(77);
  for (let i = 0; i < 90; i++) {
    const x = rnd() * 512;
    const y = rnd() * 512;
    const len = 18 + rnd() * 60;
    const w = 1.2 + rnd() * 2.2;
    const g = ctx.createLinearGradient(x, y, x, y + len);
    g.addColorStop(0, 'rgba(220,245,255,0)');
    g.addColorStop(0.3, `rgba(220,245,255,${0.35 + rnd() * 0.35})`);
    g.addColorStop(1, 'rgba(220,245,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, len);
    ctx.beginPath();
    ctx.arc(x + w / 2, y + len * 0.35, w * 1.1, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(235,250,255,${0.25 + rnd() * 0.3})`;
    ctx.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function buildWeather(mats: RainyMats, shared: SharedAnimeUniforms): WeatherResult {
  const group = new THREE.Group();
  const rnd = rndFactory(20261119);

  /* ================= 降雨（GPU 线段） ================= */
  const DROPS = 1700;
  const positions = new Float32Array(DROPS * 2 * 3);
  const seeds = new Float32Array(DROPS * 2);
  const tails = new Float32Array(DROPS * 2);
  for (let i = 0; i < DROPS; i++) {
    const x = -HALF + rnd() * HALF * 2;
    const z = -HALF + rnd() * HALF * 2;
    const y = rnd() * 17;
    const seed = rnd();
    for (let k = 0; k < 2; k++) {
      positions[(i * 2 + k) * 3] = x;
      positions[(i * 2 + k) * 3 + 1] = y;
      positions[(i * 2 + k) * 3 + 2] = z;
      seeds[i * 2 + k] = seed;
      tails[i * 2 + k] = k;
    }
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  rainGeo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
  rainGeo.setAttribute('aTail', new THREE.BufferAttribute(tails, 1));
  rainGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 40);

  const rainMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: shared.uTime,
      uColor: { value: new THREE.Color(0xbcd8f0) },
      uOpacity: { value: 0.22 },
      uStore: { value: new THREE.Vector4(STORE.x0 - 0.2, STORE.x1 + 0.2, STORE.z0 - 0.2, STORE.z1 + 0.35) },
      uAwning: { value: new THREE.Vector4(STORE.x0 - 0.3, STORE.x1 + 0.3, STORE.z1, STORE.z1 + 1.5) },
    },
    vertexShader: `
      uniform float uTime;
      uniform vec4 uStore;
      uniform vec4 uAwning;
      attribute float aSeed;
      attribute float aTail;
      varying float vFade;
      void main() {
        float span = 17.0;
        float speed = 11.0 + aSeed * 9.0;
        float y = mod(position.y - uTime * speed, span);
        vec3 p = position;
        p.y = y;
        p.x -= (span - y) * 0.055;
        p.y -= aTail * (0.22 + aSeed * 0.38);
        p.x -= aTail * 0.03;

        float inStore = step(uStore.x, p.x) * step(p.x, uStore.y) * step(uStore.z, p.z) * step(p.z, uStore.w);
        float inAwning = step(uAwning.x, p.x) * step(p.x, uAwning.y) * step(uAwning.z, p.z) * step(p.z, uAwning.w);
        float hidden = max(inStore * step(p.y, 4.45), inAwning * step(p.y, 2.86));
        vFade = smoothstep(0.0, 1.1, p.y) * smoothstep(17.0, 13.5, p.y);
        if (hidden > 0.5) {
          gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
          return;
        }
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying float vFade;
      void main() {
        gl_FragColor = vec4(uColor, uOpacity * vFade);
      }
    `,
  });
  const rain = new THREE.LineSegments(rainGeo, rainMat);
  rain.frustumCulled = false;
  rain.layers.set(1);
  group.add(rain);

  /* ================= 地面雨滴涟漪（实例化） ================= */
  const SPLASH = 95;
  const ring = new THREE.RingGeometry(0.42, 0.5, 14);
  ring.rotateX(-Math.PI / 2);
  const sGeo = new THREE.InstancedBufferGeometry();
  sGeo.index = ring.index;
  sGeo.setAttribute('position', ring.getAttribute('position'));
  sGeo.setAttribute('uv', ring.getAttribute('uv'));
  const offsets = new Float32Array(SPLASH * 3);
  const phases = new Float32Array(SPLASH);
  const speeds = new Float32Array(SPLASH);
  const puddleCenters: [number, number, number, number][] = [
    [-6.6, 6.1, 1.85, 1.2],
    [-5.0, 2.2, 1.3, 0.95],
    [0.6, 3.2, 1.5, 0.7],
    [4.9, 2.9, 1.15, 0.55],
    [-2.1, 7.9, 1.2, 0.75],
    [-8.3, -2.4, 0.85, 1.6],
    [9.3, -2.0, 1.0, 1.4],
  ];
  for (let i = 0; i < SPLASH; i++) {
    let x: number;
    let z: number;
    let y = 0.032;
    if (rnd() < 0.55) {
      const p = puddleCenters[(rnd() * puddleCenters.length) | 0];
      const a = rnd() * Math.PI * 2;
      const r = Math.sqrt(rnd()) * 0.85;
      x = p[0] + Math.cos(a) * p[2] * r;
      z = p[1] + Math.sin(a) * p[3] * r;
    } else {
      x = -HALF + rnd() * HALF * 2;
      z = -HALF + rnd() * HALF * 2;
      const onWalk =
        (z > WALK.frontZ0 && z < WALK.frontZ1 && x > WALK.westX0) ||
        (x > WALK.westX0 && x < WALK.westX1);
      y = onWalk ? WALK.level + 0.012 : 0.032;
    }
    offsets[i * 3] = x;
    offsets[i * 3 + 1] = y;
    offsets[i * 3 + 2] = z;
    phases[i] = rnd();
    speeds[i] = 0.55 + rnd() * 0.6;
  }
  sGeo.setAttribute('aOffset', new THREE.InstancedBufferAttribute(offsets, 3));
  sGeo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(phases, 1));
  sGeo.setAttribute('aSpeed', new THREE.InstancedBufferAttribute(speeds, 1));
  sGeo.instanceCount = SPLASH;

  const splashMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: shared.uTime, uColor: { value: new THREE.Color(0xd6e9ff) } },
    vertexShader: `
      uniform float uTime;
      attribute vec3 aOffset;
      attribute float aPhase;
      attribute float aSpeed;
      varying float vAlpha;
      void main() {
        float t = fract(uTime * aSpeed + aPhase);
        float s = 0.12 + t * 0.5;
        vec3 p = position * vec3(s, 1.0, s) + aOffset;
        vAlpha = pow(1.0 - t, 2.6) * 0.2;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      varying float vAlpha;
      void main() {
        gl_FragColor = vec4(uColor, vAlpha);
      }
    `,
  });
  const splash = new THREE.Mesh(sGeo, splashMat);
  splash.frustumCulled = false;
  splash.layers.set(1);
  group.add(splash);

  /* ================= 屋檐滴水 ================= */
  const dripMat = new THREE.MeshBasicMaterial({ color: 0xd8eeff, transparent: true, opacity: 0.65 });
  const dripGeo = new THREE.SphereGeometry(0.022, 6, 5);
  const dripCount = 16;
  const drips: { mesh: THREE.Mesh; z: number; x: number; t: number; speed: number }[] = [];
  for (let i = 0; i < dripCount; i++) {
    const mesh = new THREE.Mesh(dripGeo, dripMat);
    mesh.scale.set(1, 2.6, 1);
    mesh.layers.set(1);
    const x = STORE.x0 - 0.2 + rnd() * (STORE.x1 - STORE.x0 + 0.4);
    const z = STORE.z1 + STORE.awningDepth - 0.06;
    group.add(mesh);
    drips.push({ mesh, x, z, t: rnd() * 2, speed: 0.85 + rnd() * 0.5 });
  }

  /* ================= 地面湿反射 ================= */
  const addStreak = (
    x: number,
    z: number,
    w: number,
    h: number,
    color: number,
    opacity: number,
    tex: THREE.Texture = STREAK_TEX,
    y = 0.04
  ) => {
    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      color,
      transparent: true,
      opacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, y, z);
    m.layers.set(1);
    group.add(m);
    return m;
  };
  // 店面的暖光在湿地上的倒影
  addStreak(2.9, 2.3, 9.4, 3.6, 0xffcf9a, 0.34, STREAK_TEX, 0.095);
  addStreak(0.4, 3.1, 4.2, 2.6, 0xffd9a8, 0.16, STREAK_TEX, 0.095);
  // 侧挂招牌的薄荷色倒影
  addStreak(-1.9, 3.2, 2.1, 3.4, 0x9ff0dc, 0.24, STREAK_TEX, 0.095);
  // 贩卖机
  addStreak(8.2, 2.5, 3.0, 2.6, 0xffd2a8, 0.3, STREAK_TEX, 0.095);
  // 路灯
  addStreak(-0.25, 4.05, 3.2, 3.2, 0xffcf9a, 0.2, GLOW_TEX);
  addStreak(2.6, 8.1, 2.8, 2.8, 0xffcf9a, 0.16, GLOW_TEX);
  // 信号灯
  addStreak(-8.2, 7.8, 1.6, 2.6, 0x7ef0c0, 0.12, GLOW_TEX);

  // 路面整体湿亮层（很淡的一层天空反光）
  const sheen = new THREE.Mesh(
    new THREE.PlaneGeometry(21, 7.5),
    new THREE.MeshBasicMaterial({ map: STREAK_TEX, color: 0x4d6b96, transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  sheen.rotation.x = -Math.PI / 2;
  sheen.position.set(0.5, 0.05, 6.4);
  sheen.layers.set(1);
  group.add(sheen);
  addStreak(-8.05, 5.6, 2.2, 2.6, 0xff9a7a, 0.18, STREAK_TEX, 0.05);
  addStreak(-8.6, 3.6, 2.4, 2.4, 0xffd2a8, 0.22, STREAK_TEX, 0.05);

  /* ================= 路灯体积光锥 ================= */
  const coneMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uColor: { value: new THREE.Color(0xffd6a2) },
      uOpacity: { value: 0.04 },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vN;
      varying vec3 vV;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vN = normalize(mat3(modelMatrix) * normal);
        vV = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vN;
      varying vec3 vV;
      void main() {
        float fadeDown = smoothstep(0.0, 1.0, vUv.y);
        float fres = 1.0 - abs(dot(normalize(vN), normalize(vV)));
        float a = uOpacity * (0.35 + fres * 0.9) * fadeDown;
        gl_FragColor = vec4(uColor, a);
      }
    `,
  });
  const addCone = (x: number, y: number, z: number) => {
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 2.3, y, 18, 1, true), coneMat);
    cone.position.set(x, y / 2, z);
    cone.layers.set(1);
    group.add(cone);
  };
  addCone(-0.25, 4.55, 5.34);
  addCone(2.6, 4.75, 7.7);

  /* ================= 低空雨雾 ================= */
  const mistMat = new THREE.MeshBasicMaterial({
    map: GLOW_TEX,
    color: 0x8fb6d8,
    transparent: true,
    opacity: 0.07,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const mists: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(11, 11), mistMat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(-8 + i * 5.2, 0.6 + i * 0.25, 6.5 - i * 1.8);
    m.layers.set(1);
    group.add(m);
    mists.push(m);
  }

  /* ================= 玻璃雨痕 ================= */
  const dropTex = makeDropletTexture();
  const dropTex2 = dropTex.clone();
  dropTex2.needsUpdate = true;
  dropTex.repeat.set(3.6, 1.0);
  dropTex2.repeat.set(5.2, 1.7);
  const glassRainMat = new THREE.MeshBasicMaterial({
    map: dropTex,
    transparent: true,
    opacity: 0.16,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const glassRainMat2 = new THREE.MeshBasicMaterial({
    map: dropTex2,
    transparent: true,
    opacity: 0.13,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const gw = STORE.x1 - STORE.x0;
  const frontRain = new THREE.Mesh(new THREE.PlaneGeometry(gw - 0.3, STORE.glassTop - STORE.glassBottom), glassRainMat);
  frontRain.position.set((STORE.x0 + STORE.x1) / 2, (STORE.glassTop + STORE.glassBottom) / 2, STORE.z1 + 0.012);
  frontRain.layers.set(1);
  group.add(frontRain);
  const frontRain2 = new THREE.Mesh(new THREE.PlaneGeometry(gw - 0.3, STORE.glassTop - STORE.glassBottom), glassRainMat2);
  frontRain2.position.set((STORE.x0 + STORE.x1) / 2, (STORE.glassTop + STORE.glassBottom) / 2, STORE.z1 + 0.02);
  frontRain2.layers.set(1);
  group.add(frontRain2);
  const westRain = new THREE.Mesh(new THREE.PlaneGeometry(4.6, STORE.glassTop - STORE.glassBottom), glassRainMat);
  westRain.rotation.y = Math.PI / 2;
  westRain.position.set(STORE.x0 - 0.012, (STORE.glassTop + STORE.glassBottom) / 2, -1.8);
  westRain.layers.set(1);
  group.add(westRain);

  /* ================= 自动门溢出光 ================= */
  const doorSpill = addStreak((STORE.doorX0 + STORE.doorX1) / 2, 1.6, 3.6, 2.2, 0xffe6bb, 0.2, GLOW_TEX, 0.098);

  const update = (t: number) => {
    dropTex.offset.y = -((t * 0.055) % 1);
    dropTex2.offset.y = -((t * 0.09 + 0.3) % 1);
    dropTex.offset.x = Math.sin(t * 0.13) * 0.02;
    // 滴水
    drips.forEach((d, i) => {
      d.t += 1 / 60;
      const cycle = 2.4 / d.speed;
      const tt = (d.t + i * 0.37) % cycle;
      const p = tt / cycle;
      const startY = STORE.awningY - 0.12;
      const y = startY - 4.9 * p * p * 1.55;
      d.mesh.position.set(d.x, y, d.z);
      const visible = y > 0.06;
      d.mesh.visible = visible;
      d.mesh.scale.y = visible ? 1.4 + p * 3.6 : 0.001;
      d.mesh.scale.x = d.mesh.scale.z = visible ? 1 : 0.001;
    });
    // 低雾缓慢漂移
    mists.forEach((m, i) => {
      m.position.x += Math.sin(t * 0.06 + i) * 0.0016;
      m.rotation.z = Math.sin(t * 0.05 + i * 2) * 0.04;
    });
    // 门口溢光呼吸
    const openBoost = Math.sin(t * 0.4) * 0.02;
    (doorSpill.material as THREE.MeshBasicMaterial).opacity = 0.19 + openBoost;
  };

  return { group, update };
}
