import * as THREE from 'three';
import { BLOCK, CRANE, mulberry32, smoothstep } from './constants.js';
import { makeConcreteTextures, makeConcreteSideTexture } from './textures.js';
import { addBox, addCylinder } from './utils3d.js';

export const BOLLARDS = [
  { x: -5.28, z: -1.4 },
  { x: -3.33, z: -1.4 },
  { x: -0.82, z: -1.4 },
  { x: 3.36, z: -1.4 },
  { x: 5.3, z: -1.4 },
];

const LAND_X = 6.42;
const LAND_Z0 = BLOCK.quayEdgeZ;
const LAND_Z1 = -4.32;
const LAND_W = LAND_X * 2;
const LAND_D = LAND_Z0 - LAND_Z1;

function makeSeabed() {
  const width = BLOCK.basinHalfX * 2 + 0.32;
  const depth = BLOCK.basinFrontZ + 1.27;
  const geometry = new THREE.PlaneGeometry(width, depth, 120, 52);
  geometry.rotateX(-Math.PI / 2);
  const positions = geometry.attributes.position;
  const zCenter = (BLOCK.basinFrontZ - 1.23) / 2;
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i);
    const z = positions.getZ(i) + zCenter;
    const t = smoothstep(-1.2, 4.18, z);
    const wobble = Math.sin(x * 1.7 + z * 0.65) * 0.012
      + Math.sin(x * 4.6 - z * 1.7) * 0.005
      + Math.sin(z * 5.1) * 0.004;
    positions.setY(i, -t * 0.46 + 0.62 + wobble);
  }
  positions.needsUpdate = true;
  geometry.computeVertexNormals();

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSunDir: { value: new THREE.Vector3(-0.52, 0.73, 0.42).normalize() },
      uWaterY: { value: BLOCK.waterY },
      uDeepY: { value: BLOCK.seabedDeepY },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorld;
      varying vec3 vNormalW;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.0);
        vWorld = world.xyz;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform float uWaterY;
      uniform float uDeepY;
      varying vec3 vWorld;
      varying vec3 vNormalW;

      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f*f*(3.0-2.0*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y);
      }
      float fbm(vec2 p) {
        float v = 0.0;
        v += 0.55 * noise(p);
        p = p * 2.03 + 4.2;
        v += 0.27 * noise(p);
        p = p * 2.11 - 1.7;
        v += 0.14 * noise(p);
        return v;
      }
      float causticPattern(vec2 p, float t) {
        float time = t * 0.50;

        // Domain warp makes the filament intersections bend and creep rather
        // than reading as a regular woven grid.
        vec2 warp = vec2(
          fbm(p * 0.38 + vec2(time * 0.07, 4.1)),
          fbm(p * 0.38 + vec2(-2.7, -time * 0.06))
        );
        vec2 q = p * 1.18 + (warp - 0.5) * 2.9;
        q += vec2(
          sin(q.y * 0.73 + time * 0.26),
          cos(q.x * 0.61 - time * 0.22)
        ) * 0.64;

        float a = sin(q.x * 1.42 + sin(q.y * 1.11 + time * 0.31) * 1.35 + time * 0.37);
        float b = cos(q.y * 1.57 + cos(q.x * 1.27 - time * 0.27) * 1.22 - time * 0.29);
        float web = abs(a + b);

        float body = pow(max(0.0, 1.0 - web * 0.62), 3.2);
        float sharp = pow(max(0.0, 1.0 - web * 0.88), 8.5);

        float f1 = sin(q.x * 3.7 - q.y * 2.3 + time * 0.53);
        float f2 = cos(q.y * 4.4 + q.x * 1.8 - time * 0.46);
        float fine = pow(max(0.0, 1.0 - abs(f1 + f2) * 0.74), 7.0);

        float causticMask = smoothstep(0.28, 0.74, fbm(p * 0.42 + vec2(-time * 0.045, 7.7)));
        return (body * 0.22 + sharp * 0.58 + fine * 0.16) * (0.46 + causticMask * 0.54);
      }

      void main() {
        float depthT = clamp((0.60 - vWorld.y) / 0.58, 0.0, 1.0);
        float n1 = fbm(vWorld.xz * 1.35);
        float n2 = fbm(vWorld.xz * 4.7 + 3.1);
        float grit = noise(vWorld.xz * 26.0);

        vec3 sand = mix(vec3(0.31, 0.32, 0.24), vec3(0.10, 0.17, 0.16), depthT);
        sand = mix(sand, vec3(0.20, 0.27, 0.22), n1 * 0.35);
        sand += (n2 - 0.5) * 0.048;
        sand += (grit - 0.5) * 0.020;

        // Long dredged furrows and soft stones.
        float furrow = sin(vWorld.z * 8.2 + n1 * 4.0) * 0.5 + 0.5;
        sand *= 0.93 + furrow * 0.09;

        vec3 N = normalize(vNormalW);
        N = normalize(N + vec3((n2 - 0.5) * 0.10, 0.0, (n1 - 0.5) * 0.10));
        vec3 L = normalize(uSunDir);
        float diff = clamp(dot(N, L), 0.0, 1.0);
        float sky = 0.5 + 0.5 * N.y;

        float t = uTime;
        vec2 cp = vWorld.xz;
        float c1 = causticPattern(cp * 1.04, t);
        float c2 = causticPattern(cp * 0.63 + vec2(2.4, -2.1), t * 0.81 + 1.3);
        float caus = c1 * 0.88 + c2 * 0.36;

        // Direct sun reaches the shallow shelf, while the dredged channel
        // keeps only a faint, drifting shimmer.
        float litCaustics = mix(1.0, 0.0, smoothstep(0.07, 0.34, depthT));
        float deepShimmer = (0.002 + 0.016 * smoothstep(0.45, 0.85, fbm(vWorld.xz * 0.31 + vec2(uTime * 0.02, 2.1))))
                          * smoothstep(0.22, 0.72, depthT);
        vec3 causticCol = mix(vec3(0.77, 0.95, 0.77), vec3(0.36, 0.62, 0.55), depthT);
        vec3 col = sand * (0.42 + diff * 0.54 + sky * 0.14);
        col += causticCol * caus * ((0.34 + diff * 0.34) * litCaustics + deepShimmer);

        // A cool, damp channel reading the basin's volume.
        col = mix(col, vec3(0.022, 0.090, 0.098), smoothstep(0.12, 0.92, depthT) * 0.68);
        col *= mix(1.0, 0.60, smoothstep(0.10, 0.82, depthT));
        col *= 0.76 + 0.24 * smoothstep(uDeepY, uWaterY, vWorld.y);

        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  const mesh = new THREE.Mesh(geometry, mat);
  mesh.position.z = (BLOCK.basinFrontZ - 1.23) / 2;
  mesh.receiveShadow = false;
  mesh.name = 'seabed';
  return mesh;
}

