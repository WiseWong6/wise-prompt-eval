/**
 * 拾光夜市 · 预览图
 * 1600×1000 全景（loader 的 hero-stage）、260×260 缩略图，以及一张带游戏外框的场景图。
 * 依赖 Playwright 的无头 Chromium 与 ImageMagick（magick）做 webp 编码。
 */
import { chromium, devices, launchBrowser } from './browser.mjs';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const pageUrl = 'file://' + path.join(root, 'works/night-market/index.html');
const outDir = path.join(root, 'works/night-market/preview');
const rawDir = path.join(root, 'shots/market');
fs.mkdirSync(outDir, { recursive: true });
fs.mkdirSync(rawDir, { recursive: true });

const browser = await launchBrowser({
  headless: true,
  args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=metal', '--ignore-gpu-blocklist']
});

const logs = [];
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 1 });
page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
await page.goto(pageUrl, { waitUntil: 'load' });
await page.waitForTimeout(4600);

// 场景海报：3/4 低一点的视角，把整块底座和街道一起收进画面
await page.evaluate(() => {
  const api = window.__market;
  api.controls.autoRotate = false;
  api.hideHud(true);
  api.setCamera([14, 15, 27], [0, 1.3, 0.5]);
});
await page.waitForTimeout(800);
await page.screenshot({ path: path.join(rawDir, 'preview-hero.png') });

// 1:1 缩略图构图：灯串、餐车、人物和第一段街
await page.evaluate(() => {
  const api = window.__market;
  api.hideHud(true);
  api.setCamera([7, 7, 13], [0.3, 1.25, 5.5]);
});
await page.waitForTimeout(700);
await page.screenshot({ path: path.join(rawDir, 'preview-thumb.png') });

// 带游戏外框的场景：玩家、摊位菜单和暖光街道
await page.evaluate(() => {
  const api = window.__market;
  api.hideHud(false);
  document.getElementById('start-hint').style.display = 'none';
  api.setPlayer(2.4, 7.3);
  api.openStall('tangchaolizi');
  api.setCamera([7.6, 5.8, 15], [1.7, 1.0, 5.8]);
});
await page.waitForTimeout(900);
await page.screenshot({ path: path.join(rawDir, 'preview-gameplay.png') });

await browser.close();

if (logs.length) console.log(logs.slice(0, 30).join('\n'));

const convert = (src, dest, size, grade = []) => {
  const args = [src, ...grade];
  if (size) args.push('-resize', `${size[0]}x${size[1]}^`, '-gravity', 'center', '-extent', `${size[0]}x${size[1]}`);
  args.push('-strip', '-quality', '84', '-define', 'webp:method=6', dest);
  execFileSync('magick', args, { stdio: 'inherit' });
};

convert(path.join(rawDir, 'preview-hero.png'), path.join(outDir, 'hero-stage.webp'), [1600, 1000]);
// 缩略图很小，略提一点亮度与饱和度，让灯串和招牌在列表里更醒目
convert(path.join(rawDir, 'preview-thumb.png'), path.join(outDir, 'hero-thumb.webp'), [260, 260], ['-modulate', '107,108,100']);
convert(path.join(rawDir, 'preview-gameplay.png'), path.join(outDir, 'gameplay.webp'), [1600, 1000]);
console.log('preview written to', outDir);
