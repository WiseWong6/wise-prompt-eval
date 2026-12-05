import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { SPEC, CRATERS, HABITAT, ROVER, clamp, smoothstep, mulberry32 } from './constants.js';
import { buildTerrainGeometry, fbm } from './field.js';
import {
  makeRegolithTextures,
  makeStoneTexture,
} from './textures.js';
import { createCausticTerrainMaterial } from './shaders.js';

function makeBlobShape(cx, cz, w, d, n, seed, rotation = 0, irregular = 0.07) {
  const rng = mulberry32(seed);
  const pts = [];
  const count = 32;
  const cosR = Math.cos(rotation);
  const sinR = Math.sin(rotation);
  const phase1 = rng() * Math.PI * 2;
  const phase2 = rng() * Math.PI * 2;
  const amp = irregular;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    let x = Math.sign(ca) * Math.pow(Math.abs(ca), 2 / n) * (w / 2);
    let z = Math.sign(sa) * Math.pow(Math.abs(sa), 2 / n) * (d / 2);
    const warp =
      1 +
      Math.sin(a * 2 + phase1) * amp +
      Math.sin(a * 5 + phase2) * amp * 0.35 +
      (rng() - 0.5) * 0.018;
    x *= warp;
    z *= warp;
    const rx = x * cosR - z * sinR;
    const rz = x * sinR + z * cosR;
    pts.push(new THREE.Vector2(cx + rx, cz + rz));
  }
  return pts;
}

function extrudeFlatBlob(points, thickness, bevel = 0.022) {
  const shape = new THREE.Shape();
  const zs = points.map((p) => p.y);
  const cz = zs.reduce((a, b) => a + b, 0) / zs.length;
  shape.moveTo(points[0].x, -(points[0].y - cz));
  for (let i = 1; i < points.length; i++) {
    shape.lineTo(points[i].x, -(points[i].y - cz));
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness - bevel * 2,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: bevel,
    bevelThickness: bevel,
    curveSegments: 2,
  });
  geo.rotateX(-Math.PI / 2);
  // Extrude now rises from y=0 to y~thickness. Keep the mesh origin at the
  // underside so the caller can place its top at an exact altitude.
  geo.translate(0, bevel, cz);
  return geo;
}

