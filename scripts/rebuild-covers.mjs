/**
 * 重建目录封面：把每个作品变体的场景页打开，隐藏页面 UI 后只截场景，
 * 再按主体位置裁成 4:3 缩略图（520×390）和 16:10 加载图（1600×1000）。
 *
 * 用法：
 *   node scripts/rebuild-covers.mjs                # 全部变体，输出到 临时产物/covers
 *   node scripts/rebuild-covers.mjs --apply        # 写回 works/<id>/preview
 *   node scripts/rebuild-covers.mjs --only=id1,id2 # 只处理指定作品
 *   node scripts/rebuild-covers.mjs --report       # 只输出清单，不截图
 *
 * 取景规则：隐藏固定/悬浮 UI 与文字浮层，保留画布、图片、视频与 iframe；
 * 用局部对比度找主体边界，按 4:3 / 16:10 居中留边裁切。个别场景可在
 * scripts/cover-framing.json 里按「作品id::变体id」指定归一化裁切框覆盖。
 *
 * 首帧：WebGL 页面等到真正画出第一帧后才开始算 WAIT_MS 的开场等待；
 * 截图时仍一帧未画的记为失败（不留缓存），交给海报与 FALLBACK_RAW 兜底。
 */
import { chromium, launchBrowser } from './browser.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const ROOT = path.resolve(import.meta.dirname, '..');
const CATALOG = `file://${path.join(ROOT, '目录.html')}`;
const RAW_DIR = path.join(ROOT, '临时产物/cover-raw');
const OUT_DIR = path.join(ROOT, '临时产物/covers-out');
const FRAMING_FILE = path.join(ROOT, 'scripts/cover-framing.json');
const args = process.argv.slice(2);
const apply = args.includes('--apply');
const reportOnly = args.includes('--report');
const onlyArg = args.find((a) => a.startsWith('--only='));
const only = onlyArg ? new Set(onlyArg.slice('--only='.length).split(',').filter(Boolean)) : null;
const concurrency = Number((args.find((a) => a.startsWith('--jobs=')) || '--jobs=3').split('=')[1]) || 3;

// 个别页面在无头浏览器里首帧不稳定（只剩天空或纯色）。这些变体改用同场景
// 另一版已成功截到的画面，或退回作品自带的加载图。
const HIDE_SELECTORS = {
  'mangrove-lights__default': ['svg text']
};
const MARGINS = {
  'mangrove-lights__default': 1.34
};
const WAIT_MS = {
  'haunted-victorian-mansion__default': 16000,
  'lowpoly-camping-island__default': 16000,
  'mangrove-lights__default': 16000,
  'orbit-65-keyboard__codex-sol-high': 12000,
  'orbit-65-keyboard__cursor-grok-4-7': 12000
};
const FALLBACK_RAW = {
  'harukaze-station__codex-sol': 'harukaze-station__zcode',
  'fuji-lake__codex-sol': 'fuji-lake__deepseek',
  'endless-miniature-street__codex-sol': 'endless-miniature-street__gemini',
  'the-last-carriage__codex-sol': 'the-last-carriage__deepseek-v4-1-flash',
  'mushroom-firefly-tram__codex-sol-high': 'mushroom-firefly-tram__cursor-grok-4-7',
  'taishan-cloud-sunrise__codex-sol-high': 'taishan-cloud-sunrise__cursor-grok-4-7',
  'planetary-engine-diorama__workbuddy': 'planetary-engine-diorama__codex-sol-high',
  'orbit-65-keyboard__codex-sol-high': 'orbit-65-keyboard__cursor-grok-4-7',
  'small-planet-roam__default': 'POSTER',
  'zodiac-gongbi-scroll__default': 'POSTER'
};
const framing = fs.existsSync(FRAMING_FILE) ? JSON.parse(fs.readFileSync(FRAMING_FILE, 'utf8')) : {};
fs.mkdirSync(RAW_DIR, { recursive: true });
fs.mkdirSync(OUT_DIR, { recursive: true });

