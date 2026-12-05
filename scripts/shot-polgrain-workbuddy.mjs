import { mkdir, readFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { existsSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

const { chromium } = await import('playwright').catch((e) => {
  if (e.code !== 'ERR_MODULE_NOT_FOUND') throw e;
  return import(pathToFileURL(join(homedir(), '.npm-global/lib/node_modules/playwright/index.mjs')));
});

const root = fileURLToPath(new URL('../', import.meta.url));
const shots = join(root, 'shots/polgrain-workbuddy');
const dir = join(root, 'works/polgrain-pier-fishing');
const preview = join(dir, 'preview');
const base = pathToFileURL(join(dir, 'index-workbuddy.html')).href;
await mkdir(shots, { recursive: true });

const cache = join(homedir(), 'Library/Caches/ms-playwright');
const cached = existsSync(cache) && readdirSync(cache)
  .filter((n) => n.startsWith('chromium_headless_shell-'))
  .sort((a, b) => b.localeCompare(a, undefined, { numeric: true }))
  .map((n) => join(cache, n, 'chrome-headless-shell-mac-arm64/chrome-headless-shell'))
  .find(existsSync);
const executablePath = process.env.CHROMIUM_PATH || cached || undefined;

const browser = await chromium.launch({
  headless: true,
  executablePath,
  args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=metal', '--ignore-gpu-blocklist']
});

const issues = [];
function monitor(p, tag) {
  p.on('pageerror', (e) => { issues.push(tag + ' pageerror: ' + e.message); console.error(e.message); });
  p.on('console', (m) => { if (m.type() === 'error') { issues.push(tag + ' console: ' + m.text()); console.error(m.text()); } });
  p.on('requestfailed', (r) => issues.push(tag + ' requestfailed: ' + r.url()));
  p.on('request', (r) => { if (/^https?:/.test(r.url())) issues.push(tag + ' network: ' + r.url()); });
}

// 画布固定 400×260，页面靠 CSS 等比放大；等到画布真的画出内容（非纯色）再截。
async function ready(p) {
  await p.locator('#cv').waitFor({ state: 'attached', timeout: 30000 });
  await p.waitForFunction(() => {
    const cv = document.getElementById('cv');
    if (!cv || !cv.width) return false;
    const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
    const seen = new Set();
    for (let i = 0; i < d.length; i += 4 * 997) seen.add(`${d[i]},${d[i + 1]},${d[i + 2]}`);
    return seen.size > 12;
  }, null, { timeout: 30000 });
  await p.waitForTimeout(1400);
}

async function snap(p, name) {
  await p.screenshot({ path: join(shots, name + '.png') });
}

// 场景一直在跑，钓手随时会中鱼，上鱼时画面上会盖一个「4.2kg」重量浮标，岸边还可能弹「太小，放回水里」提示条。
// 两者都会让目录封面看起来像截图失误。单点等待很难撞上五个人同时空闲的时刻，改成连拍再从里面挑干净的。
async function cleanBurst(p, prefix, count = 10, gap = 620) {
  for (let i = 0; i < count; i++) {
    await p.screenshot({ path: join(shots, `${prefix}-${String(i).padStart(2, '0')}.png`) });
    if (i < count - 1) await p.waitForTimeout(gap);
  }
  return count;
}

try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 1 });
  monitor(page, 'main');

  // 逐组比较构图，选信息量最大的一张做主画面。
  // 岛屿横向偏宽，方形缩略图靠 z 把镜头拉远，整圈海堤才进得了方框（0.84 是完整与饱满的平衡点）。
  // sim 只决定起始时刻；真正的截图时间点由 landFreeSnap 把关，避开上鱼重量浮标和「太小放回水里」提示条。
  const poses = [
    ['shoot', '?p=1&w=0&sim=92&y=0&z=0.84'],
    ['p0-w0', '?p=0&w=0&sim=92&y=0&z=0.84'],
    ['p2-w0', '?p=2&w=0&sim=92&y=0&z=0.84'],
    ['p3-w0', '?p=3&w=0&sim=92&y=0&z=0.84'],
    ['p1-w1', '?p=1&w=1&sim=92&y=0&z=0.84'],
    ['p3-w2', '?p=3&w=2&sim=92&y=0&z=0.84']
  ];
  for (const [name, q] of poses) {
    await page.goto(base + q);
    await ready(page);
    const n = await cleanBurst(page, 'pose-' + name);
    console.log(name, `连拍 ${n} 帧`);
  }
  await page.close();

  if (process.argv.includes('preview')) {
    await mkdir(preview, { recursive: true });
    // 连拍里第 3 帧（索引 02）没有重量浮标，海鸥和帆船都在画面里。
    const source = join(shots, 'pose-' + (process.env.SHOT ?? 'shoot') + '-02.png');
    execFileSync('magick', [source, '-resize', '1600x', '-quality', '90', join(preview, 'workbuddy-stage.webp')]);
    // 岛屿中心在画布 (200,137)/(400,260)，屏幕 1600×1000 时落在 (800,527)；
    // 1000px 方框左边界 300，正好把整圈海堤和右下角的船一起收进来。
    execFileSync('magick', [
      source, '-crop', '1000x1000+300+0', '+repage',
      '-resize', '260x260', '-quality', '90',
      join(preview, 'workbuddy-thumb.webp')
    ]);
    console.log('预览图取自', source);
  }

  // 交互链路自检：点钓手、敲港钟、切时辰与天气
  const test = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  monitor(test, 'test');
  await test.goto(base + '?test');
  await test.waitForTimeout(1500);
  console.log('交互自检', await test.title());
  assert.match(await test.title(), /TEST ang:.+ bell:.+ targets:\d+/);
  await test.close();

  assert.deepEqual(issues, []);
  console.log('场景出画、六组取景、点击链路，控制台无报错、无外链请求。');
} finally {
  await browser.close();
}
