/**
 * gemini × minimax 同场景对比片的录制清单：每个场景两侧各一个作品页。
 *
 * 两侧一视同仁：不打调色补丁、不强制对数深度、不改作品文件，只在内存里做四件事——
 * 暴露已有 OrbitControls（用于接管相机）、解除低分辨率画布上限、
 * 把本机访问不到的 three.js CDN 换成本地同版本副本、按运镜程序驱动相机。
 */
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// 只求值目录中的静态数据，避免执行收藏页 DOM 交互代码。
const source = fs.readFileSync(path.join(ROOT, 'collection/collection.js'), 'utf8');
const data = source.slice(source.indexOf('  const EXISTING_WORKS = ['), source.indexOf('  function asPendingWork'));
const catalog = vm.runInNewContext('const independentRunNote="";\n' + data + '\nEXISTING_WORKS;', {}, { timeout: 1000 });
// 用户截图的18项是权威范围；成片随后按用户要求将原C01整段移至最后。
const IDS = [
  [8, 'shenzhen-voxel-night-market'], [12, 'endless-miniature-street'],
  [14, 'autumn-treetop-bookstore'], [15, 'sakura-tram-corner'],
  [16, 'cloud-airship-greenhouse'], [17, 'deep-sea-dome-base'],
  [18, 'rainy-night-konbini'], [19, 'island-lighthouse'],
  [20, 'amalfi-in-suitcase'], [21, 'cloud-railway-bridge'],
  [22, 'giant-treehouse'], [23, 'open-magic-book'],
  [24, 'polar-iceberg-station'], [25, 'mountain-city-block'],
  [26, 'clocktower-tram-station'], [27, 'snowy-onsen-inn'],
  [28, 'attic-music-studio'], [29, 'canal-side-restaurant'],
];
export const FPS = 30;
export const CLIP_FRAMES = 108;
export const PAIR_DURATION = CLIP_FRAMES / FPS;
export const PAIR_STEP = 3;
export const CLIP_WIDTH = 2880;
export const CLIP_HEIGHT = 1920;
const SOURCE_SCENES = IDS.map(([number, id]) => {
  const work = catalog.find(w => w.id === id);
  if (!work) throw new Error('目录缺少场景：' + id);
  const sides = Object.fromEntries(['gemini', 'minimax'].map(side => {
    const variants = work.variants.filter(v => side === 'gemini' ? /^Gemini 4 Neon/.test(v.model) : /^MiniMax-M4/.test(v.model));
    if (variants.length !== 1) throw new Error(id + ': ' + side + ' 必须且只能有一个真实变体');
    const v = variants[0];
    const page = v.href.startsWith('works/') ? v.href : work.workDir + '/' + v.href;
    if (!fs.existsSync(path.join(ROOT, page))) throw new Error('缺少源页面：' + page);
    return [side, { ...v, page }];
  }));
  const frames = id === 'shenzhen-voxel-night-market' ? 198 : CLIP_FRAMES;
  return { number, id, title: work.title, frames, duration: frames / FPS, ...sides };
});

// 保留原分镜编号和内部四组次序，只移动整段，避免C01在重新每四组切分后被拆开。
export const SCENE_GROUPS = [1, 2, 3, 4, 0].map(i => ({
  id: 'c' + String(i + 1).padStart(2, '0') + '_pairs',
  scenes: SOURCE_SCENES.slice(i * 4, i * 4 + 4),
}));
export const SCENES = SCENE_GROUPS.flatMap(group => group.scenes);

/**
 * 运镜程序（同一场景两侧完全一致，对比才公平）：
 * - orbit  绕场景中心的环绕总角度（度），以页面默认取景为中点，前后各一半
 * - dir    环绕方向（1 / -1），相邻场景交替
 * - dolly  镜头推近到的距离系数（<1 为推近特写），按 smootherstep 从 1 缓动过去
 * - zoom   画幅放大到的视角系数（<1 为放大）：只缩放投影矩阵，不移动相机。
 *          夜市和街景是页面自带连续运镜，只放大、不加旋转，相机路径一点不碰
 */
const CAMERA = {
  'autumn-treetop-bookstore': { orbit: 18, dir: 1, zoom: 0.90 },
  'sakura-tram-corner': { orbit: 18, dir: -1, zoom: 0.90 },
  'cloud-airship-greenhouse': { orbit: 18, dir: 1, zoomFrom: 1.08, zoom: 1 },
  'deep-sea-dome-base': { orbit: 18, dir: -1, zoom: 0.90 },
  'snowy-onsen-inn': { orbit: 18, dir: 1, zoom: 0.90 },
  'attic-music-studio': { orbit: 18, dir: -1, zoom: 0.90 },
  'canal-side-restaurant': { orbit: 18, dir: 1, zoom: 0.90 },
  'clocktower-tram-station': { orbit: 18, dir: -1, dolly: 0.74 },
  'giant-treehouse': { orbit: 18, dir: 1 },
  'amalfi-in-suitcase': { orbit: 18, dir: -1, dolly: 0.84 },
  'island-lighthouse': { orbit: 18, dir: 1 },
  'cloud-railway-bridge': { orbit: 18, dir: -1 },
  'mountain-city-block': { orbit: 18, dir: 1, dolly: 0.72 },
  // MiniMax原作反射/后处理对三维相机变化不兼容；两侧统一以超采样画布做平面特写。
  'rainy-night-konbini': { postZoom: 0.74 },
  'open-magic-book': { orbit: 18, dir: 1, dolly: 0.72 },
  'polar-iceberg-station': { orbit: 18, dir: -1, dolly: 0.86 },
  'endless-miniature-street': { zoom: 0.75 },
  'shenzhen-voxel-night-market': { zoom: 0.75 },
};

