import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { SPEC, mulberry32 } from './constants.js';
import { createResinMaterial } from './shaders.js';

function roundRectCurve(w, d, r, y) {
  const path = new THREE.CurvePath();
  const corners = [
    [w / 2 - r, d / 2 - r, 0, Math.PI / 2],
    [-w / 2 + r, d / 2 - r, Math.PI / 2, Math.PI],
    [-w / 2 + r, -d / 2 + r, Math.PI, Math.PI * 1.5],
    [w / 2 - r, -d / 2 + r, Math.PI * 1.5, Math.PI * 2],
  ];
  const segments = 8;
  let prev = null;
  for (const [cx, cz, a0, a1] of corners) {
    for (let i = 0; i <= segments; i++) {
      const a = a0 + (a1 - a0) * (i / segments);
      const p = new THREE.Vector3(cx + Math.cos(a) * r, y, cz + Math.sin(a) * r);
      if (prev) path.add(new THREE.LineCurve3(prev, p));
      prev = p;
    }
  }
  path.add(new THREE.LineCurve3(prev, path.curves[0].v1));
  return path;
}

function buildEdgeLights() {
  const group = new THREE.Group();
  const lineMat = new THREE.MeshBasicMaterial({
    color: '#c8e5df',
    transparent: true,
    opacity: 0.10,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  const innerMat = lineMat.clone();
  innerMat.opacity = 0.07;
  const yBottom = SPEC.baseY + 0.035;
  const yTop = SPEC.topY - 0.03;
  for (const y of [yBottom, yTop]) {
    const curve = roundRectCurve(SPEC.outerW - 0.08, SPEC.outerD - 0.08, 0.14, y);
    const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 200, 0.012, 4, true), lineMat);
    mesh.renderOrder = 43;
    group.add(mesh);
  }
  group.name = 'resin-edge-glints';
  return group;
}

function buildBubbles() {
  const rng = mulberry32(4429);
  const count = 68;
  const geo = new THREE.SphereGeometry(1, 6, 4);
  const mat = new THREE.MeshPhysicalMaterial({
    color: '#d5f2ee',
    roughness: 0.04,
    metalness: 0.0,
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
    envMapIntensity: 1.7,
  });
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < count; i++) {
    const side = i % 3;
    let x;
    let z;
    if (side === 0) {
      x = (rng() * 2 - 1) * (SPEC.outerW / 2 - 0.18);
      z = SPEC.innerZ + 0.08 + rng() * 0.16;
    } else if (side === 1) {
      x = (rng() > 0.5 ? 1 : -1) * (SPEC.innerX + 0.08 + rng() * 0.14);
      z = (rng() * 2 - 1) * (SPEC.outerD / 2 - 0.2);
    } else {
      x = (rng() * 2 - 1) * (SPEC.outerW / 2 - 0.22);
      z = -SPEC.innerZ - 0.08 - rng() * 0.14;
    }
    const y = SPEC.baseY + 0.22 + rng() * (SPEC.outerH - 0.45);
    const r = 0.006 + rng() * rng() * 0.027;
    dummy.position.set(x, y, z);
    dummy.scale.set(r, r * (0.7 + rng() * 0.6), r);
    dummy.rotation.set(rng() * Math.PI, rng() * Math.PI, rng() * Math.PI);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  }
  mesh.instanceMatrix.needsUpdate = true;
  mesh.renderOrder = 42;
  mesh.name = 'resin-bubbles';
  return mesh;
}

function buildBasePlate() {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: '#11191d',
    roughness: 0.52,
    metalness: 0.36,
    envMapIntensity: 0.4,
  });
  const plate = new THREE.Mesh(
    new RoundedBoxGeometry(SPEC.outerW + 0.42, 0.12, SPEC.outerD + 0.42, 4, 0.055),
    mat
  );
  plate.position.y = 0.06;
  plate.castShadow = true;
  plate.receiveShadow = true;
  group.add(plate);

  const trimMat = new THREE.MeshStandardMaterial({
    color: '#344347',
    roughness: 0.34,
    metalness: 0.58,
    envMapIntensity: 0.7,
  });
  const trim = new THREE.Mesh(
    new RoundedBoxGeometry(SPEC.outerW + 0.18, 0.018, SPEC.outerD + 0.18, 3, 0.045),
    trimMat
  );
  trim.position.y = 0.125;
  group.add(trim);
  group.name = 'display-base';
  return group;
}

