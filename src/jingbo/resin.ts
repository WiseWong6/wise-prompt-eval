import * as THREE from 'three';
import { mulberry32 } from './utils';
import { BLOCK_INNER_X, BLOCK_INNER_Z } from './terrain';

export const RESIN_BOTTOM = -3.32;
export const RESIN_RIM = 0.13;

function resinSideMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
    uniforms: {
      uTime: { value: 0 },
      uDeep: { value: new THREE.Color('#1d6a63') },
      uShallow: { value: new THREE.Color('#a4e0ca') },
      uSky: { value: new THREE.Color('#f6f3e4') },
    },
    vertexShader: /* glsl */ `
      varying vec3 vW;
      varying vec3 vN;
      varying vec2 vUv;
      void main(){
        vUv = uv;
        vW = (modelMatrix * vec4(position,1.0)).xyz;
        vN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * vec4(vW,1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uDeep;
      uniform vec3 uShallow;
      uniform vec3 uSky;
      varying vec3 vW;
      varying vec3 vN;
      varying vec2 vUv;

      void main(){
        vec3 V = normalize(cameraPosition - vW);
        vec3 N = normalize(vN);
        float ndv = clamp(abs(dot(N,V)), 0.0, 1.0);
        float fres = pow(1.0 - ndv, 2.35);
        float h = clamp((vW.y + 3.32) / 3.45, 0.0, 1.0);

        float grain = sin(vW.x*2.8 + sin(vW.y*3.1)) * sin(vW.z*3.4 - vW.y*1.7);
        grain = grain * 0.5 + 0.5;
        float strata = 0.5 + 0.5*sin(vW.y*14.0 + grain*1.4 + vW.x*0.7);
        vec3 col = mix(uDeep, uShallow, smoothstep(0.0, 0.92, h*0.88 + strata*0.09));
        col = mix(col, uSky, fres*0.67);
        col += vec3(0.1,0.18,0.14) * pow(ndv, 4.0) * 0.24;

        float waterline = exp(-abs(vW.y - 0.02) * 105.0);
        col += vec3(0.34,0.48,0.38) * waterline * 0.55;

        float alpha = 0.205 + fres*0.38 + smoothstep(0.0, 0.45, 1.0-h)*0.14;
        alpha += waterline * 0.15;
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.74));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

function makeRim(y = RESIN_RIM, radius = 0.045, opacity = 0.52) {
  const path = new THREE.CurvePath<THREE.Vector3>();
  const x = BLOCK_INNER_X + 0.04;
  const z = BLOCK_INNER_Z + 0.04;
  const points = [
    new THREE.Vector3(-x, y, z),
    new THREE.Vector3(x, y, z),
    new THREE.Vector3(x, y, -z),
    new THREE.Vector3(-x, y, -z),
  ];
  for (let i = 0; i < 4; i++) {
    const a = points[i];
    const b = points[(i + 1) % 4];
    path.add(new THREE.LineCurve3(a, b));
  }
  const geo = new THREE.TubeGeometry(path, 120, radius, 5, false);
  const mat = new THREE.MeshPhysicalMaterial({
    color: '#cfece0',
    roughness: 0.08,
    metalness: 0,
    transparent: true,
    opacity,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 21;
  return mesh;
}

function makeBubbles() {
  const rng = mulberry32(442);
  const geo = new THREE.SphereGeometry(1, 7, 5);
  const mat = new THREE.MeshPhysicalMaterial({
    color: '#e6fff3',
    roughness: 0.03,
    metalness: 0,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  });
  const count = 150;
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < count; i++) {
    let x = (rng() * 2 - 1) * 8.35;
    let z = (rng() * 2 - 1) * 6.6;
    // Mostly in the open water half, with some tucked near the side walls.
    if (rng() > 0.2) z = 0.2 + rng() * 6.4;
    let y = -3.05 + rng() * 2.8;
    let r = 0.016 + rng() * rng() * 0.085;
    // A cluster of larger air pockets sits just behind the front pane,
    // making the poured depth of the resin legible.
    if (i > count - 26) {
      x = (rng() * 2 - 1) * 7.2;
      z = 4.8 + rng() * 1.65;
      y = -2.6 + rng() * 1.9;
      r = 0.04 + rng() * rng() * 0.11;
    }
    dummy.position.set(x, y, z);
    dummy.scale.set(r, r * (0.8 + rng() * 0.8), r);
    dummy.rotation.set(rng() * Math.PI, rng() * Math.PI, 0);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  }
  mesh.instanceMatrix.needsUpdate = true;
  mesh.renderOrder = 12;
  mesh.frustumCulled = false;
  return mesh;
}

function makeResinPlinth() {
  const shape = new THREE.Shape();
  const w = BLOCK_INNER_X + 0.08;
  const d = BLOCK_INNER_Z + 0.08;
  const r = 0.32;
  shape.moveTo(-w + r, -d);
  shape.lineTo(w - r, -d);
  shape.quadraticCurveTo(w, -d, w, -d + r);
  shape.lineTo(w, d - r);
  shape.quadraticCurveTo(w, d, w - r, d);
  shape.lineTo(-w + r, d);
  shape.quadraticCurveTo(-w, d, -w, d - r);
  shape.lineTo(-w, -d + r);
  shape.quadraticCurveTo(-w, -d, -w + r, -d);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.26,
    bevelEnabled: true,
    bevelThickness: 0.07,
    bevelSize: 0.09,
    bevelSegments: 3,
    curveSegments: 10,
  });
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshPhysicalMaterial({
    color: '#4b9b90',
    roughness: 0.18,
    metalness: 0,
    clearcoat: 1,
    clearcoatRoughness: 0.08,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = RESIN_BOTTOM;
  mesh.renderOrder = 19;
  return mesh;
}

function makeResinLip() {
  const outer = new THREE.Shape();
  const ow = BLOCK_INNER_X - 0.01;
  const od = BLOCK_INNER_Z - 0.01;
  const r = 0.26;
  outer.moveTo(-ow + r, -od);
  outer.lineTo(ow - r, -od);
  outer.quadraticCurveTo(ow, -od, ow, -od + r);
  outer.lineTo(ow, od - r);
  outer.quadraticCurveTo(ow, od, ow - r, od);
  outer.lineTo(-ow + r, od);
  outer.quadraticCurveTo(-ow, od, -ow, od - r);
  outer.lineTo(-ow, -od + r);
  outer.quadraticCurveTo(-ow, -od, -ow + r, -od);

  const hole = new THREE.Path();
  const iw = BLOCK_INNER_X - 0.42;
  const id = BLOCK_INNER_Z - 0.42;
  const ir = 0.12;
  hole.moveTo(-iw + ir, -id);
  hole.lineTo(iw - ir, -id);
  hole.quadraticCurveTo(iw, -id, iw, -id + ir);
  hole.lineTo(iw, id - ir);
  hole.quadraticCurveTo(iw, id, iw - ir, id);
  hole.lineTo(-iw + ir, id);
  hole.quadraticCurveTo(-iw, id, -iw, id - ir);
  hole.lineTo(-iw, -id + ir);
  hole.quadraticCurveTo(-iw, -id, -iw + ir, -id);
  outer.holes.push(hole);

  const geo = new THREE.ShapeGeometry(outer, 10);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshPhysicalMaterial({
    color: '#7bcbb6',
    roughness: 0.07,
    metalness: 0,
    clearcoat: 1,
    clearcoatRoughness: 0.03,
    transparent: true,
    opacity: 0.5,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = RESIN_RIM + 0.002;
  mesh.renderOrder = 22;
  return mesh;
}

function roundedRectPoints(w: number, d: number, r: number, segments = 8) {
  const pts: [number, number][] = [];
  const corners: [number, number, number][] = [
    [w / 2 - r, d / 2 - r, 0],
    [-w / 2 + r, d / 2 - r, Math.PI / 2],
    [-w / 2 + r, -d / 2 + r, Math.PI],
    [w / 2 - r, -d / 2 + r, Math.PI * 1.5],
  ];
  for (const [cx, cz, start] of corners) {
    for (let i = 0; i <= segments; i++) {
      const a = start + (i / segments) * (Math.PI / 2);
      pts.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]);
    }
  }
  return pts;
}

function makeTopBevel() {
  const outer = roundedRectPoints(BLOCK_INNER_X + 0.02, BLOCK_INNER_Z + 0.02, 0.34, 8);
  const inner = roundedRectPoints(BLOCK_INNER_X - 0.34, BLOCK_INNER_Z - 0.34, 0.12, 8);
  const pos: number[] = [];
  const idx: number[] = [];
  const n = outer.length;
  // Ensure the inset ring has matching vertex counts.
  const resample = (pts: [number, number][], count: number): [number, number][] => {
    const out: [number, number][] = [];
    for (let i = 0; i < count; i++) {
      const t = (i / count) * pts.length;
      const a = Math.floor(t) % pts.length;
      const b = (a + 1) % pts.length;
      const f = t - Math.floor(t);
      out.push([pts[a][0] + (pts[b][0] - pts[a][0]) * f, pts[a][1] + (pts[b][1] - pts[a][1]) * f]);
    }
    return out;
  };
  const outerR = resample(outer, 80);
  const innerR = resample(inner, 80);
  const yOuter = RESIN_RIM + 0.01;
  const yInner = 0.018;
  for (let i = 0; i < 80; i++) {
    const [ox, oz] = outerR[i];
    const [ix, iz] = innerR[i];
    pos.push(ox, yOuter, oz, ix, yInner, iz);
  }
  for (let i = 0; i < 80; i++) {
    const j = (i + 1) % 80;
    const a = i * 2;
    const b = i * 2 + 1;
    const c = j * 2 + 1;
    const d = j * 2;
    idx.push(a, b, c, a, c, d);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const mat = new THREE.MeshPhysicalMaterial({
    color: '#8ed2bf',
    roughness: 0.06,
    metalness: 0,
    clearcoat: 1,
    clearcoatRoughness: 0.02,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 23;
  return mesh;
}

function makeCornerGlints() {
  const group = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({
    color: '#e9fff5',
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  const x = BLOCK_INNER_X - 0.01;
  const z = BLOCK_INNER_Z - 0.01;
  for (const [cx, cz] of [
    [-x, z], [x, z], [x, -z], [-x, -z],
  ]) {
    const geo = new THREE.CylinderGeometry(0.018, 0.022, 3.22, 5);
    const m = new THREE.Mesh(geo, mat);
    m.position.set(cx, RESIN_BOTTOM + 1.85, cz);
    m.renderOrder = 23;
    group.add(m);
  }
  return group;
}

export function buildResinBlock() {
  const group = new THREE.Group();
  group.name = 'resin';
  const glass = resinSideMaterial();
  const x = BLOCK_INNER_X;
  const z = BLOCK_INNER_Z;
  const bottom = RESIN_BOTTOM + 0.24;
  const top = RESIN_RIM;

  type Wall = { a: THREE.Vector3; b: THREE.Vector3; normal: THREE.Vector3 };
  const walls: Wall[] = [
    {
      a: new THREE.Vector3(-x, bottom, z),
      b: new THREE.Vector3(x, bottom, z),
      normal: new THREE.Vector3(0, 0, 1),
    },
    {
      a: new THREE.Vector3(x, bottom, -z),
      b: new THREE.Vector3(-x, bottom, -z),
      normal: new THREE.Vector3(0, 0, -1),
    },
    {
      a: new THREE.Vector3(x, bottom, z),
      b: new THREE.Vector3(x, bottom, -z),
      normal: new THREE.Vector3(1, 0, 0),
    },
    {
      a: new THREE.Vector3(-x, bottom, -z),
      b: new THREE.Vector3(-x, bottom, z),
      normal: new THREE.Vector3(-1, 0, 0),
    },
  ];

  for (const w of walls) {
    const positions = new Float32Array([
      w.a.x, w.a.y, w.a.z,
      w.b.x, w.b.y, w.b.z,
      w.b.x, top, w.b.z,
      w.a.x, top, w.a.z,
    ]);
    const normals = new Float32Array(12);
    for (let i = 0; i < 4; i++) {
      normals[i * 3] = w.normal.x;
      normals[i * 3 + 1] = w.normal.y;
      normals[i * 3 + 2] = w.normal.z;
    }
    const uv = new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.setIndex([0, 1, 2, 0, 2, 3]);
    const mesh = new THREE.Mesh(geo, glass);
    mesh.renderOrder = 20;
    group.add(mesh);
  }

  const bottomMat = new THREE.MeshPhysicalMaterial({
    color: '#1f645e',
    roughness: 0.22,
    metalness: 0.02,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  });
  const bottomPlane = new THREE.Mesh(new THREE.PlaneGeometry(x * 2, z * 2), bottomMat);
  bottomPlane.rotation.x = -Math.PI / 2;
  bottomPlane.position.y = bottom + 0.002;
  bottomPlane.renderOrder = 2;
  group.add(bottomPlane);

  group.add(makeResinPlinth());
  group.add(makeRim());
  group.add(makeRim(RESIN_BOTTOM + 0.06, 0.032, 0.34));
  group.add(makeTopBevel());
  group.add(makeCornerGlints());
  group.add(makeBubbles());

  group.userData.layerMaterials = [glass];
  return group;
}

export function updateResin(group: THREE.Group, time: number) {
  const mats = group.userData.layerMaterials as THREE.ShaderMaterial[] | undefined;
  if (mats) for (const m of mats) m.uniforms.uTime.value = time;
}
