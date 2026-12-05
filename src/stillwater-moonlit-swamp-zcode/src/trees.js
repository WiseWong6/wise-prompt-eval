// Procedural bald cypress and the LOD machinery that places a few thousand of
// them without breaking a sweat.
//
// Three levels, all instanced, re-bucketed a few times a second by distance:
//   near  trunk, buttress, knees, branches, frond cards, moss cards
//   mid   low-poly trunk + branches, fewer and larger cards (one merged geometry)
//   far   crossed impostor cards, baked at start-up by photographing the mid level
import * as THREE from 'three';
import { color } from './config.js';
import { TAU, clamp, lerp, smoothstep, makeRng, writeMatrix } from './util.js';
import { patch } from './fog.js';

const Y = new THREE.Vector3(0, 1, 0);
const _m = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _m3 = new THREE.Matrix4();
const _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
const _dir = new THREE.Vector3();

/** Shared by the vertex shaders of things that sway. */
export const treeClock = { uTime: { value: 0 } };

const RIM_GLSL = /* glsl */ `
{
	vec3 swV = normalize( vViewPosition );
	vec3 swL = normalize( ( viewMatrix * vec4( uMoonDir, 0.0 ) ).xyz );
	float swBack = pow( max( dot( - swV, swL ), 0.0 ), 3.0 );
	float swEdge = pow( 1.0 - abs( dot( normal, swV ) ), 3.0 );
	reflectedLight.indirectDiffuse += diffuseColor.rgb * uRimColor * ( swEdge * ( 0.12 + 0.88 * swBack ) * uRim );
}
`;

const SWAY_GLSL = /* glsl */ `
#ifdef USE_INSTANCING
	vec3 swO = vec3( instanceMatrix[3].x, instanceMatrix[3].y, instanceMatrix[3].z );
	float swP = fract( sin( dot( swO.xz, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ) * 6.2831853;
	float swT = uTime * 0.85 + swP;
	float swW = SWAY_WEIGHT;
	transformed.x += ( sin( swT ) + 0.5 * sin( swT * 2.3 + 1.0 ) ) * swW * SWAY_AMP;
	transformed.z += cos( swT * 0.8 + 2.0 ) * swW * SWAY_AMP;
#endif
`;

/* ------------------------------------------------------------------ geometry */

function crossCards({ hang = false, horizontal = true } = {}) {
	const pos = [], nrm = [], uv = [];
	const quad = (a, b, c, d, n) => {
		for (const v of [a, b, c, a, c, d]) {
			pos.push(...v);
			nrm.push(...n);
		}
		uv.push(0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1);
	};
	if (hang) {
		quad([-0.5, -1, 0], [0.5, -1, 0], [0.5, 0, 0], [-0.5, 0, 0], [0, 0, 1]);
		quad([0, -1, -0.5], [0, -1, 0.5], [0, 0, 0.5], [0, 0, -0.5], [1, 0, 0]);
	} else {
		quad([-0.5, -0.5, 0], [0.5, -0.5, 0], [0.5, 0.5, 0], [-0.5, 0.5, 0], [0, 0, 1]);
		quad([0, -0.5, -0.5], [0, -0.5, 0.5], [0, 0.5, 0.5], [0, 0.5, -0.5], [1, 0, 0]);
		if (horizontal) quad([-0.5, 0, -0.5], [0.5, 0, -0.5], [0.5, 0, 0.5], [-0.5, 0, 0.5], [0, 1, 0]);
	}
	return geometry(pos, nrm, uv, null);
}

function geometry(pos, nrm, uv, col, index = null) {
	const g = new THREE.BufferGeometry();
	g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
	g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm ?? new Array(pos.length).fill(0), 3));
	g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
	if (!col) col = new Array((pos.length / 3) * 3).fill(1);
	g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
	if (index) g.setIndex(index);
	return g;
}

function withColor(g, value = 1) {
	const n = g.attributes.position.count;
	g.setAttribute('color', new THREE.Float32BufferAttribute(new Array(n * 3).fill(value), 3));
	return g;
}

