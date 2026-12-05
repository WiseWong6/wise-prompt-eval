import * as THREE from 'three';
import type { Palette } from './materials';
import { BLOCK_INNER_X, BLOCK_INNER_Z, SEA_Y, sampleShoreline } from './terrain';
import { mulberry32 } from './utils';

function waterMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uDeep: { value: new THREE.Color('#13645d') },
      uShallow: { value: new THREE.Color('#76cbb3') },
      uSky: { value: new THREE.Color('#edf3e4') },
      uSunDir: { value: new THREE.Vector3(-0.52, 0.76, 0.38).normalize() },
    },
    vertexShader: /* glsl */ `
      varying vec3 vW;
      varying vec2 vUv;
      void main(){
        vUv = uv;
        vW = (modelMatrix * vec4(position,1.0)).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(vW,1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uDeep;
      uniform vec3 uShallow;
      uniform vec3 uSky;
      uniform vec3 uSunDir;
      varying vec3 vW;
      varying vec2 vUv;

      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
      float noise(vec2 p){
        vec2 i=floor(p), f=fract(p);
        f=f*f*(3.0-2.0*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y);
      }
      float caustic(vec2 p, float t){
        vec2 q = p;
        float v = 0.0;
        q = mat2(0.80,-0.60,0.60,0.80)*q;
        v += sin(q.x*2.15 + t*0.34) * sin(q.y*1.78 - t*0.26);
        q = mat2(0.36,0.93,-0.93,0.36)*q;
        v += sin(q.x*3.8 - t*0.18 + 1.4) * sin(q.y*2.9 + t*0.21 + 0.7);
        v += 0.5*sin((q.x+q.y)*6.3 + t*0.1);
        return pow(clamp(0.62 - abs(v)*0.23, 0.0, 1.0), 3.0);
      }

      void main(){
        vec3 V = normalize(cameraPosition - vW);
        vec2 p = vW.xz;

        float t = uTime;
        float w1 = sin(p.x*1.35 + p.y*0.85 + t*0.33);
        float w2 = sin(p.x*2.25 - p.y*1.65 - t*0.24);
        float w3 = sin(p.x*4.8 + p.y*3.3 + t*0.41);
        float w4 = noise(p*0.7 + vec2(t*0.02, -t*0.03));

        vec3 N = normalize(vec3(
          -(w1*0.02 + w3*0.008 + (w4-0.5)*0.018),
          1.0,
          -(w2*0.018 - w3*0.007 + (w4-0.5)*0.015)
        ));

        float ndv = clamp(dot(N,V), 0.0, 1.0);
        float fres = pow(1.0 - ndv, 2.15);
        float c1 = caustic(p*1.02, t);
        float c2 = caustic(p*0.63 + vec2(2.7,-1.3), t*0.72 + 2.0);
        float caus = c1*0.72 + c2*0.34;

        vec3 water = mix(uDeep, uShallow, 0.38 + 0.22*w1 + 0.12*w2);
        water = mix(water, uSky, fres*0.47);
        water += vec3(0.30,0.48,0.40) * caus;
        water += vec3(0.32,0.30,0.20) * pow(w3*0.5+0.5, 8.0) * 0.13;

        vec3 R = reflect(-V, N);
        vec3 skyRefl = mix(vec3(0.95,0.90,0.80), vec3(0.73,0.86,0.80), smoothstep(-0.05, 0.6, R.y));
        water = mix(water, skyRefl, fres * 0.2);
        float sunSpec = pow(max(dot(R, normalize(uSunDir)), 0.0), 120.0);
        float broad = pow(max(dot(R, normalize(uSunDir)), 0.0), 18.0);
        water += vec3(1.0,0.86,0.64) * sunSpec * 1.15;
        water += vec3(0.26,0.20,0.12) * broad * 0.14;

        float edge = 1.0 - smoothstep(0.0, 0.6, min(BLOCK_HALF_X - abs(p.x), BLOCK_HALF_Z - abs(p.y)));
        water += vec3(0.08,0.18,0.14) * edge * 0.2;

        float alpha = 0.205 + fres*0.33 + caus*0.115;
        alpha = clamp(alpha, 0.0, 0.70);
        gl_FragColor = vec4(water, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    defines: {
      BLOCK_HALF_X: BLOCK_INNER_X.toFixed(3),
      BLOCK_HALF_Z: BLOCK_INNER_Z.toFixed(3),
    },
  });
}

function makeSparkleTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,245,1)');
  g.addColorStop(0.18, 'rgba(255,250,220,0.9)');
  g.addColorStop(0.45, 'rgba(255,240,195,0.22)');
  g.addColorStop(1, 'rgba(255,240,195,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeResinSkin() {
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uTint: { value: new THREE.Color('#bdeeda') },
      uSunDir: { value: new THREE.Vector3(-0.52, 0.78, 0.36).normalize() },
    },
    vertexShader: /* glsl */ `
      varying vec3 vW;
      varying vec3 vN;
      void main(){
        vW = (modelMatrix * vec4(position,1.0)).xyz;
        vN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * vec4(vW,1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uTint;
      uniform vec3 uSunDir;
      varying vec3 vW;
      varying vec3 vN;
      void main(){
        vec3 V = normalize(cameraPosition - vW);
        float rip = sin(vW.x*1.8 + vW.z*1.3 + uTime*0.18) * 0.011
                  + sin(vW.x*3.4 - vW.z*2.1 - uTime*0.13) * 0.006;
        vec3 N = normalize(vec3(rip, 1.0, rip*0.7));
        float ndv = clamp(dot(N,V), 0.0, 1.0);
        float fres = pow(1.0 - ndv, 3.1);
        vec3 R = reflect(-V, N);
        float spec = pow(max(dot(R, normalize(uSunDir)), 0.0), 90.0);
        vec3 sky = mix(vec3(0.96,0.90,0.79), vec3(0.72,0.87,0.82), smoothstep(-0.12, 0.62, R.y));
        vec3 col = mix(uTint, sky, 0.32 + fres*0.5) + vec3(1.0,0.91,0.74)*spec*1.15;
        float alpha = 0.022 + fres*0.32 + spec*0.34;
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.48));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(BLOCK_INNER_X * 2, BLOCK_INNER_Z * 2), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.122;
  mesh.renderOrder = 18;
  return mesh;
}

