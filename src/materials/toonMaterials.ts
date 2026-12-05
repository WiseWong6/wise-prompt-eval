import * as THREE from 'three';
import { TextureLibrary } from './textures';

export interface SharedAnimeUniforms {
  uTime: { value: number };
}

export interface ToonMaterialOptions {
  color?: THREE.ColorRepresentation;
  map?: THREE.Texture | null;
  emissive?: THREE.ColorRepresentation;
  emissiveIntensity?: number;
  side?: THREE.Side;
  transparent?: boolean;
  opacity?: number;
  vertexColors?: boolean;
  /** Backlit translucency strength (0 for concrete, 0.55–0.85 for backlit leaves) */
  backlit?: number;
  /** Backlit tint color */
  backlitColor?: THREE.ColorRepresentation;
  /** Crisp cel specular strength */
  specStrength?: number;
  /** Specular cutoff threshold (0.85–0.96) */
  specCutoff?: number;
  /** Warm grazing sunlit rim light */
  rimStrength?: number;
  /** Cool shadow shift strength (default 0.25 for crisp teal shadows) */
  coolShadow?: number;
  /** Vertex wind sway amplitude */
  windStrength?: number;
  /** Wind phase spatial frequency */
  windFreq?: number;
  /** Flatten shading contrast slightly for bright interior feel */
  interiorLift?: number;
}