function terraceMaterialSet(stoneMap, submerged) {
  const topColor = submerged ? '#778b88' : '#a09a8d';
  const sideColor = submerged ? '#596c6c' : '#766f63';
  const top = new THREE.MeshStandardMaterial({
    map: stoneMap,
    color: topColor,
    roughness: 0.9,
    metalness: 0.0,
    flatShading: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const side = new THREE.MeshStandardMaterial({
    color: sideColor,
    roughness: 0.94,
    metalness: 0.0,
    flatShading: false,
  });
  return [top, side];
}

function buildSteppedTongue(field, stoneMap, group) {
  // The west bank reaches into the lake as a low headland of five ledges. Each
  // ledge is a solid, thick slab; the ones below the waterline are dimmer and
  // cooler. The stair's front edges are parallel so the descent reads clearly
  // from above as well as from the side.
  const root = new THREE.Vector2(-4.28, 1.06);
  const dir = new THREE.Vector2(0.885, 0.466).normalize();
  const side = new THREE.Vector2(-dir.y, dir.x);
  const levels = [
    { out: 0.00, halfW: 1.24, back: 0.85, front: 0.70, top: 3.66 },
    { out: 0.62, halfW: 1.14, back: 0.80, front: 0.62, top: 3.49 },
    { out: 1.18, halfW: 1.02, back: 0.75, front: 0.55, top: 3.32 },
    { out: 1.68, halfW: 0.88, back: 0.70, front: 0.49, top: 3.16 },
    { out: 2.12, halfW: 0.72, back: 0.64, front: 0.44, top: 3.00 },
    { out: 2.50, halfW: 0.54, back: 0.58, front: 0.40, top: 2.86 },
  ];

  const topDryMat = new THREE.MeshStandardMaterial({
    map: stoneMap,
    color: '#9a9488',
    roughness: 0.94,
    metalness: 0.0,
    envMapIntensity: 0.2,
  });
  const topPaleMat = new THREE.MeshStandardMaterial({
    map: stoneMap,
    color: '#a9a397',
    roughness: 0.95,
    metalness: 0.0,
    envMapIntensity: 0.2,
  });
  const topWetMat = new THREE.MeshStandardMaterial({
    map: stoneMap,
    color: '#5c6a66',
    roughness: 0.88,
    metalness: 0.0,
    envMapIntensity: 0.24,
  });
  const riserDryMat = new THREE.MeshStandardMaterial({
    color: '#5d574d',
    roughness: 0.97,
    metalness: 0.0,
  });
  const riserWetMat = new THREE.MeshStandardMaterial({
    color: '#414f4d',
    roughness: 0.95,
    metalness: 0.0,
  });

  const thick = 0.26;
  const rng = mulberry32(5529);

  for (let i = 0; i < levels.length; i++) {
    const lv = levels[i];
    const cx = root.x + dir.x * lv.out;
    const cz = root.y + dir.y * lv.out;
    const cosA = dir.x;
    const sinA = dir.y;
    // Local (u along dir, v across) -> world.
    const P = (u, v) => new THREE.Vector2(
      cx + cosA * u - sinA * v,
      cz + sinA * u + cosA * v
    );
    const pts = [];
    const N = 96;
    for (let k = 0; k < N; k++) {
      const a = (k / N) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const n = 3.2;
      const half = lv.front;
      const depth = lv.back;
      // A rounded trapezoid: wide and blunt at the lake end, tapering back
      // into the bank.
      const frontness = Math.max(0, ca);
      const uu = frontness > 0
        ? Math.pow(frontness, 2 / n) * half
        : -Math.pow(-ca, 2 / n) * depth;
      const vv = Math.sign(sa) * Math.pow(Math.abs(sa), 2 / n) * lv.halfW * (1 - frontness * 0.18);
      const wob = 1 + Math.sin(a * 3 + i * 1.7) * 0.05 + Math.sin(a * 7 - i * 0.8) * 0.02;
      pts.push(P(uu * wob, vv * wob));
    }

    const submerged = lv.top < SPEC.waterY - 0.01;
    const y = lv.top;
    const bottom = y - thick;

    // Riser wall.
    const positions = [];
    const indices = [];
    for (let k = 0; k < pts.length; k++) {
      const p = pts[k];
      positions.push(p.x, y, p.y, p.x, bottom, p.y);
    }
    for (let k = 0; k < pts.length; k++) {
      const a = k * 2;
      const b = ((k + 1) % pts.length) * 2;
      indices.push(a, b, a + 1, a + 1, b, b + 1);
    }
    const sideGeo = new THREE.BufferGeometry();
    sideGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    sideGeo.setIndex(indices);
    sideGeo.computeVertexNormals();
    const riser = new THREE.Mesh(sideGeo, submerged ? riserWetMat : riserDryMat);
    riser.castShadow = true;
    riser.receiveShadow = true;
    riser.name = `bank-riser-${i}`;
    group.add(riser);

    // Tread.
    const shape = new THREE.Shape();
    shape.moveTo(pts[0].x, -pts[0].y);
    for (let k = 1; k < pts.length; k++) shape.lineTo(pts[k].x, -pts[k].y);
    shape.closePath();
    const capGeo = new THREE.ShapeGeometry(shape, 1).rotateX(-Math.PI / 2);
    const cap = new THREE.Mesh(capGeo, submerged ? topWetMat : (i % 2 === 0 ? topDryMat : topPaleMat));
    cap.position.y = y;
    cap.receiveShadow = true;
    cap.castShadow = i < 2;
    cap.name = `bank-tread-${i}`;
    group.add(cap);

    // A darker, damp line where the tread turns down into the riser.
    const lip = new THREE.Mesh(
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3(
          pts.map((p) => new THREE.Vector3(p.x, y + 0.0015, p.y)).concat(
            [new THREE.Vector3(pts[0].x, y + 0.0015, pts[0].y)]
          ),
          false,
          'centripetal',
          0.5
        ),
        pts.length * 2,
        0.007,
        4,
        false
      ),
      new THREE.MeshBasicMaterial({
        color: submerged ? '#1d2a2b' : '#4a443a',
        transparent: true,
        opacity: submerged ? 0.40 : 0.30,
        depthWrite: false,
        toneMapped: false,
      })
    );
    lip.renderOrder = 2;
    group.add(lip);
  }

  // Rubble gathered at the foot of the steps.
  for (let i = 0; i < 16; i++) {
    const out = 2.1 + rng() * 1.0;
    const across = (rng() - 0.5) * 1.9;
    const x = root.x + dir.x * out + side.x * across;
    const z = root.y + dir.y * out + side.y * across;
    if (!field.insideWater(x, z)) continue;
    const bed = field.sampleHeight(x, z);
    if (bed > SPEC.waterY - 0.09) continue;
    const s = 0.035 + rng() * 0.055;
    const rock = new THREE.Mesh(
      new THREE.DodecahedronGeometry(s, 0),
      new THREE.MeshStandardMaterial({ color: i % 3 ? '#5c6663' : '#6f675a', roughness: 0.93, flatShading: true })
    );
    rock.position.set(x, bed + s * 0.45, z);
    rock.rotation.set(rng() * 3, rng() * 3, rng() * 3);
    rock.castShadow = true;
    group.add(rock);
  }
}

function buildSteppedHeadland(field, stoneMap, group) {
  // A low headland of six solid ledges reaches from the west bank into the
  // lake. Each ledge is a rounded slab that projects further out than the one
  // above, so the exposed band reads as a stair from any orbit position.
  const rootX = -4.18;
  const rootZ = 3.30;
  const angle = -0.50; // radians, from the west bank toward the lake
  const dx = Math.cos(angle);
  const dz = Math.sin(angle);
  const levels = [
    { y: 3.62, w: 1.86, d: 1.30, out: 0.00 },
    { y: 3.52, w: 1.77, d: 1.25, out: 0.52 },
    { y: 3.42, w: 1.68, d: 1.19, out: 1.04 },
    { y: 3.32, w: 1.57, d: 1.12, out: 1.55 },
    { y: 3.22, w: 1.44, d: 1.03, out: 2.04 },
    { y: 3.12, w: 1.29, d: 0.93, out: 2.51 },
  ];

  const dry = new THREE.MeshStandardMaterial({
    map: stoneMap,
    color: '#8b8b85',
    roughness: 0.95,
    metalness: 0.0,
    envMapIntensity: 0.2,
  });
  const pale = new THREE.MeshStandardMaterial({
    map: stoneMap,
    color: '#97968f',
    roughness: 0.96,
    metalness: 0.0,
    envMapIntensity: 0.2,
  });
  const submerged = new THREE.MeshStandardMaterial({
    map: stoneMap,
    color: '#546260',
    roughness: 0.92,
    metalness: 0.0,
    envMapIntensity: 0.22,
  });
  const risers = [dry, pale];

  for (let i = 0; i < levels.length; i++) {
    const lv = levels[i];
    const cx = rootX + dx * (lv.out + lv.d * 0.5);
    const cz = rootZ + dz * (lv.out + lv.d * 0.5);
    const y = lv.y;
    // Extend each slab well below its tread so the ledges are bedded into the
    // bank and into one another; only the exposed band should read as a step.
    const depthY = 0.52;
    const w = lv.w;
    const d = lv.d;
    const r = Math.min(w, d) * 0.18;
    const shape = new THREE.Shape();
    const x0 = -w / 2;
    const z0 = -d / 2;
    shape.moveTo(x0 + r, z0);
    shape.lineTo(x0 + w - r, z0);
    shape.quadraticCurveTo(x0 + w, z0, x0 + w, z0 + r);
    shape.lineTo(x0 + w, z0 + d - r);
    shape.quadraticCurveTo(x0 + w, z0 + d, x0 + w - r, z0 + d);
    shape.lineTo(x0 + r, z0 + d);
    shape.quadraticCurveTo(x0, z0 + d, x0, z0 + d - r);
    shape.lineTo(x0, z0 + r);
    shape.quadraticCurveTo(x0, z0, x0 + r, z0);
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: depthY,
      bevelEnabled: true,
      bevelSegments: 2,
      steps: 1,
      bevelSize: 0.035,
      bevelThickness: 0.035,
      curveSegments: 6,
    });
    geo.rotateX(-Math.PI / 2);
    // Place the top of the cap at exactly y.
    geo.translate(0, y - 0.035, 0);
    const isWet = y < SPEC.waterY + 0.005;

    const caps = isWet
      ? [submerged, submerged]
      : [i % 2 ? pale : dry, risers[1]];
    const mesh = new THREE.Mesh(geo, caps);
    mesh.position.set(cx, 0, cz);
    mesh.rotation.y = angle;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.name = `headland-step-${i}`;
    group.add(mesh);

    // Dust caught along the nose of each tread.
    if (!isWet) {
      const lip = new THREE.Mesh(
        new THREE.BoxGeometry(w * 0.94, 0.006, 0.05),
        new THREE.MeshBasicMaterial({
          color: '#d3cdbb',
          transparent: true,
          opacity: 0.22,
          depthWrite: false,
          toneMapped: false,
        })
      );
      lip.position.set(
        cx + dx * (d / 2 - 0.04),
        y + 0.004,
        cz + dz * (d / 2 - 0.04)
      );
      lip.rotation.y = angle;
      group.add(lip);
    }
  }

  // A few shed blocks at the toe of the steps.
  const rng = mulberry32(9731);
  for (let i = 0; i < 14; i++) {
    const out = 2.1 + rng() * 0.9;
    const across = (rng() - 0.5) * 1.6;
    const x = rootX + dx * out - dz * across;
    const z = rootZ + dz * out + dx * across;
    if (!field.insideWater(x, z)) continue;
    const bed = field.sampleHeight(x, z);
    if (bed > SPEC.waterY - 0.08) continue;
    const s = 0.04 + rng() * 0.06;
    const block = new THREE.Mesh(
      new THREE.DodecahedronGeometry(s, 0),
      new THREE.MeshStandardMaterial({
        color: i % 3 ? '#5f6966' : '#776e60',
        roughness: 0.93,
        flatShading: true,
      })
    );
    block.position.set(x, bed + s * 0.5, z);
    block.rotation.set(rng() * 3, rng() * 3, rng() * 3);
    block.castShadow = true;
    group.add(block);
  }
}

