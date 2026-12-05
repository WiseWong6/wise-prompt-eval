import * as THREE from 'three';
import { clamp, fbm, lerp, mulberry32, smax, smoothstep } from './utils';
import type { Palette } from './materials';

export const SEA_Y = 0.0;
export const BLOCK_INNER_X = 8.82;
export const BLOCK_INNER_Z = 6.96;

/* The village sits on a peninsula: a broad back island joined to two rocky
   headlands that reach toward the sea and leave a sheltered central cove. */
function islandField(x: number, z: number) {
  const main = 1 - Math.hypot(x / 7.18, (z + 2.58) / 3.62);
  const left = 1 - Math.hypot((x + 6.02) / 2.18, (z + 0.02) / 2.62);
  const right = 1 - Math.hypot((x - 5.94) / 2.12, (z - 0.1) / 2.55);
  const wobble =
    (fbm(x * 0.52 + 3.1, z * 0.52 - 6.4, 3) - 0.5) * 0.085 +
    (fbm(x * 1.35 - 5.2, z * 1.35 + 2.7, 2) - 0.5) * 0.035;
  return smax(smax(main, left, 10), right, 10) + wobble;
}

function terrainNoise(x: number, z: number) {
  return fbm(x * 0.44 + 7.3, z * 0.44 - 3.1, 4);
}

export function heightAt(x: number, z: number) {
  const e = islandField(x, z);
  // Long back ridge, lowest at the waterfront.
  const t = clamp((1.15 - z) / 6.9, 0, 1);
  const ridge = 1.82 * smoothstep(0.02, 1, t);
  // The two headlands have their own low shoulders.
  const leftLift = 0.48 * Math.exp(-(((x + 6.05) / 2.5) ** 2 + ((z - 0.18) / 3.2) ** 2));
  const rightLift = 0.42 * Math.exp(-(((x - 5.98) / 2.45) ** 2 + ((z - 0.28) / 3.1) ** 2));
  const rough = (terrainNoise(x, z) - 0.5) * 0.24;
  let land = 0.12 + ridge + leftLift + rightLift + rough;

  // Flatten a generous terrace under the principal house.
  const pd = Math.hypot(x / 3.55, (z + 3.12) / 2.06);
  const plateau = 1 - smoothstep(0.62, 1.02, pd);
  land = lerp(land, 1.62 + rough * 0.16, plateau * 0.94);

  const sea = -0.52 - 0.27 * smoothstep(0, 0.55, -e) + (terrainNoise(x * 1.2 + 4, z * 1.2) - 0.5) * 0.1;
  const landness = smoothstep(-0.014, 0.048, e);
  let h = lerp(sea, land, landness);

  // A very slight wet shelf along the entire waterline.
  h += 0.02 * Math.sin(x * 2.1 + z * 1.3) * (1 - smoothstep(0.02, 0.13, Math.abs(h)));
  return h;
}

export function isWaterAt(x: number, z: number) {
  return heightAt(x, z) < SEA_Y;
}

function colorForVertex(
  x: number,
  z: number,
  h: number,
  slope: number,
  rng: () => number
): THREE.Color {
  const n = fbm(x * 0.6 + 2.2, z * 0.6 + 8.1, 4);
  const fleck = rng();
  const c = new THREE.Color();

  if (h < SEA_Y) {
    const depth = clamp(-h / 0.88, 0, 1);
    const sand = new THREE.Color('#c5ac87');
    const wet = new THREE.Color('#8e9b80');
    const deep = new THREE.Color('#5f7f76');
    c.copy(sand).lerp(wet, clamp(depth * 1.5, 0, 1));
    c.lerp(deep, smoothstep(0.3, 1, depth) * 0.58);
    if (fleck > 0.93) c.offsetHSL(0.01, -0.02, -0.09);
    return c;
  }

  const dry = new THREE.Color('#b4a077');
  const straw = new THREE.Color('#9c9a6d');
  const olive = new THREE.Color('#7f8c60');
  const warm = new THREE.Color('#a88e6c');
  const rock = new THREE.Color('#96836c');

  let base = dry.clone().lerp(straw, smoothstep(0.25, 0.8, n));
  base.lerp(olive, smoothstep(0.5, 0.9, fbm(x * 0.32 - 6, z * 0.32 + 2, 3)) * 0.66);
  // Village ground is drier, more trodden.
  const village = smoothstep(3.9, 0.4, Math.abs(x)) * smoothstep(1.5, -2.0, z);
  base.lerp(warm, village * 0.36);
  // Steeps and shore ledges become exposed stone.
  const rocky = smoothstep(0.36, 0.92, slope);
  base.lerp(rock, rocky * 0.86);
  const shore = 1 - smoothstep(0.04, 0.32, h);
  base.lerp(new THREE.Color('#b29a7a'), shore * 0.42);
  // Wet line.
  if (h < 0.12) base.multiplyScalar(0.58 + h * 2.2);
  if (fleck > 0.965) base.offsetHSL(0.02, -0.01, 0.08);
  if (fleck < 0.025) base.multiplyScalar(0.9);
  return base;
}