export function createAnimeToonMaterial(
  shared: SharedAnimeUniforms,
  opts: ToonMaterialOptions = {}
): THREE.MeshLambertMaterial {
  const mat = new THREE.MeshLambertMaterial({
    color: opts.color ?? 0xffffff,
    map: opts.map ?? null,
    emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.emissiveIntensity ?? 1,
    side: opts.side ?? THREE.FrontSide,
    transparent: opts.transparent ?? false,
    opacity: opts.opacity ?? 1,
    vertexColors: opts.vertexColors ?? false,
  });

  const uBacklit = opts.backlit ?? 0.0;
  const uBacklitColor = new THREE.Color(opts.backlitColor ?? 0xbef558);
  const uSpecStrength = opts.specStrength ?? 0.0;
  const uSpecCutoff = opts.specCutoff ?? 0.92;
  const uRimStrength = opts.rimStrength ?? 0.16;
  const uCoolShadow = opts.coolShadow ?? 0.24;
  const uWindStrength = opts.windStrength ?? 0.0;
  const uWindFreq = opts.windFreq ?? 1.4;
  const uInteriorLift = opts.interiorLift ?? 0.0;

  const cacheKey = `anime-toon-${uWindStrength > 0 ? 'wind' : 'static'}-${uBacklit > 0 ? 'sss' : 'solid'}`;
  mat.customProgramCacheKey = () => cacheKey;

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = shared.uTime;
    shader.uniforms.uBacklit = { value: uBacklit };
    shader.uniforms.uBacklitColor = { value: uBacklitColor };
    shader.uniforms.uSpecStrength = { value: uSpecStrength };
    shader.uniforms.uSpecCutoff = { value: uSpecCutoff };
    shader.uniforms.uRimStrength = { value: uRimStrength };
    shader.uniforms.uCoolShadow = { value: uCoolShadow };
    shader.uniforms.uWindStrength = { value: uWindStrength };
    shader.uniforms.uWindFreq = { value: uWindFreq };
    shader.uniforms.uInteriorLift = { value: uInteriorLift };

    if (uWindStrength > 0) {
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform float uTime;
          uniform float uWindStrength;
          uniform float uWindFreq;`
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          vec4 wpWind = modelMatrix * vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
            wpWind = modelMatrix * instanceMatrix * vec4(transformed, 1.0);
          #endif
          float swayPhase = wpWind.x * uWindFreq + wpWind.z * (uWindFreq * 0.83) + wpWind.y * 0.7;
          float sway = sin(uTime * 1.65 + swayPhase) * 0.65 + sin(uTime * 2.9 + swayPhase * 1.7) * 0.35;
          transformed.x += sway * uWindStrength;
          transformed.z += cos(uTime * 1.35 + swayPhase * 0.9) * uWindStrength * 0.65;`
        );
    }

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <lights_lambert_pars_fragment>',
        `uniform float uBacklit;
        uniform vec3 uBacklitColor;
        uniform float uSpecStrength;
        uniform float uSpecCutoff;
        uniform float uRimStrength;
        uniform float uCoolShadow;
        uniform float uInteriorLift;
        varying vec3 vViewPosition;
        struct LambertMaterial {
          vec3 diffuseColor;
          float specularStrength;
        };
        void RE_Direct_Lambert(
          const in IncidentLight directLight,
          const in vec3 geometryPosition,
          const in vec3 geometryNormal,
          const in vec3 geometryViewDir,
          const in vec3 geometryClearcoatNormal,
          const in LambertMaterial material,
          inout ReflectedLight reflectedLight
        ) {
          float rawNdl = dot( geometryNormal, directLight.direction );
          // Crisp yet softly anti-aliased Japanese anime cel bands (3-tone ramp)
          float bandMain = smoothstep( -0.03, 0.08, rawNdl );
          float bandHigh = smoothstep( 0.52, 0.66, rawNdl );
          float cel = bandMain * 0.80 + bandHigh * 0.24;

          // Sharpen cast dappled shadow boundaries for crisp anime leaf light spots
          float lightLum = max( directLight.color.r, max( directLight.color.g, directLight.color.b ) );
          vec3 lightTint = lightLum > 0.0001 ? directLight.color / lightLum : vec3( 1.0 );
          float crispMask = smoothstep( 0.14, 0.42, lightLum ) * max( lightLum, 0.0 );
          vec3 crispLight = lightTint * mix( lightLum, crispMask, 0.45 );

          // Warm sunlit golden shift on lit faces
          vec3 warmDirect = crispLight * mix( vec3( 1.0, 0.98, 0.94 ), vec3( 1.08, 1.02, 0.88 ), bandHigh );
          vec3 irradiance = cel * warmDirect;
          reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );

          // Subsurface backlit glow for translucent young foliage & petals
          if ( uBacklit > 0.001 ) {
            float viewBack = pow( saturate( dot( -directLight.direction, geometryViewDir ) ), 2.2 );
            float wrap = smoothstep( -0.45, 0.65, -rawNdl ) * 0.55 + viewBack * 0.85;
            vec3 sss = uBacklitColor * uBacklit * wrap * crispLight * 0.52;
            reflectedLight.directDiffuse += sss * BRDF_Lambert( material.diffuseColor + vec3( 0.15 ) );
          }

          // Crisp cel specular glint
          if ( uSpecStrength > 0.001 ) {
            vec3 halfDir = normalize( directLight.direction + geometryViewDir );
            float ndh = max( dot( geometryNormal, halfDir ), 0.0 );
            float spec = smoothstep( uSpecCutoff, uSpecCutoff + 0.035, ndh ) * bandMain;
            reflectedLight.directDiffuse += spec * uSpecStrength * crispLight * 0.55;
          }

          // Delicate warm sunlit rim highlight
          if ( uRimStrength > 0.001 ) {
            float fresnel = 1.0 - saturate( dot( geometryNormal, geometryViewDir ) );
            float rim = smoothstep( 0.58, 0.88, fresnel ) * smoothstep( -0.15, 0.35, rawNdl );
            reflectedLight.directDiffuse += rim * uRimStrength * vec3( 1.05, 0.96, 0.72 ) * crispLight * 0.28;
          }
        }
        void RE_IndirectDiffuse_Lambert(
          const in vec3 irradiance,
          const in vec3 geometryPosition,
          const in vec3 geometryNormal,
          const in vec3 geometryViewDir,
          const in vec3 geometryClearcoatNormal,
          const in LambertMaterial material,
          inout ReflectedLight reflectedLight
        ) {
          // Shift shaded ambient light gently toward luminous cool cyan-emerald (anime shadow warmth contrast)
          vec3 coolShift = mix( vec3( 1.0 ), vec3( 0.78, 1.04, 1.09 ), uCoolShadow );
          vec3 liftedIrr = irradiance * coolShift + vec3( 0.14, 0.12, 0.08 ) * uInteriorLift;
          reflectedLight.indirectDiffuse += liftedIrr * BRDF_Lambert( material.diffuseColor );
        }
        #define RE_Direct RE_Direct_Lambert
        #define RE_IndirectDiffuse RE_IndirectDiffuse_Lambert`
      );
  };

  return mat;
}

