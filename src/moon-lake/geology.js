import * as THREE from 'three';
import { SPEC, mulberry32 } from './constants.js';
import { createStrataMaterial } from './shaders.js';

function buildWall(field, side, segments = 190) {
  const positions = [];
  const tops = [];
  const normals = [];
  const indices = [];
  // The cut runs all the way to the display base, so the block reads as one
  // solid specimen rather than a landscape floating above a dark void.
  const bottom = SPEC.baseY + 0.02;

  const sample = (t) => {
    let x;
    let z;
    // Each wall sits a hair outside the terrain so the two coplanar surfaces
    // never z-fight. The water cut sits just outside the front wall.
    const eps = 0.0035;
    if (side === 'front') {
      x = THREE.MathUtils.lerp(-SPEC.innerX, SPEC.innerX, t);
      z = SPEC.innerZ + eps;
    } else if (side === 'back') {
      x = THREE.MathUtils.lerp(SPEC.innerX, -SPEC.innerX, t);
      z = SPEC.backZ - eps;
    } else if (side === 'left') {
      x = -SPEC.innerX - eps;
      z = THREE.MathUtils.lerp(SPEC.innerZ, SPEC.backZ, t);
    } else {
      x = SPEC.innerX + eps;
      z = THREE.MathUtils.lerp(SPEC.backZ, SPEC.innerZ, t);
    }
    const top = field.sampleHeight(
      THREE.MathUtils.clamp(x, -SPEC.innerX + 0.002, SPEC.innerX - 0.002),
      THREE.MathUtils.clamp(z, -SPEC.innerZ + 0.002, SPEC.innerZ - 0.002)
    );
    return { x, z, top };
  };

  const normalMap = {
    front: new THREE.Vector3(0, 0, 1),
    back: new THREE.Vector3(0, 0, -1),
    left: new THREE.Vector3(-1, 0, 0),
    right: new THREE.Vector3(1, 0, 0),
  };
  const n = normalMap[side];

  for (let i = 0; i <= segments; i++) {
    const { x, z, top } = sample(i / segments);
    positions.push(x, bottom, z);
    positions.push(x, top, z);
    tops.push(top, top);
    normals.push(n.x, n.y, n.z, n.x, n.y, n.z);
    if (i < segments) {
      const a = i * 2;
      const b = a + 2;
      indices.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('aTop', new THREE.Float32BufferAttribute(tops, 1));
  geometry.setIndex(indices);
  geometry.computeBoundingSphere();
  return geometry;
}

/* ------------------------------------------------------------------ */
/* Fossil                                                              */
/* ------------------------------------------------------------------ */

function boneMaterial() {
  return new THREE.MeshStandardMaterial({
    color: '#bdb5a0',
    roughness: 0.64,
    metalness: 0.03,
    emissive: '#15110b',
    emissiveIntensity: 0.24,
    envMapIntensity: 0.35,
  });
}

function addBoneSegment(group, a, b, radius, mat) {
  const start = new THREE.Vector3(...a);
  const end = new THREE.Vector3(...b);
  const dir = end.clone().sub(start);
  const len = dir.length();
  if (len < 0.003) return;
  const mid = start.clone().add(end).multiplyScalar(0.5);
  const geo = new THREE.CylinderGeometry(radius, radius * 0.86, len, 7, 1, false);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.copy(mid);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  mesh.castShadow = true;
  group.add(mesh);
  const joint = new THREE.Mesh(new THREE.SphereGeometry(radius * 1.1, 7, 5), mat);
  joint.position.copy(start);
  group.add(joint);
}

function addBoneCurve(group, points, radius, mat, tension = 0.5) {
  const curve = new THREE.CatmullRomCurve3(
    points.map((p) => new THREE.Vector3(...p)),
    false,
    'centripetal',
    tension
  );
  const geo = new THREE.TubeGeometry(curve, 18, radius, 5, false);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  group.add(mesh);
}

function makeBurialTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  const rng = mulberry32(8751);
  ctx.clearRect(0, 0, 512, 512);
  ctx.save();
  ctx.translate(256, 256);
  ctx.scale(1.28, 0.86);
  ctx.beginPath();
  const pts = [];
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * Math.PI * 2;
    const rr = 158 * (1 + Math.sin(a * 3 + 1.2) * 0.08 + Math.sin(a * 7 + 3.1) * 0.035);
    pts.push([Math.cos(a) * rr, Math.sin(a) * rr]);
  }
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  ctx.clip();
  const g = ctx.createRadialGradient(0, 0, 16, 0, 0, 230);
  g.addColorStop(0, 'rgba(50,51,43,0.86)');
  g.addColorStop(0.58, 'rgba(58,58,49,0.64)');
  g.addColorStop(0.84, 'rgba(65,65,55,0.24)');
  g.addColorStop(1, 'rgba(69,69,58,0)');
  ctx.fillStyle = g;
  ctx.fillRect(-260, -260, 520, 520);
  // Faint bedding passes through the burial lens.
  for (let i = 0; i < 12; i++) {
    const y = -170 + i * 29 + rng() * 8;
    ctx.strokeStyle = `rgba(150,146,128,${0.035 + rng() * 0.04})`;
    ctx.lineWidth = 0.8 + rng() * 1.8;
    ctx.beginPath();
    for (let x = -220; x <= 220; x += 16) {
      const yy = y + Math.sin(x * 0.025 + i * 1.7) * 4;
      if (x === -220) ctx.moveTo(x, yy);
      else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
  for (let i = 0; i < 1400; i++) {
    const x = (rng() * 2 - 1) * 270;
    const y = (rng() * 2 - 1) * 270;
    ctx.fillStyle = rng() > 0.5 ? 'rgba(198,191,166,0.06)' : 'rgba(20,22,20,0.09)';
    ctx.fillRect(x, y, 0.8 + rng() * 2.4, 0.8 + rng() * 2.4);
  }
  ctx.restore();
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function buildFossil() {
  const group = new THREE.Group();
  group.name = 'embedded-fossil';

  const bone = new THREE.MeshStandardMaterial({
    color: '#c4bca6',
    roughness: 0.62,
    metalness: 0.02,
    envMapIntensity: 0.30,
    emissive: '#201a11',
    emissiveIntensity: 0.22,
  });
  const boneDark = bone.clone();
  boneDark.color.set('#9e9681');
  const bonePale = bone.clone();
  bonePale.color.set('#d3cab2');

  // The skeleton lies on its side on the right-hand cut face, read in profile
  // from the front-right. The wall plane is z (length) by y (height); every
  // bone sits a few millimetres proud of the polished stone.
  const X = SPEC.innerX + 0.052;
  const rng = mulberry32(3991);

  // A feathered burial lens, so the bones belong to a bed rather than sitting
  // on top of it.
  const lensMat = new THREE.MeshBasicMaterial({
    map: makeBurialTexture(),
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const lensMesh = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 1.9), lensMat);
  lensMesh.rotation.y = Math.PI / 2;
  lensMesh.position.set(SPEC.innerX + 0.004, 1.52, 2.32);
  group.add(lensMesh);

  const ball = (z, y, r, mat, squash = [0.55, 1, 1]) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), mat);
    m.scale.set(squash[0], squash[1], squash[2]);
    m.position.set(X, y, z);
    m.castShadow = true;
    group.add(m);
    return m;
  };

  const rod = (a, b, r, mat, taper = 0.82) => {
    const av = new THREE.Vector3(X, a[1], a[0]);
    const bv = new THREE.Vector3(X, b[1], b[0]);
    const dir = bv.clone().sub(av);
    const len = dir.length();
    const geo = new THREE.CylinderGeometry(r * taper, r, len, 8, 1, false);
    const m = new THREE.Mesh(geo, mat);
    m.position.copy(av).add(bv).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    m.castShadow = true;
    group.add(m);
    return m;
  };

  const tube = (pts, r, mat) => {
    const curve = new THREE.CatmullRomCurve3(
      pts.map(([z, y]) => new THREE.Vector3(X, y, z)),
      false,
      'centripetal',
      0.5
    );
    const m = new THREE.Mesh(new THREE.TubeGeometry(curve, 26, r, 6, false), mat);
    m.castShadow = true;
    group.add(m);
    return m;
  };

  // Skull, jaw and eye socket: a compact, unmistakable head at the front.
  const skull = ball(1.60, 1.72, 0.145, bonePale, [0.5, 0.92, 1.18]);
  skull.rotation.x = -0.12;
  const cranium = ball(1.585, 1.77, 0.112, bone, [0.5, 0.86, 1.0]);
  const snout = ball(1.435, 1.66, 0.085, bonePale, [0.44, 0.72, 1.35]);
  rod([1.40, 1.63], [1.70, 1.66], 0.024, boneDark); // lower jaw
  const socket = new THREE.Mesh(
    new THREE.SphereGeometry(0.041, 12, 9),
    new THREE.MeshBasicMaterial({ color: '#26251f' })
  );
  socket.scale.set(0.2, 1.0, 0.92);
  socket.position.set(X + 0.062, 1.735, 1.50);
  group.add(socket);

  // Vertebrae: a long, gently arched spine with visible centra and spines.
  const spine = [];
  const count = 15;
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    const z = 1.78 + t * 1.42;
    const y = 1.70 - Math.sin(t * Math.PI * 0.85) * 0.055 - t * 0.05;
    spine.push([z, y]);
    const r = 0.034 - t * 0.008;
    ball(z, y, r, i % 3 === 0 ? bonePale : bone, [0.55, 0.8, 1.05]);
    // neural spine projects up into the matrix
    rod([z, y + 0.012], [z - 0.02, y + 0.075 + (1 - t) * 0.02], 0.009, boneDark, 0.6);
  }

  // Ribcage: nested arcs that sweep down and forward from the spine, meeting
  // at a sternum. This is the strongest single cue that reads as a skeleton.
  const ribStarts = [1.95, 2.05, 2.15, 2.25, 2.35, 2.45];
  ribStarts.forEach((z, i) => {
    const t = i / (ribStarts.length - 1);
    const reach = 0.30 - t * 0.075;
    const y0 = 1.665 - Math.sin(((z - 1.78) / 1.42) * Math.PI * 0.85) * 0.05;
    const pts = [
      [z, y0],
      [z + 0.03, y0 - reach * 0.42],
      [z + 0.005, y0 - reach * 0.86],
      [z - 0.085 + t * 0.02, y0 - reach * 1.02],
    ];
    tube(pts, 0.0125 - t * 0.0015, i % 2 ? bonePale : bone);
    tube(
      [
        [z, y0],
        [z + 0.055, y0 - reach * 0.35],
        [z + 0.03, y0 - reach * 0.78],
        [z - 0.06 + t * 0.02, y0 - reach * 1.06],
      ],
      0.009,
      boneDark
    );
  });
  // Sternum ties the ribs together along their lower ends.
  tube(
    [
      [1.98, 1.34],
      [2.18, 1.30],
      [2.40, 1.295],
      [2.55, 1.31],
    ],
    0.014,
    bonePale
  );

  // Pelvis: a broad, shallow basin at the back of the ribcage.
  const pelvis = new THREE.Mesh(
    new THREE.TorusGeometry(0.13, 0.028, 8, 20, Math.PI * 1.35),
    bonePale
  );
  pelvis.rotation.y = Math.PI / 2;
  pelvis.rotation.z = 0.42;
  pelvis.position.set(X, 1.55, 2.86);
  pelvis.castShadow = true;
  group.add(pelvis);
  ball(2.86, 1.56, 0.068, bone, [0.55, 1.0, 0.85]);

  // Hind legs, folded beneath the body.
  tube(
    [
      [2.90, 1.49],
      [3.02, 1.36],
      [3.14, 1.29],
    ],
    0.026,
    bone
  );
  tube(
    [
      [3.14, 1.29],
      [3.22, 1.20],
      [3.20, 1.10],
    ],
    0.020,
    bonePale
  );
  rod([3.20, 1.105], [3.35, 1.095], 0.023, boneDark);
  tube(
    [
      [2.82, 1.48],
      [2.80, 1.35],
      [2.90, 1.22],
    ],
    0.023,
    boneDark
  );
  rod([2.90, 1.22], [3.04, 1.16], 0.018, bone);

  // Front legs, one tucked and one reaching forward.
  tube(
    [
      [1.98, 1.57],
      [1.92, 1.43],
      [1.99, 1.30],
    ],
    0.022,
    bone
  );
  rod([1.99, 1.30], [2.10, 1.24], 0.017, bonePale);
  tube(
    [
      [2.10, 1.58],
      [2.18, 1.44],
      [2.13, 1.30],
    ],
    0.019,
    boneDark
  );
  rod([2.13, 1.30], [2.25, 1.24], 0.015, bone);

  // Tail: a light, tapering chain that curves away behind the pelvis.
  const tailPts = [
    [3.02, 1.50],
    [3.20, 1.46],
    [3.38, 1.48],
    [3.54, 1.56],
    [3.66, 1.64],
  ];
  for (let i = 0; i < tailPts.length - 1; i++) {
    const a = tailPts[i];
    const b = tailPts[i + 1];
    rod(a, b, 0.016 - i * 0.0026, i % 2 ? bone : bonePale);
    ball(b[0], b[1], 0.015 - i * 0.002, bone, [0.5, 0.8, 0.9]);
  }

  // A scattering of ribs and vertebrae already lost to the bed, kept faint so
  // the skeleton stays the subject.
  for (let i = 0; i < 9; i++) {
    const z = 1.55 + rng() * 2.0;
    const y = 1.16 + rng() * 0.13;
    if (z > 1.9 && z < 2.7 && y > 1.25) continue;
    rod([z, y], [z + 0.07 + rng() * 0.06, y + 0.015 + rng() * 0.03], 0.0065, boneDark);
  }

  group.traverse((obj) => {
    if (obj.isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
      obj.renderOrder = 4;
    }
  });
  return group;
}

export function buildGeology(field, envMap) {
  const group = new THREE.Group();
  group.name = 'strata-and-fossil';

  const strataMat = createStrataMaterial(null);
  const walls = ['front', 'back', 'left', 'right'];
  for (const side of walls) {
    const geo = buildWall(field, side, side === 'front' || side === 'back' ? 190 : 150);
    const mesh = new THREE.Mesh(geo, strataMat);
    mesh.receiveShadow = false;
    mesh.castShadow = false;
    mesh.name = `strata-${side}`;
    group.add(mesh);
  }

  group.add(buildFossil());
  return group;
}
