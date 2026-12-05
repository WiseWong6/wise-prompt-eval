// 风暴天空穹顶： twilight 渐变 + 双层快速移动的 FBM 云 + 闪电云内透光
// skyColor() 同时供水面菲涅尔反射复用，保证反射与天空一致。
import * as THREE from 'three';
import { NOISE_GLSL } from './utils.js';

// 共享大气 uniforms（main.js 创建，天空/海面/天气共用）
export function createAtmosphere() {
  return {
    uTime: { value: 0 },
    uStorm: { value: 0.78 },
    uFlash: { value: 0 },
    uFlashDir: { value: new THREE.Vector3(0.5, 0.4, 0.3).normalize() },
    uSunDir: { value: new THREE.Vector3(Math.sin(255 * Math.PI / 180), 0.055, Math.cos(255 * Math.PI / 180)).normalize() },
    uWindDir: { value: new THREE.Vector2(0.927, 0.375) },
    uFogColor: { value: new THREE.Color('#4d5761') },
    uFogDensity: { value: 0.00135 },
    uZenith: { value: new THREE.Color('#121820') },
    uHorizon: { value: new THREE.Color('#556069') },
    uCloudDark: { value: new THREE.Color('#0a0e13') },
    uCloudLight: { value: new THREE.Color('#3d4752') },
  };
}

export const SKY_GLSL = /* glsl */`
uniform float uTime;
uniform float uStorm;
uniform float uFlash;
uniform vec3 uFlashDir;
uniform vec3 uSunDir;
uniform vec2 uWindDir;
uniform vec3 uFogColor;
uniform vec3 uZenith;
uniform vec3 uHorizon;
uniform vec3 uCloudDark;
uniform vec3 uCloudLight;

vec3 skyColor(vec3 dir, bool cheap){
  float h = clamp(dir.y, -1.0, 1.0);
  // 基础暮光渐变：天顶深蓝灰 → 地平线灰
  float t = pow(clamp(h, 0.0, 1.0), 0.58);
  vec3 col = mix(uHorizon, uZenith, t);
  // 落日余晖：太阳方位一侧的地平线略亮（克制的暖灰，不做橙色滤镜）
  float sunAz = max(dot(normalize(vec3(dir.x, 0.0, dir.z) + 1e-5), normalize(vec3(uSunDir.x, 0.0, uSunDir.z))), 0.0);
  float horizonBand = exp(-abs(h) * 7.0);
  col += vec3(0.16, 0.13, 0.09) * pow(sunAz, 3.0) * horizonBand * 0.55;
  col += vec3(0.05, 0.055, 0.06) * horizonBand * 0.4;

  if (h > 0.015){
    // 平面投影的云层坐标
    vec2 uv = dir.xz / (h + 0.14);
    vec2 w = uWindDir;
    float spd = 0.014 + 0.030 * uStorm;
    vec2 uv1 = uv * 0.85 + w * uTime * spd;
    vec2 uv2 = uv * 2.2 + w * uTime * spd * 2.1 + vec2(31.7, 12.2);
    float f1, f2;
    if (cheap){
      f1 = fbm3o(uv1);
      f2 = fbm3o(uv2);
    } else {
      vec2 q = vec2(fbm3o(uv1 + vec2(0.0, uTime * 0.008)), fbm3o(uv1 + vec2(5.2, 1.3)));
      f1 = fbm(uv1 + q * 0.9);
      f2 = fbm3o(uv2);
    }
    float f = f1 * 0.68 + f2 * 0.32;
    // 大尺度云团：低压风暴云的块状结构
    float mass = fbm3o(uv * 0.30 + w * uTime * spd * 0.6);
    float cover = smoothstep(0.40, 0.64, f + uStorm * 0.20 + mass * 0.18 - 0.09);
    // 云体：底部深暗，向地平线方向略亮
    float horizonFade = smoothstep(0.015, 0.16, h);
    vec3 cloudCol = mix(uCloudDark, uCloudLight, pow(1.0 - h, 2.2) * 0.55);
    cloudCol *= 0.8 + 0.4 * mass;
    // 云缘银边（朝向落日一侧）
    float edge = clamp((f1 - fbm3o(uv1 + uSunDir.xz * 0.06)) * 3.5, 0.0, 1.0);
    cloudCol += vec3(0.10, 0.095, 0.08) * edge * pow(sunAz, 2.0) * horizonBand;
    col = mix(col, cloudCol, cover * horizonFade * 0.96);
    // 闪电：云内透光，集中在闪电方位
    float fl = pow(max(dot(dir, uFlashDir), 0.0), 5.0);
    col += vec3(0.72, 0.78, 1.0) * uFlash * (0.10 + fl * 1.9) * (0.30 + 0.70 * cover) * horizonFade;
    col += vec3(0.55, 0.62, 0.85) * uFlash * fl * 0.35;
  }
  // 地平线以下融入海雾
  col = mix(col, uFogColor, smoothstep(0.015, -0.06, h));
  return col;
}
`;

export function createSky(atmo) {
  const geo = new THREE.SphereGeometry(5200, 40, 24);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: { ...atmo },
    vertexShader: /* glsl */`
      varying vec3 vDir;
      void main(){
        vDir = position;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */`
      ${NOISE_GLSL}
      ${SKY_GLSL}
      varying vec3 vDir;
      void main(){
        vec3 dir = normalize(vDir);
        vec3 col = skyColor(dir, false);
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = -10;
  mesh.frustumCulled = false;
  return mesh;
}