export interface MaterialPalette {
  concrete: THREE.MeshLambertMaterial;
  concreteDark: THREE.MeshLambertMaterial;
  concreteBroken: THREE.MeshLambertMaterial;
  concreteGraffiti: THREE.MeshLambertMaterial;
  concreteSlogan: THREE.MeshLambertMaterial;
  concreteFloor: THREE.MeshLambertMaterial;
  interiorWall: THREE.MeshLambertMaterial;
  interiorTile: THREE.MeshLambertMaterial;
  asphalt: THREE.MeshLambertMaterial;
  sidewalk: THREE.MeshLambertMaterial;
  curb: THREE.MeshLambertMaterial;
  tactileYellow: THREE.MeshLambertMaterial;
  crosswalkWhite: THREE.MeshLambertMaterial;
  plinthStrata: THREE.MeshLambertMaterial;
  soilDark: THREE.MeshLambertMaterial;
  rebarRust: THREE.MeshLambertMaterial;
  rustRed: THREE.MeshLambertMaterial;
  rustDark: THREE.MeshLambertMaterial;
  steelTeal: THREE.MeshLambertMaterial;
  steelPole: THREE.MeshLambertMaterial;
  bark: THREE.MeshLambertMaterial;
  barkRoot: THREE.MeshLambertMaterial;
  mossLush: THREE.MeshLambertMaterial;
  mossBright: THREE.MeshLambertMaterial;
  mossDeep: THREE.MeshLambertMaterial;
  leafCanopyLight: THREE.MeshLambertMaterial;
  leafCanopyMid: THREE.MeshLambertMaterial;
  leafCanopyDeep: THREE.MeshLambertMaterial;
  leafMassLight: THREE.MeshLambertMaterial;
  leafMassMid: THREE.MeshLambertMaterial;
  leafMassDeep: THREE.MeshLambertMaterial;
  leafVine: THREE.MeshLambertMaterial;
  leafFern: THREE.MeshLambertMaterial;
  bougainvilleaA: THREE.MeshLambertMaterial;
  bougainvilleaB: THREE.MeshLambertMaterial;
  flowerYellow: THREE.MeshLambertMaterial;
  flowerWhite: THREE.MeshLambertMaterial;
  flowerLavender: THREE.MeshLambertMaterial;
  woodWarm: THREE.MeshLambertMaterial;
  woodDark: THREE.MeshLambertMaterial;
  woodCrate: THREE.MeshLambertMaterial;
  pianoBody: THREE.MeshLambertMaterial;
  pianoKeys: THREE.MeshLambertMaterial;
  sofaFabric: THREE.MeshLambertMaterial;
  freezerWhite: THREE.MeshLambertMaterial;
  carPaint: THREE.MeshLambertMaterial;
  tireRubber: THREE.MeshLambertMaterial;
  vendingFront: THREE.MeshLambertMaterial;
  vendingRed: THREE.MeshLambertMaterial;
  busStopSign: THREE.MeshLambertMaterial;
  billboard: THREE.MeshLambertMaterial;
  kioskAwning: THREE.MeshLambertMaterial;
  hazardStripes: THREE.MeshLambertMaterial;
  manhole: THREE.MeshLambertMaterial;
  clockFace: THREE.MeshLambertMaterial;
  paintingA: THREE.MeshLambertMaterial;
  paintingB: THREE.MeshLambertMaterial;
  neonSignA: THREE.MeshLambertMaterial;
  neonSignB: THREE.MeshLambertMaterial;
  paperCream: THREE.MeshLambertMaterial;
  brassGold: THREE.MeshLambertMaterial;
  stonePebbleA: THREE.MeshLambertMaterial;
  stonePebbleB: THREE.MeshLambertMaterial;
  stonePebbleC: THREE.MeshLambertMaterial;
  coneOrange: THREE.MeshLambertMaterial;
  wireDark: THREE.MeshLambertMaterial;
  fishOrange: THREE.MeshLambertMaterial;
  fishGold: THREE.MeshLambertMaterial;
  fishWhite: THREE.MeshLambertMaterial;
}