/** Merge non-indexed geometry that all carries position / normal / uv / color. */
function mergeGeoms(list) {
	const parts = list.map((g) => (g.index ? g.toNonIndexed() : g));
	const total = parts.reduce((n, g) => n + g.attributes.position.count, 0);
	const out = new THREE.BufferGeometry();
	for (const name of ['position', 'normal', 'uv', 'color']) {
		const size = parts[0].attributes[name].itemSize;
		const arr = new Float32Array(total * size);
		let o = 0;
		for (const p of parts) {
			arr.set(p.attributes[name].array, o);
			o += p.attributes[name].array.length;
		}
		out.setAttribute(name, new THREE.BufferAttribute(arr, size));
	}
	return out;
}

/** Tapered tube from the origin along +Y, unit radius at the base, unit length. */
function branchTube(radial = 5) {
	const g = new THREE.CylinderGeometry(0.32, 1, 1, radial, 1, true);
	g.translate(0, 0.5, 0);
	return withColor(g, 0.82);
}

function kneeGeometry() {
	const pts = [[0.72, -0.3], [1.0, 0.0], [0.94, 0.3], [0.8, 0.6], [0.58, 0.84], [0.32, 0.97], [0.0, 1.0]].map(([x, y]) => new THREE.Vector2(x, y));
	const g = new THREE.LatheGeometry(pts, 7);
	const pos = g.attributes.position, n = pos.count, col = new Float32Array(n * 3);
	for (let i = 0; i < n; i++) {
		const y = pos.getY(i);
		const a = Math.atan2(pos.getZ(i), pos.getX(i));
		const k = 1 + 0.12 * Math.sin(a * 3.0 + y * 9.0) + 0.08 * Math.cos(a * 5.0 + 2.0);
		pos.setX(i, pos.getX(i) * k + 0.3 * Math.sin(Math.max(y, 0) * 2.4) * Math.max(y, 0));   // a knobby lean, never a straight peg
		pos.setZ(i, pos.getZ(i) * k);
		// wet root wood: darker than the trunk it belongs to, darkest at the waterline
		const ao = 0.2 + 0.4 * smoothstep(-0.25, 0.5, y);
		col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = ao;
	}
	g.setAttribute('color', new THREE.BufferAttribute(col, 3));
	g.computeVertexNormals();
	return g;
}

/**
 * Fluted, buttressed trunk. Rings are clustered low down where the shape is.
 * Shading is baked into vertex colours: dark in the flutes, stained at the waterline.
 */
function buildTrunk(v, radial, ys) {
	const { H, baseRadius: rb, flare, flareDepth, lobeAmp, lobes, lobePhase, leanX, leanZ, broken } = v;
	const pos = [], uv = [], col = [], idx = [];
	const lobe = (a) => Math.cos(lobes * a + lobePhase) + 0.28 * Math.cos(2 * lobes * a + lobePhase * 2.3 + 1.1);
	const axis = (y) => {
		const k = Math.max(y, 0) / H;
		return [leanX * k * k + Math.sin(y * 0.19 + lobePhase) * 0.09 * k, leanZ * k * k + Math.cos(y * 0.15 + lobePhase * 1.7) * 0.09 * k];
	};
	ys.forEach((y0, j) => {
		const y = clamp(y0, -1.5, H);
		const yy = Math.max(y, 0), k = y / H;
		const taper = 1 - 0.5 * Math.pow(clamp(k, 0, 1), 0.9);
		const f = 1 + flare * Math.exp(-yy / flareDepth);
		const g = lobeAmp * Math.exp(-yy / (flareDepth * 1.5));
		const g2 = Math.exp(-yy / (flareDepth * 1.5));
		const stain = 1 - 0.5 * (1 - smoothstep(-0.8, 1.1, y));
		const [ox, oz] = axis(y);
		const top = broken && j === ys.length - 1;
		for (let i = 0; i <= radial; i++) {
			const a = (i / radial) * TAU;
			const r = rb * taper * f * (1 + g * lobe(a));
			const jag = top ? 0.32 * Math.sin(a * 3.0 + lobePhase) + 0.22 * Math.cos(a * 5.0 + 1.3) : 0;
			pos.push(Math.cos(a) * r + ox, y + jag, Math.sin(a) * r + oz);
			uv.push((i / radial) * 3, y * 0.22);
			const flute = clamp(0.5 + 0.5 * lobe(a), 0, 1);
			const ao = stain * lerp(0.9, 0.4 + 0.64 * flute, g2);
			col.push(ao, ao, ao);
		}
	});
	const ring = radial + 1;
	for (let j = 0; j < ys.length - 1; j++) {
		for (let i = 0; i < radial; i++) {
			const a = j * ring + i, b = a + ring;
			idx.push(a, b, a + 1, b, b + 1, a + 1);
		}
	}
	// crown of the trunk: a point, or a splintered break
	const [tx, tz] = axis(H);
	const centre = pos.length / 3;
	pos.push(tx, broken ? H - 0.05 : H + 0.6, tz);
	uv.push(0.5, H * 0.22);
	col.push(0.9, 0.9, 0.9);
	const last = (ys.length - 1) * ring;
	for (let i = 0; i < radial; i++) idx.push(last + i, centre, last + i + 1);
	const g = geometry(pos, null, uv, col, idx);
	g.computeVertexNormals();
	return g;
}

