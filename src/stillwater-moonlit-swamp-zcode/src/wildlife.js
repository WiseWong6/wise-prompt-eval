// The resident of Heron Bay. A great blue heron stands in the shallows among the
// lilies, surveying the water, until the boat drifts too close: then the neck
// shoots out, the wings open, and it is gone across the channel in a few slow beats.
import * as THREE from 'three';
import { patch } from './fog.js';
import { clamp, damp, lerp, smoothstep } from './util.js';

const UP = new THREE.Vector3(0, 1, 0);
const _v = new THREE.Vector3();

function rimMaterial(options, key) {
	const m = new THREE.MeshStandardMaterial(options);
	m.userData.uniforms = { uRimColor: { value: new THREE.Color('#a9c0e0') }, uRim: { value: 0.6 } };
	return patch(m, key, (shader) => {
		shader.fragmentShader = shader.fragmentShader
			.replace('#include <common>', '#include <common>\nuniform vec3 uRimColor;\nuniform float uRim;')
			.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
{
	vec3 swV = normalize( vViewPosition );
	vec3 swL = normalize( ( viewMatrix * vec4( uMoonDir, 0.0 ) ).xyz );
	float swBack = pow( max( dot( - swV, swL ), 0.0 ), 3.0 );
	float swEdge = pow( 1.0 - abs( dot( normal, swV ) ), 3.0 );
	reflectedLight.indirectDiffuse += diffuseColor.rgb * uRimColor * ( swEdge * ( 0.12 + 0.88 * swBack ) * uRim );
}`);
	});
}

function wingGeometry() {
	// a tapered blade drawn in the XY plane, then laid flat: x runs nose → tail, y runs outward
	const s = new THREE.Shape();
	s.moveTo(0.14, 0);
	s.lineTo(-0.18, 0);
	s.lineTo(-0.4, 0.86);
	s.lineTo(-0.28, 0.9);
	s.lineTo(0.02, 0.36);
	s.closePath();
	const g = new THREE.ShapeGeometry(s);
	g.rotateX(Math.PI / 2);   // (x, y, 0) → (x, 0, y): outward is now +z
	return g;
}

export function createHeron(stand, seed = 0) {
	const root = new THREE.Group();
	root.name = 'heron';
	root.scale.setScalar(1.1);   // a great blue heron stands a little over a metre
	const feather = rimMaterial({ color: '#5d6875', roughness: 0.88 }, 'heron');
	const mantle = rimMaterial({ color: '#3d4651', roughness: 0.9, side: THREE.DoubleSide }, 'heron-wing');
	const leg = new THREE.MeshStandardMaterial({ color: '#22252a', roughness: 0.8 });
	const beak = new THREE.MeshStandardMaterial({ color: '#8a7638', roughness: 0.55 });

	const add = (parent, geometry, material, x = 0, y = 0, z = 0) => {
		const m = new THREE.Mesh(geometry, material);
		m.position.set(x, y, z);
		parent.add(m);
		return m;
	};
	const sphere = (sx, sy, sz) => {
		const g = new THREE.SphereGeometry(1, 14, 10);
		g.scale(sx, sy, sz);
		return g;
	};

	// --- body, folded wings, tail ---
	const trunk = new THREE.Group();
	trunk.position.y = 0.68;
	root.add(trunk);
	const body = add(trunk, sphere(0.34, 0.125, 0.125), feather, 0.02, 0.03, 0);
	body.rotation.z = 0.14;
	const cloak = add(trunk, sphere(0.29, 0.085, 0.145), mantle, -0.03, 0.09, 0);
	cloak.rotation.z = 0.1;
	const tail = add(trunk, new THREE.ConeGeometry(0.045, 0.32, 6), mantle, -0.4, 0.03, 0);
	tail.rotation.z = Math.PI / 2 - 0.15;

	// --- neck and head, on a pivot at the shoulders ---
	const neck = new THREE.Group();
	neck.position.set(0.25, 0.12, 0);
	trunk.add(neck);
	const curve = new THREE.CatmullRomCurve3([
		new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.08, 0.13, 0), new THREE.Vector3(0.035, 0.27, 0), new THREE.Vector3(0.1, 0.4, 0),
	]);
	add(neck, new THREE.TubeGeometry(curve, 14, 0.026, 7), feather);
	const head = add(neck, sphere(0.072, 0.042, 0.04), feather, 0.125, 0.41, 0);
	const bill = add(head, new THREE.ConeGeometry(0.013, 0.29, 6), beak, 0.18, -0.006, 0);
	bill.rotation.z = -Math.PI / 2 - 0.07;

	// --- legs, on pivots at the hips ---
	const legs = [1, -1].map((side) => {
		const pivot = new THREE.Group();
		pivot.position.set(0, 0.58, side * 0.05);
		root.add(pivot);
		add(pivot, new THREE.CylinderGeometry(0.009, 0.011, 0.6, 6), leg, 0, -0.3, 0);
		add(pivot, new THREE.BoxGeometry(0.11, 0.012, 0.05), leg, 0.035, -0.6, 0);
		return pivot;
	});

	// --- wings, on pivots at the shoulders; folded away until needed ---
	const wingGeo = wingGeometry();
	const wings = [1, -1].map((side) => {
		const pivot = new THREE.Group();
		pivot.position.set(0.03, 0.13, side * 0.13);
		pivot.scale.z = side;
		const w = add(pivot, wingGeo, mantle);
		w.castShadow = false;
		trunk.add(pivot);
		return pivot;
	});
	const setWings = (angle, visible = true) => {
		wings[0].rotation.x = -angle;
		wings[1].rotation.x = angle;
		for (const w of wings) w.visible = visible;
	};

	// --- behaviour ---
	const standPos = new THREE.Vector3(stand.x, 0, stand.z);
	const heading = new THREE.Vector3(1, 0, 0);
	const mode = { name: 'stand', t: 0 };
	root.position.copy(standPos);
	root.rotation.y = stand.yaw;

	const liftOff = (boat, boatFwd) => {
		_v.copy(root.position).sub(boat).setY(0).normalize();
		heading.copy(_v).multiplyScalar(0.6).addScaledVector(boatFwd, 0.8).normalize();
		mode.name = 'alert';
		mode.t = 0;
	};
	const settle = () => {
		root.position.copy(standPos);
		root.rotation.y = stand.yaw;
		root.visible = true;
		neck.rotation.set(0, 0, 0);
		head.rotation.set(0, 0, 0);
		for (const l of legs) l.rotation.set(0, 0, 0);
		setWings(0, false);
		mode.name = 'stand';
		mode.t = 0;
	};
	setWings(0, false);

	return {
		group: root,
		get mode() { return mode.name; },
		update(dt, time, boat, boatFwd) {
			const range = boat.distanceTo(standPos);
			mode.t += dt;
			const t = mode.t;

			if (mode.name === 'stand') {
				// a slow survey of the water; every so often a preen towards the back
				neck.rotation.y = Math.sin(time * 0.37 + seed) * 0.34 + Math.sin(time * 0.11 + seed * 2) * 0.22;
				const preen = Math.max(0, Math.sin(time * 0.19 + seed * 3.1) - 0.93) / 0.07;
				neck.rotation.z = 0.05 * Math.sin(time * 0.23 + seed) - preen * 0.55;
				neck.rotation.x = preen * 0.9;
				trunk.position.y = 0.68 + 0.004 * Math.sin(time * 0.9 + seed);
				if (range < 11) liftOff(boat, boatFwd);
			} else if (mode.name === 'alert') {
				const k = smoothstep(0, 0.9, t);
				neck.rotation.set(0, 0, 0.3 * k);
				neck.rotation.y *= 1 - k;
				setWings(0.25 * k + Math.sin(time * 9) * 0.1 * k);
				if (t > 0.9) { mode.name = 'takeoff'; mode.t = 0; }
			} else if (mode.name === 'takeoff') {
				const k = clamp(t / 1.5, 0, 1);
				root.position.addScaledVector(heading, dt * lerp(0.6, 7.5, k));
				root.position.y = Math.max(0, (k - 0.4) * 2.6);
				root.rotation.y = Math.atan2(-heading.z, heading.x);
				const beat = Math.sin(time * 8.4);
				setWings(0.18 + beat * 0.82 * lerp(0.5, 1, k));
				for (const l of legs) l.rotation.z = -1.75 * smoothstep(0.45, 1.2, k);
				neck.rotation.z = damp(neck.rotation.z, -1.0, 3, dt);
				if (t > 1.5) { mode.name = 'fly'; mode.t = 0; }
			} else if (mode.name === 'fly') {
				const climb = 1 - Math.pow(1 - clamp(t / 7, 0, 1), 2);
				root.position.addScaledVector(heading, dt * 9.5);
				root.position.y = 1.1 + 12 * climb + 0.18 * Math.sin(t * 1.3);
				// beats and glides
				const c = (time * 0.34 + seed) % 1;
				const burst = smoothstep(0, 0.1, c) * (1 - smoothstep(0.5, 0.72, c));
				setWings(0.14 + Math.sin(time * 7.6) * 0.78 * burst);
				neck.rotation.z = damp(neck.rotation.z, -1.05, 2, dt);
				for (const l of legs) l.rotation.z = damp(l.rotation.z, -1.8, 2, dt);
				trunk.rotation.z = 0.16 * (1 - climb);
				if (t > 17 || range > 190) {
					root.visible = false;
					mode.name = 'gone';
					mode.t = 0;
				}
			} else if (range > 150) {
				trunk.rotation.z = 0;
				settle();
			}
		},
	};
}