function distortRockGeometry(geo, seed, roughness = 1) {
  const rng = mulberry32(seed);
  // The polyhedron primitives are non-indexed, which would give every face a
  // hard, gem-like normal. Weld the vertices first so the boulders read as
  // wind-smoothed stone.
  geo = mergeVertices(geo, 1e-4);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const s = 1 + (rng() - 0.5) * 0.20 * roughness;
    v.multiplyScalar(s);
    v.x *= 0.94 + rng() * 0.12;
    v.y *= 0.64 + rng() * 0.3;
    v.z *= 0.94 + rng() * 0.12;
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function buildRockScatter(field, group) {
  const rng = mulberry32(57431);
  const geos = [
    distortRockGeometry(new THREE.IcosahedronGeometry(1, 2), 4, 0.6),
    distortRockGeometry(new THREE.DodecahedronGeometry(1, 2), 8, 0.5),
    distortRockGeometry(new THREE.IcosahedronGeometry(1, 1), 15, 0.45),
  ];
  const mat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.88,
    metalness: 0.02,
    vertexColors: false,
    envMapIntensity: 0.32,
  });
  const rockColors = [
    '#7b7971',
    '#656768',
    '#8b8377',
    '#565d5e',
    '#918a7d',
    '#6a635a',
  ];
  const lists = [[], [], []];

  const addRock = (x, z, h, scale, variant, tint) => {
    if (
      field.insideWater(x, z) ||
      field.habitatFlatten(x, z) > 0.25 ||
      field.coastDistance(x, z) < 0.18
    ) {
      return;
    }
    if (Math.hypot(x - ROVER.x, z - ROVER.z) < 1.1) return;
    const q = new THREE.Quaternion().setFromEuler(
      new THREE.Euler(rng() * 0.5, rng() * Math.PI * 2, rng() * 0.5)
    );
    const sx = scale * (0.7 + rng() * 0.65);
    const sy = scale * (0.45 + rng() * 0.65);
    const sz = scale * (0.7 + rng() * 0.6);
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(x, h + sy * 0.26, z),
      q,
      new THREE.Vector3(sx, sy, sz)
    );
    lists[variant].push({
      m,
      color: new THREE.Color(tint || rockColors[Math.floor(rng() * rockColors.length)]),
    });
  };

  // General scatter, with more debris near the craters.
  for (let i = 0; i < 155; i++) {
    const p = field.randomDryPoint(rng, {
      margin: 0.3,
      avoid: [
        { x: HABITAT.x, z: HABITAT.z, r: 2.5 },
        { x: ROVER.x, z: ROVER.z, r: 1.4 },
      ],
    });
    if (!p) continue;
    const s = 0.016 + rng() * rng() * 0.115;
    addRock(p.x, p.z, p.h, s, Math.floor(rng() * 3));
  }

  for (const c of CRATERS.slice(0, 5)) {
    const count = c.r > 0.7 ? 38 : 14;
    for (let i = 0; i < count; i++) {
      const a = rng() * Math.PI * 2;
      const rr = c.r * (1.05 + rng() * 0.7);
      const x = c.x + Math.cos(a) * rr;
      const z = c.z + Math.sin(a) * rr;
      if (field.insideWater(x, z)) continue;
      if (field.coastDistance(x, z) < 0.2) continue;
      if (field.habitatFlatten(x, z) > 0.25) continue;
      const h = field.sampleHeight(x, z);
      const s = 0.016 + rng() * rng() * 0.12;
      addRock(x, z, h, s, Math.floor(rng() * 3));
    }
  }

  // Several deliberately placed, larger erratic blocks.
  const erratics = [
    [-5.22, 2.12, 0.20],
    [-4.58, -0.38, 0.17],
    [-5.62, -0.85, 0.20],
    [5.72, -2.92, 0.24],
    [3.12, -3.82, 0.32],
    [0.36, 3.34, 0.18],
    [-2.05, -3.36, 0.13],
  ];
  for (const [x, z, s] of erratics) {
    if (field.insideWater(x, z) || field.habitatFlatten(x, z) > 0.2) continue;
    const h = field.sampleHeight(x, z);
    addRock(x, z, h, s, Math.floor(rng() * 3), '#787a74');
  }

  for (let v = 0; v < 3; v++) {
    const arr = lists[v];
    const mesh = new THREE.InstancedMesh(geos[v], mat, arr.length);
    arr.forEach((item, i) => {
      mesh.setMatrixAt(i, item.m);
      mesh.setColorAt(i, item.color);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = true;
    mesh.name = `rock-scatter-${v}`;
    group.add(mesh);
  }

  // Very fine gravel. It is almost texture from a distance, but gives the
  // surface a dry crunch when the specimen is pulled closer.
  const gravelGeo = distortRockGeometry(new THREE.TetrahedronGeometry(1, 0), 31);
  const gravelMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.76,
    metalness: 0.0,
    envMapIntensity: 0.34,
  });
  const gravelCount = 520;
  const gravel = new THREE.InstancedMesh(gravelGeo, gravelMat, gravelCount);
  let placed = 0;
  for (let i = 0; i < gravelCount * 4 && placed < gravelCount; i++) {
    const p = field.randomDryPoint(rng, {
      margin: 0.18,
      avoid: [
        { x: HABITAT.x, z: HABITAT.z, r: 2.2 },
        { x: ROVER.x, z: ROVER.z, r: 1.2 },
      ],
    });
    if (!p) continue;
    const s = 0.008 + rng() * rng() * 0.036;
    const q = new THREE.Quaternion().setFromEuler(
      new THREE.Euler(rng() * Math.PI, rng() * Math.PI, rng() * Math.PI)
    );
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(p.x, p.h + s * 0.25, p.z),
      q,
      new THREE.Vector3(s, s * (0.45 + rng() * 0.5), s)
    );
    gravel.setMatrixAt(placed, m);
    const c = new THREE.Color(
      [
        '#a39d90',
        '#7c7a73',
        '#b4ad9d',
        '#6d6e6b',
        '#918171',
      ][Math.floor(rng() * 5)]
    );
    gravel.setColorAt(placed, c);
    placed++;
  }
  gravel.count = placed;
  gravel.receiveShadow = true;
  gravel.castShadow = false;
  gravel.name = 'regolith-gravel';
  group.add(gravel);
}

