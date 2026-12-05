import * as THREE from 'three';
import { createToonMaterial, SharedUniforms, ToonOptions } from './toon';
import { cloneTexture, TextureLibrary } from './textures';

export interface Materials {
  groundMoss: THREE.MeshLambertMaterial;
  gravel: THREE.MeshLambertMaterial;
  stoneA: THREE.MeshLambertMaterial;
  stoneB: THREE.MeshLambertMaterial;
  stoneC: THREE.MeshLambertMaterial;
  stoneD: THREE.MeshLambertMaterial;
  stoneMossy: THREE.MeshLambertMaterial;
  stonePath: THREE.MeshLambertMaterial;
  paving: THREE.MeshLambertMaterial;
  plaster: THREE.MeshLambertMaterial;
  plasterWarm: THREE.MeshLambertMaterial;
  wood: THREE.MeshLambertMaterial;
  woodWarm: THREE.MeshLambertMaterial;
  woodDark: THREE.MeshLambertMaterial;
  woodPale: THREE.MeshLambertMaterial;
  bark: THREE.MeshLambertMaterial;
  barkDark: THREE.MeshLambertMaterial;
  roof: THREE.MeshLambertMaterial;
  roofDark: THREE.MeshLambertMaterial;
  roofRidge: THREE.MeshLambertMaterial;
  red: THREE.MeshLambertMaterial;
  redDark: THREE.MeshLambertMaterial;
  redBright: THREE.MeshLambertMaterial;
  cream: THREE.MeshLambertMaterial;
  gold: THREE.MeshLambertMaterial;
  goldPale: THREE.MeshLambertMaterial;
  blackMetal: THREE.MeshLambertMaterial;
  innerDark: THREE.MeshLambertMaterial;
  innerWarm: THREE.MeshLambertMaterial;
  floorWood: THREE.MeshLambertMaterial;
  shoji: THREE.MeshLambertMaterial;
  shojiLit: THREE.MeshLambertMaterial;
  paper: THREE.MeshLambertMaterial;
  rope: THREE.MeshLambertMaterial;
  straw: THREE.MeshLambertMaterial;
  strawDark: THREE.MeshLambertMaterial;
  lanternPaper: THREE.MeshLambertMaterial;
  lanternPaperClone: () => THREE.MeshLambertMaterial;
  stoneLantern: THREE.MeshLambertMaterial;
  leafLight: THREE.MeshLambertMaterial;
  leafMid: THREE.MeshLambertMaterial;
  leafDeep: THREE.MeshLambertMaterial;
  leafYellow: THREE.MeshLambertMaterial;
  pine: THREE.MeshLambertMaterial;
  pineDeep: THREE.MeshLambertMaterial;
  cherryLight: THREE.MeshLambertMaterial;
  cherryMid: THREE.MeshLambertMaterial;
  cherryDeep: THREE.MeshLambertMaterial;
  mapleLight: THREE.MeshLambertMaterial;
  mapleMid: THREE.MeshLambertMaterial;
  mapleDeep: THREE.MeshLambertMaterial;
  bush: THREE.MeshLambertMaterial;
  bushLight: THREE.MeshLambertMaterial;
  flowerWhite: THREE.MeshLambertMaterial;
  flowerPink: THREE.MeshLambertMaterial;
  flowerYellow: THREE.MeshLambertMaterial;
  moss: THREE.MeshLambertMaterial;
  mossLight: THREE.MeshLambertMaterial;
  bamboo: THREE.MeshLambertMaterial;
  bambooDark: THREE.MeshLambertMaterial;
  bambooLeaf: THREE.MeshLambertMaterial;
  ema: THREE.MeshLambertMaterial[];
  notice: THREE.MeshLambertMaterial;
  plaque: THREE.MeshLambertMaterial;
  offering: THREE.MeshLambertMaterial;
  toriiPlaque: THREE.MeshLambertMaterial;
  petal: THREE.MeshBasicMaterial;
  leafLitter: THREE.MeshBasicMaterial;
  mapleLitter: THREE.MeshBasicMaterial;
  leafCard: THREE.MeshLambertMaterial;
  blossomCard: THREE.MeshLambertMaterial;
  glow: THREE.SpriteMaterial;
  blobShadow: THREE.MeshBasicMaterial;
}

