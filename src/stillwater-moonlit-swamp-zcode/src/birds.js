// A few birds crossing the sky, now and then. One instanced mesh, wings folded in
// the vertex shader, an echelon trailing behind the leader like ibis over water.
import * as THREE from 'three';
import { patch } from './fog.js';
import { makeRng } from './util.js';

export const birdClock = { uTime: { value: 0 } };

function birdGeometry() {
	const pos = [], wing = [];
	const tri = (a, b, c, w) => {
		pos.push(...a, ...b, ...c);
		wing.push(w, w, w);
	};
	// body, nose to tail along +x, slim in plan and in profile
	const nose = [0.5, 0, 0], tail = [-0.5, 0.03, 0], top = [0.02, 0.07, 0], bot = [0.02, -0.05, 0];
	const left = [0, 0, 0.07], right = [0, 0, -0.07];
	tri(nose, tail, top, 0); tri(nose, top, left, 0); tri(top, tail, left, 0);
	tri(top, nose, right, 0); tri(tail, top, right, 0);
	tri(nose, bot, tail, 0); tri(nose, left, bot, 0); tri(left, tail, bot, 0);
	tri(bot, nose, right, 0); tri(tail, bot, right, 0);
	// wings: long tapered blades from the shoulder to a tip well behind it
	tri([0.14, 0, 0.05], [-0.2, 0, 0.05], [-0.22, 0, 1.75], 1);
	tri([-0.2, 0, 0.05], [-0.44, 0, 0.05], [-0.22, 0, 1.75], 1);
	tri([0.14, 0, -0.05], [-0.22, 0, -1.75], [-0.2, 0, -0.05], 1);
	tri([-0.2, 0, -0.05], [-0.22, 0, -1.75], [-0.44, 0, -0.05], 1);
	const g = new THREE.BufferGeometry();
	g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
	g.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(pos.length).fill(0), 3));
	g.setAttribute('aWing', new THREE.Float32BufferAttribute(wing, 1));
	return g;
}

export function createFlock(count = 7) {
	const rng = makeRng(404);
	const material = new THREE.MeshBasicMaterial({ color: '#0c0f16', side: THREE.DoubleSide });
	patch(material, 'bird', (shader) => {
		shader.uniforms.uTime = birdClock.uTime;
		shader.vertexShader = shader.vertexShader
			.replace('#include <common>', '#include <common>\nuniform float uTime;\nattribute float aWing;\nattribute float aPhase;')
			.replace('#include <begin_vertex>', `#include <begin_vertex>
{
	// slow, deep wingbeats with a long glide between bursts
	float cycle = uTime * 0.42 + aPhase;
	float burst = smoothstep( 0.0, 0.12, fract( cycle ) ) * ( 1.0 - smoothstep( 0.62, 0.78, fract( cycle ) ) );
	float flap = sin( cycle * 46.0 ) * 0.72 * burst + 0.14;
	transformed.y += abs( transformed.z ) * sin( flap ) * aWing;
	transformed.z *= cos( flap ) * aWing + ( 1.0 - aWing );
}`);
	});
	const geometry = birdGeometry();
	const mesh = new THREE.InstancedMesh(geometry, material, count);
	mesh.name = 'birds';
	mesh.frustumCulled = false;
	mesh.count = 0;
	const phase = new Float32Array(count);
	for (let i = 0; i < count; i++) phase[i] = i * 1.9 + rng() * 0.6;
	geometry.setAttribute('aPhase', new THREE.InstancedBufferAttribute(phase, 1));

	const flight = { active: false, t: 0, dur: 0, next: 26, origin: new THREE.Vector3(), dir: new THREE.Vector3(1, 0, 0), speed: 9, lateral: 1 };
	const _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(0.62, 0.62, 0.62);
	const _up = new THREE.Vector3(0, 1, 0), _side = new THREE.Vector3(), _across = new THREE.Vector3();

	const launch = (boat, heading) => {
		flight.active = true;
		flight.t = 0;
		flight.lateral = rng() < 0.5 ? 1 : -1;
		flight.speed = rng.range(7.5, 10.5);
		// set off ahead and to one side, and cut across the channel ahead of the boat
		_across.set(-heading.z, 0, heading.x).multiplyScalar(flight.lateral);
		flight.origin.copy(boat).addScaledVector(heading, rng.range(40, 70)).addScaledVector(_across, rng.range(34, 60));
		flight.origin.y = rng.range(9, 22);
		flight.dir.copy(_across).multiplyScalar(-1).addScaledVector(heading, rng.range(-0.15, 0.45)).normalize();
		flight.dur = rng.range(110, 150) / flight.speed;
		mesh.count = count;
	};

	return {
		mesh,
		launch: (boat, heading) => launch(boat, heading),
		/** heading: the boat's forward direction, to put the crossing in front of the camera. */
		update(dt, boat, heading) {
			if (!flight.active) {
				flight.next -= dt;
				if (flight.next <= 0) launch(boat, heading);
				return;
			}
			flight.t += dt;
			if (flight.t > flight.dur + count * 0.42) {
				flight.active = false;
				flight.next = rng.range(50, 110);
				mesh.count = 0;
				return;
			}
			_side.crossVectors(flight.dir, _up).normalize();
			_q.setFromUnitVectors(new THREE.Vector3(1, 0, 0), flight.dir);
			for (let i = 0; i < count; i++) {
				const lag = i * 0.42;
				const along = Math.max(0, flight.t - lag) * flight.speed;
				_p.copy(flight.origin)
					.addScaledVector(flight.dir, along)
					.addScaledVector(_side, (i % 2 ? -1 : 1) * (0.6 + i * 0.9))
					.addScaledVector(_up, Math.sin(i * 1.3) * 0.8 + Math.sin(flight.t * 0.5 + i) * 0.5);
				_m.compose(_p, _q, _s);
				mesh.setMatrixAt(i, _m);
			}
			mesh.instanceMatrix.needsUpdate = true;
		},
	};
}
