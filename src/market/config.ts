/** 深夜餐车夜市 · 场景尺度、摊位布局与灯光配色 */

export const HALF = 11.3;
export const PLINTH_H = 1.52;
export const PLINTH_LIP = 0.16;

/** 直街沿 Z 轴从底座中间穿过；相机从斜上方看，街道在画面里自然形成斜线 */
export const STREET = {
  halfWidth: 3.25,
  z0: -9.35,
  z1: 9.35,
  cartX: 4.36,
  buildingX: 6.25,
};

export const WALK_BOUNDS = {
  minX: -3.02,
  maxX: 3.02,
  minZ: -8.65,
  maxZ: 8.75,
};

export type CartId =
  | 'kaolengmian'
  | 'kaochuan'
  | 'bingfen'
  | 'luwei'
  | 'ningmengcha'
  | 'guoqie'
  | 'taoquan'
  | 'zhachuan'
  | 'choudoufu'
  | 'tangchaolizi';

export interface MenuItem {
  name: string;
  price: number;
  unit: string;
  note: string;
}

export interface CartSpec {
  id: CartId;
  no: number;
  name: string;
  en: string;
  tag: string;
  side: -1 | 1;
  z: number;
  awning: number;
  awningAlt: number;
  body: number;
  bodyDark: number;
  accent: number;
  lantern: number;
  items: MenuItem[];
  signature: string;
}

/**
 * 十台手推餐车，左右各五台。front 朝街道；
 * 颜色只定主色，细节在 carts.ts 里按摊型单独搭建。
 */