export function buildTerrain(palette: Palette) {
  const segX = 230;
  const segZ = 182;
  const geo = new THREE.PlaneGeometry(BLOCK_INNER_X * 2, BLOCK_INNER_Z * 2, segX, segZ);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors: number[] = [];
  const rng = mulberry32(9331);

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const h = heightAt(x, z);
    pos.setY(i, h);
    const d = 0.08;
    const slope = Math.min(
      2.2,
      Math.hypot(heightAt(x + d, z) - heightAt(x - d, z), heightAt(x, z + d) - heightAt(x, z - d)) /
        (d * 2)
    );
    const col = colorForVertex(x, z, h, slope, rng);
    colors.push(col.r, col.g, col.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const mesh = new THREE.Mesh(geo, palette.terrain);
  mesh.receiveShadow = true;
  mesh.castShadow = true;
  mesh.name = 'terrain';
  return mesh;
}

export function buildCausticLayer(terrain: THREE.Mesh) {
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color('#b9f2d9') },
    },
    vertexShader: /* glsl */ `
      varying vec3 vW;
      void main(){
        vW = (modelMatrix * vec4(position, 1.0)).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColor;
      varying vec3 vW;

      float causticNet(vec2 p, float t) {
        vec2 q = p;
        float v = 0.0;
        q = mat2(0.83, -0.56, 0.56, 0.83) * q;
        v += sin(q.x * 2.1 + t * 0.30) * sin(q.y * 1.65 - t * 0.23);
        q = mat2(0.57, 0.82, -0.82, 0.57) * q;
        v += sin(q.x * 3.7 - t * 0.18 + 1.2) * sin(q.y * 2.95 + t * 0.16 + 0.4);
        v += 0.55 * sin((q.x + q.y) * 5.4 + t * 0.11);
        return pow(clamp(0.78 - abs(v) * 0.2, 0.0, 1.0), 3.0);
      }

      void main() {
        float under = smoothstep(-0.015, -0.2, vW.y);
        if (under < 0.02) discard;
        float c = causticNet(vW.xz * 1.55, uTime);
        float c2 = causticNet(vW.xz * 0.83 + vec2(3.2, -1.4), uTime * 0.65 + 1.7);
        float light = c * 0.95 + c2 * 0.45;
        float grain = 0.76 + 0.24 * sin(vW.x * 2.2 + vW.z * 1.7);
        vec3 col = uColor * light * under * grain * 0.135;
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const mesh = new THREE.Mesh(terrain.geometry, material);
  mesh.position.y = 0.035;
  mesh.renderOrder = 8;
  mesh.frustumCulled = false;
  return mesh;
}

/* A noisy sample of points where the land crosses the waterline. Used for
   foam, and kept deterministic. */
export function sampleShoreline(count = 100) {
  const rng = mulberry32(6204);
  const candidates: [number, number][] = [];
  for (let x = -8.55; x <= 8.55; x += 0.22) {
    for (let z = -6.7; z <= 6.7; z += 0.22) {
      const h = heightAt(x, z);
      if (Math.abs(h) < 0.085) {
        const hx = heightAt(x + 0.14, z) - heightAt(x - 0.14, z);
        const hz = heightAt(x, z + 0.14) - heightAt(x, z - 0.14);
        if (Math.hypot(hx, hz) > 0.03) candidates.push([x, z]);
      }
    }
  }
  const out: [number, number][] = [];
  for (let i = 0; i < count && candidates.length; i++) {
    const p = candidates[Math.floor(rng() * candidates.length)];
    out.push([p[0] + (rng() - 0.5) * 0.2, p[1] + (rng() - 0.5) * 0.2]);
  }
  return out;
}