export function createMaterialPalette(
  shared: SharedAnimeUniforms,
  tex: TextureLibrary
): MaterialPalette {
  const m = (opts: ToonMaterialOptions) => createAnimeToonMaterial(shared, opts);

  return {
    concrete: m({ color: 0xf0ede2, map: tex.concreteWall, rimStrength: 0.14 }),
    concreteDark: m({ color: 0xc5c4b8, map: tex.concreteWall, rimStrength: 0.1 }),
    concreteBroken: m({ color: 0xd4cfc0, rimStrength: 0.12 }),
    concreteGraffiti: m({ color: 0xf4f0e4, map: tex.concreteWallGraffiti, rimStrength: 0.14 }),
    concreteSlogan: m({ color: 0xf4f0e4, map: tex.concreteWallSlogan, rimStrength: 0.14 }),
    concreteFloor: m({ color: 0xebe7d8, map: tex.concreteFloor, interiorLift: 0.4 }),
    interiorWall: m({ color: 0xfff8e7, map: tex.concreteWall, interiorLift: 0.55, coolShadow: 0.08 }),
    interiorTile: m({
      color: 0xf6f6ec,
      map: tex.interiorTile,
      specStrength: 0.25,
      specCutoff: 0.88,
      interiorLift: 0.55,
      coolShadow: 0.1,
    }),
    asphalt: m({ color: 0x9aa4a6, map: tex.asphaltRoad, rimStrength: 0.08 }),
    sidewalk: m({ color: 0xe5e1d2, map: tex.sidewalkTile, rimStrength: 0.12 }),
    curb: m({ color: 0xd2cec0, rimStrength: 0.14 }),
    tactileYellow: m({ color: 0xe8be46, rimStrength: 0.15 }),
    crosswalkWhite: m({ color: 0xf0ece0, rimStrength: 0.1 }),
    plinthStrata: m({ color: 0xf2ebe0, map: tex.plinthStrata, rimStrength: 0.08 }),
    soilDark: m({ color: 0x6f5744, rimStrength: 0.05 }),
    rebarRust: m({ color: 0xa64930, map: tex.rustMetal, specStrength: 0.18 }),
    rustRed: m({ color: 0xc85c3e, map: tex.rustMetal, specStrength: 0.15, rimStrength: 0.18 }),
    rustDark: m({ color: 0x7b3d2e, map: tex.rustMetal, specStrength: 0.14 }),
    steelTeal: m({ color: 0x578c8b, specStrength: 0.22, specCutoff: 0.9, rimStrength: 0.18 }),
    steelPole: m({ color: 0x9ca7a4, specStrength: 0.2, specCutoff: 0.91, rimStrength: 0.16 }),
    bark: m({ color: 0xa0886d, map: tex.bark, rimStrength: 0.14 }),
    barkRoot: m({ color: 0x8b735b, map: tex.bark, rimStrength: 0.12 }),
    mossLush: m({
      color: 0x609a42,
      map: tex.mossSurface,
      backlit: 0.28,
      backlitColor: 0xb6ee54,
      specStrength: 0.16,
      specCutoff: 0.89,
      rimStrength: 0.2,
    }),
    mossBright: m({
      color: 0x7aa944,
      map: tex.mossSurface,
      backlit: 0.36,
      backlitColor: 0xd4f96a,
      specStrength: 0.18,
      specCutoff: 0.88,
      rimStrength: 0.24,
    }),
    mossDeep: m({
      color: 0x3d6f3e,
      map: tex.mossSurface,
      backlit: 0.2,
      backlitColor: 0x8be262,
      rimStrength: 0.14,
    }),
    leafCanopyLight: m({
      color: 0x86c94f,
      backlit: 0.64,
      backlitColor: 0xd8ff6e,
      rimStrength: 0.3,
      windStrength: 0.055,
      windFreq: 1.15,
      coolShadow: 0.3,
    }),
    leafCanopyMid: m({
      color: 0x45a357,
      backlit: 0.52,
      backlitColor: 0xaef660,
      rimStrength: 0.24,
      windStrength: 0.048,
      windFreq: 1.25,
      coolShadow: 0.34,
    }),
    leafCanopyDeep: m({
      color: 0x287a4c,
      backlit: 0.36,
      backlitColor: 0x81e567,
      rimStrength: 0.18,
      windStrength: 0.038,
      windFreq: 1.35,
      coolShadow: 0.38,
    }),
    leafMassLight: m({
      color: 0x9fbe73,
      map: tex.leafMass,
      backlit: 0.24,
      backlitColor: 0xc4e483,
      rimStrength: 0.24,
      coolShadow: 0.38,
    }),
    leafMassMid: m({
      color: 0x6d9960,
      map: tex.leafMass,
      backlit: 0.18,
      backlitColor: 0xa8cf76,
      rimStrength: 0.2,
      coolShadow: 0.42,
    }),
    leafMassDeep: m({
      color: 0x496f51,
      map: tex.leafMass,
      backlit: 0.1,
      backlitColor: 0x81a45c,
      rimStrength: 0.14,
      coolShadow: 0.46,
    }),
    leafVine: m({
      color: 0x55aa58,
      backlit: 0.5,
      backlitColor: 0xc2fa64,
      rimStrength: 0.24,
      windStrength: 0.035,
      windFreq: 1.8,
      side: THREE.DoubleSide,
    }),
    leafFern: m({
      color: 0x60b456,
      backlit: 0.55,
      backlitColor: 0xcdf96a,
      rimStrength: 0.22,
      windStrength: 0.025,
      windFreq: 2.2,
      interiorLift: 0.32,
      side: THREE.DoubleSide,
    }),
    bougainvilleaA: m({
      color: 0xe0497b,
      backlit: 0.54,
      backlitColor: 0xff9ec2,
      rimStrength: 0.26,
      windStrength: 0.032,
      windFreq: 1.9,
      side: THREE.DoubleSide,
    }),
    bougainvilleaB: m({
      color: 0xef6e97,
      backlit: 0.5,
      backlitColor: 0xffbed5,
      rimStrength: 0.26,
      windStrength: 0.032,
      windFreq: 2.0,
      side: THREE.DoubleSide,
    }),
    flowerYellow: m({
      color: 0xffd54a,
      backlit: 0.5,
      backlitColor: 0xfff599,
      rimStrength: 0.2,
      windStrength: 0.022,
      interiorLift: 0.25,
    }),
    flowerWhite: m({
      color: 0xfff9e6,
      backlit: 0.45,
      backlitColor: 0xffffff,
      rimStrength: 0.2,
      windStrength: 0.022,
      interiorLift: 0.25,
    }),
    flowerLavender: m({
      color: 0xbba4f5,
      backlit: 0.48,
      backlitColor: 0xe6d6ff,
      rimStrength: 0.2,
      windStrength: 0.022,
      interiorLift: 0.25,
    }),
    woodWarm: m({ color: 0xb9824f, interiorLift: 0.36, rimStrength: 0.14 }),
    woodDark: m({ color: 0x6f4a32, interiorLift: 0.32, rimStrength: 0.14 }),
    woodCrate: m({ color: 0xd0a268, interiorLift: 0.36, rimStrength: 0.12 }),
    pianoBody: m({
      color: 0x4b2f26,
      specStrength: 0.35,
      specCutoff: 0.87,
      interiorLift: 0.34,
      rimStrength: 0.22,
    }),
    pianoKeys: m({ color: 0xffffff, map: tex.pianoKeys, interiorLift: 0.45 }),
    sofaFabric: m({ color: 0xc96e5a, interiorLift: 0.36, rimStrength: 0.14 }),
    freezerWhite: m({
      color: 0xe7eae4,
      specStrength: 0.25,
      specCutoff: 0.9,
      interiorLift: 0.36,
    }),
    carPaint: m({
      color: 0x76bcb7,
      specStrength: 0.42,
      specCutoff: 0.88,
      rimStrength: 0.26,
    }),
    tireRubber: m({ color: 0x3f4649, rimStrength: 0.1 }),
    vendingFront: m({ color: 0xffffff, map: tex.vendingFront, specStrength: 0.2, rimStrength: 0.16 }),
    vendingRed: m({ color: 0xd65b45, specStrength: 0.22, rimStrength: 0.18 }),
    busStopSign: m({ color: 0xffffff, map: tex.busStopSign, specStrength: 0.18 }),
    billboard: m({ color: 0xffffff, map: tex.billboard, specStrength: 0.14 }),
    kioskAwning: m({ color: 0xffffff, map: tex.kioskAwning, side: THREE.DoubleSide }),
    hazardStripes: m({ color: 0xffffff, map: tex.hazardStripes }),
    manhole: m({ color: 0xffffff, map: tex.manhole, specStrength: 0.18 }),
    clockFace: m({ color: 0xffffff, map: tex.clockFace, interiorLift: 0.45 }),
    paintingA: m({ color: 0xffffff, map: tex.paintingA, interiorLift: 0.45 }),
    paintingB: m({ color: 0xffffff, map: tex.paintingB, interiorLift: 0.45 }),
    neonSignA: m({ color: 0xffffff, map: tex.neonSignA, specStrength: 0.18 }),
    neonSignB: m({ color: 0xffffff, map: tex.neonSignB, specStrength: 0.18 }),
    paperCream: m({ color: 0xf7f0da, interiorLift: 0.45, side: THREE.DoubleSide }),
    brassGold: m({ color: 0xd9a84a, specStrength: 0.45, specCutoff: 0.86, interiorLift: 0.35 }),
    stonePebbleA: m({ color: 0xb9c3bc, specStrength: 0.28, specCutoff: 0.86 }),
    stonePebbleB: m({ color: 0x9aa396, specStrength: 0.28, specCutoff: 0.86 }),
    stonePebbleC: m({ color: 0xd2c8b4, specStrength: 0.28, specCutoff: 0.86 }),
    coneOrange: m({ color: 0xe56b38, rimStrength: 0.18 }),
    wireDark: m({ color: 0x3b4446, windStrength: 0.015, windFreq: 1.5 }),
    fishOrange: m({ color: 0xff773d, emissive: 0x441600, emissiveIntensity: 0.25 }),
    fishGold: m({ color: 0xffcf48, emissive: 0x443000, emissiveIntensity: 0.22 }),
    fishWhite: m({ color: 0xfff3e2, emissive: 0x222018, emissiveIntensity: 0.18 }),
  };
}
