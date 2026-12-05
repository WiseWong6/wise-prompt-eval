/**
 * 深圳雨后体素夜市 · 30秒巡航巡检与预览图生成
 * 生成 1600×1000 加载海报（hero-stage.webp）与 260×260 缩略图（hero-thumb.webp），
 * 并输出完整 30 秒电影运镜各时间点的校验截图至 shots/shenzhen/。
 */
import { chromium, launchBrowser } from './browser.mjs';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const pageUrl = 'http://127.0.0.1:8765/works/shenzhen-voxel-night-market/index.html';
const outDir = path.join(root, 'works/shenzhen-voxel-night-market/preview');
const rawDir = path.join(root, 'shots/shenzhen');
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

await page.goto(pageUrl, { waitUntil: 'networkidle' });
await page.waitForTimeout(1800);

// Inspect key beats across the full 30-second loop
const beats = [
  { name: '00-hero', t: 0.0 },
  { name: '05-archway', t: 5.0 },
  { name: '07-under-arch', t: 7.5 },
  { name: '10-wok-street', t: 10.0 },
  { name: '12-alley-neon', t: 12.5 },
  { name: '15-bbq-plaza', t: 15.0 },
  { name: '20-towers-sky', t: 20.0 },
  { name: '24-dollhouse', t: 24.0 }
];

for (const b of beats) {
  await page.evaluate((sec) => {
    window.__diorama.setCinematicTime(sec);
  }, b.t);
  await page.waitForTimeout(260);
  await page.screenshot({ path: path.join(rawDir, `${b.name}.png`) });
}

// Test 'C' key toggle -> orbit -> 'C' back to cinematic
const modeInit = await page.evaluate(() => window.__diorama.getMode());
await page.keyboard.press('c');
await page.waitForTimeout(200);
const modeAfterC1 = await page.evaluate(() => window.__diorama.getMode());
const hintVisible1 = await page.evaluate(() => document.getElementById('orbit-hint').classList.contains('visible'));
await page.keyboard.press('c');
await page.waitForTimeout(200);
const modeAfterC2 = await page.evaluate(() => window.__diorama.getMode());
const hintVisible2 = await page.evaluate(() => document.getElementById('orbit-hint').classList.contains('visible'));

// Capture square 1:1 close-up thumb composition (iconic wet market street + lanterns + neon!)
await page.setViewportSize({ width: 900, height: 900 });
await page.evaluate(() => {
  window.__diorama.setCinematicTime(6.2);
});
await page.waitForTimeout(300);
await page.screenshot({ path: path.join(rawDir, 'preview-thumb.png') });

await browser.close();

console.log('Modes:', { modeInit, modeAfterC1, hintVisible1, modeAfterC2, hintVisible2 });
if (logs.length) console.log('Logs:\n' + logs.join('\n'));
else console.log('Zero console/page errors!');

const convert = (src, dest, size, grade = []) => {
  const args = [src, ...grade];
  if (size) args.push('-resize', `${size[0]}x${size[1]}^`, '-gravity', 'center', '-extent', `${size[0]}x${size[1]}`);
  args.push('-strip', '-quality', '85', '-define', 'webp:method=6', dest);
  execFileSync('magick', args, { stdio: 'inherit' });
};

convert(path.join(rawDir, '00-hero.png'), path.join(outDir, 'hero-stage.webp'), [1600, 1000]);
convert(path.join(rawDir, 'preview-thumb.png'), path.join(outDir, 'hero-thumb.webp'), [260, 260], ['-modulate', '106,108,100']);
console.log('Previews written to', outDir);
