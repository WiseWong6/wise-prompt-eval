// Things that grow at the water line: lily pads riding the swell, low mist, and
// a few muddy hummocks for the shoreline to gather against.
import * as THREE from 'three';
import { TAU, periodicNoise, makeCanvas, canvasTexture } from './util.js';
import { patch } from './fog.js';
import { SWELL_GLSL } from './water.js';

export const waterClock = { uTime: { value: 0 } };

/* ------------------------------------------------------------------ lily pads */

/**
 * One pad: a notched disc with a shallow dome. The dome matters less for shape than
 * for light: a flat disc in the moon's road returns one uniform glare, a domed one
 * only a crescent of it.
 */
function padGeometry(segments = 16, notch = 0.21) {
	const pos = [0, 0.1, 0], nrm = [0, 1, 0], uv = [0.5, 0.5], col = [0.62, 0.62, 0.62], idx = [];
	for (let i = 0; i <= segments; i++) {
		const a = notch + (TAU - notch * 2) * (i / segments);
		const r = 1 + 0.035 * Math.sin(a * 7.0) + 0.02 * Math.cos(a * 13.0);
		pos.push(Math.cos(a) * r, 0.016 * Math.sin(a * 5.0 + 1.0), Math.sin(a) * r);
		const l = Math.hypot(1, 0.1);
		nrm.push((Math.cos(a) * 0.1) / l, 1 / l, (Math.sin(a) * 0.1) / l);
		uv.push(0.5 + Math.cos(a) * 0.469, 0.5 - Math.sin(a) * 0.469);
		col.push(1, 1, 1);
	}
	for (let i = 1; i <= segments; i++) idx.push(0, i + 1, i);
	const g = new THREE.BufferGeometry();
	g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
	g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
	g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
	g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
	g.setIndex(idx);
	return g;
}

export function createLilyPads(map, pads) {
	const geometry = padGeometry();
	const phase = new Float32Array(pads.length);
	const material = new THREE.MeshStandardMaterial({ map, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.74, metalness: 0, vertexColors: true });
	// Each pad is glued to the swell (same functions as the water) and adds a small
	// rocker of its own, so the mat breathes instead of sitting on the water like a sticker.
	// The water plane itself stays flat, so pads ride a little above it and never sink through.
	patch(material, 'pad', (shader) => {
		shader.uniforms.uTime = waterClock.uTime;
		shader.vertexShader = shader.vertexShader
			.replace('#include <common>', `#include <common>\nuniform float uTime;\nattribute float aPhase;\n${SWELL_GLSL}`)
			.replace('#include <defaultnormal_vertex>', `#include <defaultnormal_vertex>
#ifdef USE_INSTANCING
	vec3 swI = vec3( instanceMatrix[3].x, instanceMatrix[3].y, instanceMatrix[3].z );
	float swT = uTime + aPhase * 6.2831853;
	vec2 swSlope = swSwellSlope( swI.xz, uTime ) + 0.022 * vec2( cos( swT * 0.9 ), sin( swT * 1.13 + aPhase * 3.0 ) );
	float swLift = 0.075 + swSwellH( swI.xz, uTime ) + 0.006 * sin( swT * 1.3 );
	vec3 swN = mat3( instanceMatrix ) * objectNormal;
	transformedNormal = normalize( normalMatrix * normalize( swN + vec3( swSlope.x, 0.0, swSlope.y ) ) );
#endif`)
			.replace('#include <project_vertex>', `#ifdef USE_INSTANCING
	vec4 swW = instanceMatrix * vec4( transformed, 1.0 );
	swW.y += swLift + ( swW.x - swI.x ) * swSlope.x + ( swW.z - swI.z ) * swSlope.y;
	vec4 mvPosition = modelViewMatrix * swW;
	gl_Position = projectionMatrix * mvPosition;
#else
	vec4 mvPosition = vec4( transformed, 1.0 );
	mvPosition = modelViewMatrix * mvPosition;
	gl_Position = projectionMatrix * mvPosition;
#endif`);
	});
	const mesh = new THREE.InstancedMesh(geometry, material, pads.length);
	mesh.name = 'lilies';
	mesh.frustumCulled = false;
	pads.forEach((p, i) => {
		_m.compose(_p.set(p.x, 0, p.z), _q.setFromEuler(_e.set(p.tx, p.yaw, p.tz, 'YXZ')), _s.set(p.r, p.r, p.r));
		mesh.setMatrixAt(i, _m);
		_c.setRGB(1, 1, 1).lerp(p.tint, p.k);
		mesh.setColorAt(i, _c);
		phase[i] = p.phase;
	});
	geometry.setAttribute('aPhase', new THREE.InstancedBufferAttribute(phase, 1));
	mesh.instanceMatrix.needsUpdate = true;
	mesh.instanceColor.needsUpdate = true;
	return mesh;
}

