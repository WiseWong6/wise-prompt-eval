/**
 * MiniMax Code（MCode）版 Diorama 作品的打开验证、截图与封面生成。
 *
 * 对每个作品打开 works/<id>-minimax-code-m4-<high|max>/index.html（file://），
 * 等 WebGL 首帧出来后截桌面 1600×1000（2 倍像素比）与 390px 窄屏两张图，记录
 * 控制台报错、页面异常、失败请求和 4xx/5xx 响应，以及是否有横向溢出。
 * 桌面截图按主体边界裁成 preview/hero-thumb.webp（520×390，4:3）与
 * preview/hero-stage.webp（1600×1000，16:10），直接写进该变体自己的 preview/，
 * 不触碰其他变体已有的预览图。
 *
 * 用法：node scripts/shot-diorama-minimax-code.mjs [--swiftshader] [作品id ...]
 * 输出：shots/<id>__<variant>/{desktop,narrow-390}.png 与 report.json（本机产物）
 */
import { launchBrowser } from './browser.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const ROOT = path.resolve(import.meta.dirname, '..');
const WAIT_MS = 6200;

// 作品 id → 变体键（思考强度）
const VARIANTS = {
  'rainy-night-konbini': 'minimax-code-m4-high',
  'island-lighthouse': 'minimax-code-m4-high',
  'amalfi-in-suitcase': 'minimax-code-m4-high',
  'cloud-railway-bridge': 'minimax-code-m4-high',
  'giant-treehouse': 'minimax-code-m4-max',
  'open-magic-book': 'minimax-code-m4-max',
  'polar-iceberg-station': 'minimax-code-m4-max',
  'mountain-city-block': 'minimax-code-m4-max',
  'clocktower-tram-station': 'minimax-code-m4-max',
  'endless-miniature-street': 'minimax-code-m4-max',
  'shenzhen-voxel-night-market': 'minimax-code-m4-max'
};

// 按作品覆盖开场等待时长（按「作品id__变体键」）：电影运镜类场景要等到循环里构图最完整的一帧。
const WAIT_OVERRIDES = {
  'shenzhen-voxel-night-market__minimax-code-m4-max': 26000
};

// 截图时隐藏的自带界面（按「作品id__变体键」）。
const HIDE_SELECTORS = {
  'endless-miniature-street__minimax-code-m4-max': ['#forge', '#hud']
};

// 打开场景页时附加的查询参数（按「作品id__变体键」）。
const QUERY = {};

// 本机截图环境访问不到公共 CDN 时，用本地副本顶替 CDN 上的 three.js 构建（版本一致，交付文件不变）。
// 副本放在 临时产物/cdn-three-0.180.0/（本机产物，不进仓库）。
const LOCAL_CDN = {
  'endless-miniature-street__minimax-code-m4-max': {
    dir: path.join(ROOT, '临时产物/cdn-three-0.180.0'),
    match: /three@0\.180\.0\/build\/([\w.-]+)$/
  },
  'shenzhen-voxel-night-market__minimax-code-m4-max': {
    dir: path.join(ROOT, '临时产物/cdn-three-0.160.0'),
    match: /three@0\.160\.0\/([\w./-]+)$/
  }
};
// --swiftshader：改用软件渲染（个别场景在真实 GPU 上不出画面时用）。
const swiftshader = process.argv.includes('--swiftshader');
const ids = process.argv.slice(2).filter((arg) => !arg.startsWith('--'));
const works = ids.length ? ids : Object.keys(VARIANTS);

function installDrawProbe() {
  window.__glDraws = 0;
  window.__glWanted = false;
  const getContext = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
    if (typeof type === 'string' && /webgl/i.test(type)) window.__glWanted = true;
    return getContext.call(this, type, ...rest);
  };
  for (const name of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) {
    for (const Proto of [globalThis.WebGLRenderingContext, globalThis.WebGL2RenderingContext]) {
      const original = Proto?.prototype[name];
      if (!original) continue;
      Proto.prototype[name] = function (...args) { window.__glDraws += 1; return original.apply(this, args); };
    }
  }
}

function identify(file) {
  const [w, h] = execFileSync('magick', ['identify', '-format', '%w %h', file]).toString().trim().split(/\s+/).map(Number);
  return { w, h };
}

function grayscale(file, w = 320, h = 200) {
  return execFileSync('magick', [file, '-resize', `${w}x${h}!`, '-colorspace', 'gray', '-depth', '8', 'gray:-']);
}

