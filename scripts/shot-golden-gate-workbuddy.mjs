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
const shots = join(root, 'shots/golden-gate-workbuddy');
const dir = join(root, 'works/golden-gate-voxel');
const preview = join(dir, 'preview');
const scene = join(dir, 'index-workbuddy.html');
const url = pathToFileURL(scene).href;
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
  p.on('requestfailed', (r) => issues.push(tag + ' requestfailed: ' + r.url() + ' ' + r.failure()?.errorText));
  p.on('request', (r) => { if (/^https?:/.test(r.url())) issues.push(tag + ' network: ' + r.url()); });
}

async function ready(p) {
  await p.locator('body.ready').waitFor({ state: 'attached', timeout: 40000 });
  // 场景用 requestAnimationFrame 推进，等几帧让水面噪声、车流和光晕都进入稳定状态。
  await p.waitForTimeout(2600);
}

// 用场景暴露的 window.__G 直接摆机位，比模拟拖拽更可控。
// 每组都要把时刻/雾/车流写全，否则会沿用上一组的值（滑杆 UI 也因此不同步）。
async function pose(p, { hour = 17.55, fog = 0.34, traffic = 0.42, theta = 0.30, phi = 1.445, dist = 505, target = [0, 66, 0] } = {}) {
  await p.evaluate(({ hour, fog, traffic, theta, phi, dist, target }) => {
    const G = window.__G;
    const s = G.state;
    s.hour = hour;
    s.fog = fog;
    s.traffic = traffic;
    s.autoRotate = false;
    const o = G.orbit;
    o.theta = o.tTheta = theta;
    o.phi = o.tPhi = phi;
    o.dist = o.tDist = dist;
    o.target.set(target[0], target[1], target[2]);
  }, { hour, fog, traffic, theta, phi, dist, target });
  // 等阻尼把相机收敛到位
  await p.waitForTimeout(1800);
}

async function snap(p, name) {
  await p.screenshot({ path: join(shots, name + '.png') });
}

try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 1 });
  monitor(page, 'main');
  await page.goto(url);
  await ready(page);

  const defaultView = await page.evaluate(() => {
    const G = window.__G;
    return {
      orbit: { theta: G.orbit.theta, phi: G.orbit.phi, dist: G.orbit.dist },
      state: { ...G.state },
      render: G.renderer.info.render
    };
  });
  console.log('默认机位', JSON.stringify(defaultView));

  const poses = [
    ['default', {}],
    ['noon', { hour: 12.6, fog: 0.22 }],
    ['dusk', { hour: 18.25, fog: 0.34 }],
    ['night', { hour: 21.4, fog: 0.28 }],
    ['high', { hour: 17.1, fog: 0.30, theta: 0.62, phi: 1.16, dist: 470 }],
    ['foggy', { hour: 17.55, fog: 0.72, traffic: 0.42 }],
    ['low', { hour: 19.2, fog: 0.26, theta: -0.42, phi: 1.52, dist: 430 }]
  ];
  for (const [name, opts] of poses) {
    await pose(page, opts);
    await snap(page, name);
  }
  await page.close();

  if (process.argv.includes('preview')) {
    await mkdir(preview, { recursive: true });
    const source = join(shots, (process.env.SHOT ?? 'dusk') + '.png');
    execFileSync('magick', [source, '-resize', '1600x', '-quality', '90', join(preview, 'workbuddy-stage.webp')]);
    execFileSync('magick', [
      source, '-gravity', 'center', '-crop', '1000x1000+0+0', '+repage',
      '-resize', '260x260^', '-gravity', 'center', '-extent', '260x260', '-quality', '90',
      join(preview, 'workbuddy-thumb.webp')
    ]);
    console.log('预览图取自', source);
  }

  // 交互自检：拖拽环绕、滚轮缩放、时刻滑杆
  const test = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  monitor(test, 'test');
  await test.goto(url);
  await ready(test);
  const before = await test.evaluate(() => window.__G.orbit.theta);
  await test.mouse.move(800, 500);
  await test.mouse.down();
  await test.mouse.move(1040, 520, { steps: 10 });
  await test.mouse.up();
  await test.waitForTimeout(700);
  const after = await test.evaluate(() => window.__G.orbit.theta);
  assert.ok(Math.abs(after - before) > 0.05, `左键拖动应改变方位角: ${before} -> ${after}`);

  const d0 = await test.evaluate(() => window.__G.orbit.dist);
  await test.mouse.wheel(0, -420);
  await test.waitForTimeout(900);
  const d1 = await test.evaluate(() => window.__G.orbit.dist);
  assert.ok(d1 < d0 - 5, `滚轮应拉近: ${d0} -> ${d1}`);

  await test.locator('.seg button[data-h="21.40"]').click();
  await test.waitForTimeout(900);
  const hour = await test.evaluate(() => window.__G.state.hour);
  assert.ok(Math.abs(hour - 21.4) < 0.05, `时刻按钮应切到 21.4: ${hour}`);
  console.log('交互自检通过', { theta: [before, after], dist: [d0, d1], hour });
  await test.close();

  assert.deepEqual(issues, []);
  console.log('六组取景、拖拽环绕、滚轮缩放、时刻切换，控制台无报错、无外链请求。');
} finally {
  await browser.close();
}
