// 天气：GPU 雨幕、浪尖水雾/浪花粒子池、闪电调度与可见电光
import * as THREE from 'three';
import { NOISE_GLSL, mulberry32 } from './utils.js';

const RAIN_COUNT = 9000;
const BOX = 180, BOX_H = 70;

export function createRain(atmo) {
  const rnd = mulberry32(99);
  const pos = new Float32Array(RAIN_COUNT * 2 * 3);
  const end = new Float32Array(RAIN_COUNT * 2);
  const data = new Float32Array(RAIN_COUNT * 2 * 3);
  for (let i = 0; i < RAIN_COUNT; i++) {
    const x = (rnd() - 0.5) * BOX;
    const y = rnd() * BOX_H;
    const z = (rnd() - 0.5) * BOX;
    const speed = 24 + rnd() * 12;
    const len = 1.3 + rnd() * 1.6;
    const r = rnd();
    for (let k = 0; k < 2; k++) {
      const v = i * 2 + k;
      pos[v * 3] = x; pos[v * 3 + 1] = y; pos[v * 3 + 2] = z;
      end[v] = k;
      data[v * 3] = speed; data[v * 3 + 1] = len; data[v * 3 + 2] = r;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aEnd', new THREE.BufferAttribute(end, 1));
  geo.setAttribute('aData', new THREE.BufferAttribute(data, 3));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 300);
  const uniforms = {
    uTime: atmo.uTime,
    uWindDir: atmo.uWindDir,
    uFlash: atmo.uFlash,
    uOpacity: { value: 0.3 },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    fog: false,
    vertexShader: /* glsl */`
      attribute float aEnd;
      attribute vec3 aData;
      uniform float uTime;
      uniform vec2 uWindDir;
      varying float vAlpha;
      void main(){
        vec3 p = position;
        p.y = mod(p.y - uTime * aData.x, ${BOX_H}.0);
        p.x = mod(p.x + uWindDir.x * uTime * 7.0 + ${BOX / 2}.0, ${BOX}.0) - ${BOX / 2}.0;
        p.z = mod(p.z + uWindDir.y * uTime * 7.0 + ${BOX / 2}.0, ${BOX}.0) - ${BOX / 2}.0;
        vec3 dir = normalize(vec3(uWindDir.x * 0.5, -1.0, uWindDir.y * 0.5));
        vec3 lp = p + dir * (aData.y * aEnd);
        vec4 mv = modelViewMatrix * vec4(lp, 1.0);
        float d = -mv.z;
        vAlpha = aData.z * smoothstep(1.5, 5.0, d) * (1.0 - smoothstep(85.0, 135.0, d));
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */`
      uniform float uOpacity;
      uniform float uFlash;
      varying float vAlpha;
      void main(){
        vec3 col = vec3(0.62, 0.68, 0.75) * (1.0 + uFlash * 1.6);
        gl_FragColor = vec4(col, uOpacity * vAlpha * 0.55);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const mesh = new THREE.LineSegments(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 6;
  return {
    mesh,
    update(cam, storm) {
      mesh.position.set(cam.position.x, cam.position.y - 25, cam.position.z);
      uniforms.uOpacity.value = 0.14 + 0.3 * storm;
      geo.setDrawRange(0, Math.floor(RAIN_COUNT * (0.2 + 0.8 * storm)) * 2);
    },
  };
}

// ---------- 粒子池：水雾 / 船头浪花 / 拍岸浪花 / 甲板上浪 / 船尾搅动 ----------
const CAP = 2600;
export function createParticles() {
  const pos = new Float32Array(CAP * 3);
  const col = new Float32Array(CAP * 3);
  const size = new Float32Array(CAP);
  const alpha = new Float32Array(CAP);
  const seed = new Float32Array(CAP);
  const vel = new Float32Array(CAP * 3);
  const life = new Float32Array(CAP);
  const maxLife = new Float32Array(CAP);
  const baseA = new Float32Array(CAP);
  const grav = new Float32Array(CAP);
  const windF = new Float32Array(CAP);
  const drag = new Float32Array(CAP);
  let cursor = 0;
  const rnd = mulberry32(4242);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aColor', new THREE.BufferAttribute(col, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aAlpha', new THREE.BufferAttribute(alpha, 1).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 6000);
  for (let i = 0; i < CAP; i++) seed[i] = rnd() * 100;

  const uniforms = { uPixelScale: { value: 600 }, uFlash: { value: 0 } };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    fog: false,
    vertexShader: /* glsl */`
      attribute vec3 aColor;
      attribute float aSize;
      attribute float aAlpha;
      attribute float aSeed;
      uniform float uPixelScale;
      varying vec3 vColor;
      varying float vAlpha;
      varying float vSeed;
      void main(){
        vColor = aColor;
        vAlpha = aAlpha;
        vSeed = aSeed;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        float d = max(-mv.z, 0.5);
        gl_PointSize = clamp(aSize * uPixelScale / d, 0.0, 420.0);
        gl_Position = projectionMatrix * mv;
        if (aAlpha <= 0.001) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      }
    `,
    fragmentShader: /* glsl */`
      ${NOISE_GLSL}
      uniform float uFlash;
      varying vec3 vColor;
      varying float vAlpha;
      varying float vSeed;
      void main(){
        vec2 q = gl_PointCoord - 0.5;
        float d = length(q);
        float a = smoothstep(0.5, 0.06, d);
        float brk = vnoise(gl_PointCoord * 5.0 + vSeed);
        a *= 0.55 + 0.45 * brk;
        vec3 col = vColor * (1.0 + uFlash * 1.2);
        gl_FragColor = vec4(col, a * vAlpha);
        if (gl_FragColor.a < 0.004) discard;
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  points.renderOrder = 4;

  function spawn(p, v, s, lifeS, c, a, g, w, dr) {
    const i = cursor;
    cursor = (cursor + 1) % CAP;
    pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z;
    vel[i * 3] = v.x; vel[i * 3 + 1] = v.y; vel[i * 3 + 2] = v.z;
    col[i * 3] = c[0]; col[i * 3 + 1] = c[1]; col[i * 3 + 2] = c[2];
    size[i] = s;
    life[i] = maxLife[i] = lifeS;
    baseA[i] = a;
    grav[i] = g; windF[i] = w; drag[i] = dr;
    alpha[i] = a;
  }

  const _p = new THREE.Vector3(), _v = new THREE.Vector3();
  function update(dt, windVec, flash) {
    uniforms.uFlash.value = flash;
    for (let i = 0; i < CAP; i++) {
      if (life[i] <= 0) { if (alpha[i] !== 0) alpha[i] = 0; continue; }
      life[i] -= dt;
      if (life[i] <= 0) { alpha[i] = 0; size[i] = 0; continue; }
      const i3 = i * 3;
      vel[i3 + 1] -= 9.8 * grav[i] * dt;
      vel[i3] += windVec.x * windF[i] * dt;
      vel[i3 + 2] += windVec.z * windF[i] * dt;
      const dr = Math.pow(drag[i], dt * 60);
      vel[i3] *= dr; vel[i3 + 1] *= dr; vel[i3 + 2] *= dr;
      pos[i3] += vel[i3] * dt;
      pos[i3 + 1] += vel[i3 + 1] * dt;
      pos[i3 + 2] += vel[i3 + 2] * dt;
      const t = life[i] / maxLife[i];
      alpha[i] = baseA[i] * (t < 0.25 ? t / 0.25 : 1) * (0.4 + 0.6 * t);
    }
    geo.attributes.position.needsUpdate = true;
    geo.attributes.aAlpha.needsUpdate = true;
    geo.attributes.aSize.needsUpdate = true;
    geo.attributes.aColor.needsUpdate = true;
  }

  // 便捷发射器
  const C_MIST = [0.74, 0.78, 0.82], C_SPLASH = [0.9, 0.94, 0.96],
    C_ROCK = [0.94, 0.96, 0.97], C_WASH = [0.5, 0.68, 0.58], C_CHURN = [0.85, 0.9, 0.92];
  return {
    points, uniforms, spawn, update,
    mist(p, windVec) {
      _p.copy(p);
      _v.set(windVec.x * (0.5 + rnd() * 0.5) + (rnd() - 0.5) * 2, 1.5 + rnd() * 3, windVec.z * (0.5 + rnd() * 0.5) + (rnd() - 0.5) * 2);
      spawn(_p, _v, 3 + rnd() * 6, 1.6 + rnd() * 1.8, C_MIST, 0.09 + rnd() * 0.07, 0.12, 0.85, 0.985);
    },
    bowSplash(p, fwd, intensity = 1) {
      const n = Math.floor(70 * intensity);
      for (let i = 0; i < n; i++) {
        _p.set(p.x + (rnd() - 0.5) * 5, p.y + rnd() * 0.6, p.z + (rnd() - 0.5) * 5);
        const up = (5 + rnd() * 10) * intensity;
        _v.set(fwd.x * (2 + rnd() * 5) + (rnd() - 0.5) * 7, up, fwd.z * (2 + rnd() * 5) + (rnd() - 0.5) * 7);
        spawn(_p, _v, 1.2 + rnd() * 2.6, 0.8 + rnd() * 0.8, C_SPLASH, 0.4 + rnd() * 0.3, 1, 0.22, 0.995);
      }
    },
    rockSplash(p, outDir) {
      const n = 34 + Math.floor(rnd() * 22);
      for (let i = 0; i < n; i++) {
        _p.set(p.x + (rnd() - 0.5) * 4, p.y + rnd() * 1.5, p.z + (rnd() - 0.5) * 4);
        const up = 7 + rnd() * 13;
        _v.set(outDir.x * (2 + rnd() * 6) + (rnd() - 0.5) * 4, up, outDir.z * (2 + rnd() * 6) + (rnd() - 0.5) * 4);
        spawn(_p, _v, 1.8 + rnd() * 3.8, 1.1 + rnd() * 1.1, C_ROCK, 0.5 + rnd() * 0.3, 0.85, 0.3, 0.995);
      }
    },
    deckWash(p, aftDir) {
      const n = 42;
      for (let i = 0; i < n; i++) {
        _p.set(p.x + (rnd() - 0.5) * 4, p.y + rnd() * 0.5, p.z + (rnd() - 0.5) * 3);
        _v.set(aftDir.x * (4 + rnd() * 6) + (rnd() - 0.5) * 2, 0.6 + rnd() * 1.6, aftDir.z * (4 + rnd() * 6) + (rnd() - 0.5) * 2);
        spawn(_p, _v, 1.4 + rnd() * 2.2, 1.0 + rnd() * 0.7, C_WASH, 0.42 + rnd() * 0.2, 0.9, 0.08, 0.99);
      }
    },
    churn(p, aftDir) {
      _p.set(p.x + (rnd() - 0.5) * 3, p.y + 0.2, p.z + (rnd() - 0.5) * 3);
      _v.set(aftDir.x * (1 + rnd() * 2.5) + (rnd() - 0.5) * 2, 0.8 + rnd() * 2, aftDir.z * (1 + rnd() * 2.5) + (rnd() - 0.5) * 2);
      spawn(_p, _v, 1 + rnd() * 1.8, 0.5 + rnd() * 0.5, C_CHURN, 0.3 + rnd() * 0.2, 0.8, 0.15, 0.99);
    },
  };
}

// ---------- 闪电 ----------
export function createLightning(atmo, scene, onStrike) {
  const rnd = mulberry32(777);
  let nextAt = 5;
  let strikeT = -10;
  const boltMat = new THREE.LineBasicMaterial({
    color: 0xdfe8ff, transparent: true, opacity: 0,
    blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
  });
  const boltGeo = new THREE.BufferGeometry();
  const bolt = new THREE.Line(boltGeo, boltMat);
  bolt.frustumCulled = false;
  bolt.renderOrder = 5;
  scene.add(bolt);

  function rebuildBolt(dir) {
    const pts = [];
    const base = new THREE.Vector3(dir.x, 0, dir.z).normalize().multiplyScalar(1900);
    let p = new THREE.Vector3(base.x, 420 + rnd() * 200, base.z);
    pts.push(p.clone());
    const endY = 30 + rnd() * 60;
    const steps = 14;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      p = new THREE.Vector3(
        base.x + (rnd() - 0.5) * 160 * (1 - t * 0.5),
        420 + (endY - 420) * t,
        base.z + (rnd() - 0.5) * 160 * (1 - t * 0.5),
      );
      pts.push(p);
    }
    boltGeo.setFromPoints(pts);
  }

  return {
    update(t, storm) {
      if (t >= nextAt) {
        strikeT = t;
        const az = rnd() * Math.PI * 2;
        const el = 0.22 + rnd() * 0.4;
        atmo.uFlashDir.value.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).normalize();
        rebuildBolt(atmo.uFlashDir.value);
        nextAt = t + (7 + rnd() * 16) / (0.35 + storm);
        if (onStrike) onStrike(atmo.uFlashDir.value.clone(), 0.6 + rnd() * 0.4);
      }
      const dt = t - strikeT;
      let f = 0;
      if (dt >= 0 && dt < 1.2) {
        f = Math.exp(-dt * 8) + 0.85 * Math.exp(-Math.abs(dt - 0.11) * 24) + 0.55 * Math.exp(-Math.abs(dt - 0.26) * 16);
        f = Math.min(f, 1.25);
      }
      atmo.uFlash.value = f;
      boltMat.opacity = dt >= 0 && dt < 0.22 ? (1 - dt / 0.22) * 0.9 : 0;
      return f;
    },
    strikeNow() { nextAt = 0; },
  };
}