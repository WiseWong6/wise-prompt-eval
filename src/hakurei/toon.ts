import * as THREE from 'three';

export interface SharedUniforms {
  uTime: { value: number };
}

export interface ToonOptions {
  color?: THREE.ColorRepresentation;
  map?: THREE.Texture | null;
  emissive?: THREE.ColorRepresentation;
  emissiveIntensity?: number;
  side?: THREE.Side;
  transparent?: boolean;
  opacity?: number;
  vertexColors?: boolean;
  backlit?: number;
  backlitColor?: THREE.ColorRepresentation;
  specStrength?: number;
  specCutoff?: number;
  rimStrength?: number;
  coolShadow?: number;
  windStrength?: number;
  windFreq?: number;
  interiorLift?: number;
  alphaTest?: number;
  flatShading?: boolean;
}

/**
 * A deliberately small, hand-tuned cel shader for the miniature.
 *
 * Three base bands + a cool shadow tint + a warm rim keep the model readable
 * from every orbit angle without making it look like flat vinyl.
 */
export function createToonMaterial(
  shared: SharedUniforms,
  opts: ToonOptions = {}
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
    alphaTest: opts.alphaTest ?? 0,
    flatShading: opts.flatShading ?? false,
  });

  const uBacklit = opts.backlit ?? 0.0;
  const uBacklitColor = new THREE.Color(opts.backlitColor ?? 0xbfe5a4);
  const uSpecStrength = opts.specStrength ?? 0.0;
  const uSpecCutoff = opts.specCutoff ?? 0.92;
  const uRimStrength = opts.rimStrength ?? 0.14;
  const uCoolShadow = opts.coolShadow ?? 0.26;
  const uWindStrength = opts.windStrength ?? 0.0;
  const uWindFreq = opts.windFreq ?? 1.4;
  const uInteriorLift = opts.interiorLift ?? 0.0;

  mat.customProgramCacheKey = () =>
    `hakurei-toon-${uWindStrength > 0 ? 'wind' : 'still'}-${uBacklit > 0 ? 'sss' : 'solid'}`;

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
          vec4 windWorld = modelMatrix * vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
            windWorld = modelMatrix * instanceMatrix * vec4(transformed, 1.0);
          #endif
          float windPhase = windWorld.x * uWindFreq + windWorld.z * (uWindFreq * 0.77) + windWorld.y * 0.55;
          float sway = sin(uTime * 1.35 + windPhase) * 0.62 + sin(uTime * 2.7 + windPhase * 1.61) * 0.38;
          float heightMask = smoothstep(0.0, 1.2, transformed.y + 0.2);
          transformed.x += sway * uWindStrength * heightMask;
          transformed.z += cos(uTime * 1.1 + windPhase * 0.83) * uWindStrength * 0.55 * heightMask;`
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
          float bandMain = smoothstep( -0.035, 0.075, rawNdl );
          float bandHigh = smoothstep( 0.48, 0.66, rawNdl );
          float cel = bandMain * 0.78 + bandHigh * 0.25;

          float lightLum = max( directLight.color.r, max( directLight.color.g, directLight.color.b ) );
          vec3 lightTint = lightLum > 0.0001 ? directLight.color / lightLum : vec3( 1.0 );
          float crispMask = smoothstep( 0.12, 0.42, lightLum ) * max( lightLum, 0.0 );
          vec3 crispLight = lightTint * mix( lightLum, crispMask, 0.42 );
          vec3 warmDirect = crispLight * mix( vec3( 1.0, 0.985, 0.95 ), vec3( 1.075, 1.025, 0.9 ), bandHigh );
          reflectedLight.directDiffuse += cel * warmDirect * BRDF_Lambert( material.diffuseColor );

          if ( uBacklit > 0.001 ) {
            float viewBack = pow( saturate( dot( -directLight.direction, geometryViewDir ) ), 2.1 );
            float wrap = smoothstep( -0.42, 0.64, -rawNdl ) * 0.5 + viewBack * 0.75;
            vec3 sss = uBacklitColor * uBacklit * wrap * crispLight * 0.48;
            reflectedLight.directDiffuse += sss * BRDF_Lambert( material.diffuseColor + vec3( 0.12 ) );
          }

          if ( uSpecStrength > 0.001 ) {
            vec3 halfDir = normalize( directLight.direction + geometryViewDir );
            float ndh = max( dot( geometryNormal, halfDir ), 0.0 );
            float spec = smoothstep( uSpecCutoff, uSpecCutoff + 0.03, ndh ) * bandMain;
            reflectedLight.directDiffuse += spec * uSpecStrength * crispLight * material.diffuseColor * 0.72;
          }

          if ( uRimStrength > 0.001 ) {
            float fresnel = 1.0 - saturate( dot( geometryNormal, geometryViewDir ) );
            float rim = smoothstep( 0.6, 0.9, fresnel ) * smoothstep( -0.12, 0.34, rawNdl );
            reflectedLight.directDiffuse += rim * uRimStrength * vec3( 1.04, 0.97, 0.78 ) * crispLight * 0.25;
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
          vec3 coolShift = mix( vec3( 1.0 ), vec3( 0.8, 1.015, 1.065 ), uCoolShadow );
          vec3 lifted = irradiance * coolShift + vec3( 0.12, 0.105, 0.085 ) * uInteriorLift;
          reflectedLight.indirectDiffuse += lifted * BRDF_Lambert( material.diffuseColor );
        }
        #define RE_Direct RE_Direct_Lambert
        #define RE_IndirectDiffuse RE_IndirectDiffuse_Lambert`
      );
  };

  return mat;
}
