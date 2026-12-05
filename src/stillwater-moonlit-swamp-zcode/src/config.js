// The look of the place, in one spot. Colours are sRGB hex; Three.js converts them to linear.
import * as THREE from 'three';

export const C = {
  // sky
  zenith: '#171a3c',
  mid: '#4b2a62',
  midMoon: '#6d3a6c',
  cloudDark: '#2a1736',
  cloudLit: '#d0729a',
  moonColor: '#fff1d6',
  moonTint: '#f3b7c4',

  // moon & fill light
  moonLight: '#c3d4ff',
  hemiSky: '#6a4a86',
  hemiGround: '#0c2a25',

  // water
  deep: '#05100a',
  tannin: '#070402',
  foam: '#9fb9a8',

  // swamp
  bark: '#5b544b',
  barkDark: '#2e2a26',
  pad: '#2c5236',

  // boat
  hull: '#173a63',
  cabin: '#ddd8ca',
  lamp: '#ffb766',
  window: '#ffc078',
  rubber: '#121212',
  lifering: '#c9663d',
};

export const TUNE = {
  seed: 86,
  moonElevation: 10.2 * (Math.PI / 180), // low: a moonrise, and a long road of light on the water
  moonSize: 0.036,                       // disc radius in radians (about twice life)
  fogDensity: 0.0092,
  fogHeight: 20,                         // metres; air thins above this

  boatSpeed: 1.25,                       // m/s along the channel
  nearLod: 27,                           // full trees: knees, fronds, moss
  farLod: 80,                            // beyond this, impostors only
};

export const color = (hex) => new THREE.Color(hex);