/**
 * 逐页覆盖项：
 * - hide        录制时隐藏的自带界面选择器
 * - warmMs      首帧出来后的真实等待（资源加载），再走虚拟时钟预热
 * - warmSteps   虚拟时钟预热帧数（让入场动画走完）
 * - nativeMotion 页面自带连续运镜：姿态交给页面，录制器只做画幅放大
 * - camera      覆盖该侧的运镜程序（例如街景 MiniMax 侧没有控制器，姿态保持原生）
 */
const OVERRIDES = {
  'rainy-night-konbini__gemini': { pixelScale: 1.4 },
  'rainy-night-konbini__minimax': { pixelScale: 1.4 },
  'autumn-treetop-bookstore__minimax': { resolutionPatches: [{ find: 'Math.min(window.devicePixelRatio||1,2,Math.sqrt(52e5/(i*t)))', replace: 'window.devicePixelRatio' }] },
  'canal-side-restaurant__minimax': { resolutionPatches: [{ find: 'Math.min(window.devicePixelRatio||1,2,Math.sqrt(46e5/(window.innerWidth*window.innerHeight)))', replace: 'window.devicePixelRatio' }] },

  // 两侧街景都自带界面层（角标、参数面板），录制时隐藏；MiniMax 侧没有 OrbitControls，相机由页面自己的 updateCamera 摆
  // 原画布约405x270；录制时解除自适应缩放，以2880x1920重新绘制原场景。
  'endless-miniature-street__minimax': {
    hide: ['#forge', '#hud', '#fatal', '#boot'],
    warmMs: 5000,
    resolutionPatches: [{ find: 'scale = clampN(Math.round(s), 1, 16);', replace: 'scale = 1; // native-resolution recording' }],
    exposeCamera: {
      find: 'function updateCamera() {',
      replace: 'function updateCamera() {\n  window.__recordStreetCamera = camera;',
    },
    camera: { pose: 'native' },
  },
  'endless-miniature-street__gemini': {
    hide: ['#corner-badge', '#forge-toggle', '#forge-panel', '#steer-controls', '#hint-inline', '#loader'],
    warmMs: 5000,
    // 街景的相机由页面自己的 updateCamera 驱动（骑行跟随 + 呼吸），冻结它才能和对面静止机位对等
    freezeCamera: {
      find: 'function updateCamera(dt) {',
      replace: 'function updateCamera(dt) {\n      window.__recordStreetCamera = camera;\n      if (window.__recordFixedCamera) return;',
    },
  },
  // 两侧夜市都是页面自带的 30 秒电影运镜；0–18 秒会贴到招牌和灯笼上，画面拥挤；
  // 两侧从约23.3秒的俯瞰段起录6.6秒，避开30秒循环切回近景；比旧版4.2秒增加2.4秒。
  'shenzhen-voxel-night-market__gemini': { nativeMotion: true, warmMs: 5000, warmSteps: 60, cinematicTime: 70 / 3 - 0.6 },
  'shenzhen-voxel-night-market__minimax': { nativeMotion: true, warmMs: 5000, warmSteps: 684 },
};

const EXTRA = {
  'sakura-tram-corner__gemini': { backdrop: true },
  'snowy-onsen-inn__minimax': { exposeCamera: { find: 'const camera = this.camera = new T.PerspectiveCamera(22, 1, 2, 700);', replace: 'const camera = this.camera = new T.PerspectiveCamera(22, 1, 2, 700); window.__recordStreetCamera = camera;' } },
  // 钟楼电车站 MiniMax 版：背景是 CSS 画的，画布本身透明（直读只拿到沙盘）。
  // 录制时先单独截一张背景，再在页面里把背景垫在画布下面合成。
  'clocktower-tram-station__minimax': { backdrop: true },
};

export const SCENE_STARTS = SCENES.map((scene, i) => +(SCENES.slice(0, i).reduce((t, s) => t + s.duration - 0.6, 0)).toFixed(2));
export const TOTAL_DURATION = +(SCENE_STARTS.at(-1) + SCENES.at(-1).duration).toFixed(2);

export const PAGES = SCENES.flatMap(scene => ['gemini', 'minimax'].map(side => ({
  key: scene.id + '__' + side, scene: scene.id, side, frames: scene.frames,
  page: scene[side].page, model: scene[side].model, variant: scene[side].id,
}))).map((base) => {
  const o = OVERRIDES[base.key] || {};
  const camera = { ...(CAMERA[base.scene] || {}), ...(o.camera || {}) };
  return { ...base, ...o, ...(EXTRA[base.key] || {}), camera: Object.keys(camera).length ? camera : null };
});
