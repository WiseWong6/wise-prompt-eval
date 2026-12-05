// node scripts/shot-mist-harbor-clocktower.mjs [preview]
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const { chromium } = await import('playwright').catch((error) => {
  if (error.code !== 'ERR_MODULE_NOT_FOUND') throw error;
  const installed = join(homedir(), '.npm-global/lib/node_modules/playwright/index.mjs');
  return import(pathToFileURL(installed).href);
});

const root = fileURLToPath(new URL('../', import.meta.url));
const work = join(root, 'works/mist-harbor-clocktower');
const shots = join(root, 'shots/mist-harbor-clocktower');
const preview = join(work, 'preview');
const scene = pathToFileURL(join(work, 'index.html')).href;
const cdn = 'https://unpkg.com/three@0.170.0/';
const errors = new Set();
const requestedModules = new Set();

function monitor(page) {
  page.on('pageerror', (error) => errors.add(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.add(message.text());
  });
  page.on('requestfailed', (request) => {
    errors.add(`${request.failure()?.errorText} ${request.url()}`);
  });
  page.on('request', (request) => {
    const url = request.url();
    if (url.startsWith(cdn)) requestedModules.add(url);
    else if (url !== scene && !url.startsWith('data:')) errors.add(`额外资源请求 ${url}`);
  });
  page.on('response', (response) => {
    if (response.status() >= 400) errors.add(`${response.status()} ${response.url()}`);
  });
}

async function openScene(browser, viewport, mobile = false) {
  const page = await browser.newPage({ viewport, deviceScaleFactor: 1, isMobile: mobile });
  monitor(page);
  await page.goto(scene, { waitUntil: 'domcontentloaded' });
  const canvas = page.locator('#stage > canvas');
  await canvas.waitFor({ state: 'visible' });
  assert.deepEqual(await canvas.boundingBox(), {
    x: 0, y: 0, width: viewport.width, height: viewport.height,
  });
  assert.equal(await page.locator('#status').isVisible(), false);
  return page;
}

function imageSize(path) {
  return execFileSync('magick', ['identify', '-format', '%wx%h', path], { encoding: 'utf8' });
}

async function createPreviews(full) {
  await mkdir(preview, { recursive: true });
  const stage = join(preview, 'hero-stage.webp');
  const thumb = join(preview, 'hero-thumb.webp');
  execFileSync('magick', [full, '-quality', '88', stage]);
  execFileSync('magick', [
    full, '-gravity', 'center', '-crop', '1000x1000+0+0', '+repage',
    '-resize', '260x260', '-quality', '88', thumb,
  ]);
  assert.equal(imageSize(stage), '1600x1000');
  assert.equal(imageSize(thumb), '260x260');
}

await mkdir(shots, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true });
try {
  const page = await openScene(browser, { width: 1600, height: 1000 });
  const full = join(shots, 'overview.png');
  const first = await page.screenshot({ path: full });
  await page.waitForTimeout(2600);
  const later = await page.screenshot({ path: join(shots, 'orbit.png') });
  assert.notEqual(Buffer.compare(first, later), 0, '首屏与稍后的画面应持续变化');
  await page.close();

  const phone = await openScene(browser, { width: 390, height: 844 }, true);
  const mobile = join(shots, 'mobile.png');
  await phone.screenshot({ path: mobile });
  await phone.close();

  assert.deepEqual([...errors], [], '控制台错误或资源加载错误');
  assert.ok(requestedModules.has(`${cdn}build/three.module.js`), '指定的 Three.js 模块应实际加载');
  assert.equal(imageSize(full), '1600x1000');
  assert.equal(imageSize(mobile), '390x844');
  if (process.argv.includes('preview')) await createPreviews(full);
  console.log(`桌面和窄屏 file:// 实景验收通过，截图位于 ${shots}`);
} finally {
  if (errors.size) console.error([...errors].join('\n'));
  await browser.close();
}
