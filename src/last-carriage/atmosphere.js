/* 最后一节车厢 · 夜空、月光、冷暖三层照明与低雾 */
import * as THREE from 'three';
import { mistTexture } from './textures.js';
import { makeRng, glowTexture } from './utils.js';

const MOON_DIR = new THREE.Vector3(-0.56, 0.52, -0.65).normalize();

export function createAtmosphere(scene, renderer) {
  scene.fog = new THREE.FogExp2('#0b1424', 0.0125);

  // ---- 天空穹顶 ----
  const skyGeo = new THREE.SphereGeometry(90, 40, 24);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    toneMapped: false,
    uniforms: {
      uTop: { value: new THREE.Color('#060a14') },
      uHorizon: { value: new THREE.Color('#25314a') },
      uBottom: { value: new THREE.Color('#142138') },
      uWarm: { value: new THREE.Color('#3e2a21') },
      uMoonColor: { value: new THREE.Color('#dfe7ff') },
      uMoonDir: { value: MOON_DIR.clone() },
      uStageMoon: { value: new THREE.Vector3(-0.2, -0.3, -0.93).normalize() },
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec3 vDir;
      uniform vec3 uTop, uHorizon, uBottom, uWarm, uMoonColor, uMoonDir, uStageMoon;
      uniform float uTime;

      float hash(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      void main() {
        vec3 d = normalize(vDir);
        float h = d.y;
        vec3 col = mix(uHorizon, uTop, smoothstep(0.0, 0.62, h));
        col = mix(uBottom, col, smoothstep(-0.22, 0.015, h));

        // 地平线附近一层极淡的暖色，像远处村庄映亮的天脚
        float band = exp(-pow((h - 0.015) * 9.5, 2.0));
        float dirMask = 0.5 + 0.5 * dot(normalize(d.xz + vec2(0.0001)), normalize(vec2(0.55, 0.84)));
        col += uWarm * band * dirMask * 0.5;
        // 视平线以下、模型后方的一层极淡暖雾，托住村庄剪影
        float lowGlow = exp(-pow((h + 0.16) * 4.4, 2.0));
        col += uWarm * lowGlow * dirMask * 0.22;

        // 月亮：画在模型身后的低垂圆盘（立体模型的绘景背幕）
        float md = distance(d, normalize(uStageMoon));
        float disc = smoothstep(0.026, 0.017, md);
        float halo = pow(max(0.0, 1.0 - md / 0.5), 2.8);
        col += uMoonColor * (disc * 0.62 + halo * 0.09);
        // 月面暗斑
        float mott = 0.06 * sin(d.x * 240.0) * sin(d.y * 260.0);
        col -= uMoonColor * disc * (0.05 + mott * 0.2);
        // 月亮周围一层薄云
        float veil = exp(-pow(md * 4.6, 2.0)) * 0.4;
        float cloudN = sin(d.x * 6.0 + d.z * 4.0) * sin(d.z * 7.0 - d.x * 2.0);
        veil *= 0.55 + 0.45 * cloudN;
        col += vec3(0.34, 0.38, 0.52) * veil * 0.06;

        // 稀疏星子
        if (h > 0.02) {
          vec2 sp = d.xz / max(h, 0.08) * 6.0;
          vec2 cell = floor(sp * 16.0);
          float s = hash(cell);
          float m = step(0.978, s);
          vec2 f = fract(sp * 16.0) - 0.5;
          float dotm = smoothstep(0.11, 0.0, length(f));
          float tw = 0.72 + 0.28 * sin(uTime * 0.8 + s * 40.0);
          col += vec3(0.78, 0.84, 1.0) * m * dotm * 0.75 * tw * smoothstep(0.02, 0.2, h);
        }

        // 极淡的高空云带
        float clouds = sin(d.x * 4.0 + d.z * 2.4) * sin(d.z * 3.6 - d.x * 2.0);
        clouds = smoothstep(0.2, 0.9, clouds * 0.5 + 0.5) * smoothstep(0.02, 0.3, h) * smoothstep(0.8, 0.3, h);
        col += vec3(0.22, 0.26, 0.36) * clouds * 0.035;

        // 轻微渐晕
        col *= 1.0 - 0.16 * smoothstep(0.1, -0.6, h);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const sky = new THREE.Mesh(skyGeo, skyMat);
  sky.renderOrder = -10;
  sky.frustumCulled = false;
  scene.add(sky);

  // ---- 月光方向光（唯一投影光源） ----
  const moon = new THREE.DirectionalLight(0xc3cff2, 2.75);
  moon.position.copy(MOON_DIR).multiplyScalar(30);
  moon.target.position.set(0, 0.4, -0.5);
  moon.castShadow = true;
  moon.shadow.mapSize.set(2048, 2048);
  const cam = moon.shadow.camera;
  cam.left = -10.5;
  cam.right = 10.5;
  cam.top = 9;
  cam.bottom = -9;
  cam.near = 1;
  cam.far = 60;
  moon.shadow.bias = -0.00035;
  moon.shadow.normalBias = 0.035;
  moon.shadow.radius = 3;
  scene.add(moon);
  scene.add(moon.target);

  // 前侧极冷的环境补光，保留材质颜色，不把暗部染成青色
  const fill = new THREE.DirectionalLight(0xa8b3d2, 1.15);
  fill.position.set(10, 8, 16);
  scene.add(fill);

  const hemi = new THREE.HemisphereLight(0x69779e, 0x5b402c, 1.9);
  // 展柜般的极弱前置补光：让朝向观众的立面不至于死黑
  const showcase = new THREE.DirectionalLight(0xd8c6a8, 0.42);
  showcase.position.set(6, 5, 14);
  scene.add(showcase);
  scene.add(hemi);
  const ambient = new THREE.AmbientLight(0x565a6a, 1.05);
  scene.add(ambient);

  // ---- 环境反射（手工调色的暮色/月光，让黄铜和湿石有东西可映） ----
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envCanvas = document.createElement('canvas');
  envCanvas.width = 512;
  envCanvas.height = 256;
  const ctx = envCanvas.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, '#0b1122');
  g.addColorStop(0.45, '#1e2b47');
  g.addColorStop(0.55, '#3c3a50');
  g.addColorStop(0.63, '#5e4636');
  g.addColorStop(1, '#121016');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 256);
  const warm = ctx.createRadialGradient(150, 150, 4, 150, 150, 160);
  warm.addColorStop(0, 'rgba(255,180,100,0.42)');
  warm.addColorStop(1, 'rgba(255,180,100,0)');
  ctx.fillStyle = warm;
  ctx.fillRect(0, 0, 512, 256);
  const cool = ctx.createRadialGradient(370, 70, 4, 370, 70, 110);
  cool.addColorStop(0, 'rgba(205,220,255,0.5)');
  cool.addColorStop(1, 'rgba(205,220,255,0)');
  ctx.fillStyle = cool;
  ctx.fillRect(0, 0, 512, 256);
  const envTex = new THREE.CanvasTexture(envCanvas);
  envTex.mapping = THREE.EquirectangularReflectionMapping;
  envTex.colorSpace = THREE.SRGBColorSpace;
  const env = pmrem.fromEquirectangular(envTex).texture;
  scene.environment = env;
  envTex.dispose();
  pmrem.dispose();

  // ---- 低雾：局部，不盖住列车与南瓜脸 ----
  const mistTex = mistTexture();
  const mistGroup = new THREE.Group();
  const rng = makeRng(1201);
  // 薄雾用面向相机的柔片，避免掠射角下出现生硬的亮带
  const patches = [
    [4.9, 0.34, 1.7, 4.6, 0.95, 0.05],
    [3.6, 0.3, -1.6, 3.6, 0.8, 0.042],
    [0.4, 0.26, 4.6, 3.4, 0.7, 0.032],
    [-4.1, 0.3, 3.4, 3.0, 0.62, 0.028],
    [1.1, 0.36, -3.2, 3.0, 0.8, 0.03],
  ];
  for (const [x, y, z, w, h, op] of patches) {
    const mat = new THREE.SpriteMaterial({
      map: mistTex,
      color: 0x8ea3bd,
      transparent: true,
      opacity: op,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
    const m = new THREE.Sprite(mat);
    m.position.set(x, y, z);
    m.scale.set(w, h, 1);
    m.userData.baseX = x;
    m.userData.baseZ = z;
    m.userData.baseY = y;
    m.userData.phase = rng() * Math.PI * 2;
    m.userData.baseOpacity = op;
    mistGroup.add(m);
  }
  scene.add(mistGroup);

  const state = { moon, fill, hemi, ambient, skyMat, mistGroup, sky, MOON_DIR };

  state.update = (dt, time) => {
    skyMat.uniforms.uTime.value = time;
    for (const m of mistGroup.children) {
      m.position.x = m.userData.baseX + Math.sin(time * 0.042 + m.userData.phase) * 0.5;
      m.position.y = m.userData.baseY + Math.sin(time * 0.031 + m.userData.phase * 1.7) * 0.08;
      m.position.z = m.userData.baseZ + Math.cos(time * 0.037 + m.userData.phase * 1.4) * 0.34;
      m.material.opacity = m.userData.baseOpacity * (0.78 + 0.22 * Math.sin(time * 0.12 + m.userData.phase));
    }
  };

  return state;
}