// 用局部对比度找主体边界（与 rebuild-covers.mjs 同一做法）。
function edgeBox(file) {
  const W = 320, H = 200;
  const data = grayscale(file, W, H);
  if (data.length !== W * H) return null;
  const L = Array.from({ length: H }, (_, y) => Array.from({ length: W }, (_, x) => data[y * W + x]));
  const R = 4;
  const blur = Array.from({ length: H }, () => new Float64Array(W));
  for (let y = 0; y < H; y += 1) {
    for (let x = 0; x < W; x += 1) {
      let sum = 0, n = 0;
      for (let yy = Math.max(0, y - R); yy <= Math.min(H - 1, y + R); yy += 1) {
        for (let xx = Math.max(0, x - R); xx <= Math.min(W - 1, x + R); xx += 1) { sum += L[yy][xx]; n += 1; }
      }
      blur[y][x] = sum / n;
    }
  }
  const diff = Array.from({ length: H }, (_, y) => Array.from({ length: W }, (_, x) => Math.abs(L[y][x] - blur[y][x])));
  const flat = diff.flat().sort((a, b) => a - b);
  if (flat[flat.length - 1] - flat[0] < 8) return null;
  const thr = flat[Math.floor(flat.length * 0.9)];
  let mask = Array.from({ length: H }, (_, y) => Array.from({ length: W }, (_, x) => (diff[y][x] >= thr ? 1 : 0)));
  for (let pass = 0; pass < 2; pass += 1) {
    const next = mask.map((row) => row.slice());
    for (let y = 0; y < H; y += 1) {
      for (let x = 0; x < W; x += 1) {
        if (!mask[y][x]) continue;
        for (let dy = -1; dy <= 1; dy += 1) {
          for (let dx = -1; dx <= 1; dx += 1) {
            const yy = y + dy, xx = x + dx;
            if (yy >= 0 && yy < H && xx >= 0 && xx < W) next[yy][xx] = 1;
          }
        }
      }
    }
    mask = next;
  }
  const xs = [], ys = [];
  for (let y = 0; y < H; y += 1) for (let x = 0; x < W; x += 1) if (mask[y][x]) { xs.push(x); ys.push(y); }
  if (!xs.length) return null;
  xs.sort((a, b) => a - b); ys.sort((a, b) => a - b);
  return [xs[Math.floor(xs.length * 0.02)] / W, ys[Math.floor(ys.length * 0.02)] / H, xs[Math.floor(xs.length * 0.98)] / W, ys[Math.floor(ys.length * 0.98)] / H];
}

function cropTo(file, box, aspect, targetW, targetH, dest, margin = 1.16) {
  const { w, h } = identify(file);
  const [bx0, by0, bx1, by1] = box;
  const bw = Math.max(1, (bx1 - bx0) * w), bh = Math.max(1, (by1 - by0) * h);
  let cw = bw * margin, ch = bh * margin;
  if (cw / ch < aspect) cw = ch * aspect; else ch = cw / aspect;
  cw = Math.min(cw, w); ch = Math.min(ch, h);
  if (cw / ch < aspect) cw = Math.min(w, ch * aspect); else ch = Math.min(h, cw / aspect);
  const cx = ((bx0 + bx1) / 2) * w, cy = ((by0 + by1) / 2) * h;
  const x = Math.max(0, Math.min(w - cw, cx - cw / 2));
  const y = Math.max(0, Math.min(h - ch, cy - ch / 2));
  execFileSync('magick', [file, '-crop', `${Math.round(cw)}x${Math.round(ch)}+${Math.round(x)}+${Math.round(y)}`, '+repage', '-resize', `${targetW}x${targetH}^`, '-gravity', 'center', '-extent', `${targetW}x${targetH}`, '-quality', '90', dest]);
}

