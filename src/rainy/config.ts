/** 场景尺度与布局常量（单位约等于米，整体是一个 21×21 的方形微缩底座） */
export const HALF = 10.4;
export const PLINTH_H = 1.5;

/** 便利店主体 */
export const STORE = {
  x0: -1.2,
  x1: 7.1,
  z0: -8.0,
  z1: 0.6,
  wallH: 3.55,
  glassBottom: 0.18,
  glassTop: 2.7,
  ceilY: 3.02,
  doorX0: 2.25,
  doorX1: 4.35,
  awningY: 2.80,
  awningDepth: 1.08,
};

/** 道路与人行道 */
export const ROAD = {
  southZ0: 4.0,
  southZ1: 8.9,
  westX0: -9.1,
  westX1: -4.6,
};

export const WALK = {
  frontZ0: 0.6,
  frontZ1: 4.0,
  westX0: -4.6,
  westX1: -1.2,
  level: 0.075,
  cornerR: 1.75,
};

export const DOOR = {
  x0: STORE.doorX0,
  x1: STORE.doorX1,
  z: STORE.z1,
};

/** 主灯箱色（薄荷奶油色招牌） */
export const BRAND = {
  mint: 0x8fe4d2,
  mintDeep: 0x2f7f7a,
  cream: 0xfff4dc,
  coral: 0xff8371,
  ink: 0x1c2b33,
  warmLight: 0xffd7a0,
  coolLight: 0x9fc0ff,
};
