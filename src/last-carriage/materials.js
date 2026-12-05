/* 最后一节车厢 · 共享材质库 */
import * as THREE from 'three';
import {
  woodTexture,
  plasterTexture,
  stoneTexture,
  slateTexture,
  barkTexture,
  groundTexture,
  pumpkinTexture,
  windowGlowTexture,
  smokeTexture,
  mistTexture,
} from './textures.js';
import { leafTexture } from './utils.js';
import { PALETTE } from './config.js';

const p = (key, fallback) => PALETTE[key] || fallback;

const plasterMaps = plasterTexture('#c2b196');
const stoneMaps = stoneTexture('warm');
const coldStoneMaps = stoneTexture('cold');
const slateMap = slateTexture();
const woodMaps = woodTexture(true);
const warmWoodMaps = woodTexture(false);
const barkMaps = barkTexture();
const pumpkinMaps = pumpkinTexture();
const groundMap = groundTexture();
const smokeTex = smokeTexture();
const mistTex = mistTexture();
const leafTex = leafTexture();

export const MAT = {
  wood: new THREE.MeshStandardMaterial({
    map: woodMaps,
    color: 0x5a3d2b,
    roughness: 0.58,
    metalness: 0.05,
    envMapIntensity: 0.35,
  }),
  woodWarm: new THREE.MeshStandardMaterial({
    map: warmWoodMaps,
    color: 0x6a5039,
    roughness: 0.82,
    envMapIntensity: 0.12,
  }),
  plaster: new THREE.MeshStandardMaterial({
    map: plasterMaps.map,
    bumpMap: plasterMaps.bump,
    bumpScale: 0.02,
    color: 0xc9b79a,
    roughness: 0.84,
    envMapIntensity: 0.28,
  }),
  plasterCool: new THREE.MeshStandardMaterial({
    map: plasterMaps.map,
    bumpMap: plasterMaps.bump,
    bumpScale: 0.02,
    color: 0x9e9d9c,
    roughness: 0.86,
    envMapIntensity: 0.28,
  }),
  plasterRose: new THREE.MeshStandardMaterial({
    map: plasterMaps.map,
    bumpMap: plasterMaps.bump,
    bumpScale: 0.02,
    color: 0xb59a8c,
    roughness: 0.86,
    envMapIntensity: 0.28,
  }),
  plasterOchre: new THREE.MeshStandardMaterial({
    map: plasterMaps.map,
    bumpMap: plasterMaps.bump,
    bumpScale: 0.02,
    color: 0xc2a477,
    roughness: 0.86,
    envMapIntensity: 0.28,
  }),
  stone: new THREE.MeshStandardMaterial({
    map: stoneMaps.map,
    bumpMap: stoneMaps.bump,
    bumpScale: 0.05,
    color: 0xb8ad9c,
    roughness: 0.78,
    metalness: 0.02,
    envMapIntensity: 0.42,
  }),
  stoneCold: new THREE.MeshStandardMaterial({
    map: coldStoneMaps.map,
    bumpMap: coldStoneMaps.bump,
    bumpScale: 0.05,
    color: 0x8a857c,
    roughness: 0.86,
    envMapIntensity: 0.22,
  }),
  slate: new THREE.MeshStandardMaterial({
    map: slateMap,
    color: 0x7b8292,
    roughness: 0.82,
    metalness: 0.02,
    envMapIntensity: 0.08,
  }),
  slateDark: new THREE.MeshStandardMaterial({
    map: slateMap,
    color: 0x5d5f6c,
    roughness: 0.86,
    metalness: 0.02,
    envMapIntensity: 0.06,
  }),
  copper: new THREE.MeshStandardMaterial({
    color: 0x6b4229,
    roughness: 0.66,
    metalness: 0.7,
    envMapIntensity: 0.55,
  }),
  copperPatina: new THREE.MeshStandardMaterial({
    color: 0x4d6b58,
    roughness: 0.62,
    metalness: 0.55,
    envMapIntensity: 0.8,
  }),
  iron: new THREE.MeshStandardMaterial({
    color: 0x23262b,
    roughness: 0.5,
    metalness: 0.72,
    envMapIntensity: 0.9,
  }),
  ironRough: new THREE.MeshStandardMaterial({
    color: 0x2a2c2f,
    roughness: 0.74,
    metalness: 0.55,
    envMapIntensity: 0.55,
  }),
  brass: new THREE.MeshStandardMaterial({
    color: p('brass', 0xb08a52),
    roughness: 0.3,
    metalness: 1,
    envMapIntensity: 1.6,
  }),
  brassAged: new THREE.MeshStandardMaterial({
    color: 0x8a6b3c,
    roughness: 0.52,
    metalness: 0.9,
    envMapIntensity: 1.15,
  }),
  gold: new THREE.MeshStandardMaterial({
    color: 0xc9a15c,
    roughness: 0.35,
    metalness: 0.95,
    envMapIntensity: 1.5,
  }),
  oxblood: new THREE.MeshStandardMaterial({
    color: 0x742525,
    roughness: 0.5,
    metalness: 0.2,
    envMapIntensity: 0.6,
  }),
  oxbloodDeep: new THREE.MeshStandardMaterial({
    color: 0x4d181c,
    roughness: 0.48,
    metalness: 0.24,
    envMapIntensity: 0.85,
  }),
  plumLacquer: new THREE.MeshStandardMaterial({
    color: 0x321624,
    roughness: 0.38,
    metalness: 0.26,
    envMapIntensity: 1.0,
  }),
  blackPaint: new THREE.MeshStandardMaterial({
    color: 0x191b1f,
    roughness: 0.5,
    metalness: 0.3,
    envMapIntensity: 0.7,
  }),
  soot: new THREE.MeshStandardMaterial({
    color: 0x121315,
    roughness: 0.85,
    metalness: 0.4,
    envMapIntensity: 0.4,
  }),
  bark: new THREE.MeshStandardMaterial({
    map: barkMaps.map,
    bumpMap: barkMaps.bump,
    bumpScale: 0.04,
    color: 0x8c7b66,
    roughness: 0.92,
    envMapIntensity: 0.22,
  }),
  ground: new THREE.MeshStandardMaterial({
    map: groundMap,
    color: 0xb9ad98,
    roughness: 0.94,
    envMapIntensity: 0.22,
  }),
  soil: new THREE.MeshStandardMaterial({
    color: 0x2f241b,
    roughness: 0.95,
    envMapIntensity: 0.15,
  }),
  rock: new THREE.MeshStandardMaterial({
    map: coldStoneMaps.map,
    bumpMap: coldStoneMaps.bump,
    bumpScale: 0.08,
    color: 0x6d6a63,
    roughness: 0.88,
    envMapIntensity: 0.3,
  }),
  moss: new THREE.MeshStandardMaterial({
    color: 0x4a5436,
    roughness: 0.95,
    envMapIntensity: 0.2,
  }),
  mossDark: new THREE.MeshStandardMaterial({
    color: 0x333a28,
    roughness: 0.97,
    envMapIntensity: 0.16,
  }),
  pumpkin: new THREE.MeshStandardMaterial({
    map: pumpkinMaps.map,
    bumpMap: pumpkinMaps.bump,
    bumpScale: 0.035,
    color: 0xd88b4d,
    roughness: 0.58,
    metalness: 0.0,
    envMapIntensity: 0.5,
  }),
  pumpkinDark: new THREE.MeshStandardMaterial({
    map: pumpkinMaps.map,
    color: 0x9a5a2a,
    roughness: 0.68,
    envMapIntensity: 0.35,
  }),
  pumpkinFlesh: new THREE.MeshStandardMaterial({
    color: 0x8a4a22,
    roughness: 0.9,
    emissive: 0x2a0c02,
    emissiveIntensity: 0.35,
    metalness: 0,
    envMapIntensity: 0.18,
    side: THREE.DoubleSide,
  }),
  pumpkinChar: new THREE.MeshStandardMaterial({
    color: 0x2a0f04,
    roughness: 1,
    emissive: 0x220a02,
    emissiveIntensity: 0.5,
    side: THREE.DoubleSide,
  }),
  stem: new THREE.MeshStandardMaterial({
    color: 0x8a6a3c,
    roughness: 0.9,
    envMapIntensity: 0.2,
  }),
  wax: new THREE.MeshStandardMaterial({
    color: 0xe8d9b5,
    roughness: 0.55,
    envMapIntensity: 0.4,
  }),
  glassDark: new THREE.MeshStandardMaterial({
    color: 0x121c26,
    roughness: 0.12,
    metalness: 0.55,
    envMapIntensity: 1.3,
  }),
  glassPale: new THREE.MeshStandardMaterial({
    color: 0x9db6bf,
    roughness: 0.08,
    metalness: 0.5,
    transparent: true,
    opacity: 0.35,
    envMapIntensity: 1.6,
    depthWrite: false,
  }),
  water: new THREE.MeshPhysicalMaterial({
    color: 0x1b3440,
    roughness: 0.04,
    metalness: 0.55,
    clearcoat: 0.9,
    clearcoatRoughness: 0.06,
    envMapIntensity: 2.0,
    emissive: 0x02080c,
    emissiveIntensity: 0.4,
  }),
  wetStone: new THREE.MeshStandardMaterial({
    map: stoneMaps.map,
    bumpMap: stoneMaps.bump,
    bumpScale: 0.04,
    color: 0x77726a,
    roughness: 0.52,
    metalness: 0.08,
    envMapIntensity: 0.4,
  }),
  cobble: new THREE.MeshStandardMaterial({
    map: stoneMaps.map,
    color: 0x8d8478,
    roughness: 0.34,
    metalness: 0.1,
    envMapIntensity: 0.9,
    vertexColors: false,
  }),
  ironFence: new THREE.MeshStandardMaterial({
    color: 0x1d2024,
    roughness: 0.55,
    metalness: 0.8,
    envMapIntensity: 0.8,
  }),
  waxedCanvas: new THREE.MeshStandardMaterial({
    color: 0x7c5a3c,
    roughness: 0.86,
    envMapIntensity: 0.2,
  }),
  darkCloth: new THREE.MeshStandardMaterial({
    color: 0x1a1620,
    roughness: 0.92,
    envMapIntensity: 0.16,
  }),
  skinPale: new THREE.MeshStandardMaterial({
    color: 0xd9c0a4,
    roughness: 0.7,
    envMapIntensity: 0.35,
  }),
  leaf: new THREE.MeshStandardMaterial({
    map: leafTex,
    color: 0xffffff,
    roughness: 0.78,
    metalness: 0,
    vertexColors: true,
    side: THREE.DoubleSide,
    envMapIntensity: 0.35,
    alphaTest: 0.4,
  }),
  spiderSilk: new THREE.LineBasicMaterial({
    color: 0xc8d2d2,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
  }),
};