function buildTopSheen(envMap) {
  const geo = new THREE.PlaneGeometry(SPEC.outerW - 0.18, SPEC.outerD - 0.18);
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: true,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uSky: { value: new THREE.Color('#dcebea') },
      uWarm: { value: new THREE.Color('#fff0d2') },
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
      precision highp float;
      uniform float uTime;
      uniform vec3 uSky;
      uniform vec3 uWarm;
      varying vec3 vWorld;
      varying vec2 vUv;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f*f*(3.0-2.0*f);
        return mix(mix(hash(i), hash(i+vec2(1.0,0.0)), f.x),
                   mix(hash(i+vec2(0.0,1.0)), hash(i+vec2(1.0,1.0)), f.x), f.y);
      }
      void main() {
        vec3 V = normalize(cameraPosition - vWorld);
        float facing = clamp(abs(V.y), 0.0, 1.0);
        float fres = pow(1.0 - facing, 2.6);
        // A soft studio highlight across the polished top face. Kept broad and
        // very low so it never draws a visible stripe over the landscape.
        float d1 = vUv.x * 0.62 + vUv.y * 0.28 - 0.42;
        float b1 = exp(-pow(d1 / 0.19, 2.0));
        float d2 = vUv.x * 0.16 - vUv.y * 0.58 + 0.52;
        float b2 = exp(-pow(d2 / 0.13, 2.0));
        float fleck = smoothstep(0.78, 1.0, noise(vUv * vec2(16.0, 9.0)));
        vec3 col = uSky * (b1 * 0.10 + b2 * 0.05 + fleck * 0.012);
        col += uWarm * b1 * 0.03;
        float a = (0.010 + fres * 0.020 + b1 * 0.030 + b2 * 0.016 + fleck * 0.005) * (0.7 + fres * 0.3);
        gl_FragColor = vec4(col, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = SPEC.topY - 0.002;
  mesh.renderOrder = 47;
  mesh.name = 'resin-top-sheen';
  return mesh;
}

function buildResinInset() {
  // A very thin, brighter sheet just behind the outer glass face. It catches
  // the studio soffit and makes the transparent margin of the block legible
  // without washing out the strata.
  const geo = new THREE.PlaneGeometry(SPEC.outerW - 0.54, SPEC.outerD - 0.54);
  const mat = new THREE.MeshBasicMaterial({
    color: '#d8eeea',
    transparent: true,
    opacity: 0.022,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  const m = new THREE.Mesh(geo, mat);
  m.rotation.x = -Math.PI / 2;
  m.position.y = SPEC.topY - 0.004;
  m.renderOrder = 44;
  return m;
}

export function buildResin(envMap) {
  const group = new THREE.Group();
  group.name = 'resin-block';

  const material = createResinMaterial(envMap);
  // A generous, many-segment corner radius keeps the polished bevel shading
  // as a soft gradient. A tight bevel shows up as a hard Fresnel line drawn
  // straight across the landscape behind it.
  const shellGeo = new RoundedBoxGeometry(
    SPEC.outerW,
    SPEC.outerH,
    SPEC.outerD,
    10,
    0.34
  );
  const shell = new THREE.Mesh(shellGeo, material);
  shell.position.y = SPEC.baseY + SPEC.outerH / 2;
  shell.renderOrder = 41;
  shell.name = 'resin-shell';
  group.add(shell);

  group.add(buildBubbles());
  group.add(buildBasePlate());
  group.add(buildResinInset());
  group.add(buildTopSheen(envMap));

  group.userData = { shell, material };
  return group;
}

export function updateResin(group, time) {
  if (group.userData.material) {
    group.userData.material.uniforms.uTime.value = time;
  }
  const sheen = group.getObjectByName('resin-top-sheen');
  if (sheen) sheen.material.uniforms.uTime.value = time;
}
