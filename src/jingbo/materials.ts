import * as THREE from 'three';
import {
  makeFoamTexture,
  makeGlassTexture,
  makePavingTexture,
  makePlasterTexture,
  makeRoofTexture,
  makeRopeTexture,
  makeSandDetailTexture,
  makeStoneTexture,
  makeWoodTexture,
} from './textures';

export interface Palette {
  terrain: THREE.MeshStandardMaterial;
  terrainUniforms: { uTime: { value: number } };
  stone: THREE.MeshStandardMaterial;
  stoneDark: THREE.MeshStandardMaterial;
  stoneWarm: THREE.MeshStandardMaterial;
  plaster: THREE.MeshStandardMaterial;
  plasterWarm: THREE.MeshStandardMaterial;
  plasterPale: THREE.MeshStandardMaterial;
  trimStone: THREE.MeshStandardMaterial;
  roof: Record<string, THREE.MeshStandardMaterial>;
  roofTrim: THREE.MeshStandardMaterial;
  wood: THREE.MeshStandardMaterial;
  woodDark: THREE.MeshStandardMaterial;
  woodLight: THREE.MeshStandardMaterial;
  doorWood: THREE.MeshStandardMaterial;
  windowGlass: THREE.MeshStandardMaterial;
  metal: THREE.MeshStandardMaterial;
  terracotta: THREE.MeshStandardMaterial;
  rope: THREE.MeshStandardMaterial;
  canvas: THREE.MeshStandardMaterial;
  hullWhite: THREE.MeshStandardMaterial;
  hullRed: THREE.MeshStandardMaterial;
  tealPaint: THREE.MeshStandardMaterial;
  leafOlive: THREE.MeshStandardMaterial;
  leafDark: THREE.MeshStandardMaterial;
  leafCypress: THREE.MeshStandardMaterial;
  leafLight: THREE.MeshStandardMaterial;
  flower: THREE.MeshStandardMaterial;
  flowerPale: THREE.MeshStandardMaterial;
  paving: THREE.MeshStandardMaterial;
  foamMap: THREE.Texture;
}

function std(color: THREE.ColorRepresentation, roughness = 0.86, metalness = 0) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