// 屏幕上的暖光片
export const FY = {
  warmGlow: new THREE.MeshBasicMaterial({
    color: 0xffb45f,
    transparent: true,
    opacity: 0.95,
    toneMapped: false,
  }),
  lampGlow: new THREE.MeshBasicMaterial({
    color: 0xffcf8a,
    transparent: true,
    opacity: 0.9,
    toneMapped: false,
  }),
  paleGlow: new THREE.MeshBasicMaterial({
    color: 0xbcd6dc,
    transparent: true,
    opacity: 0.75,
    toneMapped: false,
  }),
  windowWarm: new THREE.MeshBasicMaterial({
    map: windowGlowTexture('warm'),
    color: 0xffffff,
    toneMapped: false,
  }),
  windowPale: new THREE.MeshBasicMaterial({
    map: windowGlowTexture('pale'),
    color: 0xffffff,
    toneMapped: false,
  }),
  smoke: new THREE.SpriteMaterial({
    map: smokeTex,
    color: 0xa9adb8,
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
    blending: THREE.NormalBlending,
  }),
  smokeDark: new THREE.SpriteMaterial({
    map: smokeTex,
    color: 0x4a4b52,
    transparent: true,
    opacity: 0.2,
    depthWrite: false,
  }),
  mist: new THREE.MeshBasicMaterial({
    map: mistTex,
    color: 0x8fa6bd,
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  }),
  flame: new THREE.SpriteMaterial({
    map: smokeTex,
    color: 0xffc066,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  }),
  ember: new THREE.SpriteMaterial({
    map: smokeTex,
    color: 0xff7a2a,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  }),
  ghost: new THREE.MeshBasicMaterial({
    color: 0xd6e8e8,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
    side: THREE.DoubleSide,
  }),
};

export function cloneMaterial(base, overrides = {}) {
  const m = base.clone();
  Object.assign(m, overrides);
  return m;
}