/* ------------------------------------------------------------------ variants */

const HIGH_RINGS = [-1.5, -0.7, -0.15, 0.25, 0.7, 1.2, 1.8, 2.5, 3.3, 4.2, 5.2, 6.4, 7.8, 9.4, 11.2, 13.2, 15.4, 17.6, 19.4, 20];
const MID_RINGS = [-1.2, 0, 0.8, 2.0, 3.6, 5.8, 9, 13, 17, 20];

function makeVariant(seed, kind) {
	const rng = makeRng(seed);
	const snag = kind === 'snag';
	const v = {
		kind,
		H: snag ? rng.range(3.6, 6.8) : rng.range(17, 24),
		baseRadius: snag ? rng.range(0.62, 0.8) : rng.range(0.4, 0.52),
		flare: rng.range(0.72, 1.12),
		flareDepth: rng.range(1.0, 1.7),
		lobeAmp: rng.range(0.26, 0.36),
		lobes: 4 + rng.int(3),
		lobePhase: rng() * TAU,
		leanX: rng.range(-0.5, 0.5),
		leanZ: rng.range(-0.5, 0.5),
		broken: snag,
	};
	const scaleRings = (list) => list.map((y) => (y / 20) * v.H);
	v.trunkHigh = buildTrunk(v, snag ? 9 : 14, scaleRings(snag ? [-1.2, -0.3, 0.4, 1.2, 2.2, 3.4, 4.8, 6.2, 8, 20] : HIGH_RINGS));
	v.trunkMid = buildTrunk(v, 8, scaleRings(MID_RINGS));
	// where the trunk meets the water, averaged around the flutes
	v.waterRadius = v.baseRadius * (1 + v.flare * 0.5);

	const branches = [], fronds = [], moss = [];
	const axisAt = (y) => {
		const k = Math.max(y, 0) / v.H;
		return new THREE.Vector3(v.leanX * k * k + Math.sin(y * 0.19 + v.lobePhase) * 0.09 * k, y, v.leanZ * k * k + Math.cos(y * 0.15 + v.lobePhase * 1.7) * 0.09 * k);
	};
	const addBranch = (y, az, elev, len, r0) => {
		const yy = Math.max(y, 0);
		const rr = v.baseRadius * (1 - 0.5 * Math.pow(clamp(y / v.H, 0, 1), 0.9)) * (1 + v.flare * Math.exp(-yy / v.flareDepth) * 0.35);
		_dir.set(Math.cos(elev) * Math.cos(az), Math.sin(elev), Math.cos(elev) * Math.sin(az));
		const start = axisAt(y).addScaledVector(new THREE.Vector3(Math.cos(az), 0, Math.sin(az)), rr * 0.55);
		_q.setFromUnitVectors(Y, _dir);
		const m = new THREE.Matrix4().compose(start, _q, _s.set(r0, len, r0));
		branches.push(m);
		return { start, dir: _dir.clone(), len };
	};
	const addNode = (at, size, withMoss) => {
		const m = new THREE.Matrix4().compose(at, _q.setFromEuler(new THREE.Euler(rng.range(-0.3, 0.3), rng() * TAU, rng.range(-0.25, 0.25), 'YXZ')), _s.set(size, size * rng.range(0.75, 1.05), size));
		fronds.push(m);
		if (!withMoss) return;
		const strands = 1 + (rng() < 0.45 ? 1 : 0);
		for (let k = 0; k < strands; k++) {
			const top = at.clone().add(new THREE.Vector3(rng.range(-0.45, 0.45), -0.12, rng.range(-0.45, 0.45)));
			const L = lerp(1.1, 3.9, Math.pow(rng(), 1.6)), w = rng.range(0.34, 0.58);
			const mm = new THREE.Matrix4().compose(top, _q.setFromEuler(new THREE.Euler(0, rng() * TAU, 0)), _s.set(w, L, w));
			moss.push(mm);
		}
	};

	if (snag) {
		for (let k = 0; k < 1 + rng.int(2); k++) addBranch(rng.range(0.45, 0.85) * v.H, rng() * TAU, rng.range(0.5, 1.1), rng.range(0.6, 1.5), 0.07);
	} else {
		const n = 10 + rng.int(5);
		const crown = rng.range(0.34, 0.44);
		const reach = rng.range(3.6, 5.0);
		v.reach = reach;
		for (let i = 0; i < n; i++) {
			const f = n > 1 ? i / (n - 1) : 1;
			const y = lerp(crown * v.H, 0.96 * v.H, clamp(Math.pow(f, 0.8) + rng.range(-0.02, 0.02), 0, 1));
			const len = lerp(reach, 1.0, Math.pow(f, 0.85)) * rng.range(0.8, 1.2);
			const { start, dir } = addBranch(y, i * 2.39996 + rng.range(-0.4, 0.4), lerp(0.02, 0.5, f) + rng.range(-0.08, 0.12), len, 0.05 + 0.02 * len);
			const count = Math.max(2, Math.round(len / 1.15));
			for (let k = 0; k < count; k++) {
				const u = lerp(0.34, 1.08, k / (count - 1));
				const at = start.clone().addScaledVector(dir, len * u);
				at.x += rng.range(-0.3, 0.3);
				at.y += rng.range(-0.25, 0.2);
				at.z += rng.range(-0.3, 0.3);
				const size = lerp(1.35, 2.1, rng()) * (0.75 + 0.3 * len / 4.2) * (k === count - 1 ? 1.15 : 1);
				addNode(at, size, true);
			}
		}
	}

	const pack = (mats) => {
		const out = new Float32Array(mats.length * 16);
		mats.forEach((m, i) => m.toArray(out, i * 16));
		return out;
	};
	v.branchMats = pack(branches);
	v.frondMats = pack(fronds);
	v.mossMats = pack(moss);
	v.countB = branches.length;
	v.countF = fronds.length;
	v.countM = moss.length;

	// mid level: fewer, larger cards, merged with the trunk so each tree is three draws
	const grown = (m, k) => _m2.copy(m).scale(_s.set(k, k, k)).clone();
	const midParts = [v.trunkMid.toNonIndexed()];
	for (const m of branches) midParts.push(branchTube(4).clone().applyMatrix4(m));
	v.trunkMidMerged = mergeGeoms(midParts);
	if (!snag) {
		const card = crossCards();
		v.midFrond = mergeGeoms(fronds.filter((_, i) => i % 2 === 0).map((m) => card.clone().applyMatrix4(grown(m, 1.5))));
		v.midMoss = mergeGeoms(moss.filter((_, i) => i % 2 === 0).map((m) => crossCards({ hang: true }).clone().applyMatrix4(grown(m, 1.3))));
	}
	return v;
}