export const CARTS: CartSpec[] = [
  {
    id: 'kaolengmian',
    no: 1,
    name: '东北烤冷面',
    en: 'GRILLED COLD NOODLE',
    tag: '铁板现烤',
    side: -1,
    z: -7.3,
    awning: 0xd9653d,
    awningAlt: 0xf3e2c2,
    body: 0xd9a55f,
    bodyDark: 0x73432c,
    accent: 0xffca6a,
    lantern: 0xffb75f,
    signature: '加蛋加肠',
    items: [
      { name: '经典烤冷面', price: 8, unit: '份', note: '酸甜微辣' },
      { name: '加蛋加肠', price: 12, unit: '份', note: '双蛋一根肠' },
      { name: '芝士火鸡味', price: 15, unit: '份', note: '拉丝芝士' }
    ]
  },
  {
    id: 'bingfen',
    no: 2,
    name: '手搓冰粉',
    en: 'ICE JELLY',
    tag: '清凉一碗',
    side: -1,
    z: -3.66,
    awning: 0x4c9e9a,
    awningAlt: 0xf3e8cb,
    body: 0x86b7a4,
    bodyDark: 0x345e5b,
    accent: 0xffeeae,
    lantern: 0xffc883,
    signature: '红糖手搓',
    items: [
      { name: '红糖冰粉', price: 8, unit: '碗', note: '山楂花生碎' },
      { name: '糍粑冰粉', price: 12, unit: '碗', note: '现炸小糍粑' },
      { name: '杨枝甘露冰粉', price: 15, unit: '碗', note: '芒果西柚' }
    ]
  },
  {
    id: 'ningmengcha',
    no: 3,
    name: '阿柠手打柠檬茶',
    en: 'LEMON TEA',
    tag: '暴打鲜柠',
    side: -1,
    z: 0,
    awning: 0xe6b840,
    awningAlt: 0xf9f0d8,
    body: 0xe7c96a,
    bodyDark: 0x6f5826,
    accent: 0xc8e36a,
    lantern: 0xffd477,
    signature: '手打更香',
    items: [
      { name: '手打柠檬茶', price: 12, unit: '杯', note: '绿茶底' },
      { name: '鸭屎香柠檬茶', price: 15, unit: '杯', note: '回甘很慢' },
      { name: '双柠气泡', price: 16, unit: '杯', note: '气泡多一点' }
    ]
  },
  {
    id: 'taoquan',
    no: 4,
    name: '老街套圈',
    en: 'RING TOSS',
    tag: '十元十个',
    side: -1,
    z: 3.66,
    awning: 0x805f9e,
    awningAlt: 0xf2dfc4,
    body: 0xb88a86,
    bodyDark: 0x4e3445,
    accent: 0xffd05e,
    lantern: 0xffb07a,
    signature: '套中带走',
    items: [
      { name: '试试手气 · 十圈', price: 10, unit: '次', note: '套中即带走' },
      { name: '再来一把 · 二十圈', price: 18, unit: '次', note: '老板多送两只' },
      { name: '小夜灯奖品', price: 5, unit: '盏', note: '买一盏也算赢' }
    ]
  },
  {
    id: 'choudoufu',
    no: 5,
    name: '老街臭豆腐',
    en: 'STINKY TOFU',
    tag: '闻着臭吃着香',
    side: -1,
    z: 7.3,
    awning: 0x3f597a,
    awningAlt: 0xf0e4cc,
    body: 0x577a79,
    bodyDark: 0x2a3c4a,
    accent: 0x9fd4cd,
    lantern: 0xffc66f,
    signature: '现炸现泡',
    items: [
      { name: '长沙臭豆腐', price: 10, unit: '份', note: '八块装' },
      { name: '泡菜臭豆腐', price: 12, unit: '份', note: '酸甜泡菜' },
      { name: '双拼臭豆腐', price: 15, unit: '份', note: '黑色和白色' }
    ]
  },
  {
    id: 'kaochuan',
    no: 6,
    name: '炭火烤串',
    en: 'SKEWERS',
    tag: '炭火慢烤',
    side: 1,
    z: -7.3,
    awning: 0xa83f34,
    awningAlt: 0xf2dfba,
    body: 0xc28a57,
    bodyDark: 0x5c2e29,
    accent: 0xffb145,
    lantern: 0xffb05e,
    signature: '孜然多一点',
    items: [
      { name: '羊肉串', price: 5, unit: '串', note: '现穿现烤' },
      { name: '蜂蜜鸡翅', price: 8, unit: '个', note: '外焦里嫩' },
      { name: '烤韭菜', price: 6, unit: '把', note: '蒜香酱汁' }
    ]
  },
  {
    id: 'luwei',
    no: 7,
    name: '陈叔卤味',
    en: 'BRAISED DELI',
    tag: '老卤称重',
    side: 1,
    z: -3.66,
    awning: 0xb97a3d,
    awningAlt: 0xf2e6ca,
    body: 0x9e6d45,
    bodyDark: 0x513629,
    accent: 0xffcf7a,
    lantern: 0xffa96e,
    signature: '卤了三十年',
    items: [
      { name: '卤鸡爪', price: 3, unit: '个', note: '软糯脱骨' },
      { name: '卤豆干', price: 2, unit: '块', note: '越嚼越香' },
      { name: '卤鸭翅', price: 6, unit: '个', note: '微辣' }
    ]
  },
  {
    id: 'guoqie',
    no: 8,
    name: '阿婆果切',
    en: 'FRESH FRUIT',
    tag: '现切现装',
    side: 1,
    z: 0,
    awning: 0xd96b6f,
    awningAlt: 0xf7e7c9,
    body: 0xe0a786,
    bodyDark: 0x713b36,
    accent: 0xffd15f,
    lantern: 0xffbf77,
    signature: '今天也很甜',
    items: [
      { name: '西瓜杯', price: 8, unit: '杯', note: '冰镇现切' },
      { name: '菠萝杯', price: 8, unit: '杯', note: '盐水泡过' },
      { name: '缤纷果盒', price: 15, unit: '盒', note: '四种水果' }
    ]
  },
  {
    id: 'zhachuan',
    no: 9,
    name: '小满炸串',
    en: 'FRIED SKEWERS',
    tag: '热油现炸',
    side: 1,
    z: 3.66,
    awning: 0x5d8b63,
    awningAlt: 0xf5e7c9,
    body: 0xbea665,
    bodyDark: 0x3d4d35,
    accent: 0xf6ce75,
    lantern: 0xffc574,
    signature: '刷酱还是干碟',
    items: [
      { name: '炸里脊', price: 4, unit: '串', note: '嫩得很' },
      { name: '炸豆皮', price: 3, unit: '串', note: '起泡脆' },
      { name: '炸年糕', price: 5, unit: '串', note: '外脆内糯' }
    ]
  },
  {
    id: 'tangchaolizi',
    no: 10,
    name: '老赵糖炒栗子',
    en: 'ROASTED CHESTNUTS',
    tag: '一锅暖手',
    side: 1,
    z: 7.3,
    awning: 0x79482f,
    awningAlt: 0xe8d5ac,
    body: 0xb9875a,
    bodyDark: 0x4a2c22,
    accent: 0xffb251,
    lantern: 0xffb167,
    signature: '刚出锅，烫手',
    items: [
      { name: '糖炒栗子 · 小份', price: 10, unit: '袋', note: '约十五颗' },
      { name: '糖炒栗子 · 大份', price: 18, unit: '袋', note: '约三十颗' },
      { name: '真空栗子礼盒', price: 35, unit: '盒', note: '带回家也甜' }
    ]
  }
];

export const PALETTE = {
  skyTop: 0x050914,
  skyMid: 0x0c1628,
  skyHorizon: 0x232637,
  warmHaze: 0x6e4837,
  asphalt: 0x6e7079,
  asphaltDark: 0x3d414c,
  sidewalk: 0x8b8074,
  curb: 0xb2a690,
  wood: 0x9b6b44,
  woodDark: 0x4e3528,
  cream: 0xf3e0bd,
  paper: 0xf4e7ce,
  ink: 0x2a201c,
  brass: 0xc59952,
  lamp: 0xffbd6c,
  lampHot: 0xffe0a2,
  neonCyan: 0x6ed8cf,
  neonPink: 0xff7d9e,
  neonOrange: 0xff9a4f,
  cool: 0x7c9ac6
};

export interface GlowSpot {
  x: number;
  y: number;
  z: number;
  color: number;
  size: number;
  strength: number;
  phase: number;
}

export interface SteamEmitter {
  x: number;
  y: number;
  z: number;
  radius: number;
  rate: number;
  color: number;
  size: number;
  rise: number;
  drift: number;
  kind: 'steam' | 'oil' | 'smoke';
}
