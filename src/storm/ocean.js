// 开阔洋面：径向网格（近密远疏）+ Gerstner 顶点位移
// 片元：深度色变、浪尖次表面散射、风暴天空菲涅尔反射、白浪与风向泡沫带、
//       灯塔光束/甲板灯暖色高光、环岛拍岸泡沫、与场景一致的海雾。
import * as THREE from 'three';
import { GERSTNER_GLSL } from './waves.js';
import { NOISE_GLSL } from './utils.js';
import { SKY_GLSL } from './sky.js';

const RINGS = 210;
const SEGS = 256;

function buildDiscGeometry() {
  const vertCount = 1 + RINGS * SEGS;
  const pos = new Float32Array(vertCount * 3);
  const radii = new Float32Array(RINGS + 1);
  let r = 0;
  for (let i = 1; i <= RINGS; i++) {
    r += 0.85 + 34 * Math.pow(i / RINGS, 1.9);
    radii[i] = r;
  }
  pos[0] = pos[1] = pos[2] = 0;
  let v = 1;
  for (let i = 1; i <= RINGS; i++) {
    for (let s = 0; s < SEGS; s++) {
      const a = (s / SEGS) * Math.PI * 2;
      pos[v * 3] = Math.cos(a) * radii[i];
      pos[v * 3 + 1] = 0;
      pos[v * 3 + 2] = Math.sin(a) * radii[i];
      v++;
    }
  }
  const idx = [];
  // 中心扇（法线朝上）
  for (let s = 0; s < SEGS; s++) {
    idx.push(0, 1 + ((s + 1) % SEGS), 1 + s);
  }
  // 环带（法线朝上）
  for (let i = 1; i < RINGS; i++) {
    const a0 = 1 + (i - 1) * SEGS;
    const b0 = 1 + i * SEGS;
    for (let s = 0; s < SEGS; s++) {
      const s2 = (s + 1) % SEGS;
      idx.push(a0 + s, b0 + s2, b0 + s);
      idx.push(a0 + s, a0 + s2, b0 + s2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 4000);
  return geo;
}

export function createOcean(atmo, waves) {
  const uniforms = {
    ...atmo,
    uWaves: waves.uniform,
    uWaveTime: waves.time,
    uSteep: waves.steep,
    uCenter: { value: new THREE.Vector2() },
    uDeep: { value: new THREE.Color('#0b1822') },
    uScatter: { value: new THREE.Color('#1e5240') },
    uFoamColor: { value: new THREE.Color('#c9d4d8') },
    uSunColor: { value: new THREE.Color('#8b929c') },
    uIslandR: { value: 40 },
    uBeamPos: { value: new THREE.Vector3(0, 40, 0) },
    uBeamDir: { value: new THREE.Vector3(0, 0, 1) },
    uBeamPower: { value: 1 },
    uShipLightPos: { value: new THREE.Vector3() },
    uShipLightPower: { value: 1 },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    fog: false,
    vertexShader: /* glsl */`
      ${GERSTNER_GLSL}
      uniform vec2 uCenter;
      varying vec3 vWorldPos;
      varying vec3 vNormal;
      varying float vCrest;
      varying float vJac;
      varying float vDist;
      void main(){
        vec2 p = position.xz + uCenter;
        vec3 n; float crest; float jac;
        vec3 disp = gerstner(p, n, crest, jac);
        vec3 wp = vec3(p.x + disp.x, disp.y, p.y + disp.z);
        vWorldPos = wp;
        vNormal = n;
        vCrest = crest;
        vJac = jac;
        vec4 mv = viewMatrix * vec4(wp, 1.0);
        vDist = -mv.z;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */`
      ${NOISE_GLSL}
      ${SKY_GLSL}
      uniform vec3 uDeep;
      uniform vec3 uScatter;
      uniform vec3 uFoamColor;
      uniform vec3 uSunColor;
      uniform float uFogDensity;
      uniform float uIslandR;
      uniform vec3 uBeamPos;
      uniform vec3 uBeamDir;
      uniform float uBeamPower;
      uniform vec3 uShipLightPos;
      uniform float uShipLightPower;
      varying vec3 vWorldPos;
      varying vec3 vNormal;
      varying float vCrest;
      varying float vJac;
      varying float vDist;

      void main(){
        vec3 N = normalize(vNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        float dist = length(cameraPosition - vWorldPos);

        // 细碎表面波纹（近处增强，远处淡出避免闪烁）
        float microAmp = (0.16 + 0.30 * uStorm) * exp(-dist * 0.0045);
        if (microAmp > 0.003){
          vec2 mp = vWorldPos.xz * 0.85 + uWindDir * uTime * 0.7;
          float e = 0.35;
          float gx = vnoise(mp + vec2(e, 0.0)) - vnoise(mp - vec2(e, 0.0));
          float gz = vnoise(mp + vec2(0.0, e)) - vnoise(mp - vec2(0.0, e));
          vec2 mp2 = vWorldPos.xz * 2.6 + uWindDir * uTime * 1.3;
          gx += 0.5 * (vnoise(mp2 + vec2(e, 0.0)) - vnoise(mp2 - vec2(e, 0.0)));
          gz += 0.5 * (vnoise(mp2 + vec2(0.0, e)) - vnoise(mp2 - vec2(0.0, e)));
          N = normalize(N + vec3(gx, 0.0, gz) * microAmp);
        }

        float crest = vCrest;
        float fres = 0.02 + 0.98 * pow(1.0 - max(dot(N, V), 0.0), 5.0);

        // 深度色变：波谷深蓝灰 → 浪尖偏绿
        float depthMix = smoothstep(-0.7, 0.95, crest) * 0.55;
        vec3 waterCol = mix(uDeep, uScatter, depthMix);

        // 环境暮光 + 闪电
        vec3 ambient = vec3(0.30, 0.35, 0.42) * (0.55 + 0.25 * uStorm);
        vec3 lit = waterCol * (ambient + uSunColor * max(dot(N, uSunDir), 0.0) * 0.35);
        lit += waterCol * vec3(0.62, 0.68, 0.9) * uFlash * (0.35 + 0.65 * max(dot(N, uFlashDir), 0.0)) * 1.6;

        // 次表面散射：逆光穿过浪尖的半透明绿
        vec3 sssH = normalize(uSunDir + N * 0.45);
        float sss = pow(clamp(dot(V, -sssH), 0.0, 1.0), 3.5) * smoothstep(-0.1, 0.9, crest);
        lit += uScatter * sss * (0.7 + uFlash * 3.0);
        vec3 flH = normalize(uFlashDir + N * 0.5);
        lit += uScatter * pow(clamp(dot(V, -flH), 0.0, 1.0), 3.0) * smoothstep(0.0, 0.9, crest) * uFlash * 2.2;

        // 菲涅尔反射风暴天空
        vec3 R = reflect(-V, N);
        R.y = max(R.y, 0.012);
        vec3 refl = skyColor(normalize(R), true);
        vec3 col = mix(lit, refl, fres);

        // 太阳/闪电镜面
        vec3 Hs = normalize(uSunDir + V);
        col += uSunColor * pow(max(dot(N, Hs), 0.0), 240.0) * 0.5;
        vec3 Hf = normalize(uFlashDir + V);
        col += vec3(0.75, 0.8, 1.0) * pow(max(dot(N, Hf), 0.0), 90.0) * uFlash * 2.4;

        // ---- 泡沫 ----
        float foam = 0.0;
        // 浪尖破碎：波峰 + 水平雅可比折叠
        foam += smoothstep(0.60, 0.97, crest) * (0.35 + 0.65 * uStorm);
        foam += smoothstep(0.72, 0.30, vJac) * 0.5 * uStorm;
        // 沿风向延伸的泡沫带
        vec2 w = uWindDir;
        vec2 wp2 = vec2(dot(vWorldPos.xz, w), dot(vWorldPos.xz, vec2(-w.y, w.x)));
        float streak = fbm3o(vec2(wp2.x * 0.022 - uTime * 0.22, wp2.y * 0.16));
        foam += smoothstep(0.58, 0.84, streak) * smoothstep(0.05, 0.6, crest) * 0.38 * uStorm;
        // 环岛拍岸泡沫
        float dI = length(vWorldPos.xz);
        float shore = smoothstep(uIslandR + 30.0, uIslandR + 2.0, dI);
        float shoreNoise = vnoise(vWorldPos.xz * 0.28 + uTime * 0.5);
        foam += shore * (0.4 + 0.6 * smoothstep(-0.3, 0.65, crest)) * (0.55 + 0.45 * shoreNoise);
        foam = clamp(foam, 0.0, 1.0) * exp(-dist * 0.0011);

        // 泡沫受光（含灯塔暖光扫过）
        vec3 toL = uBeamPos - vWorldPos;
        float dL = length(toL);
        vec3 Ld = toL / max(dL, 1e-3);
        vec3 fromL = -Ld;
        float cone = smoothstep(cos(0.085), cos(0.026), dot(fromL, uBeamDir));
        cone = max(cone, smoothstep(cos(0.085), cos(0.026), dot(fromL, -uBeamDir)));
        float beamAtten = 1.0 / (1.0 + dL * 0.006);
        vec3 beamWarm = vec3(1.0, 0.72, 0.42);
        vec3 foamLit = uFoamColor * (ambient * 1.35 + vec3(0.6, 0.66, 0.85) * uFlash * 1.4);
        foamLit += beamWarm * cone * beamAtten * uBeamPower * 0.5;
        col = mix(col, foamLit, foam * 0.85);

        // 灯塔光束镜面（暖色光路）
        vec3 Hb = normalize(Ld + V);
        float beamSpec = pow(max(dot(N, Hb), 0.0), 70.0) * cone * beamAtten * uBeamPower;
        col += beamWarm * beamSpec * 1.7 * (1.0 - foam * 0.6);

        // 拖网船甲板灯镜面
        vec3 toS = uShipLightPos - vWorldPos;
        float dS = length(toS);
        vec3 Sd = toS / max(dS, 1e-3);
        vec3 Hs2 = normalize(Sd + V);
        float shipSpec = pow(max(dot(N, Hs2), 0.0), 55.0) / (1.0 + dS * dS * 0.004);
        col += vec3(1.0, 0.66, 0.36) * shipSpec * uShipLightPower * 0.9;

        // 海雾（与场景 FogExp2 一致）
        float fogF = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
        col = mix(col, uFogColor, fogF);

        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const mesh = new THREE.Mesh(buildDiscGeometry(), mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 0;
  return { mesh, uniforms };
}