export function createMaterials(shared: SharedUniforms, tex: TextureLibrary): Materials {
  const m = (opts: ToonOptions) => createToonMaterial(shared, opts);

  const mapWith = (t: THREE.Texture, rx: number, ry: number) => cloneTexture(t, rx, ry);

  const lanternPaper = m({
    color: 0xffffff,
    map: mapWith(tex.lantern, 1, 1),
    emissive: 0x93472e,
    emissiveIntensity: 0.86,
    rimStrength: 0.18,
  });

  return {
    groundMoss: m({
      color: 0xe6f0d9,
      map: mapWith(tex.moss, 2.1, 2.1),
      backlit: 0.08,
      rimStrength: 0.08,
      coolShadow: 0.16,
    }),
    gravel: m({
      color: 0xf7eddd,
      map: mapWith(tex.gravel, 1.4, 1.4),
      rimStrength: 0.08,
      coolShadow: 0.16,
    }),
    stoneA: m({ color: 0xfff9ed, map: mapWith(tex.stone, 1, 1), specStrength: 0.1, rimStrength: 0.12 }),
    stoneB: m({ color: 0xece5d6, map: mapWith(tex.stone, 1.2, 1.2), specStrength: 0.1, rimStrength: 0.12 }),
    stoneC: m({ color: 0xe1dfd2, map: mapWith(tex.stone, 0.8, 0.8), specStrength: 0.08, rimStrength: 0.1 }),
    stoneD: m({ color: 0xcfd2c7, map: mapWith(tex.stone, 1.6, 1.6), specStrength: 0.08, rimStrength: 0.1 }),
    stoneMossy: m({
      color: 0xc8d0b4,
      map: mapWith(tex.stone, 1.1, 1.1),
      backlit: 0.06,
      rimStrength: 0.1,
    }),
    paving: m({ color: 0xfffbf1, map: mapWith(tex.paving, 1, 1), specStrength: 0.06, rimStrength: 0.1 }),
    stonePath: m({ color: 0xc6c5b8, map: mapWith(tex.stone, 1.2, 1.2), specStrength: 0.06, rimStrength: 0.1, coolShadow: 0.22 }),
    plaster: m({ color: 0xfffaf0, map: mapWith(tex.plaster, 1, 1), rimStrength: 0.12, coolShadow: 0.2 }),
    plasterWarm: m({ color: 0xf7ead2, map: mapWith(tex.plaster, 1, 1), rimStrength: 0.12 }),
    wood: m({ color: 0xfff3e2, map: mapWith(tex.wood, 1, 1), rimStrength: 0.14 }),
    woodWarm: m({ color: 0xf2d7b4, map: mapWith(tex.wood, 1.5, 1.5), rimStrength: 0.16 }),
    woodDark: m({ color: 0xffffff, map: mapWith(tex.woodDark, 1, 1), rimStrength: 0.14 }),
    woodPale: m({ color: 0xfff9ea, map: mapWith(tex.woodPale, 1, 1), rimStrength: 0.12 }),
    bark: m({ color: 0xfff7e8, map: mapWith(tex.bark, 1.4, 1.4), rimStrength: 0.15 }),
    barkDark: m({ color: 0xb9a68d, map: mapWith(tex.bark, 1, 1), rimStrength: 0.12 }),
    roof: m({
      color: 0xaeb9c4,
      map: mapWith(tex.roof, 2.4, 2.2),
      specStrength: 0.24,
      specCutoff: 0.88,
      rimStrength: 0.24,
      coolShadow: 0.3,
    }),
    roofDark: m({
      color: 0x93a2b0,
      map: mapWith(tex.roof, 1.6, 1.6),
      specStrength: 0.2,
      specCutoff: 0.9,
      rimStrength: 0.18,
    }),
    roofRidge: m({ color: 0x2c3139, specStrength: 0.2, specCutoff: 0.9, rimStrength: 0.16 }),
    red: m({ color: 0xc64b42, specStrength: 0.09, rimStrength: 0.22, coolShadow: 0.28 }),
    redDark: m({ color: 0x9e3835, specStrength: 0.08, rimStrength: 0.2 }),
    redBright: m({ color: 0xd85b4d, specStrength: 0.1, rimStrength: 0.24 }),
    cream: m({ color: 0xf3e8d0, rimStrength: 0.12 }),
    gold: m({ color: 0xd4a752, specStrength: 0.35, specCutoff: 0.86, rimStrength: 0.24 }),
    goldPale: m({ color: 0xe7c376, specStrength: 0.3, specCutoff: 0.87, rimStrength: 0.22 }),
    blackMetal: m({ color: 0x2c2c30, specStrength: 0.2, specCutoff: 0.9, rimStrength: 0.12 }),
    innerDark: m({ color: 0x2e241f, interiorLift: 0.18, rimStrength: 0.08 }),
    innerWarm: m({ color: 0x6c4430, emissive: 0x2d160b, emissiveIntensity: 0.4, interiorLift: 0.25 }),
    floorWood: m({ color: 0xddbd91, map: mapWith(tex.wood, 2.2, 2.2), rimStrength: 0.12 }),
    shoji: m({ color: 0xfff8e7, map: mapWith(tex.shoji, 1, 1), side: THREE.DoubleSide, interiorLift: 0.3, rimStrength: 0.1 }),
    shojiLit: m({
      color: 0xfff4d4,
      map: mapWith(tex.shoji, 1, 1),
      emissive: 0x5b3b16,
      emissiveIntensity: 0.42,
      side: THREE.DoubleSide,
      interiorLift: 0.35,
    }),
    paper: m({ color: 0xfff7e6, map: mapWith(tex.paper, 1, 1), side: THREE.DoubleSide, interiorLift: 0.28 }),
    rope: m({ color: 0xb9a06e, rimStrength: 0.2, specStrength: 0.08 }),
    straw: m({ color: 0xd5af6c, rimStrength: 0.22, specStrength: 0.08 }),
    strawDark: m({ color: 0x9c7d4d, rimStrength: 0.18 }),
    lanternPaper,
    lanternPaperClone: () =>
      m({
        color: 0xffffff,
        map: mapWith(tex.lantern, 1, 1),
        emissive: 0x743223,
        emissiveIntensity: 0.58,
        rimStrength: 0.18,
      }),
    stoneLantern: m({ color: 0xd8d5c4, map: mapWith(tex.stone, 0.9, 0.9), specStrength: 0.1, rimStrength: 0.12 }),
    leafLight: m({
      color: 0x9eba6d,
      backlit: 0.42,
      backlitColor: 0xd8ed9c,
      rimStrength: 0.24,
      coolShadow: 0.34,
      flatShading: false,
    }),
    leafMid: m({
      color: 0x6f955e,
      backlit: 0.3,
      backlitColor: 0xb0d183,
      rimStrength: 0.2,
      coolShadow: 0.38,
      flatShading: false,
    }),
    leafDeep: m({
      color: 0x456e50,
      backlit: 0.2,
      backlitColor: 0x8dbd77,
      rimStrength: 0.16,
      coolShadow: 0.42,
      flatShading: false,
    }),
    leafYellow: m({
      color: 0xb9a85d,
      backlit: 0.36,
      backlitColor: 0xe6d584,
      rimStrength: 0.2,
      coolShadow: 0.3,
      flatShading: false,
    }),
    pine: m({
      color: 0x3f6a52,
      backlit: 0.2,
      backlitColor: 0x7ca784,
      rimStrength: 0.16,
      coolShadow: 0.42,
      flatShading: false,
    }),
    pineDeep: m({
      color: 0x2e5546,
      backlit: 0.16,
      backlitColor: 0x6e9f80,
      rimStrength: 0.14,
      coolShadow: 0.44,
      flatShading: false,
    }),
    cherryLight: m({
      color: 0xf3c3ce,
      backlit: 0.55,
      backlitColor: 0xffe1e8,
      rimStrength: 0.26,
      coolShadow: 0.18,
      flatShading: false,
    }),
    cherryMid: m({
      color: 0xe8aabb,
      backlit: 0.46,
      backlitColor: 0xffcdd9,
      rimStrength: 0.24,
      coolShadow: 0.2,
      flatShading: false,
    }),
    cherryDeep: m({
      color: 0xcf8da3,
      backlit: 0.34,
      backlitColor: 0xf0b6c8,
      rimStrength: 0.2,
      coolShadow: 0.24,
      flatShading: false,
    }),
    mapleLight: m({
      color: 0xd99a5e,
      backlit: 0.42,
      backlitColor: 0xffd28f,
      rimStrength: 0.24,
      coolShadow: 0.24,
      flatShading: false,
    }),
    mapleMid: m({
      color: 0xc9794f,
      backlit: 0.34,
      backlitColor: 0xf0b477,
      rimStrength: 0.2,
      coolShadow: 0.28,
      flatShading: false,
    }),
    mapleDeep: m({
      color: 0xad5948,
      backlit: 0.24,
      backlitColor: 0xd8896b,
      rimStrength: 0.16,
      coolShadow: 0.32,
      flatShading: false,
    }),
    bush: m({ color: 0x557b55, backlit: 0.24, backlitColor: 0x9fbf7c, rimStrength: 0.18, flatShading: true }),
    bushLight: m({ color: 0x74955c, backlit: 0.3, backlitColor: 0xb9cf85, rimStrength: 0.2, flatShading: true }),
    flowerWhite: m({ color: 0xfff9e9, emissive: 0x2f2a1c, emissiveIntensity: 0.18, rimStrength: 0.2 }),
    flowerPink: m({ color: 0xeab9c8, emissive: 0x2f181d, emissiveIntensity: 0.16, rimStrength: 0.2 }),
    flowerYellow: m({ color: 0xf2d47e, emissive: 0x33260a, emissiveIntensity: 0.18, rimStrength: 0.2 }),
    moss: m({
      color: 0x8fac68,
      backlit: 0.25,
      backlitColor: 0xcade8e,
      rimStrength: 0.16,
      flatShading: false,
    }),
    mossLight: m({
      color: 0xaec279,
      backlit: 0.32,
      backlitColor: 0xe1e9a3,
      rimStrength: 0.18,
      flatShading: false,
    }),
    bamboo: m({ color: 0x9da965, rimStrength: 0.18, specStrength: 0.1 }),
    bambooDark: m({ color: 0x63754a, rimStrength: 0.14, specStrength: 0.08 }),
    bambooLeaf: m({
      color: 0x72905a,
      side: THREE.DoubleSide,
      backlit: 0.3,
      backlitColor: 0xb8cc80,
      rimStrength: 0.16,
      flatShading: false,
    }),
    ema: tex.ema.map((t) =>
      m({ color: 0xffffff, map: cloneTexture(t, 1, 1), side: THREE.DoubleSide, rimStrength: 0.1 })
    ),
    notice: m({ color: 0xffffff, map: cloneTexture(tex.notice, 1, 1), rimStrength: 0.08 }),
    plaque: m({ color: 0xffffff, map: cloneTexture(tex.plaque, 1, 1), rimStrength: 0.08 }),
    offering: m({ color: 0xffffff, map: cloneTexture(tex.offering, 1, 1), rimStrength: 0.08 }),
    toriiPlaque: m({ color: 0xffffff, map: cloneTexture(tex.toriiPlaque, 1, 1), rimStrength: 0.08 }),
    petal: new THREE.MeshBasicMaterial({
      map: tex.petal,
      transparent: true,
      alphaTest: 0.18,
      opacity: 0.94,
      side: THREE.DoubleSide,
      depthWrite: true,
    }),
    leafLitter: new THREE.MeshBasicMaterial({
      map: tex.leaf,
      transparent: true,
      alphaTest: 0.2,
      side: THREE.DoubleSide,
      depthWrite: true,
    }),
    mapleLitter: new THREE.MeshBasicMaterial({
      map: tex.maple,
      transparent: true,
      alphaTest: 0.2,
      side: THREE.DoubleSide,
      depthWrite: true,
    }),
    glow: new THREE.SpriteMaterial({
      map: tex.glow,
      color: 0xffcf86,
      transparent: true,
      opacity: 0.58,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: true,
    }),
    leafCard: m({
      color: 0xffffff,
      map: cloneTexture(tex.leafSpray, 1, 1),
      alphaTest: 0.4,
      side: THREE.DoubleSide,
      backlit: 0.28,
      backlitColor: 0xd8e9a0,
      rimStrength: 0.08,
    }),
    blossomCard: m({
      color: 0xffffff,
      map: cloneTexture(tex.blossomSpray, 1, 1),
      alphaTest: 0.36,
      side: THREE.DoubleSide,
      backlit: 0.36,
      backlitColor: 0xffe3ea,
      rimStrength: 0.08,
    }),
    blobShadow: new THREE.MeshBasicMaterial({
      map: tex.blobShadow,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  };
}
