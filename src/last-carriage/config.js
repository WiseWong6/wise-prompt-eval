/* 最后一节车厢 · 世界配置与叙事常量 */

export const PALETTE = {
  ink: '#0a101c',
  inkDeep: '#060a13',
  velvet: '#121b32',
  blueViolet: '#2c3357',
  plum: '#2a1626',
  plumDeep: '#160c16',
  violet: '#5a4a74',
  ochre: '#a76b32',
  copper: '#b56b3f',
  rust: '#8a3f22',
  amber: '#ffb45f',
  amberDeep: '#d9822f',
  ivory: '#f3e5ca',
  parchment: '#e4cfab',
  oxblood: '#5b1c1c',
  oxbloodDark: '#3b1216',
  brass: '#b08a52',
  brassDark: '#6f5632',
  iron: '#20242b',
  ironSoft: '#343942',
  slate: '#3a3f4c',
  slateWarm: '#4a4449',
  stone: '#7b7568',
  stoneWarm: '#8e8373',
  moss: '#4d5738',
  mossDark: '#2c3626',
  earth: '#3a2c22',
  bark: '#3f3128',
  leafCopper: '#b56a32',
  leafRust: '#8f3b21',
  leafGold: '#c68a42',
  leafBrown: '#6e4526',
  moon: '#a9b8e2',
  glass: '#2b3b4c',
  paleGlow: '#c7dbe0',
};

export const WORLD = {
  baseW: 15.0,
  baseD: 11.0,
  baseTop: 0.12,
  soilDepth: 0.72,
  plinthH: 0.52,
  trackY: 0.30, // 道床顶面
  railTop: 0.345,
};

/** 闭环轨道控制点（x, z）。列车沿正方向行进。 */
export const TRACK = {
  points: [
    [-0.55, 4.18],
    [-2.35, 4.02],
    [-3.85, 3.32],
    [-4.86, 2.02],
    [-5.14, 0.42],
    [-4.62, -1.34],
    [-3.32, -2.82],
    [-1.42, -3.72],
    [0.58, -3.82],
    [2.30, -3.30],
    [3.56, -2.32],
    [4.38, -1.10],
    [4.86, 0.38],
    [4.76, 1.98],
    [3.66, 3.54],
    [1.86, 4.14],
  ],
  gauge: 0.52,
  ballastW: 0.94,
};

/** 轨道上各段位置（按弧长比例，运行时由 track 模块换算） */
export const TRACK_FRACTIONS = {
  tunnelEntry: 0.735,
  tunnelExit: 0.845,
};

export const STORY = {
  loop: 36,
  lap: 12,
  headStart: 0.4,
  // 人物与灯光在第三圈前段的具体时刻（秒）由 track 计算后覆盖
  beatLead: 0.0,
};

export const CAMERA_PRESETS = {
  diorama: {
    target: [-0.55, 0.98, 0.6],
    yaw: 0.6, // 弧度，从 +z 向 +x
    pitch: 0.56, // 仰角
    distance: 18.9,
    fov: 35,
  },
  follow: {
    target: [0, 0.9, 0],
    yaw: 2.5,
    pitch: 0.4,
    distance: 7.4,
    fov: 36,
  },
  station: {
    target: [-4.9, 1.05, 0.9],
    yaw: 1.02,
    pitch: 0.33,
    distance: 6.9,
    fov: 34,
  },
};

export const HERO_PUMPKINS = [
  { pos: [-3.52, 5.02], radius: 0.72, face: [0.62, 0.78], seed: 11, mood: 'grin' },
  { pos: [-2.52, 5.2], radius: 0.55, face: [0.62, 0.78], seed: 27, mood: 'cat' },
  { pos: [-1.65, 4.9], radius: 0.42, face: [0.55, 0.84], seed: 41, mood: 'o' },
];

export const STATION = {
  anchor: [-6.15, 0.5],
  platformY: 0.32,
  lamp: [-4.92, 1.86],
};

export const TUNNEL_ANCHOR = {
  entry: [4.38, -1.10],
  exit: [2.30, -3.30],
};
