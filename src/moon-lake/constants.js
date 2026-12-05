import * as THREE from 'three';

export const SPEC = {
  innerX: 6.4,
  innerZ: 4.5,
  innerW: 12.8,
  innerD: 9.0,
  outerW: 13.36,
  outerD: 9.56,
  outerH: 5.26,
  baseY: 0.12,
  topY: 0.12 + 5.26,
  strataBottom: 0.58,
  waterY: 3.28,
  shoreY: 3.25,
  plateauY: 3.92,
  frontZ: 4.5,
  backZ: -4.5,
  rightX: 6.4,
  leftX: -6.4,
  center: new THREE.Vector3(0, 2.55, 0),
};

export const COLORS = {
  sky: '#adc2cc',
  sun: '#fff4dd',
  fill: '#b9d8e2',
  shallow: '#b7ded8',
  lagoon: '#5aa6b2',
  deep: '#174d61',
  ink: '#17232b',
};

// The lake is a diagonal cut through the block. Its shoreline runs from the
// front-left cut edge toward the rear, wraps a quiet bay, then returns to the
// front-right. Water never touches the other three sides, so those remain
// closed rock and land.
export const SHORE_CONTROLS = [
  [-3.30, 4.50],
  [-3.54, 3.82],
  [-3.32, 3.10],
  [-3.66, 2.50],
  [-4.06, 1.96],
  [-3.70, 1.50],
  [-3.06, 1.02],
  [-2.32, 0.52],
  [-1.28, 0.10],
  [0.30, -0.42],
  [2.02, -1.12],
  [3.30, -2.00],
  [4.28, -3.05],
  [4.86, -4.06],
  [5.42, -3.48],
  [5.66, -2.18],
  [5.72, -0.66],
  [5.60, 1.14],
  [5.34, 2.78],
  [4.96, 3.94],
  [4.64, 4.50],
];

export const CRATERS = [
  { x: -4.84, z: 1.24, r: 1.03, depth: 0.205, rim: 0.115, seed: 2.7 },
  { x: -1.28, z: -1.95, r: 0.67, depth: 0.115, rim: 0.062, seed: 8.1 },
  { x: 2.16, z: -3.17, r: 0.86, depth: 0.16, rim: 0.082, seed: 4.3 },
  { x: -3.14, z: 3.10, r: 0.38, depth: 0.062, rim: 0.037, seed: 9.4 },
  { x: 0.64, z: -2.91, r: 0.31, depth: 0.05, rim: 0.031, seed: 1.6 },
  { x: -5.46, z: -1.16, r: 0.44, depth: 0.073, rim: 0.04, seed: 6.2 },
  { x: 5.79, z: 3.57, r: 0.25, depth: 0.038, rim: 0.022, seed: 3.8 },
];

export const HABITAT = {
  x: -3.86,
  z: -2.68,
  heading: -0.18,
};

export const ROVER = {
  x: -1.95,
  z: -1.56,
  heading: 0.88,
};

export const TOWER = {
  x: -2.22,
  z: -3.72,
};

export const MOON = {
  label: '月栖',
};

export const TAU = Math.PI * 2;

export function clamp(v, a, b) {
  return Math.max(a, Math.min(b, v));
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function smoothstep(a, b, x) {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
