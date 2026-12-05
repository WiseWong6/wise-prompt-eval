// The sky: one full-screen triangle pair, painted per pixel. A dusk that will not
// quite end: indigo overhead, violet in the middle, a rose horizon that turns to
// magenta haze around a low moon, and cloud decks drifting across its face.
import * as THREE from 'three';
import { C, TUNE, color } from './config.js';
import { fogUniforms, FOG_TINT_GLSL } from './fog.js';

const VERT = /* glsl */ `
uniform mat4 uInvProjView;
varying vec3 vDir;
void main() {
	vec4 p = uInvProjView * vec4( position.xy, 1.0, 1.0 );
	vDir = p.xyz / p.w;
	gl_Position = vec4( position.xy, 1.0, 1.0 );
}
`;

const FRAG = /* glsl */ `
precision highp float;
uniform sampler2D uNoise;
uniform float uTime;
uniform float uMoonSize;
uniform float uMoonDisc;
uniform float uGain;
uniform float uMoonGain;
uniform float uStarGain;
uniform float uCover;
uniform vec3 uZenith;
uniform vec3 uMid;
uniform vec3 uMidMoon;
uniform vec3 uCloudDark;
uniform vec3 uCloudLit;
uniform vec3 uMoonColor;
uniform vec3 uMoonTint;
uniform vec3 fogColor;
varying vec3 vDir;
${FOG_TINT_GLSL}

float nA( vec2 p ) { return texture2D( uNoise, p ).r * 2.0 - 1.0; }
float nB( vec2 p ) { return texture2D( uNoise, p ).g * 2.0 - 1.0; }
float nC( vec2 p ) { return texture2D( uNoise, p ).b * 2.0 - 1.0; }
float hash13( vec3 p3 ) {
	p3 = fract( p3 * 0.1031 );
	p3 += dot( p3, p3.zyx + 31.32 );
	return fract( ( p3.x + p3.y ) * p3.z );
}

// The detail term fades the fine octaves out towards the horizon, where they would only shimmer
float cloud( vec2 p, float detail ) {
	float s = 0.50 * nA( p );
	s += 0.25 * nB( p * 0.37 + 17.1 );
	s += detail * ( 0.125 * nC( p * 0.13 + 5.3 ) + 0.0625 * nA( p * 2.9 + 41.0 ) + 0.03125 * nB( p * 1.3 + 29.0 ) );
	return s;
}

void main() {
	vec3 dir = normalize( vDir );
	float h = dir.y;
	float t = uTime;

	// --- base gradient, brightest and warmest towards the moon ---
	vec2 mxz = normalize( uMoonDir.xz );
	float az = max( dot( normalize( dir.xz + 1e-5 ), mxz ), 0.0 );
	vec3 horizon = swAirColor( normalize( vec3( dir.x, 0.0, dir.z ) + 1e-5 ) );
	vec3 mid = mix( uMid, uMidMoon, pow( az, 3.0 ) * 0.6 );
	float g = pow( clamp( h, 0.0, 1.0 ), 0.42 );
	vec3 sky = mix( horizon, mid, smoothstep( 0.0, 0.30, g ) );
	sky = mix( sky, uZenith, smoothstep( 0.20, 0.95, g ) );
	// (smoothstep with its edges the wrong way round is undefined in GLSL; it drew a black line on the horizon)
	sky = mix( sky, horizon, 1.0 - smoothstep( - 0.08, 0.0, h ) );

	// --- moon and its air ---
	float md = dot( dir, uMoonDir );
	float ang = acos( clamp( md, -1.0, 1.0 ) );
	float R = uMoonSize;
	float disc = 1.0 - smoothstep( R * 0.96, R, ang );
	vec3 mright = normalize( cross( uMoonDir, vec3( 0.0, 1.0, 0.0 ) ) );
	vec3 mup = cross( mright, uMoonDir );
	vec2 mp = vec2( dot( dir, mright ), dot( dir, mup ) ) / R;
	float mare = smoothstep( -0.25, 0.45, nB( mp * 0.55 + 3.0 ) * 0.6 + nA( mp * 0.3 + 7.0 ) * 0.4 );
	float surf = mix( 0.76, 1.0, mare ) * ( 0.90 + 0.10 * sqrt( max( 1.0 - dot( mp, mp ) * 0.6, 0.0 ) ) );
	float halo = exp( - ang * 11.0 ) * 0.9 + exp( - ang * 3.0 ) * 0.22 + exp( - ang * 1.1 ) * 0.06;
	sky += uMoonTint * halo * uMoonGain * 0.10;
	sky = mix( sky, uMoonColor * surf * uMoonGain, disc * uMoonDisc );

	// --- clouds on a high deck, projected so the bands run in towards the moon ---
	float hh = max( h, 0.0 );
	vec2 bx = vec2( - mxz.y, mxz.x );
	vec2 cuv = vec2( dot( dir.xz, mxz ), dot( dir.xz, bx ) ) / ( hh + 0.14 );
	cuv = vec2( cuv.x, cuv.y * 1.7 ) * 0.42 + vec2( t * 0.0060, t * 0.0021 );
	float detail = smoothstep( 0.42, 0.05, hh );
	float den = cloud( cuv, 1.0 ) + 0.42 * nA( cuv * 0.31 - vec2( t * 0.0020, 0.0 ) + 9.0 );
	den = den * 0.78 + 0.5;
	float c = smoothstep( 1.0 - uCover - 0.14, 1.0 - uCover + 0.24, den );
	// The first few degrees above the water are pure haze, so the horizon reads as the
	// farthest, brightest air rather than as a dark band of cloud pressed against it.
	float deck = smoothstep( 0.014, 0.09, h );
	c *= deck;
	c *= 1.0 - 0.66 * exp( - pow( ang / ( R * 10.0 ), 2.0 ) );
	float denL = cloud( cuv + vec2( 0.19, 0.02 ), 1.0 ) + 0.42 * nA( cuv * 0.31 + vec2( 0.06, 0.0 ) + 9.0 );
	float edge = clamp( ( den - denL ) * 4.6 + 0.44, 0.0, 1.0 );
	float prox = pow( max( md, 0.0 ), 9.0 );
	vec3 cloudCol = mix( uCloudDark, uCloudLit, pow( edge, 1.7 ) * ( 0.26 + 0.95 * prox ) );
	cloudCol += uMoonTint * prox * 0.26 * ( 1.0 - c * 0.5 );
	cloudCol = mix( horizon * 1.06, cloudCol, deck );

	// --- stars, only where the cloud thins ---
	vec3 sd = dir * 190.0;
	vec3 cell = floor( sd );
	float rnd = hash13( cell );
	float star = step( 0.976, rnd ) * smoothstep( 0.36, 0.0, length( fract( sd ) - 0.5 ) );
	float twinkle = 0.72 + 0.28 * sin( t * ( 1.0 + rnd * 3.0 ) + rnd * 40.0 );
	sky += vec3( 0.74, 0.80, 1.0 ) * star * ( 0.2 + 0.8 * fract( rnd * 91.7 ) ) * twinkle * ( 1.0 - c ) * smoothstep( 0.04, 0.35, h ) * uStarGain;

	sky = mix( sky, cloudCol, c );
	gl_FragColor = vec4( sky * uGain, 1.0 );
}
`;