/* ------------------------------------------------------------------ materials */

function lit(options, key, hook, uniforms, Type = THREE.MeshStandardMaterial) {
	const m = new Type(options);
	m.userData.uniforms = uniforms;
	return patch(m, key, hook);
}

function createMaterials(tex) {
	const rim = { uRimColor: { value: color('#9db6dc') }, uRim: { value: 0.5 } };
	const addRim = (shader) => {
		shader.fragmentShader = shader.fragmentShader
			.replace('#include <common>', '#include <common>\nuniform vec3 uRimColor;\nuniform float uRim;')
			.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n${RIM_GLSL}`);
	};
	const sway = (weight, amp) => (shader) => {
		shader.uniforms.uTime = treeClock.uTime;
		shader.vertexShader = shader.vertexShader
			.replace('#include <common>', '#include <common>\nuniform float uTime;')
			.replace('#include <begin_vertex>', `#include <begin_vertex>\n#define SWAY_WEIGHT ${weight}\n#define SWAY_AMP ${amp}\n${SWAY_GLSL}`);
	};
	const bark = { map: tex.bark, vertexColors: true, roughness: 0.95, metalness: 0 };
	// Foliage and moss are Lambert on purpose. A flat dielectric card seen edge-on returns a
	// grazing Fresnel glare of the moon, which turned every backlit canopy to pale cardboard.
	const L = THREE.MeshLambertMaterial;
	const frond = { map: tex.frond, color: color('#4d5a4b'), side: THREE.DoubleSide };
	const tress = { map: tex.moss, color: color('#4b564b'), side: THREE.DoubleSide };
	return {
		bark: lit(bark, 'bark', addRim, rim),
		barkPlain: new THREE.MeshStandardMaterial(bark),
		// foliage at night is a silhouette with just enough form to read as needles
		leaf: lit({ ...frond, alphaTest: 0.36 }, 'leaf', (s) => { addRim(s); sway('( 0.55 - uv.y )', 0.035)(s); }, { ...rim, uRim: { value: 0.45 } }, L),
		moss: lit({ ...tress, alphaTest: 0.34 }, 'moss', (s) => { addRim(s); sway('( 1.0 - uv.y ) * ( 1.0 - uv.y )', 0.075)(s); }, { ...rim, uRim: { value: 0.3 } }, L),
		midLeaf: new L({ ...frond, alphaTest: 0.3 }),
		midMoss: new L({ ...tress, alphaTest: 0.28 }),
	};
}

