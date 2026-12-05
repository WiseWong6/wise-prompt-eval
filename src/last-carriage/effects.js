/* 最后一节车厢 · 蒸汽、烟囱炊烟、飘落的叶子与偶尔的机车火星 */
import * as THREE from 'three';
import { smokeTexture } from './textures.js';
import { makeRng, leafTexture } from './utils.js';

function makeSmokePoints(count = 96) {
  const geo = new THREE.BufferGeometry();
  const positions = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const alphas = new Float32Array(count);
  const colors = new Float32Array(count * 3);
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geo.setAttribute('aAlpha', new THREE.BufferAttribute(alphas, 1));
  geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: smokeTexture() },
      uScale: { value: 500 },
      uOpacity: { value: 1 },
    },
    vertexShader: /* glsl */ `
      attribute float aSize;
      attribute float aAlpha;
      attribute vec3 aColor;
      varying float vAlpha;
      varying vec3 vColor;
      uniform float uScale;
      varying float vNear;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = min(aSize * uScale / max(0.1, -mv.z), 170.0);
        gl_Position = projectionMatrix * mv;
        vAlpha = aAlpha;
        vColor = aColor;
        vNear = smoothstep(0.5, 1.6, -mv.z);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform sampler2D uMap;
      uniform float uOpacity;
      varying float vAlpha;
      varying vec3 vColor;
      varying float vNear;
      void main() {
        vec4 t = texture2D(uMap, gl_PointCoord);
        float a = t.a * vAlpha * uOpacity * vNear;
        if (a < 0.004) discard;
        gl_FragColor = vec4(t.rgb * vColor, a);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  return { points, geo, mat, count };
}

export function createEffects(scene, opts) {
  const { train, village, groundAt, renderer } = opts;
  const rng = makeRng(7331);
  const smoke = makeSmokePoints(110);
  smoke.points.renderOrder = 6;
  scene.add(smoke.points);
  const sparkState = [];
  const smokeState = [];
  for (let i = 0; i < smoke.count; i++) {
    smokeState.push({ alive: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, age: 0, life: 1, size0: 0.1, size1: 0.5, warm: 0 });
  }
  let smokeCursor = 0;
  let emitAccumulator = 0;
  let chimneyAccumulator = 0;
  const chimneys = village.chimneys.map((c, i) => ({
    pos: c.tipWorld.clone(),
    phase: i * 2.1 + c.phase,
    interval: 0.5 + rng() * 0.35,
  }));

  // 飘落的叶子
  const leafCount = 30;
  const leafMat = new THREE.MeshStandardMaterial({
    map: leafTexture(),
    alphaTest: 0.35,
    side: THREE.DoubleSide,
    roughness: 0.85,
    envMapIntensity: 0.25,
  });
  const leaves = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.085, 0.11), leafMat, leafCount);
  leaves.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const leafStates = [];
  for (let i = 0; i < leafCount; i++) {
    leafStates.push({
      x: -6.8 + rng() * 13.4,
      y: 0.6 + rng() * 3.4,
      z: -4.6 + rng() * 9.2,
      vy: 0.035 + rng() * 0.05,
      sway: rng() * 6.28,
      rot: new THREE.Euler(rng() * 6, rng() * 6, rng() * 6),
      spin: (rng() - 0.5) * 0.7,
      scale: 0.7 + rng() * 0.9,
    });
  }
  leaves.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(leafCount * 3), 3);
  const leafColors = [
    new THREE.Color(0xb56a32),
    new THREE.Color(0x8f3b21),
    new THREE.Color(0xc68a42),
  ];
  for (let i = 0; i < leafCount; i++) {
    const c = leafColors[i % leafColors.length];
    leaves.instanceColor.setXYZ(i, c.r, c.g, c.b);
  }
  scene.add(leaves);
  const dummy = new THREE.Object3D();

  // 火星
  const sparkCount = 36;
  const sparkGeo = new THREE.BufferGeometry();
  const sparkPos = new Float32Array(sparkCount * 3);
  const sparkAlpha = new Float32Array(sparkCount);
  const sparkSize = new Float32Array(sparkCount);
  const sparkColor = new Float32Array(sparkCount * 3);
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
  sparkGeo.setAttribute('aAlpha', new THREE.BufferAttribute(sparkAlpha, 1));
  sparkGeo.setAttribute('aSize', new THREE.BufferAttribute(sparkSize, 1));
  sparkGeo.setAttribute('aColor', new THREE.BufferAttribute(sparkColor, 3));
  const sparkMat = new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: smokeTexture() },
      uScale: { value: 500 },
      uOpacity: { value: 1 },
    },
    vertexShader: smoke.mat.vertexShader,
    fragmentShader: smoke.mat.fragmentShader,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const sparks = new THREE.Points(sparkGeo, sparkMat);
  sparks.frustumCulled = false;
  scene.add(sparks);
  const sparksState = [];
  for (let i = 0; i < sparkCount; i++) sparksState.push({ alive: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, age: 0, life: 0.6 });
  let sparkCursor = 0;

  function spawnSmoke(x, y, z, opts) {
    const p = smokeState[smokeCursor];
    smokeCursor = (smokeCursor + 1) % smoke.count;
    p.alive = true;
    p.x = x + (rng() - 0.5) * 0.03;
    p.y = y + rng() * 0.02;
    p.z = z + (rng() - 0.5) * 0.03;
    p.vx = (rng() - 0.5) * 0.06 + (opts.vx || 0);
    p.vy = (opts.vy || 0.15) + rng() * 0.06;
    p.vz = (rng() - 0.5) * 0.06 + (opts.vz || 0);
    p.age = 0;
    p.life = opts.life || 2.2;
    p.size0 = opts.size0 || 0.12;
    p.size1 = opts.size1 || 0.6;
    p.warm = opts.warm || 0;
  }

  function respawnLeaf(l, initial = false) {
    l.x = -6.9 + rng() * 13.6;
    l.y = initial ? 0.4 + rng() * 3.4 : 2.4 + rng() * 1.8;
    l.z = -4.8 + rng() * 9.6;
    l.vy = 0.035 + rng() * 0.05;
    l.sway = rng() * 6.28;
    l.spin = (rng() - 0.5) * 0.7;
    l.scale = 0.7 + rng() * 0.9;
  }

  let time = 0;
  let sparkTimer = 0.4;

  const api = {
    smoke,
    leaves,
    sparks,
    update(dt, elapsed, opts2 = {}) {
      time = elapsed;
      const { story = 0, reduced = false, camera = null } = opts2;
      const storyDt = reduced ? 0 : dt;
      const headPos = train.loco.position;
      const visible = train.loco.visible;
      // 车头蒸汽
      emitAccumulator += storyDt;
      if (visible && emitAccumulator > 0.62) {
        emitAccumulator = 0;
        const stack = train.getStackWorld(new THREE.Vector3());
        const tan = train.track ? train.track.tangentAt(train.getHeadS(story) - 0.72) : new THREE.Vector3(0, 0, -1);
        spawnSmoke(stack.x, stack.y, stack.z, {
          vx: -tan.x * 0.2 + (rng() - 0.5) * 0.1,
          vz: -tan.z * 0.2 + (rng() - 0.5) * 0.1,
          vy: 0.55 + rng() * 0.15,
          life: 1.45,
          size0: 0.09,
          size1: 0.42,
          warm: 1,
        });
      }
      // 烟囱炊烟
      chimneyAccumulator += storyDt;
      if (chimneyAccumulator > 0.62) {
        chimneyAccumulator = 0;
        for (const c of chimneys) {
          if (rng() > 0.75) continue;
          spawnSmoke(c.pos.x, c.pos.y, c.pos.z, {
            vx: 0.02 + (rng() - 0.5) * 0.02,
            vz: -0.01,
            vy: 0.08 + rng() * 0.04,
            life: 2.6,
            size0: 0.1,
            size1: 0.66,
            warm: 0,
          });
        }
      }
      // 火星
      sparkTimer -= storyDt;
      if (visible && sparkTimer <= 0) {
        sparkTimer = 0.7 + rng() * 1.6;
        const count = 1 + Math.floor(rng() * 3);
        for (let i = 0; i < count; i++) {
          const s = sparksState[sparkCursor];
          sparkCursor = (sparkCursor + 1) % sparkCount;
          const p = train.loco.position;
          s.alive = true;
          s.x = p.x + (rng() - 0.5) * 0.2;
          s.y = p.y + 0.22 + rng() * 0.15;
          s.z = p.z + (rng() - 0.5) * 0.2;
          s.vx = (rng() - 0.5) * 0.3;
          s.vy = 0.25 + rng() * 0.35;
          s.vz = (rng() - 0.5) * 0.3;
          s.age = 0;
          s.life = 0.5 + rng() * 0.5;
        }
      }

      // 更新烟
      const posAttr = smoke.geo.attributes.position;
      const sizeAttr = smoke.geo.attributes.aSize;
      const alphaAttr = smoke.geo.attributes.aAlpha;
      const colorAttr = smoke.geo.attributes.aColor;
      for (let i = 0; i < smoke.count; i++) {
        const p = smokeState[i];
        if (p.alive) {
          p.age += storyDt;
          const k = p.age / p.life;
          if (k >= 1) {
            p.alive = false;
            alphaAttr.array[i] = 0;
            continue;
          }
          p.x += p.vx * storyDt;
          p.y += p.vy * storyDt;
          p.z += p.vz * storyDt;
          p.vy *= 0.996;
          p.vx += Math.sin(p.y * 2.1 + time * 0.4) * 0.002;
          p.vz += Math.cos(p.y * 1.7 - time * 0.35) * 0.002;
          const size = p.size0 + (p.size1 - p.size0) * Math.pow(k, 0.55);
          const alpha = Math.pow(1 - k, 3.0) * (p.warm ? 0.05 : 0.03);
          posAttr.array[i * 3] = p.x;
          posAttr.array[i * 3 + 1] = p.y;
          posAttr.array[i * 3 + 2] = p.z;
          sizeAttr.array[i] = size;
          alphaAttr.array[i] = alpha;
          const c = p.warm ? [0.34, 0.33, 0.33] : [0.28, 0.3, 0.36];
          colorAttr.array[i * 3] = c[0];
          colorAttr.array[i * 3 + 1] = c[1];
          colorAttr.array[i * 3 + 2] = c[2];
        }
      }
      posAttr.needsUpdate = true;
      sizeAttr.needsUpdate = true;
      alphaAttr.needsUpdate = true;
      colorAttr.needsUpdate = true;
      // 点大小随视口/相机焦距
      const h = renderer.domElement.height;
      const fov = camera ? camera.fov : 33;
      const scale = h / (2 * Math.tan((fov * Math.PI) / 180 / 2));
      smoke.mat.uniforms.uScale.value = scale;
      sparkMat.uniforms.uScale.value = scale;

      // 落叶
      for (let i = 0; i < leafCount; i++) {
        const l = leafStates[i];
        if (storyDt > 0) {
          l.y -= l.vy * storyDt;
          l.x += Math.sin(time * 0.6 + l.sway) * 0.015 * storyDt * 30;
          l.z += Math.cos(time * 0.43 + l.sway) * 0.008 * storyDt * 30;
          l.rot.x += l.spin * storyDt;
          l.rot.y += l.spin * 0.7 * storyDt;
        }
        if (l.y < groundAt(l.x, l.z) + 0.04) {
          if (storyDt > 0) respawnLeaf(l);
          else l.y = groundAt(l.x, l.z) + 0.04;
        }
        dummy.position.set(l.x, l.y, l.z);
        dummy.rotation.copy(l.rot);
        dummy.scale.setScalar(l.scale);
        dummy.updateMatrix();
        leaves.setMatrixAt(i, dummy.matrix);
      }
      leaves.instanceMatrix.needsUpdate = true;

      // 火星
      const sPos = sparkGeo.attributes.position;
      const sAlpha = sparkGeo.attributes.aAlpha;
      const sSize = sparkGeo.attributes.aSize;
      const sCol = sparkGeo.attributes.aColor;
      for (let i = 0; i < sparkCount; i++) {
        const s = sparksState[i];
        if (!s.alive) {
          sAlpha.array[i] = 0;
          continue;
        }
        s.age += storyDt;
        if (s.age >= s.life) {
          s.alive = false;
          sAlpha.array[i] = 0;
          continue;
        }
        s.x += s.vx * storyDt;
        s.y += s.vy * storyDt;
        s.z += s.vz * storyDt;
        s.vy -= 0.55 * storyDt;
        const k = s.age / s.life;
        sPos.array[i * 3] = s.x;
        sPos.array[i * 3 + 1] = s.y;
        sPos.array[i * 3 + 2] = s.z;
        sAlpha.array[i] = (1 - k) * 0.9;
        sSize.array[i] = 0.018 + k * 0.02;
        sCol.array[i * 3] = 1.0;
        sCol.array[i * 3 + 1] = 0.42;
        sCol.array[i * 3 + 2] = 0.08;
      }
      sPos.needsUpdate = true;
      sAlpha.needsUpdate = true;
      sSize.needsUpdate = true;
      sCol.needsUpdate = true;
      sparkMat.uniforms.uScale.value = scale;
    },
  };
  return api;
}
