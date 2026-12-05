// The water. A flat plane that mirrors the whole scene from a camera under the
// surface, then breaks that mirror with a slope field: long swell, four scales of
// ripple, gusty glassy patches, the boat's wake, rings where something drips.
// The moon's reflection is computed analytically, so it can run all the way to
// the horizon as a broken road of light instead of one smeared disc.
import * as THREE from 'three';
import { C, TUNE, color } from './config.js';
import { FOG_MATH_GLSL, FOG_TINT_GLSL } from './fog.js';

/** The slow breathing of the swamp. Lily pads include this so they ride the same surface. */
export const SWELL_GLSL = /* glsl */ `
float swSwellH( vec2 p, float t ) {
	return 0.028 * sin( dot( p, vec2( 0.36, 0.48 ) ) + t * 0.55 )
		+ 0.016 * sin( dot( p, vec2( - 0.62, 0.39 ) ) + t * 0.49 + 1.7 )
		+ 0.008 * sin( dot( p, vec2( 0.14, - 1.02 ) ) + t * 0.66 + 4.1 );
}
vec2 swSwellSlope( vec2 p, float t ) {
	return vec2( 0.36, 0.48 ) * 0.0168 * cos( dot( p, vec2( 0.36, 0.48 ) ) + t * 0.55 )
		+ vec2( - 0.62, 0.39 ) * 0.0117 * cos( dot( p, vec2( - 0.62, 0.39 ) ) + t * 0.49 + 1.7 )
		+ vec2( 0.14, - 1.02 ) * 0.0082 * cos( dot( p, vec2( 0.14, - 1.02 ) ) + t * 0.66 + 4.1 );
}
`;

const LAMPS = 3, FOAMS = 14, RINGS = 6;

const VERT = /* glsl */ `
varying vec3 vWorld;
void main() {
	vec4 wp = modelMatrix * vec4( position, 1.0 );
	vWorld = wp.xyz;
	gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const FRAG = /* glsl */ `
precision highp float;
#define LAMPS ${LAMPS}
#define FOAMS ${FOAMS}
#define RINGS ${RINGS}
uniform sampler2D uReflect;
uniform sampler2D uNoise;
uniform mat4 uReflectMatrix;
uniform float uTime;
uniform float uAspect;
uniform float uDistort;
uniform float uRipple;
uniform float uMoonElev;
uniform float uMoonSize;
uniform vec3 uMoonColor;
uniform vec3 uDeep;
uniform vec3 uTannin;
uniform vec3 uFoamColor;
uniform vec4 uLampPos[LAMPS];
uniform vec4 uLampCol[LAMPS];
uniform vec4 uFoam[FOAMS];
uniform vec4 uRing[RINGS];
uniform vec3 uBoatPos;
uniform vec3 uBoatFwd;
uniform vec3 fogColor;
uniform float fogDensity;
varying vec3 vWorld;
${SWELL_GLSL}
${FOG_MATH_GLSL}
${FOG_TINT_GLSL}

