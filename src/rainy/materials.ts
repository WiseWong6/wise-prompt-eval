import * as THREE from 'three';
import { createAnimeToonMaterial, SharedAnimeUniforms } from '../materials/toonMaterials';
import { RainyTextures } from './textures';
import { BRAND } from './config';

/** 湿润夜雨里的玻璃：菲涅尔冷调 + 斜向高光带 */
export function createGlassMaterial(opacity = 0.1): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTint: { value: new THREE.Color(0x9fd9ea) },
      uOpacity: { value: opacity },
    },
    vertexShader: `
      varying vec3 vN;
      varying vec3 vV;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vN = normalize(mat3(modelMatrix) * normal);
        vV = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uTint;
      uniform float uOpacity;
      varying vec3 vN;
      varying vec3 vV;
      varying vec2 vUv;
      void main() {
        float fres = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 3.0);
        float band = smoothstep(0.88, 1.0, sin((vUv.x * 1.5 + vUv.y * 2.6) * 6.28318) * 0.5 + 0.5);
        // 上缘更亮：模拟玻璃反射到夜空
        float grad = smoothstep(0.15, 1.0, vUv.y);
        vec3 col = mix(uTint, vec3(0.90, 0.97, 1.0), band * 0.45 + grad * 0.25);
        float a = uOpacity + fres * 0.34 + band * 0.09 + grad * 0.08;
        gl_FragColor = vec4(col, clamp(a, 0.0, 0.78));
      }
    `,
  });
}

