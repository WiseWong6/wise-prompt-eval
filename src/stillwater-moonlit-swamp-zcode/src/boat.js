// Boat 86. A small weathered cabin boat lofted from stations: deep blue hull,
// a white wheelhouse with warm windows, a stern lamp, a mast, the usual clutter.
import * as THREE from 'three';
import { C, color } from './config.js';
import { smoothstep, sweepBar, mergeByMaterial } from './util.js';

const L = 7.6, B = 2.9, DECK = 0.2;

/** Hull lines: u runs stern (0) to bow (1), v keel (0) to sheer (1). */
const sheer = (u) => 0.8 + 0.34 * Math.pow(u, 2.8) + 0.06 * Math.pow(1 - u, 3);
const keel = (u) => -0.62 + 0.62 * Math.pow(Math.max(0, (u - 0.7) / 0.3), 2);
const beam = (u) => (B / 2) * Math.sqrt(Math.max(1 - Math.pow(Math.max(0, (u - 0.5) / 0.5), 2), 0)) * (0.86 + 0.14 * smoothstep(0, 0.28, u));   // a full forebody: a workboat, not a yacht
const xAt = (u) => -L / 2 + u * L;
function section(u, v) {
	const k = keel(u), s = sheer(u);
	return {
		y: k + (s - k) * Math.pow(v, 0.92),
		w: Math.max(beam(u) * Math.pow(Math.sin((v * Math.PI) / 2), 0.62) * (1 + 0.06 * v ** 3), 0.012),
	};
}
const vAtHeight = (u, y) => Math.pow((y - keel(u)) / (sheer(u) - keel(u)), 1 / 0.92);

function buffer(pos, nrm, uv, idx) {
	const g = new THREE.BufferGeometry();
	g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
	if (nrm) g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
	g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
	g.setIndex(idx);
	if (!nrm) g.computeVertexNormals();
	return g;
}

function hullSide(side) {
	const NS = 36, NV = 12, pos = [], uv = [], idx = [];
	for (let i = 0; i <= NS; i++) {
		const u = i / NS;
		for (let j = 0; j <= NV; j++) {
			const { y, w } = section(u, j / NV);
			pos.push(xAt(u), y, side * w);
			uv.push(side > 0 ? u : 1 - u, side > 0 ? 0.5 + (j / NV) * 0.5 : (j / NV) * 0.5);
		}
	}
	for (let i = 0; i < NS; i++) {
		for (let j = 0; j < NV; j++) {
			const a = i * (NV + 1) + j, b = a + NV + 1;
			if (side > 0) idx.push(a, b, b + 1, a, b + 1, a + 1);
			else idx.push(a, b + 1, b, a, a + 1, b + 1);
		}
	}
	return buffer(pos, null, uv, idx);
}

function transom() {
	const NV = 12, pos = [], uv = [], idx = [];
	for (let j = 0; j <= NV; j++) {
		const { y, w } = section(0, j / NV);
		pos.push(-L / 2, y, -w, -L / 2, y, w);
		// the transom reads a plain patch in the middle of the paint, clear of both numbers
		const half = (w / section(0, 1).w) * 0.2;
		uv.push(0.5 - half, 0.76 + (j / NV) * 0.18, 0.5 + half, 0.76 + (j / NV) * 0.18);
	}
	for (let j = 0; j < NV; j++) {
		const a = j * 2;
		idx.push(a, a + 1, a + 3, a, a + 3, a + 2);
	}
	return buffer(pos, null, uv, idx);
}

function deck() {
	const NS = 36, pos = [], uv = [], idx = [];
	for (let i = 0; i <= NS; i++) {
		const u = (i / NS) * 0.985;
		const { w } = section(u, vAtHeight(u, DECK));
		pos.push(xAt(u), DECK, -w, xAt(u), DECK, w);
		uv.push(0, u * 3, 1.45, u * 3);
	}
	for (let i = 0; i < NS; i++) {
		const a = i * 2;
		idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
	}
	const nrm = new Array(pos.length);
	for (let i = 0; i < nrm.length; i += 3) {
		nrm[i] = 0;
		nrm[i + 1] = 1;
		nrm[i + 2] = 0;
	}
	return buffer(pos, nrm, uv, idx);
}