const _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0), _c = new THREE.Color(), _e = new THREE.Euler();

/* ------------------------------------------------------------------ mist */

const MIST_VERT = /* glsl */ `
uniform float uTime;
varying vec2 vUv;
varying vec3 vWorld;
varying float vSeed;
void main() {
	vec3 anchor = vec3( instanceMatrix[3].x, instanceMatrix[3].y, instanceMatrix[3].z );
	float w = length( vec3( instanceMatrix[0].x, instanceMatrix[0].y, instanceMatrix[0].z ) );
	float h = length( vec3( instanceMatrix[1].x, instanceMatrix[1].y, instanceMatrix[1].z ) );
	float seed = instanceMatrix[2].z;
	anchor.xz += vec2( sin( uTime * 0.021 + seed ), cos( uTime * 0.017 + seed * 1.3 ) ) * 9.0;
	vec3 toCam = cameraPosition - anchor;
	toCam.y = 0.0;
	toCam.x += 1e-3;
	vec3 right = normalize( vec3( toCam.z, 0.0, - toCam.x ) );   // right x up faces the camera, so the card is not culled
	vec3 wp = anchor + right * position.x * w + vec3( 0.0, position.y * h, 0.0 );
	vUv = uv;
	vSeed = seed;
	vWorld = wp;
	gl_Position = projectionMatrix * viewMatrix * vec4( wp, 1.0 );
}
`;

const MIST_FRAG = /* glsl */ `
precision highp float;
uniform sampler2D uNoise;
uniform float uTime;
uniform float uOpacity;
uniform vec3 fogColor;
uniform float fogDensity;
uniform float uFogHeight;
uniform vec3 uMoonDir;
uniform vec3 uFogMoon;
varying vec2 vUv;
varying vec3 vWorld;
varying float vSeed;
vec3 swAirColor( vec3 rd ) {
	float g = max( dot( rd, uMoonDir ), 0.0 );
	return fogColor + uFogMoon * ( pow( g, 5.0 ) * 0.9 + pow( g, 48.0 ) * 0.6 );
}
void main() {
	vec2 p = vWorld.xz;
	float n1 = texture2D( uNoise, p * 0.012 + vec2( uTime * 0.0035, uTime * 0.0012 ) + vSeed * 7.0 ).g;
	float n2 = texture2D( uNoise, p * 0.045 + vec2( - uTime * 0.006, uTime * 0.002 ) + vSeed * 3.0 ).b;
	float shape = smoothstep( 0.18, 0.8, n1 * 0.8 + n2 * 0.2 );   // mostly the broad noise: banks of mist, not streaks
	float vert = smoothstep( 0.0, 0.5, vUv.y ) * ( 1.0 - smoothstep( 0.4, 1.0, vUv.y ) );
	float horiz = smoothstep( 0.0, 0.22, vUv.x ) * ( 1.0 - smoothstep( 0.78, 1.0, vUv.x ) );
	vec3 rd = normalize( vWorld - cameraPosition );
	float dist = distance( cameraPosition, vWorld );
	float nearFade = smoothstep( 6.0, 24.0, dist );
	float farFade = 1.0 - smoothstep( 150.0, 250.0, dist );
	float a = shape * vert * horiz * nearFade * farFade * uOpacity;
	vec3 col = swAirColor( rd ) * 1.12 + uFogMoon * 0.035;
	gl_FragColor = vec4( col, a );
}
`;

