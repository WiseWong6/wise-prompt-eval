import * as THREE from 'three';

export const BLOCK = {
  width: 13.8,
  depth: 9.6,
  height: 4.35,
  innerX: 6.55,
  innerZ: 4.55,
  wall: 0.25,
  floorY: 0,
  waterY: 1.22,
  quayY: 1.52,
  quayEdgeZ: -1.25,
  yardBackZ: -4.28,
  basinFrontZ: 4.40,
  basinHalfX: 6.36,
  seabedShallowY: 0.62,
  seabedDeepY: 0.16,
};

export const SHIP = {
  x: 0.18,
  z: 0.48,
  length: 6.9,
  beam: 2.12,
  deckLocalY: 0.52,
};

export const CRANE = {
  x: 1.34,
  railFrontZ: -1.51,
  railBackZ: -2.61,
  legHalfX: 1.17,
  topY: 4.02,
  boomY: 3.48,
  trolleyZ: 0.56,
};

export const YARD = {
  rowsZ: [-2.96, -3.48, -4.0],
  xMin: -5.86,
  xMax: 5.78,
  containerHeight: 0.39,
  containerWidth: 0.42,
  length40: 0.98,
  length20: 0.485,
};

export const CONTAINER_COLORS = [
  '#c15e43', // oxide red
  '#d0923b', // muted amber
  '#2f6674', // harbour blue
  '#4d6f60', // deep sage
  '#bdb3a0', // bone
  '#8a4237', // rust
  '#4d5965', // graphite blue
  '#315d7b', // navy
  '#bb8367', // clay
  '#9aa9a3', // pale grey-green
  '#d7c9ae', // sand
  '#6c5147', // umber
];

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function clamp(v, a, b) {
  return Math.min(b, Math.max(a, v));
}

export function smoothstep(a, b, x) {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export const rng = mulberry32(7051907);

export function paletteColor(hex) {
  return new THREE.Color(hex);
}