/** 地面雨水反光：加色软光斑 */
export function makeGlowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.28, 'rgba(255,255,255,0.55)');
  g.addColorStop(0.62, 'rgba(255,255,255,0.14)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** 湿地反射用的竖向拉长光条 */
export function makeStreakTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, 'rgba(255,255,255,0)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.5)');
  g.addColorStop(0.62, 'rgba(255,255,255,0.85)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 256);
  // 横向柔化 + 破碎感
  const img = ctx.getImageData(0, 0, 128, 256);
  for (let y = 0; y < 256; y++) {
    for (let x = 0; x < 128; x++) {
      const i = (y * 128 + x) * 4;
      const dx = Math.abs(x - 64) / 64;
      const fade = Math.pow(1 - Math.min(dx, 1), 2.2);
      const ripple = 0.72 + 0.28 * Math.sin(y * 0.31 + Math.sin(x * 0.12) * 2.0);
      img.data[i + 3] = img.data[i + 3] * fade * ripple;
    }
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function makeRippleRingTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.strokeStyle = 'rgba(255,255,255,0.95)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(64, 64, 46, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(64, 64, 56, 0, Math.PI * 2);
  ctx.stroke();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export interface RainyMats {
  asphalt: THREE.MeshLambertMaterial;
  sidewalk: THREE.MeshLambertMaterial;
  curb: THREE.MeshLambertMaterial;
  plinth: THREE.MeshLambertMaterial;
  whitePaint: THREE.MeshLambertMaterial;
  yellowPaint: THREE.MeshLambertMaterial;
  shopWall: THREE.MeshLambertMaterial;
  roofDeck: THREE.MeshLambertMaterial;
  shopWallWarm: THREE.MeshLambertMaterial;
  bandTeal: THREE.MeshLambertMaterial;
  metalFrame: THREE.MeshLambertMaterial;
  metalPole: THREE.MeshLambertMaterial;
  darkMetal: THREE.MeshLambertMaterial;
  wire: THREE.MeshLambertMaterial;
  interiorFloor: THREE.MeshLambertMaterial;
  interiorWall: THREE.MeshLambertMaterial;
  shelfLight: THREE.MeshLambertMaterial;
  shelfDark: THREE.MeshLambertMaterial;
  fridgeBody: THREE.MeshLambertMaterial;
  counterTop: THREE.MeshLambertMaterial;
  counterWood: THREE.MeshLambertMaterial;
  product: THREE.MeshLambertMaterial;
  paper: THREE.MeshLambertMaterial;
  poster: THREE.MeshLambertMaterial[];
  hangSign: THREE.MeshLambertMaterial[];
  magazine: THREE.MeshLambertMaterial;
  bulletin: THREE.MeshLambertMaterial;
  grate: THREE.MeshLambertMaterial;
  glass: THREE.ShaderMaterial;
  glassDoor: THREE.ShaderMaterial;
  rubber: THREE.MeshLambertMaterial;
  matEntrance: THREE.MeshLambertMaterial;
  nameplate: THREE.MeshLambertMaterial;
  hedge: THREE.MeshLambertMaterial;
  hedgeDeep: THREE.MeshLambertMaterial;
  trunk: THREE.MeshLambertMaterial;
  puddle: THREE.MeshLambertMaterial;
  vending: THREE.MeshLambertMaterial;
  fascia: THREE.MeshLambertMaterial;
  blade: THREE.MeshLambertMaterial;
  windowDecal: THREE.MeshLambertMaterial;
  hotSnack: THREE.MeshLambertMaterial;
  tileBand: THREE.MeshLambertMaterial;
  whiteGlow: THREE.MeshBasicMaterial;
  warmGlow: THREE.MeshBasicMaterial;
  coolGlow: THREE.MeshBasicMaterial;
  signGlow: THREE.MeshBasicMaterial;
}

export function createRainyMaterials(shared: SharedAnimeUniforms, tex: RainyTextures): RainyMats {
  const m = (opts: Parameters<typeof createAnimeToonMaterial>[1]) =>
    createAnimeToonMaterial(shared, opts);

  const glow = (color: number, opacity: number, blending = THREE.AdditiveBlending) =>
    new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity,
      blending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

  const setEmissiveMap = (
    mat: THREE.MeshLambertMaterial,
    map: THREE.Texture,
    intensity: number
  ): THREE.MeshLambertMaterial => {
    mat.emissiveMap = map;
    mat.emissive.set(0xffffff);
    mat.emissiveIntensity = intensity;
    mat.needsUpdate = true;
    return mat;
  };

  const mats: RainyMats = {
    asphalt: m({ color: 0xb9c6d6, map: tex.asphalt, specStrength: 0.55, specCutoff: 0.84, rimStrength: 0.05, coolShadow: 0.42 }),
    sidewalk: m({ color: 0xb6c0cc, map: tex.sidewalk, specStrength: 0.26, specCutoff: 0.9, rimStrength: 0.08, coolShadow: 0.36 }),
    curb: m({ color: 0x9aa3ad, rimStrength: 0.1, coolShadow: 0.3 }),
    plinth: m({ color: 0xd2dae4, map: tex.plinth, coolShadow: 0.28, rimStrength: 0.12, specStrength: 0.18 }),
    whitePaint: m({ color: 0xbfc7ce, coolShadow: 0.25, specStrength: 0.2 }),
    yellowPaint: m({ color: 0xd8ab4a, coolShadow: 0.2 }),
    shopWall: m({ color: 0xece2cd, map: tex.shopWall, rimStrength: 0.12, coolShadow: 0.3 }),
    roofDeck: m({ color: 0x808b9b, coolShadow: 0.36, specStrength: 0.24, rimStrength: 0.12 }),
    shopWallWarm: m({ color: 0xf6ecd8, map: tex.shopWall, rimStrength: 0.12, coolShadow: 0.2 }),
    bandTeal: m({ color: 0x276a67, rimStrength: 0.12, coolShadow: 0.14, specStrength: 0.18 }),
    metalFrame: m({ color: 0x5d6a72, specStrength: 0.3, specCutoff: 0.9, coolShadow: 0.2, rimStrength: 0.16 }),
    metalPole: m({ color: 0x8b959c, specStrength: 0.3, specCutoff: 0.9, coolShadow: 0.24, rimStrength: 0.2 }),
    darkMetal: m({ color: 0x3b444c, specStrength: 0.26, coolShadow: 0.16 }),
    wire: m({ color: 0x1d242b, coolShadow: 0.05 }),
    interiorFloor: m({ color: 0xf3e8cc, map: tex.interiorFloor, specStrength: 0.3, specCutoff: 0.87, interiorLift: 0.66, coolShadow: 0.02, emissive: 0xffd0a0, emissiveIntensity: 0.1 }),
    interiorWall: m({ color: 0xf9e9cc, map: tex.interiorWall, interiorLift: 0.72, coolShadow: 0.02, emissive: 0xffdCA8, emissiveIntensity: 0.14 }),
    shelfLight: m({ color: 0xf6efdc, interiorLift: 0.8, coolShadow: 0.02, emissive: 0xffe3bb, emissiveIntensity: 0.08 }),
    shelfDark: m({ color: 0xd2ccbb, interiorLift: 0.85, coolShadow: 0.03, emissive: 0xffdcb0, emissiveIntensity: 0.1 }),
    fridgeBody: m({ color: 0xfafbf5, interiorLift: 1.0, coolShadow: 0.02, specStrength: 0.3, specCutoff: 0.86, emissive: 0xfff4e0, emissiveIntensity: 0.24 }),
    counterTop: m({ color: 0xece4d0, interiorLift: 0.95, coolShadow: 0.03, specStrength: 0.25, emissive: 0xffd9a8, emissiveIntensity: 0.12 }),
    counterWood: m({ color: 0xcfa87a, interiorLift: 0.8, coolShadow: 0.03, emissive: 0xffcf9a, emissiveIntensity: 0.1 }),
    product: m({ color: 0xffffff, vertexColors: true, interiorLift: 0.85, coolShadow: 0.02 }),
    paper: m({ color: 0xfffaf0, interiorLift: 1.15, coolShadow: 0.01 }),
    poster: tex.posters.map((p) =>
      m({ color: 0xffffff, map: p, emissive: 0xffffff, emissiveIntensity: 0.35, interiorLift: 0.5, coolShadow: 0.02 })
    ),
    hangSign: tex.hangSigns.map((p) =>
      m({ color: 0xffffff, map: p, emissive: 0xffffff, emissiveIntensity: 0.5, interiorLift: 0.6, coolShadow: 0.02 })
    ),
    magazine: m({ color: 0xffffff, map: tex.magazineGrid, interiorLift: 0.62, coolShadow: 0.03 }),
    bulletin: m({ color: 0xffffff, map: tex.bulletin, coolShadow: 0.1 }),
    grate: m({ color: 0xffffff, map: tex.grate, specStrength: 0.28, coolShadow: 0.2 }),
    glass: createGlassMaterial(0.075),
    glassDoor: createGlassMaterial(0.06),
    rubber: m({ color: 0x2b3238, specStrength: 0.16, coolShadow: 0.1 }),
    matEntrance: m({ color: 0xffffff, map: tex.entranceMat, coolShadow: 0.05, interiorLift: 0.4 }),
    nameplate: m({ color: 0xffffff, map: tex.nameplate, specStrength: 0.45, specCutoff: 0.86, rimStrength: 0.3 }),
    hedge: m({ color: 0x3d6b52, rimStrength: 0.14, coolShadow: 0.24 }),
    hedgeDeep: m({ color: 0x2b5040, rimStrength: 0.1, coolShadow: 0.22 }),
    trunk: m({ color: 0x5c4c3e, rimStrength: 0.1, coolShadow: 0.15 }),
    puddle: m({ color: 0x2b3f57, specStrength: 0.6, specCutoff: 0.82, coolShadow: 0.08, rimStrength: 0.24, transparent: true, opacity: 0.82 }),
    vending: m({ color: 0xf2f4f2, map: tex.vendingFront, emissive: 0xffffff, emissiveIntensity: 0.34, rimStrength: 0.2, specStrength: 0.35, specCutoff: 0.86 }),
    fascia: m({ color: 0xdfeee8, map: tex.signFascia, emissive: 0xffffff, emissiveIntensity: 0.5 }),
    blade: m({ color: 0xe2f0ea, map: tex.signBlade, emissive: 0xffffff, emissiveIntensity: 0.55 }),
    windowDecal: m({ color: 0xffffff, map: tex.windowDecal, emissive: 0xffffff, emissiveIntensity: 0.35, transparent: true, opacity: 0.96 }),
    hotSnack: m({ color: 0xffffff, map: tex.hotSnack, emissive: 0xffffff, emissiveIntensity: 0.4, interiorLift: 0.3 }),
    tileBand: m({ color: 0xffffff, map: tex.tileBand, interiorLift: 0.35 }),
    whiteGlow: glow(0xffffff, 0.5),
    warmGlow: glow(0xffcf9a, 0.5),
    coolGlow: glow(0x9fc6ff, 0.45),
    signGlow: glow(0xbdf7e8, 0.4),
  };

  // 灯箱的自发光跟随贴图，而不是整片泛白
  setEmissiveMap(mats.fascia, tex.signFascia, 0.85);
  setEmissiveMap(mats.blade, tex.signBlade, 0.9);
  setEmissiveMap(mats.vending, tex.vendingFront, 0.55);
  mats.poster.forEach((p, i) => setEmissiveMap(p, tex.posters[i], 0.22));
  mats.hangSign.forEach((p, i) => setEmissiveMap(p, tex.hangSigns[i], 0.45));
  setEmissiveMap(mats.windowDecal, tex.windowDecal, 0.3);
  setEmissiveMap(mats.hotSnack, tex.hotSnack, 0.35);

  return mats;
}

export const GLOW_TEX = makeGlowTexture();
export const STREAK_TEX = makeStreakTexture();
export const RIPPLE_TEX = makeRippleRingTexture();
export const BRAND_COLORS = BRAND;