function buildTracks(field, group) {
  const path = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-3.62, 0, -1.92),
    new THREE.Vector3(-3.3, 0, -1.38),
    new THREE.Vector3(-3.06, 0, -0.72),
    new THREE.Vector3(-2.7, 0, -0.06),
    new THREE.Vector3(-2.44, 0, 0.62),
    new THREE.Vector3(-2.12, 0, 1.18),
  ]);
  const segments = 100;
  const positions = [];
  const indices = [];
  const rng = mulberry32(9812);
  for (const offset of [-0.135, 0.135]) {
    const base = positions.length / 3;
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const p = path.getPoint(t);
      const tangent = path.getTangent(t);
      const nx = -tangent.z;
      const nz = tangent.x;
      const wobble = Math.sin(t * 30) * 0.016;
      const w = 0.030 + Math.sin(t * Math.PI) * 0.008;
      for (const side of [-1, 1]) {
        const x = p.x + nx * (offset + side * w) + wobble;
        const z = p.z + nz * (offset + side * w);
        positions.push(x, field.sampleHeight(x, z) + 0.014, z);
      }
      if (i < segments) {
        const a = base + i * 2;
        indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const mat = new THREE.MeshBasicMaterial({
    color: '#4c4e49',
    transparent: true,
    opacity: 0.20,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 3;
  mesh.name = 'old-wheel-ruts';
  group.add(mesh);

  const fineRuts = new THREE.Mesh(geo, mat.clone());
  fineRuts.material.opacity = 0.06;
  fineRuts.material.color.set('#80796d');
  fineRuts.scale.set(1.004, 1.0, 1.03);
  fineRuts.renderOrder = 3;
  group.add(fineRuts);
}

function buildOutcrops(field, stoneMap, group) {
  // Bedrock breaks through the regolith as clusters of low, rounded slabs,
  // half buried and dusted over.
  const rng = mulberry32(7718);
  const spots = [
    { x: -5.0, z: 2.78, r: 0.72 },
    { x: -4.5, z: -0.82, r: 0.55 },
    { x: 5.74, z: -2.86, r: 0.6 },
    { x: 1.42, z: -4.02, r: 0.52 },
    { x: 3.42, z: 3.06, r: 0.34 },
  ];
  const mat = new THREE.MeshStandardMaterial({
    map: stoneMap,
    color: '#7a7a72',
    roughness: 0.95,
    metalness: 0.0,
    envMapIntensity: 0.18,
  });
  const geo = distortRockGeometry(new THREE.DodecahedronGeometry(1, 1), 918, 0.8);
  for (const spot of spots) {
    if (field.insideWater(spot.x, spot.z) || field.coastDistance(spot.x, spot.z) < 0.6) continue;
    if (field.habitatFlatten(spot.x, spot.z) > 0.3) continue;
    const base = field.sampleHeight(spot.x, spot.z);
    const count = 4 + Math.floor(rng() * 4);
    for (let i = 0; i < count; i++) {
      const a = rng() * Math.PI * 2;
      const rr = (0.12 + rng() * 0.85) * spot.r;
      const x = spot.x + Math.cos(a) * rr;
      const z = spot.z + Math.sin(a) * rr;
      if (field.insideWater(x, z)) continue;
      const h = field.sampleHeight(x, z);
      const s = (0.09 + rng() * 0.15) * spot.r;
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, h + s * 0.16, z);
      m.scale.set(s, s * (0.34 + rng() * 0.22), s * (0.8 + rng() * 0.4));
      m.rotation.set((rng() - 0.5) * 0.35, rng() * Math.PI, (rng() - 0.5) * 0.3);
      m.castShadow = true;
      m.receiveShadow = true;
      group.add(m);
    }
  }
}

export function buildTerrain(field, envMap, waterUniforms) {
  const group = new THREE.Group();
  group.name = 'lunar-terrain';

  const { map, bumpMap } = makeRegolithTextures();
  const material = createCausticTerrainMaterial({
    uniforms: waterUniforms,
    map,
    bumpMap,
    envMap,
  });

  const geometry = buildTerrainGeometry(field);
  const terrain = new THREE.Mesh(geometry, material);
  terrain.castShadow = true;
  terrain.receiveShadow = true;
  terrain.name = 'terrain-surface';
  group.add(terrain);

  const stoneMap = makeStoneTexture(1219, '#b3ada1', 512);
  buildSteppedHeadland(field, stoneMap, group);
  buildRockScatter(field, group);
  buildTracks(field, group);
  buildOutcrops(field, stoneMap, group);

  return {
    group,
    terrain,
    stoneMap,
  };
}