void main() {
	vec3 toCam = cameraPosition - vWorld;
	float dist = length( toCam );
	vec3 V = toCam / dist;
	vec2 p = vWorld.xz;
	float t = uTime;

	// --- slope field. Each scale fades as its pixels get too small to resolve ---
	vec2 slow = swSwellSlope( p, t );
	float midFade = 1.0 / ( 1.0 + dist * 0.0085 );
	float nearFade = 1.0 / ( 1.0 + dist * 0.055 );
	float gust = texture2D( uNoise, p * 0.0021 + vec2( t * 0.0016, 0.0 ) ).b;
	float ripple = uRipple * mix( 0.45, 1.55, gust );
	vec2 s1 = texture2D( uNoise, p * ( 1.0 / 34.0 ) + vec2( t * 0.0035, t * 0.0021 ) ).rg * 2.0 - 1.0;
	vec2 s2 = texture2D( uNoise, p * ( 1.0 / 9.0 ) + vec2( - t * 0.0062, t * 0.0044 ) ).rg * 2.0 - 1.0;
	vec2 s3 = texture2D( uNoise, p * ( 1.0 / 2.6 ) + vec2( t * 0.0125, - t * 0.0095 ) ).rg * 2.0 - 1.0;
	vec2 s4 = texture2D( uNoise, p * ( 1.0 / 0.8 ) + vec2( - t * 0.021, - t * 0.014 ) ).rg * 2.0 - 1.0;
	vec2 s5 = texture2D( uNoise, p * ( 1.0 / 0.3 ) + vec2( t * 0.037, t * 0.029 ) ).rg * 2.0 - 1.0;
	slow += ripple * ( s1 * 0.05 * midFade + s2 * 0.07 * midFade );
	vec2 slope = slow + ripple * ( s3 * 0.13 * nearFade + s4 * 0.06 * nearFade * nearFade + s5 * 0.035 * nearFade * nearFade * nearFade );

	// --- the boat: a soft trail of stirred water and two thin bow waves ---
	vec2 rel = p - uBoatPos.xz;
	vec2 fwd = uBoatFwd.xz;
	vec2 side = vec2( - fwd.y, fwd.x );
	float s = dot( rel, fwd ), r = dot( rel, side );
	float width = 1.35 - min( s, 0.0 ) * 0.11;
	float trail = exp( - r * r / ( width * width ) ) * smoothstep( 1.0, - 3.0, s ) * exp( s * 0.045 ) * step( s, 1.0 );
	vec2 wn = texture2D( uNoise, vec2( s * 0.042 - t * 0.03, r * 0.108 ) + 0.37 ).rg * 2.0 - 1.0;
	slope += wn * trail * 0.13 * midFade;
	float bow = exp( - pow( abs( r ) - ( 0.95 + ( 3.9 - s ) * 0.33 ), 2.0 ) * 9.0 ) * smoothstep( - 13.0, - 2.0, s ) * smoothstep( 4.3, 3.2, s );
	slope += ( fwd * 0.6 + side * sign( r ) * 0.8 ) * bow * 0.055 * sin( ( 3.9 - s ) * 9.0 - t * 4.0 );

	// --- rings where drops let go of the moss ---
	for ( int i = 0; i < RINGS; i ++ ) {
		vec4 k = uRing[i];
		float age = t - k.z;
		if ( k.w <= 0.0 || age < 0.0 || age > 7.0 ) continue;
		vec2 d = p - k.xy;
		float rr = length( d );
		float front = rr - age * 1.5;
		slope += ( d / max( rr, 1e-3 ) ) * sin( front * 16.0 ) * exp( - front * front * 14.0 ) * exp( - age * 0.75 ) * k.w * 0.17;
	}

	vec3 N = normalize( vec3( slope.x, 1.0, slope.y ) );
	vec3 Nlow = normalize( vec3( slow.x, 1.0, slow.y ) );
	float ndv = clamp( dot( N, V ), 0.0, 1.0 );
	float fres = 0.025 + 0.975 * pow( 1.0 - ndv, 5.0 );

	// --- tannin-stained water and a collar of scum where trunks meet the surface ---
	float breakup = texture2D( uNoise, p * 0.9 + vec2( t * 0.01, - t * 0.008 ) ).a;
	float tann = 0.0, foam = 0.0;
	for ( int i = 0; i < FOAMS; i ++ ) {
		vec4 f = uFoam[i];
		if ( f.w <= 0.0 ) continue;
		float d = length( p - f.xy ) - f.z;
		tann += exp( - max( d, 0.0 ) * 0.42 ) * f.w;
		float grain = texture2D( uNoise, p * 0.37 + f.xy * 3.1 ).b;
		foam += exp( - d * d * 26.0 ) * step( - 0.12, d ) * smoothstep( 0.25, 0.8, breakup * 0.7 + grain * 0.3 ) * f.w;
	}
	tann = clamp( tann, 0.0, 1.0 );
	foam = clamp( foam, 0.0, 0.8 );

	// --- the mirror, pushed around by the slope ---
	vec4 ruv = uReflectMatrix * vec4( vWorld, 1.0 );
	vec2 suv = ruv.xy / ruv.w + ( slow + ( slope - slow ) * 0.22 ) * uDistort / vec2( uAspect, 1.0 );
	vec3 refl = texture2D( uReflect, suv ).rgb;

	// --- the road of moonlight ---
	// Near the camera the ripples are resolved, so a pixel either throws the moon
	// at you or it does not. Farther out they are smaller than pixels, so the same
	// slope statistics are integrated instead: the road keeps its length and just
	// stops sparkling.
	float resolved = smoothstep( 80.0, 22.0, dist );
	vec3 R = reflect( - V, N );
	float miss = acos( clamp( dot( R, uMoonDir ), - 1.0, 1.0 ) );
	// points smaller than the disc itself, sieved by a fine mask: diamond dust rather than pancakes
	float glint = 1.0 - smoothstep( uMoonSize * 0.2, uMoonSize * 0.62, miss );
	float sieve = texture2D( uNoise, p * ( 1.0 / 1.7 ) + vec2( t * 0.021, - t * 0.017 ) ).b * 0.5 + 0.5;
	glint *= smoothstep( 0.36, 0.74, sieve );
	vec3 Rlow = reflect( - V, Nlow );
	float along = ( uMoonElev - asin( clamp( Rlow.y, 0.0, 1.0 ) ) ) * 0.5;
	float across = acos( clamp( dot( normalize( Rlow.xz + 1e-5 ), normalize( uMoonDir.xz ) ), - 1.0, 1.0 ) );
	float sigma = 0.082;
	float road = exp( - along * along / ( 2.0 * sigma * sigma ) - across * across / ( 2.0 * 0.05 * 0.05 ) );
	// not a solid band: swell and gusts tear the road into patches that slide along it.
	// Where the ripples are resolved the statistics step back and let the real glitter speak.
	float tear = texture2D( uNoise, p * ( 1.0 / 11.0 ) + vec2( t * 0.012, - t * 0.007 ) ).b * 0.5 + 0.5;
	road *= mix( 0.0, 2.0, tear * tear * ( 0.5 + gust ) ) * mix( 0.5, 1.3, sieve );
	vec3 moonlight = uMoonColor * ( glint * 4.4 * resolved + road * 1.3 * ( 1.0 - resolved * 0.8 ) ) * ( 0.3 + 0.7 * fres );

	// --- cabin and stern lamps: a warm streak under each ---
	vec3 lamplight = vec3( 0.0 );
	for ( int i = 0; i < LAMPS; i ++ ) {
		vec4 lp = uLampPos[i];
		vec3 L = lp.xyz - vWorld;
		float dl = length( L );
		L /= dl;
		float att = 1.0 / ( 1.0 + dl * dl / ( lp.w * lp.w ) );
		vec3 H = normalize( V + L );
		float ndh = clamp( dot( N, H ), 0.0, 1.0 );
		float ndl = clamp( dot( Nlow, H ), 0.0, 1.0 );
		lamplight += uLampCol[i].rgb * ( uLampCol[i].w * att ) * ( pow( ndh, 900.0 ) * 1.25 * resolved + pow( ndl, 70.0 ) * 0.012 + pow( ndl, 9.0 ) * 0.003 );
	}

	vec3 col = mix( mix( uDeep, uTannin, tann ), refl, fres );
	col += moonlight + lamplight;
	col = mix( col, uFoamColor * ( 0.16 + 0.1 * gust ) + lamplight * 0.5, foam );

	col = mix( col, swAirColor( - V ), swFogAmount( cameraPosition.y, 0.0, dist ) );
	gl_FragColor = vec4( col, 1.0 );
}
`;

const _rot = new THREE.Matrix4();
const _view = new THREE.Vector3();
const _target = new THREE.Vector3();
const _look = new THREE.Vector3();
const _up = new THREE.Vector3();
const _q = new THREE.Vector4();
const _plane = new THREE.Plane();
const _clip = new THREE.Vector4();
const NORMAL = new THREE.Vector3(0, 1, 0);
const ORIGIN = new THREE.Vector3();

export class Water {
  constructor(noise) {
    const vec4 = () => new THREE.Vector4(0, 0, 0, 0);
    this.uniforms = {
      uReflect: { value: null },
      uNoise: { value: noise },
      uReflectMatrix: { value: new THREE.Matrix4() },
      uTime: { value: 0 },
      uAspect: { value: 16 / 9 },
      uDistort: { value: 2 },
      uRipple: { value: 1 },
      uMoonElev: { value: TUNE.moonElevation },
      uMoonSize: { value: TUNE.moonSize },
      uMoonColor: { value: color(C.moonColor) },
      uDeep: { value: color(C.deep) },
      uTannin: { value: color(C.tannin) },
      uFoamColor: { value: color(C.foam) },
      uLampPos: { value: Array.from({ length: LAMPS }, vec4) },
      uLampCol: { value: Array.from({ length: LAMPS }, vec4) },
      uFoam: { value: Array.from({ length: FOAMS }, vec4) },
      uRing: { value: Array.from({ length: RINGS }, vec4) },
      uBoatPos: { value: new THREE.Vector3() },
      uBoatFwd: { value: new THREE.Vector3(1, 0, 0) },
      fogColor: { value: new THREE.Color() },
      fogDensity: { value: 0 },
    };
    const material = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: VERT,
      fragmentShader: FRAG,
      fog: true,
    });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400), material);
    this.mesh.rotation.x = -Math.PI / 2;
    this.mesh.frustumCulled = false;
    this.mesh.name = 'water';

    this.target = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType });
    this.uniforms.uReflect.value = this.target.texture;
    this.mirror = new THREE.PerspectiveCamera();
    this.hide = [];            // objects that should not appear in the mirror
    this.onReflection = null;  // (rendering: boolean) => void, e.g. for the sky
    this._ringCursor = 0;
    this.rings = this.uniforms.uRing.value;
  }

  setSize(width, height, pixelRatio, scale = 0.5) {
    this.target.setSize(Math.max(2, Math.floor(width * pixelRatio * scale)), Math.max(2, Math.floor(height * pixelRatio * scale)));
  }

  /** A drop lands. Rings spread out from (x, z) over the next few seconds. */
  addRing(x, z, strength = 1) {
    const r = this.rings[this._ringCursor];
    this._ringCursor = (this._ringCursor + 1) % this.rings.length;
    r.set(x, z, this.uniforms.uTime.value, strength);
  }

  clearRings() {
    for (const r of this.rings) r.set(0, 0, 0, 0);
  }

  /** Render the scene from the mirrored camera into the reflection target. */
  renderReflection(renderer, scene, camera) {
    const mirror = this.mirror;
    if (camera.position.y <= 0.02) return;
    camera.updateMatrixWorld();

    // Camera position and aim point, reflected through the plane y = 0.
    _view.copy(camera.position).negate().reflect(NORMAL).negate();
    _rot.extractRotation(camera.matrixWorld);
    _look.set(0, 0, -1).applyMatrix4(_rot).add(camera.position);
    _target.copy(ORIGIN).sub(_look).reflect(NORMAL).negate();
    _up.set(0, 1, 0).applyMatrix4(_rot).reflect(NORMAL);

    mirror.position.copy(_view);
    mirror.up.copy(_up);
    mirror.lookAt(_target);
    mirror.near = camera.near;
    mirror.far = camera.far;
    mirror.fov = camera.fov;
    mirror.aspect = camera.aspect;
    mirror.zoom = camera.zoom;
    mirror.layers.mask = camera.layers.mask;
    mirror.updateMatrixWorld();
    mirror.projectionMatrix.copy(camera.projectionMatrix);

    this.uniforms.uReflectMatrix.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
    this.uniforms.uReflectMatrix.value.multiply(mirror.projectionMatrix).multiply(mirror.matrixWorldInverse);

    // Oblique near plane: nothing below the surface is drawn into the mirror.
    _plane.setFromNormalAndCoplanarPoint(NORMAL, ORIGIN).applyMatrix4(mirror.matrixWorldInverse);
    _clip.set(_plane.normal.x, _plane.normal.y, _plane.normal.z, _plane.constant);
    const pm = mirror.projectionMatrix;
    _q.x = (Math.sign(_clip.x) + pm.elements[8]) / pm.elements[0];
    _q.y = (Math.sign(_clip.y) + pm.elements[9]) / pm.elements[5];
    _q.z = -1;
    _q.w = (1 + pm.elements[10]) / pm.elements[14];
    _clip.multiplyScalar(2 / _clip.dot(_q));
    pm.elements[2] = _clip.x;
    pm.elements[6] = _clip.y;
    pm.elements[10] = _clip.z + 1;
    pm.elements[14] = _clip.w;
    mirror.projectionMatrixInverse.copy(pm).invert();

    this.mesh.visible = false;
    for (const o of this.hide) o.visible = false;
    this.onReflection?.(true);
    renderer.setRenderTarget(this.target);
    renderer.render(scene, mirror);
    this.onReflection?.(false);
    for (const o of this.hide) o.visible = true;
    this.mesh.visible = true;
  }
}