/* ------------------------------------------------------------------ the field */

class InstanceSet {
	constructor(geometry, material, capacity, name) {
		this.capacity = capacity;
		this.mesh = new THREE.InstancedMesh(geometry, material, capacity);
		this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
		this.mesh.frustumCulled = false;
		this.mesh.name = name;
		this.mesh.count = 0;
	}
	put(i, matrix) {
		matrix.toArray(this.mesh.instanceMatrix.array, i * 16);
	}
	finish(count) {
		this.mesh.count = Math.min(count, this.capacity);
		if (this.mesh.count > 0) this.mesh.instanceMatrix.needsUpdate = true;
	}
}

export const CAP = { high: 72, mid: 520 };

export function createTrees(tex, { near, far }) {
	const variants = [makeVariant(101, 'cypress'), makeVariant(202, 'cypress'), makeVariant(303, 'cypress'), makeVariant(404, 'snag')];
	const materials = createMaterials(tex);
	const group = new THREE.Group();
	group.name = 'trees';
	const trees = { group, variants, materials, near, far, list: [], meshes: {}, impostorFade: [48, 66] };

	const cards = crossCards(), hang = crossCards({ hang: true });
	const knee = kneeGeometry();
	const branch = branchTube();

	trees.setTrees = (list) => {
		trees.list = list;
		const cypress = variants.filter((v) => v.kind !== 'snag');
		const parts = CAP.high * cypress.length;
		trees.meshes.branches = new InstanceSet(branch, materials.bark, parts * 18, 'branches');
		trees.meshes.fronds = new InstanceSet(cards, materials.leaf, parts * 80, 'fronds');
		trees.meshes.moss = new InstanceSet(hang, materials.moss, parts * 110, 'moss');
		trees.meshes.knees = new InstanceSet(knee, materials.bark, CAP.high * 16, 'knees');
		trees.meshes.knees.mesh.castShadow = true;
		trees.meshes.branches.mesh.castShadow = true;
		group.add(trees.meshes.branches.mesh, trees.meshes.fronds.mesh, trees.meshes.moss.mesh, trees.meshes.knees.mesh);

		variants.forEach((v, i) => {
			v.high = new InstanceSet(v.trunkHigh, materials.bark, CAP.high, `trunk-hi-${i}`);
			v.mid = new InstanceSet(v.trunkMidMerged, materials.bark, CAP.mid, `trunk-mid-${i}`);
			v.high.mesh.castShadow = true;
			v.mid.mesh.castShadow = true;
			group.add(v.high.mesh, v.mid.mesh);
			if (v.midFrond) {
				v.midLeaf = new InstanceSet(v.midFrond, materials.midLeaf, CAP.mid, `leaf-mid-${i}`);
				v.midMoss = new InstanceSet(v.midMoss, materials.midMoss, CAP.mid, `moss-mid-${i}`);
				group.add(v.midLeaf.mesh, v.midMoss.mesh);
			}
		});
	};

	/** Photograph each variant once; the far level is these on crossed cards. */
	trees.bakeImpostors = (renderer, lights) => {
		const W = 256, H = 512;
		const scene = new THREE.Scene();
		const hemi = new THREE.HemisphereLight(lights.hemiSky, lights.hemiGround, lights.hemi);
		const sun = new THREE.DirectionalLight(lights.moonColor, lights.moon);
		sun.position.set(16, 11, -20);
		scene.add(hemi, sun);
		const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 90);
		const old = { target: renderer.getRenderTarget(), color: new THREE.Color(), shadow: renderer.shadowMap.autoUpdate };
		renderer.getClearColor(old.color);
		old.alpha = renderer.getClearAlpha();
		variants.forEach((v, i) => {
			const w = 2 * Math.max((v.reach ?? 1.6) + 1.5, (v.H + 2.6) / 2), h = w * 2, y0 = -0.8;
			cam.left = -w / 2; cam.right = w / 2; cam.bottom = y0; cam.top = y0 + h;
			cam.position.set(0, y0 + h / 2, -40);
			cam.lookAt(0, y0 + h / 2, 0);
			cam.updateProjectionMatrix();
			cam.updateMatrixWorld();
			const rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType });
			rt.texture.generateMipmaps = true;
			rt.texture.minFilter = THREE.LinearMipmapLinearFilter;
			const stand = new THREE.Group();
			stand.add(new THREE.Mesh(v.trunkMidMerged, materials.barkPlain));
			if (v.midFrond) stand.add(new THREE.Mesh(v.midFrond, materials.midLeaf));
			if (v.midMoss) stand.add(new THREE.Mesh(v.midMoss, materials.midMoss));
			scene.add(stand);
			renderer.setRenderTarget(rt);
			renderer.setClearColor(0x000000, 0);
			renderer.render(scene, cam);
			scene.remove(stand);
			v.imp = { texture: rt.texture, w, h, y0 };
			// far level
			const quad = geometry(
				[-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0, 0, 0, -0.5, 0, 0, 0.5, 0, 1, 0.5, 0, 1, -0.5],
				[0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0],
				[0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1], null);
			const mat = new THREE.MeshBasicMaterial({ map: rt.texture, alphaTest: 0.06, side: THREE.DoubleSide, color: color('#c8cfd0') });
			patch(mat, `impostor-${i}`, (shader) => {
				shader.vertexShader = shader.vertexShader
					.replace('#include <common>', '#include <common>\nvarying float vImpFade;')
					.replace('#include <worldpos_vertex>', `#include <worldpos_vertex>\nvImpFade = smoothstep( ${trees.impostorFade[0]}.0, ${trees.impostorFade[1]}.0, distance( worldPosition.xyz, cameraPosition ) );`);
				shader.fragmentShader = shader.fragmentShader
					.replace('#include <common>', '#include <common>\nvarying float vImpFade;\nfloat swIgn( vec2 p ) { return fract( 52.9829189 * fract( 0.06711056 * p.x + 0.00583715 * p.y ) ); }')
					.replace('#include <alphatest_fragment>', 'if ( vImpFade < swIgn( gl_FragCoord.xy ) ) discard;\n#include <alphatest_fragment>');
			});
			v.far = new InstanceSet(quad, mat, 2000, `far-${i}`);
			v.far.mesh.instanceMatrix.setUsage(THREE.StaticDrawUsage);
			group.add(v.far.mesh);
		});
		renderer.setRenderTarget(old.target);
		renderer.setClearColor(old.color, old.alpha);
	};

	/** Fill the impostor sets once; they never change. */
	trees.placeImpostors = () => {
		const counts = variants.map(() => 0);
		for (const t of trees.list) {
			const v = variants[t.v], i = counts[t.v]++;
			if (i >= v.far.capacity) continue;
			_m.compose(_p.set(t.x, v.imp.y0, t.z), _q.setFromAxisAngle(Y, t.yaw), _s.set(v.imp.w * t.sx, v.imp.h * t.sy, v.imp.w * t.sx));
			v.far.put(i, _m);
		}
		variants.forEach((v, i) => v.far.finish(counts[i]));
	};

	const buckets = variants.map(() => ({ hi: 0, mid: 0 }));
	trees.rebuild = () => {
		let nb = 0, nf = 0, nm = 0, nk = 0;
		const { branches, fronds, moss, knees } = trees.meshes;
		for (const b of buckets) { b.hi = 0; b.mid = 0; }
		for (const t of trees.list) {
			const v = variants[t.v], b = buckets[t.v];
			_m.fromArray(t.matrix);
			if (t.level === 0 && b.hi < CAP.high) {
				v.high.put(b.hi++, _m);
				for (let k = 0; k < v.countB && nb < branches.capacity; k++, nb++) branches.put(nb, _m2.multiplyMatrices(_m, _m3.fromArray(v.branchMats, k * 16)));
				for (let k = 0; k < v.countF && nf < fronds.capacity; k++, nf++) fronds.put(nf, _m2.multiplyMatrices(_m, _m3.fromArray(v.frondMats, k * 16)));
				for (let k = 0; k < v.countM && nm < moss.capacity; k++, nm++) moss.put(nm, _m2.multiplyMatrices(_m, _m3.fromArray(v.mossMats, k * 16)));
				const kn = t.knees;
				for (let k = 0; kn && k * 16 < kn.length && nk < knees.capacity; k++, nk++) knees.put(nk, _m2.multiplyMatrices(_m, _m3.fromArray(kn, k * 16)));
			} else if (t.level <= 1 && b.mid < CAP.mid) {
				v.mid.put(b.mid, _m);
				v.midLeaf?.put(b.mid, _m);
				v.midMoss?.put(b.mid, _m);
				b.mid++;
			}
		}
		branches.finish(nb);
		fronds.finish(nf);
		moss.finish(nm);
		knees.finish(nk);
		variants.forEach((v, i) => {
			v.high.finish(buckets[i].hi);
			v.mid.finish(buckets[i].mid);
			v.midLeaf?.finish(buckets[i].mid);
			v.midMoss?.finish(buckets[i].mid);
		});
	};

	/** Promote and demote trees around the camera, with a little hysteresis. */
	trees.update = (cam) => {
		let changed = false;
		for (const t of trees.list) {
			const d = Math.hypot(t.x - cam.x, t.z - cam.z);
			let lv;
			if (d < near - 1.5) lv = 0;
			else if (d > far + 5) lv = 2;
			else if (d > near + 2.5 && d < far - 5) lv = 1;
			else lv = t.level === 0 && d < near + 2.5 ? 0 : t.level === 2 && d > far - 5 ? 2 : 1;
			if (lv !== t.level) {
				t.level = lv;
				changed = true;
			}
		}
		if (changed || !trees._built) {
			trees.rebuild();
			trees._built = true;
		}
	};

	return trees;
}

/** Knees for one tree, in tree-local space, leaning towards one side like a root shelf. */
export function makeKnees(rng, count, spread) {
	const n = 3 + rng.int(count);
	const out = new Float32Array(n * 16);
	const side = rng() * TAU;
	for (let i = 0; i < n; i++) {
		const a = side + rng.range(-1.3, 1.3);
		const r = lerp(1.25, spread, Math.pow(rng(), 0.7));
		const size = rng.range(0.11, 0.24), h = rng.range(0.35, 1.25);
		writeMatrix(out, i * 16, Math.cos(a) * r, 0, Math.sin(a) * r, rng.range(-0.16, 0.16), rng() * TAU, rng.range(-0.16, 0.16), size, h, size);
	}
	return out;
}