export function createMist(noise, list) {
	const material = new THREE.ShaderMaterial({
		uniforms: {
			uNoise: { value: noise },
			uTime: waterClock.uTime,
			uOpacity: { value: 0.32 },
			fogColor: { value: new THREE.Color() },
			fogDensity: { value: 0 },
			uFogHeight: { value: 20 },
		},
		vertexShader: MIST_VERT,
		fragmentShader: MIST_FRAG,
		transparent: true,
		depthWrite: false,
		fog: true,
	});
	const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), material, list.length);
	mesh.name = 'mist';
	mesh.frustumCulled = false;
	mesh.renderOrder = 10;
	list.forEach((m, i) => {
		_m.compose(_p.set(m.x, m.y, m.z), _q.identity(), _s.set(m.w, m.h, m.seed));
		mesh.setMatrixAt(i, _m);
	});
	mesh.instanceMatrix.needsUpdate = true;
	return mesh;
}

/* ------------------------------------------------------------------ hummocks */

function mudTexture() {
	const s = 256, { canvas, ctx } = makeCanvas(s, s);
	const n1 = periodicNoise(7, 8), n2 = periodicNoise(19, 32);
	const img = ctx.createImageData(s, s);
	const base = [0x2a, 0x22, 0x1b], leaf = [0x4a, 0x33, 0x1e], moss = [0x2c, 0x3a, 0x24];
	for (let y = 0; y < s; y++) {
		for (let x = 0; x < s; x++) {
			const u = x / s, v = y / s;
			const a = n1(u * 8, v * 8), b = n2(u * 32, v * 32);
			const o = (y * s + x) * 4;
			for (let c = 0; c < 3; c++) {
				img.data[o + c] = Math.min(255, base[c] * (1 + a * 0.35) + Math.max(b, 0) * 0.9 * leaf[c] + Math.max(-b, 0) * 0.5 * moss[c]);
			}
			img.data[o + 3] = 255;
		}
	}
	ctx.putImageData(img, 0, 0);
	return canvasTexture(canvas);
}

export function createHummocks(list) {
	const material = new THREE.MeshStandardMaterial({ map: mudTexture(), roughness: 1, metalness: 0 });
	const group = new THREE.Group();
	group.name = 'hummocks';
	const noise = periodicNoise(61, 16);
	list.forEach((h, k) => {
		const rings = 9, segs = 40, pos = [], uv = [], idx = [];
		for (let j = 0; j <= rings; j++) {
			const r = (j / rings) * h.r;
			for (let i = 0; i <= segs; i++) {
				const a = (i / segs) * TAU;
				const x = Math.cos(a) * r, z = Math.sin(a) * r;
				const edge = 1 - (r / h.r) ** 2;
				const y = -0.06 + (h.h + 0.06) * Math.pow(Math.max(edge, 0), 0.9) * (0.72 + 0.56 * noise(x * 0.09 + k * 7.0, z * 0.09)) - 0.0;
				pos.push(x, y, z);
				uv.push(x * 0.12, z * 0.12);
			}
		}
		for (let j = 0; j < rings; j++) {
			for (let i = 0; i < segs; i++) {
				const a = j * (segs + 1) + i, b = a + segs + 1;
				idx.push(a, a + 1, b, a + 1, b + 1, b);
			}
		}
		const g = new THREE.BufferGeometry();
		g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
		g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
		g.setIndex(idx);
		g.computeVertexNormals();
		const m = new THREE.Mesh(g, material);
		m.position.set(h.x, 0, h.z);
		m.receiveShadow = true;
		group.add(m);
	});
	return group;
}
