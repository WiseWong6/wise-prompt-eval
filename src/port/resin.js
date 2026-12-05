import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { BLOCK, mulberry32 } from './constants.js';

function glassShellMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: true,
    side: THREE.FrontSide,
    blending: THREE.NormalBlending,
    uniforms: {
      uTime: { value: 0 },
      uSky: { value: new THREE.Color('#e8f4ef') },
      uWarm: { value: new THREE.Color('#fff1d0') },
      uDeep: { value: new THREE.Color('#9fcbbf') },
      uSunDir: { value: new THREE.Vector3(-0.48, 0.76, 0.42).normalize() },
      uWaterY: { value: BLOCK.waterY },
      uQuayZ: { value: BLOCK.quayEdgeZ },
      uBasinHalfX: { value: BLOCK.basinHalfX },
      uShallowWater: { value: new THREE.Color('#46a79d') },
      uDeepWater: { value: new THREE.Color('#022a35') },
      uBoxMin: { value: new THREE.Vector3(-BLOCK.basinHalfX, 0.16, BLOCK.quayEdgeZ) },
      uBoxMax: { value: new THREE.Vector3(BLOCK.basinHalfX, BLOCK.waterY, BLOCK.basinFrontZ) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorld;
      varying vec3 vNormalW;
      varying vec3 vViewDir;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.0);
        vWorld = world.xyz;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - vWorld);
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uSky;
      uniform vec3 uWarm;
      uniform vec3 uDeep;
      uniform vec3 uSunDir;
      uniform float uWaterY;
      uniform float uQuayZ;
      uniform float uBasinHalfX;
      uniform vec3 uShallowWater;
      uniform vec3 uDeepWater;
      uniform vec3 uBoxMin;
      uniform vec3 uBoxMax;
      varying vec3 vWorld;
      varying vec3 vNormalW;
      varying vec3 vViewDir;

      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f*f*(3.0-2.0*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y);
      }

      void main() {
        vec3 N = normalize(vNormalW);
        vec3 V = normalize(vViewDir);
        float facing = clamp(abs(dot(N, V)), 0.0, 1.0);
        float fres = pow(1.0 - facing, 3.15);

        // A very fine surface undulation catches light like hand-polished acrylic.
        float micro = noise(vWorld.xz * 5.2 + vWorld.y * 2.3) * 0.5
                    + noise(vWorld.zx * 11.0 - vWorld.y * 3.7) * 0.25;
        vec3 Np = normalize(N + vec3(micro * 0.024, 0.0, micro * 0.018));

        vec3 R = reflect(-V, Np);
        float sun = pow(max(dot(R, normalize(uSunDir)), 0.0), 90.0);
        float soft = pow(max(dot(R, normalize(uSunDir)), 0.0), 14.0);

        vec3 skyRef = mix(vec3(0.42,0.51,0.49), uSky, smoothstep(-0.1, 0.65, R.y));
        vec3 col = mix(uSky, uWarm, smoothstep(0.1, 0.8, R.y) * 0.55);
        col = mix(col, skyRef, 0.5);

        // A faint blue-green body tint, growing at glancing angles.
        col = mix(col, uDeep, fres * 0.22);
        col += uWarm * sun * 1.1;
        col += vec3(0.28, 0.36, 0.33) * soft * 0.055;

        // Faint polish streaks on the long vertical faces.
        float streak = smoothstep(0.62, 0.98, noise(vec2(vWorld.x * 1.6 + vWorld.z * 0.4, vWorld.y * 8.0 + uTime * 0.01)));
        col += streak * 0.009 * (1.0 - fres);

        // The lower water is a solid volume inside the slab. For each glass
        // fragment, march the view ray through that volume and tint the pane
        // by the amount of water actually between the eye and the scene.
        float vertical = smoothstep(0.36, 0.78, 1.0 - abs(N.y));
        vec3 ro = vWorld;
        vec3 rd = normalize(vWorld - cameraPosition);
        vec3 inv = 1.0 / max(abs(rd), vec3(0.00001)) * sign(rd);
        vec3 ta = (uBoxMin - ro) * inv;
        vec3 tb = (uBoxMax - ro) * inv;
        vec3 tsmall = min(ta, tb);
        vec3 tbig = max(ta, tb);
        float tn = max(max(tsmall.x, tsmall.y), tsmall.z);
        float tf = min(min(tbig.x, tbig.y), tbig.z);
        float path = max(0.0, tf - max(tn, 0.0));
        float waterThick = smoothstep(0.0, 2.6, path);

        float depthMid = clamp((uWaterY - (ro.y + rd.y * (max(0.0, tn) + path * 0.45))) / max(0.01, uWaterY - 0.16), 0.0, 1.0);
        float causticGlow = 0.0;
        causticGlow += pow(max(0.0, sin(vWorld.x * 3.7 + vWorld.z * 1.2 - uTime * 0.51)), 5.0);
        causticGlow += pow(max(0.0, sin(vWorld.z * 5.1 - vWorld.x * 1.7 + vWorld.y * 7.0 + uTime * 0.37)), 6.0) * 0.6;
        causticGlow *= 0.30 + depthMid * 0.58;

        vec3 waterTint = mix(uShallowWater, uDeepWater, smoothstep(0.0, 0.82, depthMid));
        waterTint += vec3(0.10, 0.20, 0.17) * causticGlow;
        float waterMix = clamp(path * 0.22, 0.0, 0.56) * vertical * waterThick;
        col = mix(col, waterTint, waterMix);

        float topness = smoothstep(0.45, 0.95, N.y);
        float alpha = 0.0030 + fres * 0.19 + sun * 0.16 + soft * 0.012 + topness * 0.003;
        alpha += vertical * waterThick * (0.012 + min(0.16, path * 0.057) + causticGlow * 0.014);
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

function makeRoundRectCurve(w, d, r, y) {
  const path = new THREE.CurvePath();
  const corners = [
    [w / 2 - r, d / 2 - r, 0, Math.PI / 2],
    [-w / 2 + r, d / 2 - r, Math.PI / 2, Math.PI],
    [-w / 2 + r, -d / 2 + r, Math.PI, Math.PI * 1.5],
    [w / 2 - r, -d / 2 + r, Math.PI * 1.5, Math.PI * 2],
  ];
  const segments = 7;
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

function roundedRectPath(w, d, r) {
  const shape = new THREE.Shape();
  const x = -w / 2;
  const y = -d / 2;
  shape.moveTo(x + r, y);
  shape.lineTo(x + w - r, y);
  shape.quadraticCurveTo(x + w, y, x + w, y + r);
  shape.lineTo(x + w, y + d - r);
  shape.quadraticCurveTo(x + w, y + d, x + w - r, y + d);
  shape.lineTo(x + r, y + d);
  shape.quadraticCurveTo(x, y + d, x, y + d - r);
  shape.lineTo(x, y + r);
  shape.quadraticCurveTo(x, y, x + r, y);
  return shape;
}


function makeTopSheen() {
  const geo = new THREE.PlaneGeometry(BLOCK.width - 0.04, BLOCK.depth - 0.04);
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: true,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uSky: { value: new THREE.Color('#d7ebe4') },
      uWarm: { value: new THREE.Color('#ffedc5') },
      uSunDir: { value: new THREE.Vector3(-0.48, 0.76, 0.42).normalize() },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorld;
      varying vec3 vView;
      void main() {
        vUv = uv;
        vec4 world = modelMatrix * vec4(position, 1.0);
        vWorld = world.xyz;
        vView = normalize(cameraPosition - vWorld);
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSky;
      uniform vec3 uWarm;
      uniform vec3 uSunDir;
      varying vec2 vUv;
      varying vec3 vWorld;
      varying vec3 vView;

      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f*f*(3.0-2.0*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y);
      }

      void main() {
        vec3 V = normalize(vView);
        float facing = clamp(V.y, 0.0, 1.0);
        float fres = pow(1.0 - facing, 2.35);

        float d1 = vUv.x * 0.82 + vUv.y * 0.38 - 0.26;
        float band1 = exp(-pow(d1 / 0.075, 2.0));
        float d2 = vUv.x * 0.40 - vUv.y * 0.69 + 0.10;
        float band2 = exp(-pow(d2 / 0.045, 2.0));
        float polish = smoothstep(0.55, 0.9, noise(vUv * vec2(17.0, 9.0)));

        vec3 col = uSky * (0.10 + band1 * 0.20 + band2 * 0.08);
        col += uWarm * band1 * 0.10;
        col += vec3(0.18, 0.24, 0.21) * polish * 0.04;
        float a = (0.018 + fres * 0.075 + band1 * 0.06 + band2 * 0.025) * (0.55 + fres * 0.45);
        gl_FragColor = vec4(col, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = BLOCK.height - 0.001;
  mesh.renderOrder = 45;
  mesh.name = 'resin-top-sheen';
  return mesh;
}

function makeRimBand() {
  const outer = roundedRectPath(BLOCK.width - 0.20, BLOCK.depth - 0.20, 0.22);
  const inner = roundedRectPath(BLOCK.width - 0.20 - 0.26, BLOCK.depth - 0.20 - 0.26, 0.14);
  outer.holes.push(inner);
  const geo = new THREE.ShapeGeometry(outer, 18);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshPhysicalMaterial({
    color: '#d9f0e9',
    roughness: 0.06,
    metalness: 0.02,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
    side: THREE.DoubleSide,
    clearcoat: 1,
    clearcoatRoughness: 0.03,
    envMapIntensity: 1.8,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = BLOCK.height + 0.002;
  mesh.renderOrder = 46;
  const innerLineGeo = new THREE.TubeGeometry(
    makeRoundRectCurve(BLOCK.width - 0.47, BLOCK.depth - 0.47, 0.16, BLOCK.height - 0.002),
    160,
    0.011,
    4,
    true
  );
  const line = new THREE.Mesh(innerLineGeo, new THREE.MeshBasicMaterial({
    color: '#bce8dd',
    transparent: true,
    opacity: 0.18,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  }));
  line.renderOrder = 47;
  const group = new THREE.Group();
  group.add(mesh);
  group.add(line);
  group.name = 'resin-rim-band';
  return group;
}

function makeResinEdges() {
  const group = new THREE.Group();
  const mat = new THREE.MeshPhysicalMaterial({
    color: '#cdece1',
    roughness: 0.08,
    metalness: 0.05,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
    side: THREE.DoubleSide,
    envMapIntensity: 1.5,
  });
  for (const y of [0.055, BLOCK.height - 0.055]) {
    const curve = makeRoundRectCurve(BLOCK.width - 0.075, BLOCK.depth - 0.075, 0.22, y);
    const geo = new THREE.TubeGeometry(curve, 180, 0.028, 5, true);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.renderOrder = 42;
    group.add(mesh);
  }
  // The four upright corners get a finer polished seam.
  const cornerMat = mat.clone();
  cornerMat.opacity = 0.30;
  for (const inset of [0.045, 0.145]) {
    const innerMat = mat.clone();
    innerMat.opacity = inset < 0.1 ? 0.30 : 0.12;
    innerMat.color.set('#b6e2d5');
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const geo = new THREE.CylinderGeometry(inset < 0.1 ? 0.019 : 0.010, inset < 0.1 ? 0.019 : 0.010, BLOCK.height - 0.11, 7, 1, true);
        const mesh = new THREE.Mesh(geo, innerMat);
        mesh.position.set(
          sx * (BLOCK.width / 2 - inset),
          BLOCK.height / 2,
          sz * (BLOCK.depth / 2 - inset)
        );
        mesh.renderOrder = 42;
        group.add(mesh);
      }
    }
  }
  group.name = 'resin-edge-light';
  return group;
}

function makeBaseTint() {
  const group = new THREE.Group();
  const geo = new RoundedBoxGeometry(BLOCK.width - 0.52, 0.30, BLOCK.depth - 0.62, 3, 0.10);
  const mat = new THREE.MeshPhysicalMaterial({
    color: '#3b897f',
    roughness: 0.12,
    metalness: 0,
    transparent: true,
    opacity: 0.31,
    depthWrite: false,
    clearcoat: 1,
    clearcoatRoughness: 0.04,
    envMapIntensity: 1.2,
  });
  const slab = new THREE.Mesh(geo, mat);
  slab.position.set(0, 0.13, 0.02);
  slab.renderOrder = 4;
  group.add(slab);

  // Underwater foundation layer: a quiet, dense teal that reads as trapped
  // water when the block is turned toward the light.
  const deep = new THREE.Mesh(
    new THREE.BoxGeometry(BLOCK.basinHalfX * 2 - 0.1, 0.045, 5.38),
    new THREE.MeshBasicMaterial({
      color: '#12484c',
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
    })
  );
  deep.position.set(0, 0.075, 1.51);
  deep.renderOrder = 3;
  group.add(deep);

  // Inner bottom highlight: the cut edge of a poured clear base.
  const bottomLine = new THREE.TubeGeometry(
    makeRoundRectCurve(BLOCK.width - 0.62, BLOCK.depth - 0.72, 0.18, 0.27),
    160,
    0.010,
    4,
    true
  );
  const bottomMesh = new THREE.Mesh(bottomLine, new THREE.MeshBasicMaterial({
    color: '#93cfc1',
    transparent: true,
    opacity: 0.10,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  }));
  bottomMesh.renderOrder = 43;
  group.add(bottomMesh);
  return group;
}

function makeBubbles() {
  const r = mulberry32(99413);
  const geo = new THREE.SphereGeometry(1, 7, 5);
  const mat = new THREE.MeshPhysicalMaterial({
    color: '#e3fff7',
    roughness: 0.02,
    metalness: 0,
    transparent: true,
    opacity: 0.37,
    depthWrite: false,
    envMapIntensity: 2,
  });
  const count = 76;
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < count; i++) {
    let x;
    let y;
    let z;
    let rad;
    if (i < 28) {
      // Air trapped in the poured front margin.
      x = (r() * 2 - 1) * 6.1;
      y = 0.15 + r() * 3.75;
      z = 4.28 + r() * 0.16;
      rad = 0.008 + r() * r() * 0.032;
    } else if (i < 58) {
      // Suspended in the basin itself.
      x = (r() * 2 - 1) * 5.9;
      y = 0.24 + r() * 0.93;
      z = -0.9 + r() * 4.8;
      rad = 0.01 + r() * r() * 0.045;
    } else {
      // Air caught along the bottom.
      x = (r() * 2 - 1) * 6.2;
      y = 0.09 + r() * 0.2;
      z = -0.2 + r() * 4.2;
      rad = 0.013 + r() * r() * 0.036;
    }
    dummy.position.set(x, y, z);
    dummy.scale.set(rad, rad * (0.78 + r() * 0.7), rad);
    dummy.rotation.set(r() * Math.PI, r() * Math.PI, r() * Math.PI);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  }
  mesh.instanceMatrix.needsUpdate = true;
  mesh.renderOrder = 15;
  mesh.frustumCulled = false;
  mesh.name = 'resin-bubbles';
  return mesh;
}

export function buildResinBlock() {
  const group = new THREE.Group();
  group.name = 'resin-block';

  const shellGeo = new RoundedBoxGeometry(BLOCK.width, BLOCK.height, BLOCK.depth, 4, 0.075);
  const shellMat = glassShellMaterial();
  const shell = new THREE.Mesh(shellGeo, shellMat);
  shell.position.y = BLOCK.height / 2;
  shell.renderOrder = 48;
  shell.castShadow = false;
  shell.receiveShadow = false;
  group.add(shell);

  group.add(makeResinEdges());
  group.add(makeTopSheen());
  group.add(makeRimBand());
  group.add(makeBaseTint());
  group.add(makeBubbles());

  group.userData = {
    shellMaterial: shellMat,
    bubbles: group.getObjectByName('resin-bubbles'),
  };
  return group;
}

export function updateResin(group, time) {
  const data = group.userData;
  if (data.shellMaterial) data.shellMaterial.uniforms.uTime.value = time;
}
