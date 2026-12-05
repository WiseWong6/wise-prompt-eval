import * as THREE from 'three';
import { createAnimeToonMaterial, SharedAnimeUniforms } from '../materials/toonMaterials';
import { MarketTextures } from './textures';
import { PALETTE } from './config';

export interface MarketMaterials {
  matte: THREE.MeshLambertMaterial;
  glossy: THREE.MeshLambertMaterial;
  cloth: THREE.MeshLambertMaterial;
  asphalt: THREE.MeshLambertMaterial;
  sidewalk: THREE.MeshLambertMaterial;
  plinth: THREE.MeshLambertMaterial;
  paintedWood: THREE.MeshLambertMaterial;
  metal: THREE.MeshLambertMaterial;
  window: THREE.MeshBasicMaterial;
  sign: THREE.MeshBasicMaterial;
  neon: THREE.MeshBasicMaterial;
  vending: THREE.MeshBasicMaterial;
  nameplate: THREE.MeshBasicMaterial;
  glow?: THREE.Material;
  shadow: THREE.MeshBasicMaterial;
  ember: THREE.MeshBasicMaterial;
  playerGlow: THREE.MeshBasicMaterial;
  player: THREE.MeshLambertMaterial;
}

export function createMarketMaterials(
  shared: SharedAnimeUniforms,
  tex: MarketTextures
): MarketMaterials {
  const toon = (opts: Parameters<typeof createAnimeToonMaterial>[1]) =>
    createAnimeToonMaterial(shared, opts);

  const matte = toon({
    color: 0xffffff,
    vertexColors: true,
    rimStrength: 0.18,
    coolShadow: 0.3,
    specStrength: 0.02,
    interiorLift: 0.16
  });

  const glossy = toon({
    color: 0xffffff,
    vertexColors: true,
    rimStrength: 0.16,
    coolShadow: 0.22,
    specStrength: 0.58,
    specCutoff: 0.86
  });

  const cloth = toon({
    color: 0xffffff,
    vertexColors: true,
    side: THREE.DoubleSide,
    rimStrength: 0.09,
    coolShadow: 0.18,
    specStrength: 0.02
  });

  const asphalt = toon({
    color: 0xc1c3c8,
    map: tex.asphalt,
    specStrength: 0.34,
    specCutoff: 0.895,
    rimStrength: 0.06,
    coolShadow: 0.33,
    interiorLift: 0.05
  });

  const sidewalk = toon({
    color: 0xc9bdaa,
    map: tex.sidewalk,
    specStrength: 0.16,
    specCutoff: 0.92,
    rimStrength: 0.1,
    coolShadow: 0.28,
    interiorLift: 0.06
  });

  const plinth = new THREE.MeshLambertMaterial({
    color: 0xc9b49a,
    map: tex.plinth,
    emissive: 0x3a2a1e,
    emissiveIntensity: 0.62
  });

  const paintedWood = toon({
    color: 0xd8b889,
    map: tex.wood,
    specStrength: 0.24,
    specCutoff: 0.9,
    rimStrength: 0.14,
    coolShadow: 0.24
  });

  const metal = toon({
    color: 0xffffff,
    vertexColors: true,
    rimStrength: 0.2,
    coolShadow: 0.22,
    specStrength: 0.62,
    specCutoff: 0.85
  });

  const window = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    map: tex.windowWarm,
    vertexColors: true,
    toneMapped: false
  });

  const sign = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    map: tex.signAtlas,
    vertexColors: true,
    toneMapped: false
  });

  const neon = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    map: tex.neonAtlas,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false
  });

  const vending = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    map: tex.vending,
    toneMapped: false
  });

  const nameplate = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    map: tex.nameplate,
    toneMapped: false
  });

  const shadow = new THREE.MeshBasicMaterial({
    color: 0x000000,
    map: tex.shadow,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
    toneMapped: false
  });

  const ember = new THREE.MeshBasicMaterial({
    color: 0xff8a3a,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false
  });

  const playerGlow = new THREE.MeshBasicMaterial({
    color: 0xffc978,
    transparent: true,
    opacity: 0.3,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    map: tex.glow,
    toneMapped: false
  });

  const player = toon({
    color: 0xffffff,
    vertexColors: true,
    rimStrength: 0.22,
    coolShadow: 0.2,
    specStrength: 0.06
  });

  return {
    matte,
    glossy,
    cloth,
    asphalt,
    sidewalk,
    plinth,
    paintedWood,
    metal,
    window,
    sign,
    neon,
    vending,
    nameplate,
    shadow,
    ember,
    playerGlow,
    player
  };
}

export const SIGN_TINT = new THREE.Color(PALETTE.cream);