export function createSky(noise) {
  const uniforms = {
    uNoise: { value: noise },
    uInvProjView: { value: new THREE.Matrix4() },
    uTime: { value: 0 },
    uMoonDir: fogUniforms.uMoonDir,
    uMoonSize: { value: TUNE.moonSize },
    uMoonDisc: { value: 1 },
    uGain: { value: 0.85 },
    uMoonGain: { value: 6.5 },
    uStarGain: { value: 0.5 },
    uCover: { value: 0.46 },
    uZenith: { value: color(C.zenith) },
    uMid: { value: color(C.mid) },
    uMidMoon: { value: color(C.midMoon) },
    uCloudDark: { value: color(C.cloudDark) },
    uCloudLit: { value: color(C.cloudLit) },
    uMoonColor: { value: color(C.moonColor) },
    uMoonTint: { value: color(C.moonTint) },
    // the air at the horizon is the scene's fog colour; main.js points this at scene.fog.color
    fogColor: { value: color('#1f5a56') },
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: VERT,
    fragmentShader: FRAG,
    depthTest: false,
    depthWrite: false,
    fog: false,
  });
  // The direction of every pixel is derived from whichever camera is rendering
  // (the real one, or the mirrored one under the water), oblique clip included.
  material.onBeforeRender = (_renderer, _scene, camera) => {
    uniforms.uInvProjView.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).invert();
  };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -1000;
  mesh.name = 'sky';

  return {
    mesh,
    uniforms,
    time: (t) => { uniforms.uTime.value = t; },
    // The water paints the moon's reflection itself (analytically, so it can break
    // into glitter), so the mirrored sky leaves the disc out and keeps only its air.
    reflection: (on) => { uniforms.uMoonDisc.value = on ? 0 : 1; },
  };
}