export function buildWater(palette: Palette) {
  const group = new THREE.Group();
  const mat = waterMaterial();

  const water = new THREE.Mesh(new THREE.PlaneGeometry(BLOCK_INNER_X * 2, BLOCK_INNER_Z * 2), mat);
  water.rotation.x = -Math.PI / 2;
  water.position.y = SEA_Y + 0.012;
  water.renderOrder = 10;
  water.receiveShadow = false;
  group.add(water);
  const skin = makeResinSkin();
  group.add(skin);
  group.userData.skinMaterial = skin.material;

  // Foam collects in tiny broken collars along the actual coastline.
  const foamMat = new THREE.MeshBasicMaterial({
    map: palette.foamMap,
    transparent: true,
    opacity: 0.58,
    depthWrite: false,
    color: '#fffdf0',
    blending: THREE.NormalBlending,
    side: THREE.DoubleSide,
  });
  const rng = mulberry32(8152);
  const shore = sampleShoreline(128);
  const foamGeo = new THREE.PlaneGeometry(1, 1);
  for (const [x, z] of shore) {
    const q = new THREE.Mesh(foamGeo, foamMat);
    q.rotation.x = -Math.PI / 2;
    q.rotation.z = rng() * Math.PI;
    q.position.set(x, SEA_Y + 0.026 + rng() * 0.006, z);
    const s = 0.2 + rng() * 0.38;
    q.scale.set(s, s * (0.45 + rng() * 0.4), 1);
    q.renderOrder = 11;
    group.add(q);
  }

  // A handful of far-flung foam traces give the open bay a light pulse.
  const lanePoints: [number, number][] = [
    [-3.8, 4.75],
    [-2.4, 5.1],
    [0.6, 5.45],
    [3.5, 5.15],
    [5.4, 4.35],
    [-5.5, 3.65],
    [6.9, 3.0],
  ];
  for (const [x, z] of lanePoints) {
    for (let i = 0; i < 4; i++) {
      const q = new THREE.Mesh(foamGeo, foamMat);
      q.rotation.x = -Math.PI / 2;
      q.rotation.z = rng() * Math.PI;
      q.position.set(x + (rng() - 0.5) * 0.9, SEA_Y + 0.025, z + (rng() - 0.5) * 0.45);
      const s = 0.18 + rng() * 0.3;
      q.scale.set(s, s * 0.38, 1);
      q.renderOrder = 11;
      group.add(q);
    }
  }

  const count = 260;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    positions[i * 3] = (rng() * 2 - 1) * 8.15;
    positions[i * 3 + 1] = SEA_Y + 0.045;
    positions[i * 3 + 2] = -0.2 + rng() * 6.6;
  }
  const pgeo = new THREE.BufferGeometry();
  pgeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const sparkleMat = new THREE.PointsMaterial({
    size: 0.105,
    map: makeSparkleTexture(),
    transparent: true,
    opacity: 0.58,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    color: '#fff4ce',
    sizeAttenuation: true,
  });
  const sparkle = new THREE.Points(pgeo, sparkleMat);
  sparkle.renderOrder = 13;
  group.add(sparkle);

  const ripples: { mesh: THREE.Mesh; base: number; phase: number }[] = [];
  const centers: [number, number, number][] = [
    [3.85, 3.08, 1.05],
    [-2.62, 4.64, 0.58],
    [0.35, 4.78, 0.32],
  ];
  for (const [cx, cz, base] of centers) {
    for (let i = 0; i < 3; i++) {
      const rmat = new THREE.MeshBasicMaterial({
        color: '#f2fff8',
        transparent: true,
        opacity: 0.15,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
      });
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.92, 1.0, 54), rmat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(cx, SEA_Y + 0.034, cz);
      ring.renderOrder = 14;
      ring.scale.setScalar(base);
      group.add(ring);
      ripples.push({ mesh: ring, base, phase: i / 3 });
    }
  }
  group.userData.ripples = ripples;

  group.userData.waterMaterial = mat;
  group.userData.foamMaterial = foamMat;
  group.userData.sparkleMaterial = sparkleMat;
  return group;
}