function makeQuayWall() {
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uWaterY: { value: BLOCK.waterY },
      uSunDir: { value: new THREE.Vector3(-0.52, 0.73, 0.42).normalize() },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorld;
      varying vec2 vUv;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.0);
        vWorld = world.xyz;
        vUv = uv;
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uWaterY;
      uniform vec3 uSunDir;
      varying vec3 vWorld;
      varying vec2 vUv;

      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f*f*(3.0-2.0*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y);
      }
      float fbm(vec2 p) {
        float v = 0.0;
        v += 0.57 * noise(p);
        v += 0.27 * noise(p * 2.13 + 7.4);
        v += 0.12 * noise(p * 4.11 - 2.3);
        return v;
      }
      float causticBand(vec2 p, float t) {
        vec2 q = p;
        float v = 0.0;
        q += vec2(sin(q.y * 2.0 + t * 0.4), cos(q.x * 1.7 - t * 0.3)) * 0.32;
        v += sin(q.x * 4.6 + q.y * 2.1 + t * 0.6);
        v += sin(q.x * 2.2 - q.y * 5.2 - t * 0.4);
        return pow(clamp(1.0 - abs(v) * 0.48, 0.0, 1.0), 3.5);
      }

      void main() {
        vec2 uv = vUv;
        float grain = fbm(vec2(vWorld.x * 2.0, vWorld.y * 4.8));
        float coarse = fbm(vec2(vWorld.x * 0.31, vWorld.y * 1.1) + 8.0);
        vec3 concrete = mix(vec3(0.32, 0.36, 0.34), vec3(0.55, 0.55, 0.49), coarse * 0.72 + grain * 0.22);
        concrete *= 0.91 + 0.15 * noise(vec2(vWorld.x * 17.0, vWorld.y * 15.0));

        // Horizontal formwork seams and a darker damp strip below the coping.
        float seam = smoothstep(0.02, 0.0, abs(fract(vWorld.y * 2.7) - 0.5) - 0.475);
        concrete *= 1.0 - seam * 0.16;
        float damp = exp(-abs(vWorld.y - (uWaterY + 0.16)) * 16.0);
        concrete *= 1.0 - damp * 0.24;

        vec3 L = normalize(uSunDir);
        vec3 N = vec3(0.0, 0.0, 1.0);
        float diff = clamp(dot(N, L), 0.0, 1.0);
        vec3 col = concrete * (0.72 + diff * 0.44);

        if (vWorld.y < uWaterY + 0.015) {
          float below = clamp((uWaterY - vWorld.y) / 0.75, 0.0, 1.0);
          float c = causticBand(vec2(vWorld.x * 1.2, vWorld.y * 3.1), uTime);
          col = mix(col, col * vec3(0.46, 0.68, 0.64), 0.42 + below * 0.18);
          col += vec3(0.22, 0.42, 0.36) * c * (0.17 + below * 0.17);
          // Algae film at the waterline.
          float algae = exp(-abs(vWorld.y - (uWaterY - 0.08)) * 24.0);
          col = mix(col, vec3(0.16, 0.27, 0.21), algae * 0.48);
        } else {
          float wet = smoothstep(uWaterY, uWaterY + 0.28, vWorld.y);
          col *= 0.92 + wet * 0.11;
        }

        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const geo = new THREE.PlaneGeometry(LAND_W, 1.42);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(0, 0.84, BLOCK.quayEdgeZ + 0.006);
  mesh.receiveShadow = false;
  mesh.name = 'quay-wall';
  return mesh;
}

