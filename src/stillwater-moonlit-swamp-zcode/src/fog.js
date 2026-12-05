// One fog for everything: height fog that pools over the water, tinted teal away
// from the moon and rose towards it. Three.js's own fog chunks are swapped for
// these so every material (and the mirrored camera of the water) breathes the same air.
import * as THREE from 'three';

export const fogUniforms = {
  uMoonDir: { value: new THREE.Vector3(0, 0.2, -1) },
  uFogMoon: { value: new THREE.Color('#7d4470') },
  uFogHeight: { value: 20 },
};

/** Colour of the air at the horizon towards direction rd. Shared with the sky so the two never seam. */
export const FOG_TINT_GLSL = /* glsl */ `
uniform vec3 uMoonDir;
uniform vec3 uFogMoon;
vec3 swAirColor( vec3 rd ) {
	float g = max( dot( rd, uMoonDir ), 0.0 );
	return fogColor + uFogMoon * ( pow( g, 6.0 ) * 0.42 + pow( g, 60.0 ) * 0.5 );
}
`;

/** How much air a ray crosses, denser near the water and thinning upwards. */
export const FOG_MATH_GLSL = /* glsl */ `
uniform float uFogHeight;
float swMeanDensity( float ha, float hb ) {
	float d = ( ha - hb ) / uFogHeight;
	float b = exp( - hb / uFogHeight );
	if ( abs( d ) < 1e-3 ) return b * ( 1.0 - 0.5 * d + d * d / 6.0 );
	return b * ( 1.0 - exp( - d ) ) / d;
}
// metres of sea-level air on the path from yc to yp; the path is split where it crosses y = 0,
// which is what lets the mirrored camera under the water fog things correctly
float swAirLength( float yc, float yp, float len ) {
	float ac = abs( yc ), ap = abs( yp );
	float lc = len * ac / max( ac + ap, 1e-4 );
	float across = lc * swMeanDensity( ac, 0.0 ) + ( len - lc ) * swMeanDensity( 0.0, ap );
	float along = len * swMeanDensity( ac, ap );
	return mix( across, along, step( 0.0, yc * yp ) );
}
float swFogAmount( float yc, float yp, float len ) {
	float od = fogDensity * swAirLength( yc, yp, len );
	return 1.0 - exp( - od * od );
}
`;

const FOG_PARS = /* glsl */ `
#ifdef USE_FOG
	uniform vec3 fogColor;
	uniform float fogDensity;
	varying vec3 vFogWorldPos;
${FOG_MATH_GLSL}
${FOG_TINT_GLSL}
#endif
`;

const FOG_APPLY = /* glsl */ `
#ifdef USE_FOG
{
	vec3 swD = vFogWorldPos - cameraPosition;
	float swLen = length( swD );
	gl_FragColor.rgb = mix( gl_FragColor.rgb, swAirColor( swD / max( swLen, 1e-5 ) ), swFogAmount( cameraPosition.y, vFogWorldPos.y, swLen ) );
}
#endif
`;

export function installFog(scene, { density, height, color }) {
  const worldpos = THREE.ShaderChunk.worldpos_vertex;
  const guard = '#if defined( USE_ENVMAP )';
  if (!worldpos.includes(guard)) throw new Error('unexpected worldpos_vertex chunk');
  THREE.ShaderChunk.worldpos_vertex = worldpos.replace(guard, '#if defined( USE_FOG ) || defined( USE_ENVMAP )');
  THREE.ShaderChunk.fog_pars_vertex = '#ifdef USE_FOG\nvarying vec3 vFogWorldPos;\n#endif';
  THREE.ShaderChunk.fog_vertex = '#ifdef USE_FOG\nvFogWorldPos = worldPosition.xyz;\n#endif';
  THREE.ShaderChunk.fog_pars_fragment = FOG_PARS;
  THREE.ShaderChunk.fog_fragment = FOG_APPLY;
  // Any material without a hook of its own still gets the shared fog uniforms.
  THREE.Material.prototype.onBeforeCompile = function (shader) {
    Object.assign(shader.uniforms, fogUniforms);
  };
  scene.fog = new THREE.FogExp2(color, density);
  fogUniforms.uFogHeight.value = height;
  return scene.fog;
}

/**
 * Material with a custom shader hook that keeps the shared fog uniforms.
 * The key keeps the program cache from handing one material another's shader.
 */
export function patch(material, key, hook) {
  material.customProgramCacheKey = () => `stillwater:${key}`;
  material.onBeforeCompile = (shader, renderer) => {
    Object.assign(shader.uniforms, fogUniforms, material.userData.uniforms ?? {});
    hook(shader, renderer);
  };
  return material;
}