export function updateWater(group: THREE.Group, time: number) {
  const water = group.userData.waterMaterial as THREE.ShaderMaterial | undefined;
  if (water) water.uniforms.uTime.value = time;
  const skin = group.userData.skinMaterial as THREE.ShaderMaterial | undefined;
  if (skin) skin.uniforms.uTime.value = time;
  const foam = group.userData.foamMaterial as THREE.MeshBasicMaterial | undefined;
  if (foam) foam.opacity = 0.5 + 0.07 * Math.sin(time * 0.55 + 1.2);
  const sparkle = group.userData.sparkleMaterial as THREE.PointsMaterial | undefined;
  if (sparkle) sparkle.opacity = 0.52 + 0.16 * Math.sin(time * 0.9);
  const ripples = group.userData.ripples as { mesh: THREE.Mesh; base: number; phase: number }[] | undefined;
  if (ripples) {
    for (const r of ripples) {
      const p = (time * 0.11 + r.phase) % 1;
      const scale = r.base * (0.48 + p * 1.35);
      r.mesh.scale.setScalar(scale);
      const m = r.mesh.material as THREE.MeshBasicMaterial;
      m.opacity = 0.16 * (1 - p) * Math.min(1, p * 5);
    }
  }
}

export function addFoamCollars(group: THREE.Group, palette: Palette, positions: [number, number, number][]) {
  const mat = new THREE.MeshBasicMaterial({
    map: palette.foamMap,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
    color: '#fffdf2',
    side: THREE.DoubleSide,
  });
  const geo = new THREE.PlaneGeometry(1, 1);
  for (const [x, z, s] of positions) {
    const q = new THREE.Mesh(geo, mat);
    q.rotation.x = -Math.PI / 2;
    q.rotation.z = x * 2.1;
    q.position.set(x, SEA_Y + 0.034, z);
    q.scale.set(s, s * 0.42, 1);
    q.renderOrder = 12;
    group.add(q);
  }
}
