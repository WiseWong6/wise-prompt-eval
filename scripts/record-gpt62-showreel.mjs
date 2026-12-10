/**
 * 录制 GPT-6.2 作品片段，供 showreel 使用。
 *
 * - 虚拟时钟：performance.now / Date.now / requestAnimationFrame 由录制端逐帧推进，
 *   场景每帧经过的模拟时间完全相等，回放时不会忽快忽慢。
 * - 只保留画布（及祖先链），隐藏界面文字与按钮；画布没铺满视口的场景强制铺满。
 * - 运镜：录制前按下鼠标，逐帧拖动后推进一帧时钟；OrbitControls 一类的阻尼会把手势摊成平滑环绕。
 * - 用法：
 *     node scripts/record-gpt62-showreel.mjs [--only=id,id] [--jobs=3] [--set=hero|rest|all]
 *     node scripts/record-gpt62-showreel.mjs --stills [--only=id,id]      # 每个场景一帧
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { launchBrowser } from './browser.mjs';
import { GPT62_WORKS } from './gpt62-works.mjs';
import { ISOLATE, ISOLATE_LIGHT } from './record-isolate.mjs';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PROJECT = path.join(REPO_ROOT, 'showreel-gpt62-sol-astra');
const OUT_DIR = path.join(PROJECT, 'assets', 'clips');
const LOG_DIR = path.join(REPO_ROOT, '临时产物', 'showreel-gpt62-scratch', 'record');
const FPS = 30;
const STEP_MS = 1000 / FPS;
const W = 1920, H = 1080;

const arg = (name, fallback) => {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : fallback;
};
const flag = (name) => process.argv.includes(`--${name}`);
const only = arg('only', '');
const jobs = Number(arg('jobs', '3'));
const set = arg('set', 'all');
const stills = flag('stills');
const framesOverride = Number(arg('frames', '0'));
// --out=<目录>：输出到别处（不覆盖现有录屏）；--vw=<宽>：按 16:9 用更宽的视口录原始尺寸，之后再裁
const outDir = arg('out', '') ? path.resolve(REPO_ROOT, arg('out', '')) : OUT_DIR;
const vwOverride = Number(arg('vw', '0'));
// --shift=dx,dy：把取景窗口平移 (dx, dy) 像素（主体偏右/偏下为正），主体大小不变；靠拦截 three.js 改相机取景实现
const shiftArg = arg('shift', '');
const shiftOverride = shiftArg ? shiftArg.split(',').map(Number) : null;
// --shifts=<文件>：每个录屏各自的平移量 { id: [dx, dy] }（主体偏右/偏下为正）
const shiftFile = arg('shifts', '');
const shiftTable = shiftFile ? JSON.parse(fs.readFileSync(path.resolve(REPO_ROOT, shiftFile), 'utf8')) : {};
// --wheel=<累计滚轮>：覆盖场景表里的滚轮量（正值拉远，负值推近）
const wheelArg = arg('wheel', null);
const wheelOverride = wheelArg === null ? null : Number(wheelArg);

// ── 场景表 ────────────────────────────────────────────────────────────────
// frames: 录制帧数；warm: 录制前虚拟时钟预热的秒数；drag: 整段累计拖拽像素 [dx, dy]；
// wheel: 整段累计滚轮（负值推近）；viewport: 覆盖视口；crop: [w, h, x, y] 录制后裁切再缩放到 1920x1080
const HERO = {
  'guangzhou-arcade@sol': { frames: 150, drag: [-110, 0] },
  'shenzhen-voxel-night-market@sol': { frames: 150, drag: [0, 0], warm: 4 },
  'floating-shrine-star-whale@sol-high': { frames: 150, drag: [100, 0] },
  'ward7-cyberpunk-lower-city': { frames: 150, drag: [-100, 0] },
  'glass-peacock': { frames: 150, drag: [0, 0], warm: 3.5 },
  'ship-in-bottle@sol': { frames: 150, drag: [-100, 0] },
  'hakurei-shrine@sol': { frames: 150, drag: [110, 0] },
  'changqing-apartment@sol': { frames: 150, drag: [-100, 0] },
  'mist-harbor-clocktower': { frames: 150, drag: [100, 0] },
  'the-last-carriage@sol': { frames: 150, drag: [-90, 0] },
  'north-atlantic-storm@sol': { frames: 150, drag: [100, 0] },
  'tsukimi-mart': { frames: 150, drag: [-100, 0] },
  'crescent-lagoon@sol': { frames: 150, drag: [100, 0] },
  'fuji-lake@sol': { frames: 150, drag: [-100, 0] },
  'cloud-dragon-city': { frames: 150, drag: [0, 0] },
  'glass-marble-run@sol-high': { frames: 150, drag: [90, 0] },
  'honey-drizzle-pour': { frames: 150, drag: [80, 0] },
  'taishan-cloud-sunrise@sol-high': { frames: 150, drag: [-90, 0], warm: 14 },
  'mushroom-firefly-tram@sol-high': { frames: 150, drag: [100, 0] },
  'golden-gate-voxel': { frames: 150, drag: [-100, 0] },
  'moon-lake@sol': { frames: 150, drag: [100, 0] },
  'resin-port@sol': { frames: 150, drag: [-100, 0] },
  'night-market@sol': { frames: 150, drag: [100, 0] },
  'volcano-island@sol': { frames: 150, drag: [-90, 0] },
  'opus-medieval-kingdom@sol': { frames: 150, drag: [100, 0] },
  'cider-pond': { frames: 150, drag: [-100, 0] },
  'esports-den-diorama@sol-high': { frames: 150, drag: [100, 0] },
  'construction-site-voxel': { frames: 150, drag: [-100, 0] },
  'abbey-at-vespers': { frames: 150, drag: [100, 0] },
  'winter-village-christmas-eve': { frames: 150, drag: [-100, 0] },
  'crystal-chandelier-burst@sol-high': { frames: 150, drag: [90, 0] },
  'tiffany-stained-glass-lamp@sol-high': { frames: 150, drag: [-90, 0] },
  'stillwater-moonlit-swamp': { frames: 150, drag: [100, 0] },
  'zodiac-gongbi-scroll': { frames: 150, drag: [0, 0], warm: 45 },
  'celestial-harp-gravity': { frames: 150, drag: [0, 0], viewport: [1920, 972], crop: [1728, 972, 96, 0] },
  // 从初始时刻录：冰龙此时在猛犸象身后，不会挡住象头
  'voxel-mammoth-fortress': { frames: 150, drag: [0, 0], warm: 0, realWait: 5000 },
};
// 非主角场景：短片段，方向按序号交替
const REST_DEFAULT = { frames: 60, drag: [70, 0] };
const HERO_DRAG = 170;   // 5 秒环绕约 57°
const HERO_WHEEL = -450; // 5 秒推近约 1.26 倍
// 个别场景的修正
const FIX = {
  'golden-gate-voxel': { file: 'index.html' },
  'movement-exploded-view@sol': { noCanvas: true, frames: 60, drag: [0, 0] },
  'living-asteroid': { frames: 60, drag: [0, 0] },
  'endless-miniature-street@sol': { patches: [['Math.sqrt(14e5/(sr*ir))', '1']], drag: [0, 0] },
  // 风暴灯塔要点了「启动模拟」才开始动：录制时直接调用 start()，否则整段录屏是静止的
  'north-atlantic-storm@sol': {
    patches: [['document.querySelector("#start").addEventListener("click",start);', 'document.querySelector("#start").addEventListener("click",start);start();']],
    warm: 2,
  },
  // 纸上都市：默认停在 0.38 静态，补丁直接从平放 0.06 展开到 1.0 立体城市
  'paper-city': {
    patches: [['display();\n})();', 'display(); City.set(0.06); run("preview", [{ to: 1, ms: 2600 }, { to: 1, ms: 1200 }, { to: 0.25, ms: 1500 }]);\n})();']],
    warm: 0.1, frames: 150, drag: [80, 0], wheel: -180,
  },
  // 缎面蝴蝶结：循环 3.84–4.74s 是摊平静止，6.3s 起是丝带收紧打结成蝴蝶结
  'satin-ribbon-bow-loop': { warm: 6.3, frames: 150, drag: [70, 0] },
  // 冰淇淋苏打浮：0.5–2.2s 是两球冰淇淋与樱桃落杯飞溅，不能 warm 3s 跳过
  'ice-cream-soda-float': { warm: 0.6, frames: 150, drag: [70, 0] },
  // 玩具火箭回收：点击 #launch 才会点火升空
  'toy-rocket-booster-catch': {
    patches: [['launch.onclick=start;', 'launch.onclick=start;start();']],
    warm: 0.5, frames: 150, drag: [60, 0],
  },
  // 墙角球场：不支持鼠标拖拽，录制起帧触发放大+90度旋转
  'corner-court-streetball': {
    warm: 1.4, frames: 150, drag: [0, 0],
    onRecord: 'document.getElementById("zoomIn")?.click(); document.getElementById("zoomIn")?.click(); document.getElementById("turnRight")?.click();',
  },
  // 蒂凡尼彩绘台灯：录制起帧触发「拆解结构」展现彩绘玻璃层叠动效
  'tiffany-stained-glass-lamp@sol-high': {
    warm: 0.5, frames: 150, drag: [-90, 0],
    onRecord: 'document.getElementById("explode")?.click();',
  },
  // 蜜桃小树：默认 8.8s 才自动摇树落桃，预热到 8.6s 直接拍落桃
  'peach-tree-shake-drop@sol-high': { warm: 8.6, frames: 90, drag: [80, 0] },
  // 浴缸小黄鸭：录制起帧开龙头+吹泡泡
  'bathtub-rubber-duck@sol-high': {
    warm: 0.5, frames: 90, drag: [90, 0],
    onRecord: 'document.getElementById("tap")?.click(); document.getElementById("foam")?.click();',
  },
  // 四季小树盆景：加大环绕幅度，让季节和立体感更明显
  'four-seasons-tiny-tree': { warm: 0.5, frames: 90, drag: [150, 0] },
  'cloud-dragon-city': { patches: [['titleBlock();', '']] }, // 画在画布上的标题牌：片中有自己的标签
  'railroad-world-voxel@astra': { drag: [70, 0] },
  'glowing-tide-beach': { realWait: 15000 }, // 着色器编译慢，需要更长的真实等待
  // 雨夜便利店：三组货架的主体、背板、层板、价签条宽度相同，端面完全共面，深度打架让端面逐帧闪烁。
  // 录制时把四者的宽度错开 0.004（特写里不到 2 像素），端面各自成面；works/ 下的原文件不动。
  'tsukimi-mart': {
    patches: [
      ["box(x, base + 0.63, z - 0.27, w, 1.12, 0.08, '#ac825f');", "box(x, base + 0.63, z - 0.27, w - 0.008, 1.12, 0.08, '#ac825f');"],
      ["box(x, y, z, w, 0.056, 0.68, '#d7bea2', true);", "box(x, y, z, w + 0.008, 0.056, 0.68, '#d7bea2', true);"],
      ["box(x, y - 0.012, z + 0.345, w, 0.084, 0.024, j % 2 ? '#c98657' : '#c9ae72');", "box(x, y - 0.012, z + 0.345, w + 0.004, 0.084, 0.024, j % 2 ? '#c98657' : '#c9ae72');"],
    ],
  },
};
// 主体偏得太多、在成片里放大会裁掉主体的片段：用更宽的视口重录再裁。
// 只对画面会随窗口自然延展的作品有效（孔雀是原生 WebGL，两侧会多出画面）。
const WIDE = {
  'glass-peacock': { viewport: [2400, 1080], crop: [1920, 1080, 520, 0] },
};
// 不录片段的场景（只用封面静帧）
const SKIP = new Set(['movement-exploded-view@sol', 'living-asteroid']);

const workId = (w) => (w.file === 'index.html' ? w.slug : `${w.slug}@${w.file.replace(/^index-|\.html$/g, '')}`);
const scenes = GPT62_WORKS.map((w, index) => {
  const id = workId(w);
  const hero = HERO[id];
  const base = hero ? { ...hero, drag: hero.drag[0] ? [Math.sign(hero.drag[0]) * HERO_DRAG, hero.drag[1]] : [0, 0], wheel: hero.drag[0] ? HERO_WHEEL : 0 } : REST_DEFAULT;
  const fix = FIX[id] || {};
  const dir = index % 2 === 0 ? 1 : -1;
  const rawDrag = fix.drag !== undefined ? fix.drag : base.drag;
  return {
    id, slug: w.slug, file: fix.file || w.file, tier: w.tier, zh: w.zh, en: w.en, hero: Boolean(hero),
    frames: framesOverride || fix.frames || base.frames, warm: fix.warm ?? base.warm ?? 3, realWait: fix.realWait ?? base.realWait ?? 2600,
    drag: rawDrag ? [rawDrag[0] * (fix.drag !== undefined || hero ? 1 : dir), rawDrag[1]] : [0, 0],
    wheel: wheelOverride ?? fix.wheel ?? (base.wheel || 0),
    viewport: vwOverride ? [vwOverride, Number(arg('vh', '0')) || Math.round((vwOverride * 9) / 16)] : (WIDE[id] ? WIDE[id].viewport : base.viewport || [W, H]),
    crop: vwOverride ? null : (WIDE[id] ? WIDE[id].crop : base.crop || null),
    patches: fix.patches || base.patches || [], onRecord: fix.onRecord || null, noCanvas: Boolean(base.noCanvas), skip: SKIP.has(id),
    shift: shiftOverride || shiftTable[id] || null,
  };
}).filter((s) => !s.skip && (!only || only.split(',').includes(s.id)) && (set === 'all' || (set === 'hero') === s.hero));

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.wasm': 'application/wasm',
};
const SCENE_BY_SLUG = new Map(scenes.map((s) => [s.slug + '|' + s.file, s]));

// 只读静态服务；对个别场景在内存里打补丁（works/ 下的原文件不动）
function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const cleanUrl = decodeURIComponent((req.url || '/').split('?')[0]);
      const filePath = path.join(REPO_ROOT, cleanUrl);
      if (!filePath.startsWith(REPO_ROOT) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        res.writeHead(404); res.end('Not found'); return;
      }
      const m = cleanUrl.match(/^\/works\/([^/]+)\/([^/]+\.html)$/);
      const scene = m && SCENE_BY_SLUG.get(m[1] + '|' + m[2]);
      if (scene && (scene.patches.length || scene.shift)) {
        let html = fs.readFileSync(filePath, 'utf8');
        const hits = [];
        for (const [find, rep] of scene.patches) {
          const n = html.split(find).length - 1;
          hits.push(n);
          html = html.split(find).join(rep);
        }
        console.log(`  [patch] ${scene.id}: ${hits.join('/')}`);
        if (scene.shift && !scene.crop) html = patchInlineThree(html);
        res.writeHead(200, { 'Content-Type': MIME['.html'] });
        res.end(html);
        return;
      }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(filePath).toLowerCase()] || 'application/octet-stream' });
      fs.createReadStream(filePath).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port }));
  });
}

const SHIFT_FN = `
  (camera) => {
    const v = window.__viewShift;
    if ((window.__camLog = window.__camLog || []).length < 12) window.__camLog.push([camera && camera.type, camera && typeof camera.aspect === 'number' ? +camera.aspect.toFixed(3) : String(camera && camera.aspect), camera && typeof camera.fov === 'number' ? +camera.fov.toFixed(1) : String(camera && camera.fov), camera && camera.view && camera.view.enabled ? [camera.view.fullWidth, camera.view.fullHeight, camera.view.offsetX, camera.view.offsetY, camera.view.width, camera.view.height].join('/') : 'noView', camera && camera.zoom].join(' '));
    if (!v || !camera) return;
    if (camera.isOrthographicCamera) {
      // 正交相机：直接平移视锥（left/right/top/bottom），主体大小不变
      if (!camera.__adopted) {
        const aspect = (camera.right - camera.left) / (camera.top - camera.bottom);
        if (!(aspect > 0) || Math.abs(aspect - 16 / 9) > 0.05) return;
        camera.__adopted = true;
      }
      (window.__cams = window.__cams || new Set()).add(camera);
      const o = camera.__oo;
      if (!camera.__ob || !o || camera.left !== o.l || camera.right !== o.r || camera.top !== o.t || camera.bottom !== o.b) {
        camera.__ob = { l: camera.left, r: camera.right, t: camera.top, b: camera.bottom }; // 作品每帧重设就以新值为准
      }
      const b = camera.__ob;
      const zoom = camera.zoom || 1;
      const px = (b.r - b.l) / zoom / 1920, py = (b.t - b.b) / zoom / 1080;
      camera.left = b.l + v.dx * px; camera.right = b.r + v.dx * px;
      camera.top = b.t - v.dy * py; camera.bottom = b.b - v.dy * py;
      camera.__oo = { l: camera.left, r: camera.right, t: camera.top, b: camera.bottom };
      camera.updateProjectionMatrix();
      return;
    }
    if (!camera.isPerspectiveCamera) return;
    const view = camera.view;
    if (!camera.__adopted) {
      const ok = view && view.enabled ? Math.abs(view.width / view.height - 16 / 9) < 0.05 : Math.abs(camera.aspect - 16 / 9) < 0.03;
      if (!ok) return; // 环境贴图/阴影用的相机不动
      camera.__adopted = true;
    }
    (window.__cams = window.__cams || new Set()).add(camera);
    if (view && view.enabled) {
      // 作品自己用了取景偏移：在它的偏移量上叠加（按子窗口占画布的比例换算）
      if (!camera.__vb || !camera.__vo || view.offsetX !== camera.__vo.ox || view.offsetY !== camera.__vo.oy) camera.__vb = { ox: view.offsetX, oy: view.offsetY };
      const ox = camera.__vb.ox + (v.dx * view.width) / 1920, oy = camera.__vb.oy + (v.dy * view.height) / 1080;
      view.offsetX = ox; view.offsetY = oy;
      camera.__vo = { ox, oy };
      camera.updateProjectionMatrix();
    } else {
      // 没有取景偏移：把视锥放大到 (1920+2|dx|) x (1080+2|dy|)，只渲染其中 1920x1080 的一块（像素密度不变）
      const fullW = 1920 + 2 * Math.abs(v.dx), fullH = 1080 + 2 * Math.abs(v.dy);
      if (camera.fov !== camera.__fovOut) camera.__fovIn = camera.fov; // 作品每帧重设 fov 就按新值算
      const fov = (2 * Math.atan(Math.tan((camera.__fovIn * Math.PI) / 360) * (fullH / 1080)) * 180) / Math.PI;
      camera.fov = fov;
      camera.__fovOut = fov;
      camera.setViewOffset(fullW, fullH, v.dx + Math.abs(v.dx), v.dy + Math.abs(v.dy), 1920, 1080);
    }
  }`;

// 拦截 three.js：包一层，把渲染器里拿到的透视相机记下来，并按 window.__viewShift 平移取景窗口。
// 做法：把相机视锥放大到 (1920+2|dx|) x (1080+2|dy|) 的整幅画面（像素密度不变），再只渲染其中 1920x1080 的一块。
const THREE_SHIM = `
import * as __T from '__ORIG__';
{
  const shiftCamera = ${SHIFT_FN};
  const patch = (proto) => {
    if (!proto) return;
    for (const name of ['render', 'renderAsync']) {
      const orig = proto[name];
      if (typeof orig !== 'function' || orig.__shifted) continue;
      const patched = function (scene, camera) {
        shiftCamera(camera);
        return orig.call(this, scene, camera);
      };
      patched.__shifted = true;
      proto[name] = patched;
    }
  };
  patch(__T.WebGLRenderer && __T.WebGLRenderer.prototype);
  patch(__T.WebGPURenderer && __T.WebGPURenderer.prototype);
}
export * from '__ORIG__';
`;
// 内联 three.js 的作品：three 被打包进页面脚本，类名被压缩、作用域在 IIFE 里，从外面拦截不到。
// 渲染器构造函数里有一句 this.isWebGLRenderer = true，紧跟它把实例的 render 包一层（this 就是渲染器实例）。
const INLINE_HOOK = `window.__hookLog=(window.__hookLog||0)+1;const __sc=${SHIFT_FN};const __wrap=(fn)=>{if(typeof fn!=='function'||fn.__shifted)return fn;const p=function(s,c){__sc(c);return fn.call(this,s,c);};p.__shifted=true;return p;};const __P=this.constructor&&this.constructor.prototype;if(__P&&typeof __P.render==='function')__P.render=__wrap(__P.render);let __cur=__wrap(__P&&__P.render);try{Object.defineProperty(this,'render',{configurable:true,enumerable:false,get(){if(!__cur&&__P&&typeof __P.render==='function')__cur=__wrap(__P.render);return __cur;},set(v){__cur=__wrap(v);}});}catch(e){}`;
const patchInlineThree = (html) => {
  const m = /this\.isWebGLRenderer\s*=\s*(?:true|!0|1)\s*([;,])/.exec(html);
  if (!m) return html; // 不是 three.js 作品，或写法不同
  const at = m.index + m[0].length;
  // 后面是分号就接一条语句；压缩器把语句并成逗号表达式时，后面得接一个逗号表达式
  const hook = m[1] === ';' ? `;(()=>{${INLINE_HOOK}})();` : `(()=>{${INLINE_HOOK}})(),`; // 箭头函数：this 必须是渲染器实例
  return html.slice(0, at) + hook + html.slice(at);
};
const threeCache = new Map();
const hookThree = async (page) => {
  let base = null;
  await page.route(/three\.(module|webgpu)(\.min)?\.js(\?.*)?$/, async (route) => {
    const url = route.request().url();
    base = new URL('.', url).href;
    await route.fulfill({ contentType: 'application/javascript', body: THREE_SHIM.replace(/__ORIG__/g, '/__three_orig/' + encodeURIComponent(url)) });
  });
  await page.route('**/__three_orig/*', async (route) => {
    const tail = decodeURIComponent(new URL(route.request().url()).pathname.split('/__three_orig/')[1]);
    const target = /^https?:/.test(tail) ? tail : base + tail;
    let body = threeCache.get(target);
    if (!body) { const res = await fetch(target); body = await res.text(); threeCache.set(target, body); }
    await route.fulfill({ contentType: 'application/javascript', body });
  });
};

const CLOCK_INIT = `
  (() => {
    const realRAF = window.requestAnimationFrame.bind(window);
    const baseDate = 1796390000000;
    let now = 0;
    const queue = [];
    performance.now = () => now;
    Date.now = () => baseDate + now;
    window.requestAnimationFrame = (cb) => { queue.push(cb); return queue.length; };
    window.cancelAnimationFrame = () => {};
    window.__realRAF = realRAF;
    window.__clock = {
      advance(ms) { now += ms; const run = queue.splice(0); for (const cb of run) cb(now); },
      redraw() { const run = queue.splice(0); for (const cb of run) cb(now); },
      pending() { return queue.length; },
    };
  })();
`;

const step = (page, n) => page.evaluate(({ n, ms }) => { for (let i = 0; i < n; i++) window.__clock.advance(ms); }, { n, ms: STEP_MS });
const settle = (page) => page.evaluate(() => new Promise((r) => window.__realRAF(() => window.__realRAF(r))));
const canvasInfo = (page) => page.evaluate(() => Array.from(document.querySelectorAll('canvas')).map((c) => {
  const r = c.getBoundingClientRect();
  return { w: c.width, h: c.height, css: [Math.round(r.width), Math.round(r.height)] };
}));

async function recordScene(browser, port, scene) {
  const t0 = Date.now();
  const [vw, vh] = scene.viewport;
  const context = await browser.newContext({ viewport: { width: vw, height: vh }, deviceScaleFactor: 1 });
  await context.addInitScript(CLOCK_INIT);
  const page = await context.newPage();
  await hookThree(page);
  const cdp = await context.newCDPSession(page);
  const logs = [];
  page.on('console', (m) => { if (m.type() === 'error' || process.env.DEBUG_CONSOLE) logs.push(`[${m.type()}] ` + m.text().slice(0, 240)); });
  page.on('pageerror', (e) => logs.push('pageerror ' + e.message.slice(0, 160)));
  let status = 'ok';
  let info = null;
  let cams = -1;
  try {
    await page.goto(`http://127.0.0.1:${port}/works/${scene.slug}/${scene.file}`, { waitUntil: 'domcontentloaded', timeout: 30000 });
    if (!scene.noCanvas) await page.waitForSelector('canvas', { timeout: 20000 });
    await page.waitForTimeout(scene.realWait);
    await step(page, 6);
    await page.waitForTimeout(300);
    await page.evaluate(ISOLATE);
    if (scene.shift && !scene.crop) await page.evaluate((s) => { window.__viewShift = { dx: s[0], dy: s[1] }; }, scene.shift);
    const warm = Math.round(scene.warm * FPS);
    await step(page, warm);
    if (scene.onRecord) {
      await page.evaluate((code) => { (new Function(code))(); }, scene.onRecord);
      await step(page, 2);
    }
    const pending = await page.evaluate(() => window.__clock.pending());
    cams = scene.shift && !scene.crop ? await page.evaluate(() => (window.__cams ? window.__cams.size : 0)) : -1;
    if (cams === 0) logs.push('相机补丁未生效 hook=' + JSON.stringify(await page.evaluate(() => window.__hookLog || null)) + ' camLog=' + JSON.stringify(await page.evaluate(() => window.__camLog || null)));
    if (pending === 0) logs.push('no rAF callback queued');
    info = await canvasInfo(page);

    const outMp4 = path.join(outDir, `${scene.id}.mp4`);
    fs.mkdirSync(outDir, { recursive: true });
    const vf = scene.crop
      ? `crop=${scene.crop[0]}:${scene.crop[1]}:${scene.crop[2]}:${scene.crop[3]},scale=${W}:${H}:flags=lanczos`
      : vwOverride ? 'null' : `scale=${W}:${H}:flags=lanczos`;
    const ff = spawn('ffmpeg', [
      '-y', '-f', 'image2pipe', '-vcodec', 'mjpeg', '-framerate', String(FPS), '-i', '-',
      '-vf', vf, '-r', String(FPS),
      '-c:v', 'libx264', '-preset', 'slow', '-crf', '14', '-pix_fmt', 'yuv420p',
      '-g', '15', '-movflags', '+faststart', '-an', outMp4,
    ], { stdio: ['pipe', 'ignore', 'pipe'] });
    let ffErr = '';
    ff.stderr.on('data', (d) => { ffErr += d.toString(); });
    const ffDone = new Promise((resolve, reject) => {
      ff.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`ffmpeg ${code}: ${ffErr.slice(-300)}`))));
    });

    const cx = vw / 2, cy = vh / 2;
    const frames = stills ? 1 : scene.frames;
    if (!stills && (scene.drag[0] || scene.drag[1])) {
      await page.mouse.move(cx, cy);
      await page.mouse.down();
      await step(page, 2);
    }
    let prevSize = 0, retries = 0;
    for (let i = 0; i < frames; i++) {
      const p = frames > 1 ? i / (frames - 1) : 0;
      if (!stills && (scene.drag[0] || scene.drag[1])) {
        await page.mouse.move(cx + scene.drag[0] * p, cy + scene.drag[1] * p);
      }
      if (!stills && scene.wheel) await page.mouse.wheel(0, scene.wheel / frames);
      if (i % 2 === 0) await page.evaluate(ISOLATE_LIGHT);
      await page.evaluate((ms) => window.__clock.advance(ms), STEP_MS);
      await settle(page);
      let { data } = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 95 });
      let buf = Buffer.from(data, 'base64');
      let guard = 0;
      while (guard < 6 && prevSize > 0 && buf.length < prevSize * 0.7) {
        guard++; retries++;
        await page.evaluate(() => window.__clock.redraw());
        await settle(page);
        ({ data } = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 95 }));
        buf = Buffer.from(data, 'base64');
      }
      prevSize = buf.length;
      if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
    }
    if (!stills && (scene.drag[0] || scene.drag[1])) await page.mouse.up();
    ff.stdin.end();
    await ffDone;
  } catch (err) {
    status = 'FAIL: ' + String(err.message || err).split('\n')[0].slice(0, 200);
  }
  await context.close();
  const dt = ((Date.now() - t0) / 1000).toFixed(1);
  const sizes = info ? info.map((c) => `${c.w}x${c.h}`).join(',') : '-';
  console.log(`${status === 'ok' ? '✓' : '✗'} ${scene.id.padEnd(40)} ${String(scene.frames).padStart(3)}f ${dt}s  [${sizes}]${scene.shift ? `  平移 ${scene.shift.join(',')}${cams >= 0 ? ` 相机 ${cams}` : ''}` : ''}${status === 'ok' ? '' : ' ' + status}${logs.length ? '  ! ' + logs.slice(0, 2).join(' | ') : ''}`);
  return { ...scene, status, cams, info, logs: logs.slice(0, 6), seconds: Number(dt) };
}

const { server, port } = await startServer();
const browser = await launchBrowser({
  headless: true,
  args: ['--use-gl=angle', '--use-angle=metal', '--enable-webgl', '--enable-unsafe-webgpu', '--ignore-gpu-blocklist',
    '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--autoplay-policy=no-user-gesture-required'],
});
fs.mkdirSync(LOG_DIR, { recursive: true });
fs.mkdirSync(OUT_DIR, { recursive: true });
const results = [];
try {
  const queue = [...scenes];
  const worker = async () => { while (queue.length) results.push(await recordScene(browser, port, queue.shift())); };
  await Promise.all(Array.from({ length: Math.max(1, jobs) }, worker));
} finally {
  await browser.close();
  server.close();
}
results.sort((a, b) => a.id.localeCompare(b.id));
fs.writeFileSync(path.join(LOG_DIR, `record-${set}${stills ? '-stills' : ''}.json`), JSON.stringify(results, null, 2));
if (shiftFile) fs.writeFileSync(path.join(outDir, 'shift-report.json'), JSON.stringify(results.map((r) => ({ id: r.id, shift: r.shift, cams: r.cams, status: r.status })), null, 1));
console.log(`\nrecorded ${results.filter((r) => r.status === 'ok').length}/${results.length}`);
