// node scripts/shot-railroad-world-voxel.mjs [astra] [preview]
// 使用 Chrome 和 Playwright 截取实景。传入 preview 时用 ImageMagick 生成目录预览。
import { execFileSync } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const { chromium } = await import('playwright').catch((error) => {
  if (error.code !== 'ERR_MODULE_NOT_FOUND') throw error;
  const localPlaywright = join(homedir(), '.npm-global/lib/node_modules/playwright/index.mjs');
  return import(pathToFileURL(localPlaywright).href);
});

const id = 'railroad-world-voxel';
const astra = process.argv.slice(2).includes('astra');
const sceneFile = astra ? 'index-astra.html' : 'index.html';
const imageName = astra ? 'astra' : 'hero';
const root = dirname(dirname(fileURLToPath(import.meta.url)));
const workDir = join(root, 'works', id);
const shotsDir = join(root, 'shots', id);
const stage = join(shotsDir, imageName + '.png');
await mkdir(shotsDir, { recursive: true });

const browser = await chromium.launch({ channel: 'chrome', headless: true });
const errors = new Set();
try {
  const page = await browser.newPage({
    viewport: { width: 1600, height: 1000 },
    deviceScaleFactor: 1,
  });
  page.on('pageerror', (error) => errors.add(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.add(message.text());
  });
  page.on('requestfailed', (request) => {
    errors.add(`${request.url()} — ${request.failure()?.errorText}`);
  });
  page.on('response', (response) => {
    if (response.status() >= 400) errors.add(`${response.status()} ${response.url()}`);
  });

  await page.goto(pathToFileURL(join(workDir, sceneFile)).href, {
    waitUntil: 'load',
    timeout: 45_000,
  });
  if (astra) {
    await page.waitForSelector('#loading[hidden]', { state: 'attached', timeout: 30_000 });
    await page.addStyleTag({ content: 'header, footer { display: none; }' });
    await page.waitForFunction(() => {
      const canvas = document.querySelector('#stage');
      return canvas.width === window.innerWidth && canvas.height === window.innerHeight;
    });
  } else {
    await page.waitForFunction(() => {
      const loading = document.querySelector('#loading.done');
      return loading && getComputedStyle(loading).opacity === '0';
    }, null, { timeout: 30_000 });
    await page.addStyleTag({ content: 'header, footer { visibility: hidden; }' });
  }
  await page.screenshot({ path: stage });
} catch (error) {
  if (errors.size) throw new Error([...errors].join('\n'), { cause: error });
  throw error;
} finally {
  await browser.close();
}
if (errors.size) throw new Error([...errors].join('\n'));

console.log('实景截图', stage);
if (process.argv.includes('preview')) {
  const previewDir = join(workDir, 'preview');
  await mkdir(previewDir, { recursive: true });
  execFileSync('magick', [stage, '-quality', '86', join(previewDir, imageName + '-stage.webp')]);
  execFileSync('magick', [
    stage, '-resize', '260x260^', '-gravity', 'center', '-extent', '260x260',
    '-quality', '86', join(previewDir, imageName + '-thumb.webp'),
  ]);
  console.log('目录预览', previewDir);
}
