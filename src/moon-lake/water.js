import * as THREE from 'three';
import { SPEC, clamp, mulberry32 } from './constants.js';
import {
  MAX_RIPPLES,
  RIPPLE_LIFE,
  createWaterSurface,
  createWaterFrontGeometry,
  createWaterFrontMaterial,
  createWaterFrontUniforms,
} from './shaders.js';

const RING_SLOT_COUNT = MAX_RIPPLES;


export function buildWater(field, surfaceUniforms) {
  const group = new THREE.Group();
  group.name = 'lake-water';

  const surface = createWaterSurface(surfaceUniforms);
  group.add(surface);

  const frontUniforms = createWaterFrontUniforms(surfaceUniforms);
  const frontGeo = createWaterFrontGeometry(field);
  const span = frontGeo.userData.span;
  frontUniforms.uSpanX.value.set(span.x0, span.x1);
  const front = new THREE.Mesh(frontGeo, createWaterFrontMaterial(frontUniforms));
  front.renderOrder = 20;
  front.name = 'lake-front-cut';
  group.add(front);

  // The waterline is a physical edge of the cut: a fine, cool seam linking
  // the lake surface to the water's thickness.


  // A few slow, tiny flecks of light trapped just below the surface. They sit
  // only inside the lake footprint and are not caustics.
  const rng = mulberry32(5213);
  const fleckCount = 48;
  const fleckGeo = new THREE.BufferGeometry();
  const fleckPositions = new Float32Array(fleckCount * 3);
  for (let i = 0; i < fleckCount; i++) {
    let x = 0;
    let z = 0;
    let tries = 0;
    do {
      x = -2.1 + rng() * 7.5;
      z = -3.0 + rng() * 7.2;
      tries++;
    } while (!field.insideWater(x, z) && tries < 100);
    const bed = field.sampleHeight(x, z);
    const y = bed + 0.12 + rng() * Math.max(0.03, SPEC.waterY - bed - 0.18);
    fleckPositions[i * 3] = x;
    fleckPositions[i * 3 + 1] = y;
    fleckPositions[i * 3 + 2] = z;
  }
  fleckGeo.setAttribute('position', new THREE.BufferAttribute(fleckPositions, 3));
  const fleckMat = new THREE.PointsMaterial({
    color: '#cbe4dd',
    size: 0.014,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  const flecks = new THREE.Points(fleckGeo, fleckMat);
  flecks.renderOrder = 19;
  flecks.name = 'suspended-mineral-flecks';
  group.add(flecks);

  group.userData = {
    surface,
    front,
    flecks,
    uniforms: surfaceUniforms,
    ripples: [],
    slosh: {
      amp: 0,
      phase: 0,
      dir: new THREE.Vector2(1, 0.2).normalize(),
    },
    kind: 'water',
  };
  return group;
}

export function addRipple(water, x, z, time, amplitude = 0.8) {
  const data = water.userData;
  if (!Number.isFinite(x) || !Number.isFinite(z)) return false;
  data.ripples.push({
    x,
    z,
    start: time,
    amp: amplitude,
  });
  while (data.ripples.length > RING_SLOT_COUNT) data.ripples.shift();
  syncRipples(water);
  return true;
}

function syncRipples(water) {
  const data = water.userData;
  const u = data.uniforms;
  const count = Math.min(data.ripples.length, RING_SLOT_COUNT);
  for (let i = 0; i < RING_SLOT_COUNT; i++) {
    const r = data.ripples[i];
    if (r) u.uRipples.value[i].set(r.x, r.z, r.start, r.amp);
    else u.uRipples.value[i].set(0, 0, -100, 0);
  }
  u.uRippleCount.value = count;
}

export function triggerSettle(water, dx, dz, strength = 1) {
  const data = water.userData;
  const dir = new THREE.Vector2(dx, dz);
  if (dir.lengthSq() < 1) dir.set(1, 0.2);
  dir.normalize();
  data.slosh.dir.lerp(dir, 0.75).normalize();
  data.slosh.amp = Math.min(2.8, data.slosh.amp * 0.34 + 1.35 * strength);
  data.slosh.phase = 0.0;
}

export function updateWater(water, time, dt) {
  const data = water.userData;
  data.uniforms.uTime.value = time;

  data.ripples = data.ripples.filter((r) => time - r.start <= RIPPLE_LIFE + 0.2);
  syncRipples(water);

  const slosh = data.slosh;
  if (slosh.amp > 0.002) {
    slosh.phase += dt * (1.38 + slosh.amp * 0.1);
    slosh.amp *= Math.exp(-dt * 0.72);
    if (slosh.amp < 0.002) slosh.amp = 0;
  }
  data.uniforms.uSloshAmp.value = slosh.amp;
  data.uniforms.uSloshPhase.value = slosh.phase;
  data.uniforms.uSloshDir.value.copy(slosh.dir);

  if (data.flecks) {
    data.flecks.rotation.y = 0;
    data.flecks.position.y = Math.sin(time * 0.12) * 0.005;
  }
}

export function waterAtPoint(field, x, z, margin = 0.02) {
  if (!field.insideWater(x, z)) return false;
  const height = field.sampleHeight(x, z);
  if (height > SPEC.waterY - 0.04) return false;
  const span = field.frontWaterSpan();
  if (z > SPEC.innerZ - margin) {
    return x > span.x0 + 0.05 && x < span.x1 - 0.05;
  }
  return true;
}