function makeRock(s, seed) {
  const r = mulberry32(seed);
  const geo = new THREE.DodecahedronGeometry(1, 0);
  const positions = geo.attributes.position;
  for (let i = 0; i < positions.count; i++) {
    const k = 0.7 + r() * 0.5;
    positions.setXYZ(i, positions.getX(i) * k, positions.getY(i) * 0.55 * k, positions.getZ(i) * k);
  }
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({
    color: '#4d554d',
    roughness: 0.88,
    metalness: 0.06,
    flatShading: true,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.scale.setScalar(s);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function makeRocks() {
  const group = new THREE.Group();
  const spots = [
    [-5.8, 0.54, -1.32, 0.25, 34],
    [-4.95, 0.5, -1.36, 0.17, 44],
    [-2.8, 0.52, -1.31, 0.21, 54],
    [4.55, 0.5, -1.34, 0.16, 64],
    [5.9, 0.52, -1.29, 0.28, 74],
    [2.3, 0.47, -1.33, 0.13, 84],
  ];
  for (const [x, y, z, s, seed] of spots) {
    const rock = makeRock(s, seed);
    rock.position.set(x, y, z);
    rock.rotation.set((seed % 10) * 0.1, seed * 0.7, 0.2);
    group.add(rock);
  }
  return group;
}

function makeQuayRail(z, group, matPlinth, matRail) {
  const rail = addBox(group, LAND_W - 0.14, 0.045, 0.22, matPlinth, 0, BLOCK.quayY + 0.012, z, false, true);
  rail.receiveShadow = true;
  addBox(group, LAND_W - 0.26, 0.032, 0.045, matRail, 0, BLOCK.quayY + 0.05, z, true, true);
  addBox(group, LAND_W - 0.26, 0.016, 0.11, matRail, 0, BLOCK.quayY + 0.027, z, false, true);
  const boltGeo = new THREE.BoxGeometry(0.07, 0.022, 0.12);
  const boltMat = new THREE.MeshStandardMaterial({ color: '#4a4d47', roughness: 0.68, metalness: 0.5 });
  const count = 28;
  const bolts = new THREE.InstancedMesh(boltGeo, boltMat, count);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < count; i++) {
    dummy.position.set(-6.0 + i * 0.445, BLOCK.quayY + 0.063, z);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    bolts.setMatrixAt(i, dummy.matrix);
  }
  bolts.instanceMatrix.needsUpdate = true;
  bolts.castShadow = false;
  bolts.receiveShadow = true;
  group.add(bolts);
}

function makeBollard(x, z, mat, group) {
  const pts = [
    [0.0, 0.0], [0.12, 0.0], [0.12, 0.028], [0.09, 0.047],
    [0.073, 0.16], [0.092, 0.245], [0.083, 0.272],
    [0.055, 0.284], [0.0, 0.29],
  ].map(([a, b]) => new THREE.Vector2(a, b));
  const geo = new THREE.LatheGeometry(pts, 20);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, BLOCK.quayY, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);

  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.012, 6, 20), mat);
  collar.rotation.x = Math.PI / 2;
  collar.position.set(x, BLOCK.quayY + 0.028, z);
  collar.castShadow = true;
  group.add(collar);
}