const abs = (u) => (u.startsWith('file:') ? u : `file://${path.join(ROOT, u)}`);
const local = (u) => u.replace(/^file:\/\//, '').split('?')[0];

function identify(file) {
  const [w, h] = execFileSync('magick', ['identify', '-format', '%w %h', file]).toString().trim().split(/\s+/).map(Number);
  return { w, h };
}

function grayscale(file, w = 320, h = 200) {
  return execFileSync('magick', [file, '-resize', `${w}x${h}!`, '-colorspace', 'gray', '-depth', '8', 'gray:-']);
}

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
    for (let y = 0; y < H; y += 1) for (let x = 0; x < W; x += 1) {
      if (!mask[y][x]) continue;
      for (let dy = -1; dy <= 1; dy += 1) for (let dx = -1; dx <= 1; dx += 1) {
        const yy = y + dy, xx = x + dx;
        if (yy >= 0 && yy < H && xx >= 0 && xx < W) next[yy][xx] = 1;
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

function isBlank(file) {
  try {
    const sd = Number(execFileSync('magick', [file, '-colorspace', 'gray', '-format', '%[fx:standard_deviation]', 'info:']).toString());
    return !Number.isFinite(sd) || sd < 0.02;
  } catch { return true; }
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

const MANIFEST_FILE = path.join(ROOT, '临时产物/covers-manifest.json');
async function collectVariants(browser) {
  if (fs.existsSync(MANIFEST_FILE) && !args.includes('--refresh')) {
    return JSON.parse(fs.readFileSync(MANIFEST_FILE, 'utf8'));
  }
  const page = await browser.newPage({ viewport: { width: 1400, height: 950 } });
  await page.goto(CATALOG, { waitUntil: 'load' });
  await page.waitForTimeout(2000);
  const ids = await page.evaluate(() => [...document.querySelectorAll('#collection-list .card')].map((c) => c.dataset.id));
  const works = [];
  for (const id of ids) {
    await page.goto(`${CATALOG}#${id}`, { waitUntil: 'load' }).catch(() => {});
    await page.waitForTimeout(200);
    await page.evaluate((wid) => document.querySelector(`.card[data-id="${wid}"]`)?.click(), id);
    await page.waitForTimeout(120);
    const rows = await page.evaluate(() => [...document.querySelectorAll('#model-table-body tr')].map((tr) => ({
      variant: tr.querySelector('input')?.value || '',
      model: tr.querySelector('.col-model')?.textContent?.replace(/\s+/g, ' ').trim() || '',
    })));
    const variants = rows.length ? rows : [{ variant: '', model: '' }];
    const entries = [];
    for (const v of variants) {
      const hash = v.variant ? `${id}:${v.variant}` : id;
      await page.goto(`${CATALOG}#${hash}`, { waitUntil: 'load' }).catch(() => {});
      await page.waitForTimeout(350);
      const info = await page.evaluate(() => {
        const iframe = document.querySelector('.pane-scene');
        const poster = document.querySelector('.pane-poster');
        const card = document.querySelector('.card[aria-pressed="true"]');
        const img = card?.querySelector('.card-thumb img');
        return {
          title: document.getElementById('work-title')?.textContent.trim() || '',
          scene: iframe?.getAttribute('src') || '',
          poster: poster?.getAttribute('src') || '',
          thumb: img?.getAttribute('src') || '',
        };
      });
      entries.push({ id, variant: v.variant, model: v.model, ...info });
    }
    works.push({ id, title: entries[0]?.title || id, variants: entries });
  }
  await page.close();
  fs.writeFileSync(MANIFEST_FILE, JSON.stringify(works, null, 1));
  return works;
}

// 场景出首帧的信号：统计 WebGL 绘制调用。页面先铺好天空、远山等背景层而 3D 场景
// 还没出首帧时，画面并不空，按固定时间等待发现不了，截到的就只有背景。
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
const FIRST_FRAME_TIMEOUT = 30000;
// 用到 WebGL 的页面等到首帧；不用 WebGL、或等不到的页面照旧往下走。
const waitFirstFrame = (page) => page.waitForFunction(() => !window.__glWanted || window.__glDraws > 0, { timeout: FIRST_FRAME_TIMEOUT, polling: 500 }).catch(() => {});
const hasFirstFrame = (page) => page.evaluate(() => !window.__glWanted || window.__glDraws > 0);

async function capture(browser, entry) {
  const key = `${entry.id}__${entry.variant || 'default'}`;
  const dest = path.join(RAW_DIR, `${key}.png`);
  if (fs.existsSync(dest) && fs.statSync(dest).size > 20000) return { key, cached: true };
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 2 });
  try {
    await page.addInitScript(installDrawProbe);
    await page.goto(abs(entry.scene), { waitUntil: 'load', timeout: 45000 });
    await waitFirstFrame(page);
    await page.waitForTimeout(WAIT_MS[entry.id + '__' + (entry.variant || 'default')] || 6200);
    const clip = await page.evaluate(({ key, extraHide }) => {
      const vw = innerWidth, vh = innerHeight;
      const media = [...document.querySelectorAll('canvas,svg,img,video,iframe')].map((el) => {
        const r = el.getBoundingClientRect();
        return { el, r, area: Math.max(0, r.width) * Math.max(0, r.height) };
      }).filter((m) => m.area > vw * vh * 0.12 && !m.el.closest('#toast'));
      if (!media.length) return null;
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (const m of media) { x0 = Math.min(x0, m.r.x); y0 = Math.min(y0, m.r.y); x1 = Math.max(x1, m.r.right); y1 = Math.max(y1, m.r.bottom); }
      x0 = Math.max(0, x0); y0 = Math.max(0, y0); x1 = Math.min(vw, x1); y1 = Math.min(vh, y1);
      const protect = new Set();
      for (const m of media) {
        for (let n = m.el; n; n = n.parentElement) protect.add(n);
        for (const d of m.el.querySelectorAll('*')) protect.add(d);
      }
      const chromeTag = new Set(['HEADER', 'FOOTER', 'ASIDE', 'NAV', 'BUTTON', 'INPUT', 'SELECT', 'TEXTAREA', 'LABEL', 'SUMMARY', 'DETAILS', 'DIALOG']);
      for (const el of document.querySelectorAll('body *')) {
        if (el === document.body || el === document.documentElement || protect.has(el)) continue;
        const cs = getComputedStyle(el);
        if (cs.display === 'none' || cs.visibility === 'hidden') continue;
        const r = el.getBoundingClientRect();
        const hasText = (el.textContent || '').trim().length > 0 || ['BUTTON','INPUT','SELECT','TEXTAREA','LABEL'].includes(el.tagName);
        const covers = r.width * r.height >= vw * vh * 0.55;
        const hasPaint = cs.backgroundImage !== 'none' || (cs.backgroundColor && cs.backgroundColor !== 'rgba(0, 0, 0, 0)');
        // 保留铺满画面的背景层（画布常是透明的，需要它垫底），其余板式文字与控件全部隐藏。
        if (!hasText && covers && hasPaint && !chromeTag.has(el.tagName)) continue;
        el.style.setProperty('visibility', 'hidden', 'important');
      }
      for (const sel of extraHide) for (const el of document.querySelectorAll(sel)) el.style.setProperty('visibility', 'hidden', 'important');
      return { x: x0, y: y0, width: Math.max(1, x1 - x0), height: Math.max(1, y1 - y0) };
    }, { key: `${entry.id}__${entry.variant || 'default'}`, extraHide: HIDE_SELECTORS[`${entry.id}__${entry.variant || 'default'}`] || [] });
    if (!clip) return { key, error: 'no media' };
    await page.waitForTimeout(900);
    await page.screenshot({ path: dest, clip });
    if (!(await hasFirstFrame(page))) { fs.rmSync(dest, { force: true }); return { key, error: 'no webgl frame' }; }
    const sd = Number(execFileSync('magick', [dest, '-colorspace', 'gray', '-format', '%[fx:standard_deviation]', 'info:']).toString());
    if (!Number.isFinite(sd) || sd < 0.02) return { key, error: `blank sd=${sd}`, file: dest };
    return { key, clip };
  } catch (error) {
    return { key, error: String(error).slice(0, 200) };
  } finally {
    await page.close();
  }
}

const browser = await launchBrowser({ headless: true, args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=metal', '--ignore-gpu-blocklist'] });
const works = (await collectVariants(browser)).map((w) => ({ ...w, variants: w.variants.map((v) => ({ ...v, id: v.id || w.id })).filter((v) => !only || only.has(w.id)) })).filter((w) => w.variants.length);
console.log(`变体 ${works.reduce((n, w) => n + w.variants.length, 0)} 个，作品 ${works.length} 件`);
if (!reportOnly && !args.includes('--crop-only')) {
  const queue = works.flatMap((w) => w.variants);
  let cursor = 0;
  const results = [];
  await Promise.all(Array.from({ length: Math.min(concurrency, queue.length) }, async () => {
    while (cursor < queue.length) {
      const entry = queue[cursor++];
      const result = await capture(browser, entry);
      results.push(result);
      process.stdout.write(result.error ? `x(${result.key}) ` : '.');
    }
  }));
  console.log(`\n截图完成：${results.filter((r) => !r.error).length} 张，失败 ${results.filter((r) => r.error).length} 张`);
  const failed = results.filter((r) => r.error);
  if (failed.length) console.log(failed.map((r) => `${r.key}: ${r.error}`).join('\n'));
}
{
  // 裁切输出
  for (const work of works) {
    for (const entry of work.variants) {
      const key = `${entry.id}__${entry.variant || 'default'}`;
      const raw = path.join(RAW_DIR, `${key}.png`);
      const poster = local(entry.poster);
      const posterAbs = poster ? (path.isAbsolute(poster) ? poster : path.join(ROOT, poster)) : '';
      let src = raw;
      const forced = FALLBACK_RAW[key];
      if (forced === 'POSTER') src = posterAbs;
      else if (forced) src = path.join(RAW_DIR, `${forced}.png`);
      if (!src || !fs.existsSync(src) || isBlank(src)) {
        const fallback = forced && forced !== 'POSTER' && path.join(RAW_DIR, `${forced}.png`);
        if (fallback && fs.existsSync(fallback) && !isBlank(fallback)) src = fallback;
        else if (!posterAbs || !fs.existsSync(posterAbs)) { console.log(`跳过取景 ${key}（无截图且无海报）`); continue; }
        else src = posterAbs;
      }
      const box = framing[key] || edgeBox(src);
      if (!box) { console.log(`跳过取景 ${key}`); continue; }
      const margin = MARGINS[key] || (framing[key] ? 1 : 1.16);
      const thumb = path.join(OUT_DIR, `${key}-thumb.webp`);
      const stage = path.join(OUT_DIR, `${key}-stage.webp`);
      cropTo(src, box, 4 / 3, 520, 390, thumb, margin);
      cropTo(src, box, 16 / 10, 1600, 1000, stage, margin);
    }
  }
  console.log('裁切完成');
}
await browser.close();
if (apply) {
  // 写回由 scripts/apply-covers.mjs 负责（需要处理 thumb==poster 的变体）。
  console.log('使用 node scripts/apply-covers.mjs 写回作品预览图。');
}