export function createBoat(tex) {
	const group = new THREE.Group();
	group.name = 'boat';
	const M = {
		hull: new THREE.MeshStandardMaterial({ map: tex.hull, roughness: 0.52, metalness: 0.04, side: THREE.DoubleSide }),
		cabin: new THREE.MeshStandardMaterial({ map: tex.cabin, roughness: 0.6 }),
		roof: new THREE.MeshStandardMaterial({ color: color('#a9a498'), roughness: 0.72 }),
		wood: new THREE.MeshStandardMaterial({ map: tex.deck, roughness: 0.86 }),
		paint: new THREE.MeshStandardMaterial({ color: color('#243328'), roughness: 0.6 }),
		dark: new THREE.MeshStandardMaterial({ color: color('#17181a'), roughness: 0.55, metalness: 0.35 }),
		steel: new THREE.MeshStandardMaterial({ color: color('#8b8f90'), roughness: 0.42, metalness: 0.7 }),
		rubber: new THREE.MeshStandardMaterial({ color: color(C.rubber), roughness: 0.95 }),
		rope: new THREE.MeshStandardMaterial({ color: color('#a08f6c'), roughness: 1 }),
		ring: new THREE.MeshStandardMaterial({ color: color(C.lifering), roughness: 0.8 }),
		glass: new THREE.MeshBasicMaterial({ map: tex.window, color: color(C.window).multiplyScalar(2.4) }),
		bulb: new THREE.MeshBasicMaterial({ color: color(C.lamp).multiplyScalar(4.5) }),
		mastBulb: new THREE.MeshBasicMaterial({ color: color('#ffe9c4').multiplyScalar(1.6) }),
		number: new THREE.MeshStandardMaterial({ map: tex.number, transparent: true, depthWrite: false, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2 }),
	};

	const add = (geometry, material, x = 0, y = 0, z = 0, shadow = true) => {
		const m = new THREE.Mesh(geometry, material);
		m.position.set(x, y, z);
		m.castShadow = shadow;
		m.receiveShadow = shadow;
		group.add(m);
		return m;
	};
	const box = (w, h, d, material, x, y, z) => add(new THREE.BoxGeometry(w, h, d), material, x, y, z);
	const pane = (w, h, material, x, y, z, ry) => {
		const m = add(new THREE.PlaneGeometry(w, h), material, x, y, z, false);
		m.rotation.y = ry;
		return m;
	};

	// --- hull, deck, rails ---
	add(hullSide(1), M.hull);
	add(hullSide(-1), M.hull);
	add(transom(), M.hull);
	add(deck(), M.wood);

	const gunwale = [];
	const along = (fn) => {
		for (let i = 0; i <= 36; i++) fn(i / 36);
	};
	along((u) => gunwale.push(new THREE.Vector3(xAt(u), sheer(u) + 0.015, -section(u, 1).w)));
	along((u) => gunwale.push(new THREE.Vector3(xAt(1 - u), sheer(1 - u) + 0.015, section(1 - u, 1).w)));
	add(sweepBar(gunwale, 0.14, 0.055), M.wood);
	for (const side of [1, -1]) {
		const pts = [];
		for (let i = 0; i <= 30; i++) {
			const u = 0.02 + (i / 30) * 0.93;
			pts.push(new THREE.Vector3(xAt(u), 0.33, side * (section(u, vAtHeight(u, 0.33)).w + 0.02)));
		}
		add(sweepBar(pts, 0.07, 0.1), M.wood);
	}

	// registration on the transom
	pane(0.68, 0.425, M.number, -L / 2 - 0.012, 0.5, 0, -Math.PI / 2);

	// --- wheelhouse. It has to sit inside the hull: at its forward end the hull is
	// only about 0.96 m of half-beam, so the house is 1.8 m wide and stops at x = 2.45. ---
	const CL = 2.5, CW = 1.8, cx = 1.2, base = DECK, wallH = 1.95;
	const hw = CW / 2;
	box(CL, wallH, CW, M.cabin, cx, base + wallH / 2, 0);
	box(CL + 0.32, 0.09, CW + 0.28, M.roof, cx - 0.04, base + wallH + 0.045, 0);
	box(CL + 0.32, 0.05, 0.07, M.paint, cx - 0.04, base + wallH + 0.1, hw + 0.1);
	box(CL + 0.32, 0.05, 0.07, M.paint, cx - 0.04, base + wallH + 0.1, -hw - 0.1);

	const windowAt = (w, h, x, y, z, ry) => {
		const frame = pane(w + 0.08, h + 0.08, M.dark, x, y, z, ry);
		const glass = pane(w, h, M.glass, x, y, z, ry);
		const off = new THREE.Vector3(Math.sin(ry), 0, Math.cos(ry));
		frame.position.addScaledVector(off, 0.006);
		glass.position.addScaledVector(off, 0.014);
	};
	const wy = base + 1.36, front = cx + CL / 2, aft = cx - CL / 2;
	windowAt(0.6, 0.6, front, wy, 0.44, Math.PI / 2);
	windowAt(0.6, 0.6, front, wy, -0.44, Math.PI / 2);
	windowAt(0.76, 0.58, cx + 0.15, wy, hw, 0);
	windowAt(0.76, 0.58, cx + 0.15, wy, -hw, Math.PI);
	windowAt(0.46, 0.5, cx - 0.72, wy + 0.1, hw, 0);
	windowAt(0.46, 0.5, cx - 0.72, wy + 0.1, -hw, Math.PI);

	// aft wall: door, a ring buoy
	box(0.05, 1.66, 0.66, M.paint, aft - 0.02, base + 0.84, 0.42);
	pane(0.26, 0.26, M.glass, aft - 0.05, base + 1.28, 0.42, -Math.PI / 2);
	const ring = add(new THREE.TorusGeometry(0.27, 0.07, 10, 22), M.ring, aft - 0.08, base + 1.3, -0.44);
	ring.rotation.y = Math.PI / 2;

	// stove pipe and a skylight hatch on the roof
	add(new THREE.CylinderGeometry(0.055, 0.055, 0.6, 10), M.dark, cx - 0.65, base + wallH + 0.34, -0.45);
	add(new THREE.CylinderGeometry(0.11, 0.05, 0.06, 10), M.dark, cx - 0.65, base + wallH + 0.66, -0.45);
	box(0.7, 0.12, 0.7, M.roof, cx + 0.5, base + wallH + 0.15, 0);

	// --- bow: mast, stay, foredeck gear ---
	const mastX = 3.05, mastH = 3.5;
	add(new THREE.CylinderGeometry(0.032, 0.05, mastH, 8), M.dark, mastX, base + mastH / 2, 0);
	const stay = new THREE.Vector3(L / 2 - 0.02, 1.1, 0);
	const masthead = new THREE.Vector3(mastX, base + mastH - 0.12, 0);
	const stayLen = masthead.distanceTo(stay);
	const stayMesh = add(new THREE.CylinderGeometry(0.006, 0.006, stayLen, 4), M.dark);
	stayMesh.position.copy(masthead).add(stay).multiplyScalar(0.5);
	stayMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), stay.clone().sub(masthead).normalize());
	add(new THREE.SphereGeometry(0.04, 10, 8), M.mastBulb, mastX, base + mastH + 0.03, 0, false);
	box(0.36, 0.14, 0.36, M.dark, 3.45, base + 0.07, 0);          // windlass
	add(new THREE.CylinderGeometry(0.2, 0.2, 0.1, 14), M.dark, 3.45, base + 0.19, 0).rotation.x = Math.PI / 2;

	// --- cockpit: bench, crate, bucket, a coil of line ---
	box(1.5, 0.07, 0.42, M.wood, -1.75, base + 0.45, -0.78);
	box(0.08, 0.45, 0.4, M.wood, -2.45, base + 0.225, -0.78);
	box(0.08, 0.45, 0.4, M.wood, -1.05, base + 0.225, -0.78);
	box(0.56, 0.4, 0.4, M.wood, -2.9, base + 0.2, 0.72).rotation.y = 0.18;
	add(new THREE.CylinderGeometry(0.15, 0.12, 0.32, 14), M.steel, -2.2, base + 0.16, 0.9);
	add(new THREE.TorusGeometry(0.2, 0.045, 8, 20), M.rope, -1.3, base + 0.05, 0.55).rotation.x = Math.PI / 2;
	add(new THREE.CylinderGeometry(0.022, 0.022, 2.6, 6), M.wood, -0.9, base + 0.1, -0.95).rotation.z = Math.PI / 2 - 0.03;

	// fenders
	for (const side of [1, -1]) {
		const u = 0.6;
		add(new THREE.TorusGeometry(0.3, 0.09, 10, 18), M.rubber, xAt(u), 0.5, side * (section(u, vAtHeight(u, 0.5)).w + 0.085));
	}

	// --- stern lamp: a bracket, an enamel shade, a bulb that is the warmest thing for miles ---
	const lamp = new THREE.Vector3(-L / 2 - 0.22, 2.42, -0.92);
	const pole = add(new THREE.CylinderGeometry(0.02, 0.025, 1.7, 8), M.dark);
	pole.position.set(-L / 2 - 0.1, 0.82 + 0.83, -0.92);
	pole.rotation.z = 0.14;
	add(new THREE.CylinderGeometry(0.035, 0.15, 0.12, 14, 1, true), M.paint, lamp.x, lamp.y + 0.09, lamp.z);
	add(new THREE.SphereGeometry(0.05, 12, 10), M.bulb, lamp.x, lamp.y, lamp.z, false);

	// --- light ---
	const cabinLight = new THREE.PointLight(color(C.lamp), 10, 0, 2);
	cabinLight.position.set(cx + 0.3, base + 1.45, 0);
	const sternLight = new THREE.PointLight(color(C.lamp), 4.5, 0, 2);
	sternLight.position.copy(lamp);
	group.add(cabinLight, sternLight);
	// every part above is static relative to the hull, so the whole boat collapses to a mesh per material
	mergeByMaterial(group);

	return {
		group,
		materials: M,
		lamp,
		lights: { cabinLight, sternLight },
		// point sources for the water shader (local space)
		lamps: [
			{ pos: lamp.clone(), color: color(C.lamp), intensity: 1.0, reach: 11 },
			{ pos: new THREE.Vector3(cx + 0.4, base + 1.4, 0), color: color(C.window), intensity: 0.85, reach: 9 },
		],
		length: L,
	};
}
