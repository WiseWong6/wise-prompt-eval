// The map. A closed, meandering channel through flooded forest: narrow reaches
// that open into wide bends, trees thickest off the banks, lilies gathered in
// drifts along the shore, mist lying in the bends.
import * as THREE from 'three';
import { TAU, clamp, lerp, smoothstep, makeRng, writeMatrix, noise2, Grid } from './util.js';
import { makeKnees } from './trees.js';

// Stern to stern again. The boat starts at the first point, heading east.
const CONTROL = [
  [-12, 0], [58, -14], [122, -52], [152, -112], [112, -164], [42, -154],
  [-18, -124], [-90, -136], [-152, -94], [-154, -30], [-104, 12], [-52, 14],
];
const POOLS = [[0.19, 0.062], [0.5, 0.085], [0.8, 0.05]];   // where the channel widens
const SAMPLES = 1400;
const BAND = 185;            // no trees further than this from the channel; fog hides the rest

export const halfWidth = (u) => {
  let w = 6.0;
  for (const [c, s] of POOLS) {
    let d = Math.abs(u - c);
    d = Math.min(d, 1 - d);
    w += 9.4 * Math.exp(-(d * d) / (s * s));
  }
  return w;
};

export function createWorld(seed) {
	const rng = makeRng(seed);
	const curve = new THREE.CatmullRomCurve3(CONTROL.map(([x, z]) => new THREE.Vector3(x, 0, z)), true, 'centripetal');
	curve.arcLengthDivisions = 4000;
	const length = curve.getLength();

	// centre of the loop, for the tree scatter
	let ox = 0, oz = 0;
	for (const [x, z] of CONTROL) { ox += x / CONTROL.length; oz += z / CONTROL.length; }
	const extent = Math.max(...CONTROL.map(([x, z]) => Math.hypot(x - ox, z - oz))) + BAND;

	const px = new Float32Array(SAMPLES + 1), pz = new Float32Array(SAMPLES + 1);
	const tx = new Float32Array(SAMPLES + 1), tz = new Float32Array(SAMPLES + 1);
	const pathGrid = new Grid(48);
	for (let i = 0; i <= SAMPLES; i++) {
		const u = i / SAMPLES;
		const p = curve.getPointAt(u), t = curve.getTangentAt(u);
		px[i] = p.x; pz[i] = p.z;
		tx[i] = t.x; tz[i] = t.z;
		pathGrid.add(p.x, p.z, i);
	}
	// right-hand bank direction of a heading in the xz plane
	const rightOf = (dx, dz) => [-dz, dx];

	/** Nearest point of the channel: distance, arc position, and signed offset (+ is starboard). */
	const nearestPath = (x, z) => {
		let best = Infinity, bi = 0;
		const visit = (i) => {
			const d = Math.hypot(px[i] - x, pz[i] - z);
			if (d < best) { best = d; bi = i; }
		};
		pathGrid.query(x, z, 96, visit);
		if (best === Infinity) pathGrid.query(x, z, 192, visit);
		const [rx, rz] = rightOf(tx[bi], tz[bi]);
		return { d: best, u: bi / SAMPLES, s: (bi / SAMPLES) * length, lat: (x - px[bi]) * rx + (z - pz[bi]) * rz };
	};
	const frame = (u) => {
		const i = Math.min(SAMPLES, Math.max(0, Math.round(u * SAMPLES)));
		const [rx, rz] = rightOf(tx[i], tz[i]);
		return { x: px[i], z: pz[i], tx: tx[i], tz: tz[i], rx, rz, w: halfWidth(i / SAMPLES) };
	};

	/* ------------------------------------------------------------ trees */

	const trees = [];
	const treeGrid = new Grid(4);
	const addTree = (x, z, v, yaw, sx, sy, knees = true) => {
		const matrix = new Float32Array(16);
		writeMatrix(matrix, 0, x, 0, z, 0, yaw, 0, sx, sy, sx);
		const t = {
			x, z, yaw, sx, sy, v, matrix, level: 2,
			r: 0.95 * sx,                         // trunk radius at the waterline
			knees: v < 3 && knees ? makeKnees(rng, rng() < 0.6 ? 9 : 4, 5.2 * sx) : null,
		};
		trees.push(t);
		treeGrid.add(x, z, t);
		return t;
	};
	const crowded = (x, z, gap) => {
		let hit = false;
		treeGrid.query(x, z, gap, (t) => {
			if (Math.hypot(t.x - x, t.z - z) < gap) hit = true;
		});
		return hit;
	};

	const start = frame(0);
	const [srx, srz] = rightOf(start.tx, start.tz);
	// Composed by hand for the opening shot: two trunks the camera peers between,
	// the bank behind the boat, and a snag to break the skyline.
	const hero = [
		[10.25, 8.15, 1, 0.5, 1.16, 1.1], [6.05, 10.9, 0, 2.1, 1.06, 1.0], [0.5, 9.2, 2, 4.0, 0.98, 0.98],
		[4.5, -9.4, 0, 1.2, 1.12, 1.2], [13.5, -8.6, 3, 2.6, 1.0, 1.0], [-4.0, -8.8, 2, 5.1, 1.0, 1.08],
	];
	for (const [hx, hz, v, yaw, sx, sy] of hero) {
		addTree(start.x + start.tx * hx + srx * hz, start.z + start.tz * hx + srz * hz, v, yaw, sx, sy);
	}

	for (let tries = 0; tries < 900000 && trees.length < 4200; tries++) {
		const a = rng() * TAU, rr = Math.sqrt(rng()) * extent;
		const x = ox + Math.cos(a) * rr, z = oz + Math.sin(a) * rr;
		const near = nearestPath(x, z);
		if (near.d > BAND) continue;
		const snag = rng() < 0.085;
		const v = snag ? 3 : rng.int(3);
		const minD = snag ? halfWidth(near.u) + 1.2 : Math.max(halfWidth(near.u) + 1.2, 8.4);
		if (near.d < minD) continue;
		// keep the opening shot's bank clear of chance trunks
		if ((near.s < 17 || near.s > length - 6) && near.lat > 4.2 && near.lat < 15.5) continue;
		const grove = smoothstep(-0.3, 0.5, noise2(x * 0.021 + 40, z * 0.021) + 0.4 * noise2(x * 0.07, z * 0.07 + 9));
		if (rng() > 0.2 + 0.8 * grove) continue;
		const gap = lerp(7.2, 4.4, grove) * (snag ? 0.6 : 1);
		if (crowded(x, z, gap)) continue;
		addTree(x, z, v, rng() * TAU, rng.range(0.84, 1.24), snag ? rng.range(0.8, 1.3) : rng.range(0.8, 1.22));
	}

	/* ------------------------------------------------------------ lily pads */

	const pads = [];
	const tint = { rust: new THREE.Color(1.2, 0.86, 0.72), pale: new THREE.Color(1.22, 1.24, 1.1), deep: new THREE.Color(0.72, 0.86, 0.78) };
	const blockedByTrunk = (x, z) => {
		let hit = false;
		treeGrid.query(x, z, 3, (t) => {
			if (Math.hypot(t.x - x, t.z - z) < t.r * 1.9 + 0.5) hit = true;
		});
		return hit;
	};
	const pushPad = (x, z, size = 1) => {
		if (blockedByTrunk(x, z)) return;
		const kind = rng();
		pads.push({
			x, z,
			r: rng.range(0.17, 0.4) * size,
			yaw: rng() * TAU,
			tx: rng.range(-0.085, 0.085), tz: rng.range(-0.085, 0.085),   // no pad lies perfectly flat
			tint: kind < 0.22 ? tint.rust : kind < 0.42 ? tint.pale : tint.deep,
			k: rng.range(0.25, 0.85),
			phase: rng(),
		});
	};
	for (let s = 0; s < length; s += 0.95) {
		const f = frame(s / length);
		const [rx, rz] = rightOf(f.tx, f.tz);
		for (const side of [1, -1]) {
			for (let o = f.w - 2.6; o < f.w + 9.5; o += 0.82) {
				const along = s + rng.range(-0.45, 0.45);
				const off = side * (o + rng.range(-0.4, 0.4));
				const x = f.x + f.tx * (along - s) + rx * off, z = f.z + f.tz * (along - s) + rz * off;
				// drifts of lilies, thickest off the bank, thinning into the channel
				const drift = smoothstep(0.4, 0.8, 0.5 + 0.5 * noise2(x * 0.043, z * 0.043) + 0.3 * noise2(x * 0.13 + 7, z * 0.13));
				if (rng() > drift * 0.94 * (o < f.w + 0.5 ? 1 : 0.82)) continue;
				pushPad(x, z, o > f.w ? rng.range(0.85, 1.15) : rng.range(0.6, 0.95));
			}
		}
		if (f.w > 5.4 && rng() < 0.1) {
			const off = rng.range(-(f.w - 2.6), f.w - 2.6);
			pushPad(f.x + rx * off, f.z + rz * off, rng.range(0.5, 0.8));   // a stray, drifted into the channel
		}
	}

	/* ------------------------------------------------------------ mist and hummocks */

	const mist = [];
	for (let i = 0; i < 190; i++) {
		const f = frame(rng());
		const off = rng.range(-34, 34);
		const sheet = i % 3 === 0;   // a low sheet lying on the water, or a soft bank between the trunks
		mist.push({
			x: f.x + f.rx * off + rng.range(-6, 6), z: f.z + f.rz * off + rng.range(-6, 6),
			y: sheet ? rng.range(0.2, 0.6) : rng.range(0.8, 3.4),
			w: sheet ? rng.range(50, 110) : rng.range(26, 66),
			h: sheet ? rng.range(2.2, 4) : rng.range(5, 12),
			seed: rng() * 100,
		});
	}

	const hummocks = [];
	for (let tries = 0; tries < 4000 && hummocks.length < 11; tries++) {
		const t = trees[rng.int(trees.length)];
		if (t.v === 3) continue;
		const near = nearestPath(t.x, t.z);
		const s = near.u * length;
		if (near.lat < 8.6 || near.lat > 16 || s < 70) continue;
		if (hummocks.some((h) => Math.hypot(h.x - t.x, h.z - t.z) < 46)) continue;
		const r = clamp(near.lat - halfWidth(near.u) - 0.8, 2.6, 7.5);
		hummocks.push({ x: t.x, z: t.z, r, h: rng.range(0.28, 0.75) });
	}

	// Herons keep a few stations along the banks, in the shallows where the boat will pass close by.
	const heronStands = [0.17, 0.46, 0.74].map((u, i) => {
		const f = frame(u);
		const side = i % 2 ? -1 : 1;
		const off = Math.min(f.w - 1.6, 7.2);
		return { x: f.x + f.rx * side * off, z: f.z + f.rz * side * off, yaw: rng() * TAU };
	});

	/** The trunks and shorelines nearest to a point, nearest first: scum collars for the water. */
	const foamNear = (x, z, count, out = []) => {
		out.length = 0;
		treeGrid.query(x, z, 26, (t) => {
			const d = Math.hypot(t.x - x, t.z - z);
			if (d < 26) out.push({ x: t.x, z: t.z, r: t.r, k: 1, d, bank: false });
		});
		for (const h of hummocks) {
			const d = Math.hypot(h.x - x, h.z - z);
			if (d < 95) out.push({ x: h.x, z: h.z, r: h.r * 0.97, k: 0.9, d, bank: true });
		}
		out.sort((a, b) => (a.bank === b.bank ? a.d - b.d : a.bank ? -1 : 1));
		return out.slice(0, count);
	};

	/** Anything solid at head height near (x, z): used to keep the camera out of trunks. */
	const solidsNear = (x, z, radius, fn) => treeGrid.query(x, z, radius, fn);

	return {
		curve, length, trees, pads, mist, hummocks, heronStands, treeGrid,
		frame, nearestPath, foamNear, solidsNear,
		start,
	};
}