export function makePalette(): Palette {
  const plasterMap = makePlasterTexture();
  const stoneMap = makeStoneTexture();
  const roofMap = makeRoofTexture();
  const woodMap = makeWoodTexture();
  const pavingMap = makePavingTexture();
  const detailMap = makeSandDetailTexture();
  detailMap.repeat.set(22, 22);

  stoneMap.repeat.set(2.25, 1.7);
  plasterMap.repeat.set(2.2, 2.2);
  woodMap.repeat.set(1, 2.5);
  pavingMap.repeat.set(2, 2);

  const bumpClone = (tex: THREE.Texture) => {
    const b = tex.clone();
    b.colorSpace = THREE.NoColorSpace;
    b.needsUpdate = true;
    return b;
  };
  const terrainBump = bumpClone(detailMap);
  const stoneBump = bumpClone(stoneMap);
  const plasterBump = bumpClone(plasterMap);
  const roofBump = bumpClone(roofMap);
  const woodBump = bumpClone(woodMap);
  const pavingBump = bumpClone(pavingMap);

  const terrainUniforms = { uTime: { value: 0 } };
  const terrain = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: detailMap,
    bumpMap: terrainBump,
    bumpScale: 0.055,
    roughness: 0.97,
    metalness: 0,
  });
  terrain.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = terrainUniforms.uTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vJingboWorld;')
      .replace(
        '#include <project_vertex>',
        '#include <project_vertex>\nvJingboWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;'
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        varying vec3 vJingboWorld;
        float jingboCaustic(vec2 p, float t) {
          vec2 q = p;
          float v = 0.0;
          q = mat2(0.86, -0.51, 0.51, 0.86) * q;
          v += sin(q.x * 2.7 + t * 0.27) * sin(q.y * 2.15 - t * 0.22);
          q = mat2(0.64, 0.77, -0.77, 0.64) * q;
          v += sin(q.x * 4.25 - t * 0.18 + 1.7) * sin(q.y * 3.4 + t * 0.15);
          v += sin((q.x + q.y) * 5.2 + t * 0.12) * 0.45;
          return pow(clamp(0.64 - abs(v) * 0.26, 0.0, 1.0), 4.0);
        }`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        float jingboUnder = smoothstep(0.02, -0.22, vJingboWorld.y);
        float jc = jingboCaustic(vJingboWorld.xz * 1.42, uTime);
        float jgrain = 0.64 + 0.36 * sin(vJingboWorld.x * 3.1 + vJingboWorld.z * 2.2);
        totalEmissiveRadiance += vec3(0.22, 0.38, 0.31) * jc * jingboUnder * jgrain;`
      );
    terrain.userData.shader = shader;
  };

  const stone = new THREE.MeshStandardMaterial({
    map: stoneMap,
    bumpMap: stoneBump,
    bumpScale: 0.035,
    color: '#d8c6ab',
    roughness: 0.95,
  });
  const stoneDark = new THREE.MeshStandardMaterial({
    map: stoneMap,
    bumpMap: stoneBump,
    bumpScale: 0.04,
    color: '#94816b',
    roughness: 0.98,
  });
  const stoneWarm = new THREE.MeshStandardMaterial({
    map: stoneMap,
    bumpMap: stoneBump,
    bumpScale: 0.035,
    color: '#c1ad92',
    roughness: 0.96,
  });
  const trimStone = std('#bda98d', 0.92);

  const plaster = new THREE.MeshStandardMaterial({
    map: plasterMap,
    bumpMap: plasterBump,
    bumpScale: 0.014,
    color: '#d8c2a6',
    roughness: 0.93,
  });
  const plasterWarm = new THREE.MeshStandardMaterial({
    map: plasterMap,
    bumpMap: plasterBump,
    bumpScale: 0.014,
    color: '#ccb398',
    roughness: 0.94,
  });
  const plasterPale = new THREE.MeshStandardMaterial({
    map: plasterMap,
    bumpMap: plasterBump,
    bumpScale: 0.014,
    color: '#e0cdb4',
    roughness: 0.93,
  });

  const roofColors: Record<string, string> = {
    terracotta: '#a75a45',
    rust: '#92493c',
    apricot: '#bd8264',
    clay: '#a45f4b',
    rose: '#aa6756',
    pale: '#c29374',
  };
  const roof: Record<string, THREE.MeshStandardMaterial> = {};
  for (const [key, color] of Object.entries(roofColors)) {
    const mat = new THREE.MeshStandardMaterial({
      map: roofMap,
      bumpMap: roofBump,
      bumpScale: 0.03,
      color,
      roughness: 0.9,
      metalness: 0,
    });
    roof[key] = mat;
  }

  const roofTrim = std('#9d7057', 0.9);
  const wood = new THREE.MeshStandardMaterial({ map: woodMap, bumpMap: woodBump, bumpScale: 0.015, color: '#a98563', roughness: 0.9 });
  const woodDark = new THREE.MeshStandardMaterial({ map: woodMap, bumpMap: woodBump, bumpScale: 0.018, color: '#775a43', roughness: 0.94 });
  const woodLight = new THREE.MeshStandardMaterial({ map: woodMap, bumpMap: woodBump, bumpScale: 0.015, color: '#c3a47e', roughness: 0.88 });
  const doorWood = new THREE.MeshStandardMaterial({ map: woodMap, bumpMap: woodBump, bumpScale: 0.015, color: '#865a3f', roughness: 0.82 });

  const glassMap = makeGlassTexture();
  glassMap.wrapS = glassMap.wrapT = THREE.ClampToEdgeWrapping;
  const windowGlass = new THREE.MeshStandardMaterial({
    map: glassMap,
    color: '#dbe8dd',
    roughness: 0.16,
    metalness: 0.18,
    emissive: '#0e1d1b',
    emissiveIntensity: 0.25,
  });

  const metal = new THREE.MeshStandardMaterial({ color: '#4a463c', roughness: 0.5, metalness: 0.7 });
  const terracotta = new THREE.MeshStandardMaterial({ color: '#a8614a', roughness: 0.92 });
  const rope = new THREE.MeshStandardMaterial({ map: makeRopeTexture(), color: '#e0c89b', roughness: 0.95 });
  const canvasMat = new THREE.MeshStandardMaterial({ color: '#dfcdae', roughness: 0.98, side: THREE.DoubleSide });

  const hullWhite = std('#e8e0cd', 0.54);
  const hullRed = std('#a44d3f', 0.6);
  const tealPaint = std('#416b67', 0.6);
  const leafOlive = new THREE.MeshStandardMaterial({ color: '#7e8a5c', roughness: 0.94, flatShading: true });
  const leafDark = new THREE.MeshStandardMaterial({ color: '#536b4a', roughness: 0.95, flatShading: true });
  const leafCypress = new THREE.MeshStandardMaterial({ color: '#445c42', roughness: 0.96, flatShading: true });
  const leafLight = new THREE.MeshStandardMaterial({ color: '#9aa06e', roughness: 0.93, flatShading: true });
  const flower = new THREE.MeshStandardMaterial({ color: '#a94864', roughness: 0.85, flatShading: true });
  const flowerPale = new THREE.MeshStandardMaterial({ color: '#c98ca0', roughness: 0.85, flatShading: true });

  const paving = new THREE.MeshStandardMaterial({ map: pavingMap, bumpMap: pavingBump, bumpScale: 0.025, color: '#c7b193', roughness: 0.95 });

  return {
    terrain,
    terrainUniforms,
    stone,
    stoneDark,
    stoneWarm,
    plaster,
    plasterWarm,
    plasterPale,
    trimStone,
    roof,
    roofTrim,
    wood,
    woodDark,
    woodLight,
    doorWood,
    windowGlass,
    metal,
    terracotta,
    rope,
    canvas: canvasMat,
    hullWhite,
    hullRed,
    tealPaint,
    leafOlive,
    leafDark,
    leafCypress,
    leafLight,
    flower,
    flowerPale,
    paving,
    foamMap: makeFoamTexture(),
  };
}
