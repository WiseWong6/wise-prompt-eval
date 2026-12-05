import * as THREE from 'three';
import { BLOCK, SHIP, clamp } from './constants.js';

const MAX_RIPPLES = 8;
const RIPPLE_SPEED = 1.12;
const RIPPLE_LIFE = 5.6;

function shaderHeightSource() {
  return /* glsl */ `
    #define MAX_RIPPLES ${MAX_RIPPLES}
    uniform float uTime;
    uniform vec4 uRipples[MAX_RIPPLES];
    uniform int uRippleCount;
    uniform float uSloshAmp;
    uniform vec2 uSloshDir;
    uniform float uSloshPhase;
    uniform float uQuayZ;
    uniform float uFrontZ;
    uniform float uHalfX;

    float waveHeight(vec2 p) {
      float h = 0.0;
      h += sin(p.x * 0.72 + p.y * 0.93 + uTime * 0.46) * 0.0105;
      h += sin(p.x * 1.58 - p.y * 1.17 - uTime * 0.61) * 0.0052;
      h += sin(p.x * 3.35 + p.y * 2.72 + uTime * 0.93) * 0.0016;
      h += sin(p.x * 6.1 - p.y * 4.2 - uTime * 1.17) * 0.00075;

      float edge = smoothstep(0.0, 0.34, uHalfX - abs(p.x));
      edge *= smoothstep(0.0, 0.28, min(p.y - uQuayZ, uFrontZ - p.y));
      h *= 0.32 + edge * 0.68;

      for (int i = 0; i < MAX_RIPPLES; i++) {
        if (i >= uRippleCount) break;
        vec4 r = uRipples[i];
        float age = uTime - r.z;
        if (age < 0.0 || age > ${RIPPLE_LIFE.toFixed(2)}) continue;
        float d = length(p - r.xy);
        float radius = 0.08 + age * ${RIPPLE_SPEED.toFixed(3)};
        float width = 0.13 + age * 0.075;
        float env = exp(-age * 0.57) * smoothstep(0.0, 0.12, age);
        float ring = exp(-pow((d - radius) / width, 2.0));
        float wave = sin((d - radius) * 13.0) * ring;
        h += r.w * env * wave;
        h += r.w * 0.18 * env * exp(-pow((d - radius * 0.72) / (width * 1.9), 2.0))
             * sin((d - radius * 0.72) * 8.2 + 1.4);
      }

      float slosh = uSloshAmp * sin(dot(p, uSloshDir) * 1.2 + uSloshPhase);
      slosh += uSloshAmp * 0.34 * sin(dot(p, vec2(-uSloshDir.y, uSloshDir.x)) * 1.9 - uSloshPhase * 0.8);
      slosh *= 0.35 + edge * 0.65;
      h += slosh;

      return h;
    }
  `;
}

function waterMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
    uniforms: {
      uTime: { value: 0 },
      uRipples: { value: Array.from({ length: MAX_RIPPLES }, () => new THREE.Vector4(0, 0, -100, 0)) },
      uRippleCount: { value: 0 },
      uSloshAmp: { value: 0 },
      uSloshDir: { value: new THREE.Vector2(1, 0.25).normalize() },
      uSloshPhase: { value: 0 },
      uShallow: { value: new THREE.Color('#66c8b8') },
      uMid: { value: new THREE.Color('#146a73') },
      uDeep: { value: new THREE.Color('#043842') },
      uSky: { value: new THREE.Color('#a9c8be') },
      uWarm: { value: new THREE.Color('#ffedc3') },
      uSunDir: { value: new THREE.Vector3(-0.52, 0.73, 0.42).normalize() },
      uQuayZ: { value: BLOCK.quayEdgeZ },
      uFrontZ: { value: BLOCK.basinFrontZ },
      uHalfX: { value: BLOCK.basinHalfX },
      uShipShadow: { value: new THREE.Vector3(SHIP.x, SHIP.z, 1) },
    },
    vertexShader: /* glsl */ `
      ${shaderHeightSource()}
      varying vec3 vWorld;
      varying vec3 vNormalW;
      varying vec2 vXZ;

      void main() {
        vec3 p = position;
        float e = 0.032;
        float h = waveHeight(p.xz);
        float hx = waveHeight(p.xz + vec2(e, 0.0));
        float hz = waveHeight(p.xz + vec2(0.0, e));
        vec3 n = normalize(vec3(-(hx - h) / e, 1.0, -(hz - h) / e));
        p.y += h;

        vec4 world = modelMatrix * vec4(p, 1.0);
        vWorld = world.xyz;
        vNormalW = normalize(mat3(modelMatrix) * n);
        vXZ = p.xz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: /* glsl */ `
      ${shaderHeightSource()}
      uniform vec3 uShallow;
      uniform vec3 uMid;
      uniform vec3 uDeep;
      uniform vec3 uSky;
      uniform vec3 uWarm;
      uniform vec3 uSunDir;
      uniform vec3 uShipShadow;
      varying vec3 vWorld;
      varying vec3 vNormalW;
      varying vec2 vXZ;

      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f*f*(3.0-2.0*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y);
      }
      float causticSurface(vec2 p, float t) {
        vec2 q = p;
        float c = 0.0;
        q += vec2(sin(q.y * 1.7 + t * 0.42), cos(q.x * 1.3 - t * 0.36)) * 0.26;
        c += sin(q.x * 4.3 + q.y * 3.1 + t * 0.7);
        c += 0.55 * sin(q.x * 2.1 - q.y * 5.4 - t * 0.51);
        return pow(clamp(1.0 - abs(c) * 0.56, 0.0, 1.0), 4.0);
      }

      void main() {
        vec3 V = normalize(cameraPosition - vWorld);
        vec3 N = normalize(vNormalW);
        vec2 p = vXZ;

        float micro = sin(p.x * 21.0 + p.y * 16.0 + uTime * 1.7) * 0.5
                    + sin(p.x * 34.0 - p.y * 23.0 - uTime * 1.3) * 0.35;
        N = normalize(N + vec3(micro * 0.019, 0.0, -micro * 0.016));

        float ndv = clamp(dot(N, V), 0.0, 1.0);
        float fres = pow(1.0 - ndv, 3.1);

        float depthT = smoothstep(-0.95, 3.95, vWorld.z);
        float shallowT = 1.0 - smoothstep(-1.20, 0.18, vWorld.z);
        vec3 base = mix(uShallow, uMid, smoothstep(0.0, 0.52, depthT));
        base = mix(base, uDeep, smoothstep(0.46, 1.0, depthT));
        base = mix(base, uShallow * 1.03, shallowT * 0.33);

        float grain = noise(p * vec2(3.6, 5.4) + vec2(uTime * 0.07, -uTime * 0.1));
        float grain2 = noise(p * vec2(12.0, 9.0) - vec2(uTime * 0.13, uTime * 0.09));
        float surfaceCaustic = causticSurface(p * 0.83, uTime * 0.72);
        base += vec3(0.22, 0.36, 0.32) * surfaceCaustic * (0.028 + shallowT * 0.035);
        base += vec3(0.06, 0.10, 0.085) * (grain - 0.5) * 0.5;
        base += vec3(0.12, 0.16, 0.13) * pow(grain2, 7.0) * 0.25;

        // Sunlight entering the resin makes a lit, pale-green shelf along the quay.
        float shelf = exp(-max(0.0, vWorld.z - uQuayZ) * 6.0);
        base = mix(base, vec3(0.48, 0.73, 0.65), shelf * 0.18);

        // Broken foam against the concrete wall.
        float foamN = noise(vec2(p.x * 4.2, p.y * 11.0 - uTime * 0.18));
        float bank = exp(-max(0.0, vWorld.z - uQuayZ) * 18.0);
        float foam = bank * smoothstep(0.50, 0.8, foamN) * (0.42 + shallowT * 0.25);
        base = mix(base, vec3(0.88, 0.94, 0.87), foam * 0.46);

        // Soft, blurred shade beneath the ship, integrated into the moving surface.
        vec2 sp = p - vec2(uShipShadow.x, uShipShadow.y);
        float shade = (1.0 - smoothstep(2.3, 4.5, abs(sp.x)))
                    * (1.0 - smoothstep(0.55, 1.65, abs(sp.y)));
        base = mix(base, base * 0.66 + vec3(0.012, 0.040, 0.038), shade * 0.44);

        // Clearly readable concentric rings from each tap.
        float ringHalo = 0.0;
        for (int i = 0; i < MAX_RIPPLES; i++) {
          if (i >= uRippleCount) break;
          vec4 r = uRipples[i];
          float age = uTime - r.z;
          if (age < 0.0 || age > ${RIPPLE_LIFE.toFixed(2)}) continue;
          float d = length(p - r.xy);
          float radius = 0.08 + age * ${RIPPLE_SPEED.toFixed(3)};
          float env = exp(-age * 0.63) * smoothstep(0.0, 0.10, age);
          float w = 0.020 + age * 0.012;
          float ring = exp(-pow((d - radius) / w, 2.0));
          float halo = exp(-pow((d - radius) / (w * 4.4), 2.0));
          ringHalo += r.w * env * (ring * 0.90 + halo * 0.24);
          // A dimmer trailing ring lets double taps visibly meet and interfere.
          float r2 = radius * 0.70;
          ringHalo += r.w * env * 0.13 * exp(-pow((d - r2) / (w * 2.0), 2.0));
        }
        base += vec3(0.56, 0.72, 0.67) * ringHalo * 2.9;

        // Sky reflection and a small, warm sun glint.
        vec3 R = reflect(-V, N);
        vec3 skyRef = mix(vec3(0.47, 0.57, 0.55), uSky, smoothstep(-0.05, 0.58, R.y));
        skyRef = mix(skyRef, uWarm, smoothstep(0.25, 0.9, R.y) * 0.25);
        base = mix(base, skyRef, fres * 0.36);
        float sun = pow(max(dot(R, normalize(uSunDir)), 0.0), 190.0);
        float sunSoft = pow(max(dot(R, normalize(uSunDir)), 0.0), 22.0);
        base += uWarm * sun * 1.15;
        base += vec3(0.22, 0.26, 0.21) * sunSoft * 0.13;

        // The water meets the acrylic margin with a slightly deeper, quieter
        // edge. This keeps the surface from reading as a bright floating sheet
        // when the specimen is viewed from the side.
        float edgeW = 1.0 - smoothstep(
          0.0, 0.52,
          min(min(uHalfX - abs(p.x), p.y - uQuayZ), uFrontZ - p.y)
        );
        base = mix(base, uDeep * 0.72, edgeW * 0.24);
        float alpha = mix(0.38, 0.74, depthT) + fres * 0.13 + ringHalo * 0.10 + edgeW * 0.05;
        alpha = clamp(alpha, 0.22, 0.80);
        gl_FragColor = vec4(base, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

export function buildWater() {
  const width = BLOCK.basinHalfX * 2;
  const depth = BLOCK.basinFrontZ - BLOCK.quayEdgeZ;
  const geo = new THREE.PlaneGeometry(width, depth, 240, 144);
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, 0, (BLOCK.quayEdgeZ + BLOCK.basinFrontZ) / 2);
  const material = waterMaterial();
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.set(0, BLOCK.waterY, 0);
  mesh.renderOrder = 8;
  mesh.receiveShadow = false;
  mesh.castShadow = false;
  mesh.name = 'water-surface';

  const group = new THREE.Group();
  group.name = 'water';
  group.add(mesh);

  const state = {
    mesh,
    material,
    time: 0,
    sources: [],
    nextSourceId: 0,
    slosh: {
      amp: 0,
      dir: new THREE.Vector2(1, 0.2).normalize(),
      phase: 0,
    },
    shipShadow: new THREE.Vector3(SHIP.x, SHIP.z, 1),
  };
  mesh.userData.waterState = state;
  group.userData.state = state;
  return group;
}

export function addRipple(group, x, z, amplitude = 0.078) {
  const state = group.userData.state || group.children[0].userData.waterState;
  const source = {
    id: state.nextSourceId++,
    x,
    z,
    start: state.time,
    amp: amplitude,
  };
  state.sources.push(source);
  if (state.sources.length > MAX_RIPPLES) state.sources.shift();

  const uniforms = state.material.uniforms;
  for (let i = 0; i < MAX_RIPPLES; i++) {
    const s = state.sources[i];
    uniforms.uRipples.value[i].set(
      s ? s.x : 0,
      s ? s.z : 0,
      s ? s.start : -100,
      s ? s.amp : 0
    );
  }
  uniforms.uRippleCount.value = Math.min(state.sources.length, MAX_RIPPLES);
  return source;
}

export function triggerSlosh(group, screenDx = 0, screenDy = 0, strength = 1) {
  const state = group.userData.state || group.children[0].userData.waterState;
  const slosh = state.slosh;
  const base = 0.012 + clamp(strength, 0, 5) * 0.004;
  slosh.amp = Math.min(0.038, Math.max(slosh.amp, base));
  // The camera's horizontal drag direction becomes the low, slow standing wave.
  const sign = Math.abs(screenDx) > 0.5 ? Math.sign(screenDx) : (screenDy > 0 ? 1 : -1);
  slosh.dir.set(sign, Math.abs(screenDy) > Math.abs(screenDx) ? 0.3 : 0.65).normalize();
  slosh.phase = 0.2;
}

export function updateWater(group, time, dt) {
  const state = group.userData.state || group.children[0].userData.waterState;
  if (!state) return;
  state.time = time;
  const uniforms = state.material.uniforms;
  uniforms.uTime.value = time;

  const slosh = state.slosh;
  slosh.amp *= Math.exp(-dt * 1.55);
  slosh.phase += dt * 2.15;
  if (slosh.amp < 0.00015) slosh.amp = 0;
  uniforms.uSloshAmp.value = slosh.amp;
  uniforms.uSloshPhase.value = slosh.phase;
  uniforms.uSloshDir.value.copy(slosh.dir);

  // Drop dead sources once no visible or boat-relevant wave remains.
  state.sources = state.sources.filter((s) => time - s.start < RIPPLE_LIFE + 0.8);
  uniforms.uRippleCount.value = state.sources.length;
  for (let i = 0; i < MAX_RIPPLES; i++) {
    const s = state.sources[i];
    const v = uniforms.uRipples.value[i];
    v.set(s ? s.x : 0, s ? s.z : 0, s ? s.start : -100, s ? s.amp : 0);
  }
}

function edgeFade(x, z) {
  return 0.32 + 0.68
    * smoothstep(0, 0.34, BLOCK.basinHalfX - Math.abs(x))
    * smoothstep(0, 0.28, Math.min(z - BLOCK.quayEdgeZ, BLOCK.basinFrontZ - z));
}

function rippleHeightAt(x, z, time, sources) {
  let h = 0;
  for (const s of sources) {
    const age = time - s.start;
    if (age < 0 || age > RIPPLE_LIFE) continue;
    const dx = x - s.x;
    const dz = z - s.z;
    const d = Math.hypot(dx, dz);
    const radius = 0.08 + age * RIPPLE_SPEED;
    const width = 0.13 + age * 0.075;
    const env = Math.exp(-age * 0.57) * smoothstep(0, 0.12, age);
    const ring = Math.exp(-(((d - radius) / width) ** 2));
    h += s.amp * env * Math.sin((d - radius) * 13) * ring;
    h += s.amp * 0.18 * env
      * Math.exp(-(((d - radius * 0.72) / (width * 1.9)) ** 2))
      * Math.sin((d - radius * 0.72) * 8.2 + 1.4);
  }
  const slosh = stateSloshAmp * Math.sin(x * stateSloshDir.x + z * stateSloshDir.y + stateSloshPhase)
    + stateSloshAmp * 0.34 * Math.sin(-x * stateSloshDir.y * 1.9 + z * stateSloshDir.x * 1.9 - stateSloshPhase * 0.8);
  h += slosh * 0.35;
  return h * edgeFade(x, z);
}

// Kept outside the sampler for a minimal per-frame hot path.
let stateSloshAmp = 0;
let stateSloshPhase = 0;
let stateSloshDir = new THREE.Vector2(1, 0.2);

export function sampleWaterHeight(group, x, z, time) {
  const state = group.userData.state || group.children[0].userData.waterState;
  if (!state) return 0;
  stateSloshAmp = state.slosh.amp;
  stateSloshPhase = state.slosh.phase;
  stateSloshDir = state.slosh.dir;
  return rippleHeightAt(x, z, time, state.sources);
}

export function getWaterState(group) {
  return group.userData.state || group.children[0].userData.waterState;
}

export function updateShipShadowUniform(group, x, z, strength = 1) {
  const state = getWaterState(group);
  if (!state) return;
  state.material.uniforms.uShipShadow.value.set(x, z, strength);
}