function makeFender(x, group, mat) {
  const cap = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.22, 4, 9), mat);
  cap.position.set(x, 0.96, BLOCK.quayEdgeZ + 0.09);
  cap.rotation.z = 0.02;
  cap.castShadow = true;
  group.add(cap);

  const bracket = addBox(group, 0.22, 0.08, 0.09, mat, x, 1.12, BLOCK.quayEdgeZ + 0.055, true, true);
  bracket.rotation.x = 0.1;
  const chain = new THREE.Mesh(
    new THREE.TorusGeometry(0.115, 0.009, 4, 14, Math.PI * 1.5),
    mat
  );
  chain.position.set(x, 1.22, BLOCK.quayEdgeZ + 0.10);
  chain.rotation.set(0, Math.PI / 2, 0.1);
  group.add(chain);
}

function makeLightPole(x, z, height, group, mats) {
  const pole = new THREE.Group();
  const { poleMat, darkMat, lensMat } = mats;
  addCylinder(pole, 0.034, 0.055, height, poleMat, 0, height / 2, 0, 10, true);
  addCylinder(pole, 0.14, 0.17, 0.055, darkMat, 0, 0.027, 0, 12, true);
  const arm = addBox(pole, 0.045, 0.045, 0.58, poleMat, 0, height - 0.06, 0.25, true, true);
  arm.rotation.x = -0.08;
  const head = addBox(pole, 0.24, 0.062, 0.14, darkMat, 0, height - 0.12, 0.51, true, true);
  head.rotation.x = -0.12;
  const lens = addBox(pole, 0.20, 0.012, 0.085, lensMat, 0, height - 0.154, 0.51, false, false);
  lens.rotation.x = -0.12;
  pole.position.set(x, BLOCK.quayY, z);
  pole.rotation.y = 0;
  group.add(pole);
}

function makeLadder(x, group, mat) {
  const top = BLOCK.quayY + 0.03;
  const bottom = 0.26;
  const railGeo = new THREE.BoxGeometry(0.026, top - bottom, 0.026);
  for (const dz of [-0.17, 0.17]) {
    const rail = new THREE.Mesh(railGeo, mat);
    rail.position.set(x + dz, (top + bottom) / 2, BLOCK.quayEdgeZ + 0.045);
    rail.castShadow = true;
    group.add(rail);
  }
  for (let i = 0; i < 12; i++) {
    const rung = new THREE.Mesh(new THREE.BoxGeometry(0.33, 0.016, 0.016), mat);
    rung.position.set(x, bottom + 0.08 + i * 0.105, BLOCK.quayEdgeZ + 0.045);
    rung.castShadow = true;
    group.add(rung);
  }
}

function makeEquipmentCabinet(group, mat, x, z) {
  const g = new THREE.Group();
  addBox(g, 0.5, 0.5, 0.24, mat, 0, 0.25, 0, true, true);
  const ventMat = new THREE.MeshStandardMaterial({ color: '#505955', roughness: 0.6, metalness: 0.45 });
  for (let i = 0; i < 4; i++) {
    addBox(g, 0.28, 0.012, 0.018, ventMat, 0, 0.14 + i * 0.038, -0.126, false, true);
  }
  g.position.set(x, BLOCK.quayY, z);
  group.add(g);
}