const browser = await launchBrowser(swiftshader
  ? { headless: true, channel: 'chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }
  : { headless: true, args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=metal', '--ignore-gpu-blocklist'] });

let failed = 0;
for (const id of works) {
  const variant = VARIANTS[id];
  if (!variant) { console.log(`${id}: 未登记变体，跳过`); continue; }
  const dir = path.join(ROOT, 'works', `${id}-${variant}`);
  const file = path.join(dir, 'index.html');
  const outDir = path.join(ROOT, 'shots', `${id}__${variant}`);
  fs.mkdirSync(outDir, { recursive: true });
  fs.mkdirSync(path.join(dir, 'preview'), { recursive: true });
  const report = { id, variant, file: path.relative(ROOT, file), consoleErrors: [], pageErrors: [], failedRequests: [], badResponses: [], views: [] };

  for (const view of [{ name: 'desktop', width: 1600, height: 1000, dsf: 2 }, { name: 'narrow-390', width: 390, height: 844, dsf: 1 }]) {
    const page = await browser.newPage({ viewport: { width: view.width, height: view.height }, deviceScaleFactor: view.dsf });
    page.on('console', (msg) => { if (msg.type() === 'error') report.consoleErrors.push(msg.text()); });
    page.on('pageerror', (error) => report.pageErrors.push(String(error).slice(0, 300)));
    page.on('requestfailed', (req) => report.failedRequests.push(`${req.url()} ${req.failure()?.errorText || ''}`));
    page.on('response', (res) => { if (res.status() >= 400) report.badResponses.push(`${res.status()} ${res.url()}`); });
    await page.addInitScript(installDrawProbe);
    const localCdn = LOCAL_CDN[`${id}__${variant}`];
    if (localCdn && fs.existsSync(localCdn.dir)) {
      await page.route('**/*', async (route) => {
        const matched = route.request().url().match(localCdn.match);
        const local = matched && !matched[1].includes('..') && path.join(localCdn.dir, matched[1]);
        if (local && fs.existsSync(local)) {
          await route.fulfill({ status: 200, contentType: 'text/javascript', body: fs.readFileSync(local) });
          return;
        }
        await route.continue();
      });
    }
    const query = QUERY[`${id}__${variant}`] || '';
    await page.goto(`file://${file}${query}`, { waitUntil: 'load', timeout: 45000 });
    await page.waitForFunction(() => !window.__glWanted || window.__glDraws > 0, { timeout: 30000, polling: 500 }).catch(() => {});
    // 自带加载遮罩的页面（WebGPU 初始化、CDN 加载）等到遮罩消失再开始算开场等待。
    await page.waitForFunction(() => {
      const boot = document.getElementById('boot');
      if (!boot) return true;
      const cs = getComputedStyle(boot);
      return boot.hidden || cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0;
    }, { timeout: 45000, polling: 500 }).catch(() => {});
    const hide = HIDE_SELECTORS[`${id}__${variant}`] || [];
    if (hide.length) await page.addStyleTag({ content: `${hide.join(',')} { visibility: hidden !important; }` });
    await page.waitForTimeout(WAIT_OVERRIDES[`${id}__${variant}`] || WAIT_MS);
    const shot = path.join(outDir, `${view.name}.png`);
    await page.screenshot({ path: shot });
    const metrics = await page.evaluate(() => ({
      title: document.title,
      canvas: [...document.querySelectorAll('canvas')].map((c) => ({ width: c.width, height: c.height })),
      glDraws: window.__glDraws,
      glWanted: window.__glWanted === true,
      fatalVisible: (() => { const f = document.getElementById('fatal'); if (!f) return false; const cs = getComputedStyle(f); return !f.hidden && cs.display !== 'none' && cs.visibility !== 'hidden' && Number(cs.opacity) !== 0; })(),
      gpu: (() => { try { const c = document.querySelector('canvas'); const gl = c && (c.getContext('webgl2') || c.getContext('webgl')); const ext = gl && gl.getExtension('WEBGL_debug_renderer_info'); return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : null; } catch { return null; } })(),
      scrollWidth: document.documentElement.scrollWidth,
      scrollHeight: document.documentElement.scrollHeight,
      innerWidth,
      innerHeight,
      externalRequests: performance.getEntriesByType('resource').map((r) => r.name).filter((n) => !n.startsWith('file:') && !n.startsWith('data:') && !n.startsWith('blob:'))
    }));
    report.views.push({ view: view.name, screenshot: path.relative(ROOT, shot), ...metrics });
    await page.close();
  }

  // 封面：桌面截图按主体边界裁切。
  const raw = path.join(outDir, 'desktop.png');
  const sd = Number(execFileSync('magick', [raw, '-colorspace', 'gray', '-format', '%[fx:standard_deviation]', 'info:']).toString());
  const box = Number.isFinite(sd) && sd >= 0.02 ? edgeBox(raw) : null;
  if (box) {
    cropTo(raw, box, 4 / 3, 520, 390, path.join(dir, 'preview', 'hero-thumb.webp'));
    cropTo(raw, box, 16 / 10, 1600, 1000, path.join(dir, 'preview', 'hero-stage.webp'));
    report.covers = { box, thumb: 'preview/hero-thumb.webp', stage: 'preview/hero-stage.webp' };
  } else {
    report.covers = { error: `blank or no edge box (sd=${sd})` };
  }

  fs.writeFileSync(path.join(outDir, 'report.json'), JSON.stringify(report, null, 1));
  const fatal = report.views.some((v) => v.fatalVisible);
  const problems = report.consoleErrors.length + report.pageErrors.length + report.failedRequests.length + report.badResponses.length + (fatal ? 1 : 0);
  const overflow = report.views.some((v) => v.scrollWidth > v.innerWidth || v.scrollHeight > v.innerHeight);
  // 只对用 WebGL 的页面判断首帧；WebGPU 页面不走 WebGL 绘制调用，改看画布尺寸与失败遮罩。
  const noFrame = report.views.some((v) => (v.glWanted ? v.glDraws === 0 : !(v.canvas || []).some((c) => c.width > 0 && c.height > 0)));
  const external = report.views.flatMap((v) => v.externalRequests);
  const coverOk = !report.covers.error;
  if (problems || overflow || noFrame || !coverOk) failed += 1;
  console.log(`${id} [${variant}]: 报错 ${problems}，溢出 ${overflow ? '有' : '无'}，首帧 ${noFrame ? '缺失' : '正常'}，外部请求 ${external.length}，封面 ${coverOk ? '已生成' : report.covers.error}`);
  for (const line of [...report.consoleErrors, ...report.pageErrors, ...report.failedRequests, ...report.badResponses]) console.log(`  ${line}`);
}

await browser.close();
process.exit(failed ? 1 : 0);
