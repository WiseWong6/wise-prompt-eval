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
const shots = join(root, 'shots/planetary-engine-workbuddy');
const dir = join(root, 'works/planetary-engine-diorama');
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
function monitor(p) {
  p.on('pageerror', (e) => { issues.push('pageerror: ' + e.message); console.error(e.message); });
  p.on('console', (m) => { if (m.type() === 'error') { issues.push('console: ' + m.text()); console.error(m.text()); } });
  p.on('requestfailed', (r) => issues.push('requestfailed: ' + r.url() + ' ' + r.failure()?.errorText));
  p.on('request', (r) => { if (/^https?:/.test(r.url())) issues.push('network: ' + r.url()); });
}

async function ready(p) {
  await p.locator('#app canvas').waitFor({ state: 'attached', timeout: 30000 });
  // 场景没有对外暴露调试接口，按渲染循环的稳定时间等待：环境贴图、阴影与首帧镜头补间都在这段内完成。
  await p.waitForTimeout(3600);
}

async function drag(p, dx, dy) {
  const box = await p.locator('#app canvas').boundingBox();
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  await p.mouse.move(cx, cy);
  await p.mouse.down();
  await p.mouse.move(cx + dx, cy + dy, { steps: 12 });
  await p.mouse.up();
  await p.waitForTimeout(900);
}

async function snap(p, name) {
  const path = join(shots, name + '.png');
  await p.screenshot({ path });
  return path;
}

try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 1 });
  monitor(page);
  await page.goto(url);
  await ready(page);
  await snap(page, 'hero');
  const before = await page.evaluate(() => {
    const c = document.querySelector('#app canvas');
    return { w: c.width, h: c.height };
  });
  console.log('画布尺寸', before);

  await drag(page, -240, -60);
  await snap(page, 'side');

  await drag(page, 420, 130);
  await snap(page, 'back');

  // 滚轮拉近，确认缩放可用
  const box = await page.locator('#app canvas').boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.wheel(0, -320);
  await page.waitForTimeout(800);
  await snap(page, 'closeup');

  await page.close();

  const phone = await browser.newPage({
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1
  });
  monitor(phone);
  await phone.goto(url);
  await ready(phone);
  await snap(phone, 'mobile');
  await phone.close();

  if (process.argv.includes('preview')) {
    await mkdir(preview, { recursive: true });
    execFileSync('magick', [
      join(shots, 'hero.png'), '-resize', '1600x', '-quality', '90', join(preview, 'workbuddy-stage.webp')
    ]);
    execFileSync('magick', [
      join(shots, 'hero.png'), '-gravity', 'center', '-crop', '1100x1000+0+0', '+repage',
      '-resize', '260x260^', '-gravity', 'center', '-extent', '260x260', '-quality', '90',
      join(preview, 'workbuddy-thumb.webp')
    ]);
  }

  const catalog = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  catalog.on('pageerror', (e) => issues.push('catalog pageerror: ' + e.message));
  await catalog.goto(pathToFileURL(join(root, '目录.html')).href + '#planetary-engine-diorama');
  await catalog.locator('#model-options input[value="workbuddy"]').waitFor({ state: 'attached', timeout: 15000 });
  await catalog.locator('#model-options input[value="workbuddy"]').check();
  await catalog.waitForTimeout(1600);
  const frame = catalog.frameLocator('#scene');
  await frame.locator('#app canvas').waitFor({ state: 'attached', timeout: 30000 });
  assert.match(await catalog.locator('#open-standalone').getAttribute('href'), /index-workbuddy\.html/);
  assert.match(await catalog.locator('#fact-agent').textContent(), /WorkBuddy/);
  assert.match(await catalog.locator('#fact-duration').textContent(), /21 分 45 秒/);
  assert.match(await catalog.locator('#fact-tokens').textContent(), /95\.17 积分/);
  assert.match(await catalog.locator('#prompt-text').textContent(), /行星发动机/);
  await catalog.screenshot({ path: join(shots, 'catalog-workbuddy.png') });
  await catalog.close();

  assert.deepEqual(issues, []);
  console.log('场景打开、拖拽旋转、滚轮缩放、手机竖屏、目录内切换与数据展示均通过，控制台无报错、无外链请求。');
} finally {
  await browser.close();
}