export function buildQuay() {
  const group = new THREE.Group();
  group.name = 'quay';

  const { map, bump } = makeConcreteTextures();
  const concreteTop = new THREE.MeshStandardMaterial({
    map,
    bumpMap: bump,
    bumpScale: 0.012,
    roughness: 0.83,
    metalness: 0.03,
    color: '#d4d2c6',
    envMapIntensity: 0.35,
  });
  const sideMap = makeConcreteSideTexture();
  const concreteSide = new THREE.MeshStandardMaterial({
    map: sideMap,
    color: '#b7bab0',
    roughness: 0.92,
    metalness: 0.02,
    envMapIntensity: 0.25,
  });

  const landGeo = new THREE.BoxGeometry(LAND_W, 1.36, LAND_D);
  const landMats = [concreteSide, concreteSide, concreteTop, concreteSide, concreteSide, concreteSide];
  const land = new THREE.Mesh(landGeo, landMats);
  land.position.set(0, BLOCK.quayY - 0.68, (LAND_Z0 + LAND_Z1) / 2);
  land.castShadow = true;
  land.receiveShadow = true;
  land.name = 'land';
  group.add(land);

  const copingMat = new THREE.MeshStandardMaterial({
    color: '#b7b4a8',
    roughness: 0.74,
    metalness: 0.04,
    envMapIntensity: 0.35,
  });
  const coping = addBox(group, LAND_W + 0.03, 0.07, 0.23, copingMat, 0, BLOCK.quayY + 0.03, BLOCK.quayEdgeZ + 0.085, true, true);
  coping.name = 'quay-coping';
  addBox(group, LAND_W + 0.01, 0.045, 0.05, concreteSide, 0, BLOCK.quayY - 0.01, BLOCK.quayEdgeZ + 0.205, false, true);

  const wall = makeQuayWall();
  group.add(wall);
  group.userData.wallMaterial = wall.material;

  const seabed = makeSeabed();
  group.add(seabed);
  group.userData.seabedMaterial = seabed.material;

  // Quay lighting and waterline hardware.
  const iron = new THREE.MeshStandardMaterial({
    color: '#343d3a',
    roughness: 0.48,
    metalness: 0.68,
    envMapIntensity: 0.9,
  });
  for (const b of BOLLARDS) makeBollard(b.x, b.z, iron, group);

  const rubber = new THREE.MeshStandardMaterial({
    color: '#232927',
    roughness: 0.82,
    metalness: 0.04,
  });
  for (const x of [-4.6, -1.9, 1.55, 4.65]) makeFender(x, group, rubber);

  const steel = new THREE.MeshStandardMaterial({
    color: '#626760',
    roughness: 0.48,
    metalness: 0.62,
  });
  const plinth = new THREE.MeshStandardMaterial({
    color: '#747a71',
    roughness: 0.78,
    metalness: 0.25,
  });
  makeQuayRail(CRANE.railFrontZ, group, plinth, steel);
  makeQuayRail(CRANE.railBackZ, group, plinth, steel);

  makeLadder(-2.46, group, steel);

  const poleMat = new THREE.MeshStandardMaterial({
    color: '#d7d8ce',
    roughness: 0.48,
    metalness: 0.42,
    envMapIntensity: 0.75,
  });
  const darkMetal = new THREE.MeshStandardMaterial({
    color: '#39433f',
    roughness: 0.42,
    metalness: 0.62,
  });
  const lensMat = new THREE.MeshStandardMaterial({
    color: '#f5e6c2',
    roughness: 0.18,
    metalness: 0.14,
    emissive: '#f3dba0',
    emissiveIntensity: 0.22,
  });
  const mats = { poleMat, darkMat: darkMetal, lensMat };
  makeLightPole(-4.62, -4.12, 2.08, group, mats);
  makeLightPole(0.08, -4.16, 2.2, group, mats);
  makeLightPole(4.95, -4.08, 2.05, group, mats);

  makeEquipmentCabinet(group, new THREE.MeshStandardMaterial({
    color: '#6c7770',
    roughness: 0.62,
    metalness: 0.34,
  }), -0.26, -2.12);

  group.add(makeRocks());

  // A steel stop block at the landside end of the crane rails.
  addBox(group, 0.18, 0.16, 0.28, steel, -6.08, BLOCK.quayY + 0.1, CRANE.railFrontZ, true, true);
  addBox(group, 0.18, 0.16, 0.28, steel, 6.08, BLOCK.quayY + 0.1, CRANE.railBackZ, true, true);

  group.userData.land = land;
  return group;
}

export function updateQuay(group, time) {
  group.userData.wallMaterial.uniforms.uTime.value = time;
  group.userData.seabedMaterial.uniforms.uTime.value = time;
}
