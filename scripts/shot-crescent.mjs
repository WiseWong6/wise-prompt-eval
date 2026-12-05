/**
 * 热带海湾（crescent-lagoon）· 预览图与回归截图
 * 1600×1000 主视角、俯视特写、设置面板、暗色主题、390×844 移动端。
 * 依赖 Playwright 的无头 Chromium（无需服务器，直接 file:// 加载）。
 */
import { chromium, launchBrowser } from './browser.mjs';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const pageUrl = 'file://' + path.join(root, 'works/crescent-lagoon/index.html');
const rawDir = path.join(root, 'shots/crescent');
fs.mkdirSync(rawDir, { recursive: true });

const browser = await launchBrowser({
  headless: true,
  args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=metal', '--ignore-gpu-blocklist']
});

const logs = [];
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 1 });
page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));

// jsdelivr 波动时从本地缓存供给 three r160（URL 不变，页面无需改动）
const LOCAL_CACHE = '/tmp/three160-local';
await page.route('https://cdn.jsdelivr.net/npm/three@0.160.0/**', (route) => {
  const u = new URL(route.request().url());
  const rel = u.pathname.replace('/npm/three@0.160.0', '');
  const f = path.join(LOCAL_CACHE, rel);
  if (fs.existsSync(f)) return route.fulfill({ path: f, contentType: 'text/javascript' });
  return route.continue();
});
await page.goto(pageUrl, { waitUntil: 'load' });
await page.waitForTimeout(7000); // 等地形生成 + 注水开场结束

// 主视角
await page.evaluate(() => {
  const api = window.__bay;
  api.controls.autoRotate = false;
  api.hideHud(false);
  api.setCamera([3.2, 7.4, 12.6], [0, 1.45, 0]);
});
await page.waitForTimeout(900);
await page.screenshot({ path: path.join(rawDir, 'hero.png') });

// 俯视：湾内沙滩与潮汐泡沫
await page.evaluate(() => {
  const api = window.__bay;
  api.setCamera([0.4, 10.8, 5.2], [0, 1.2, -0.4]);
});
await page.waitForTimeout(800);
await page.screenshot({ path: path.join(rawDir, 'top.png') });

// 低角度：透明水块侧壁与水下剖面
await page.evaluate(() => {
  const api = window.__bay;
  api.setCamera([8.4, 2.6, 9.4], [0, 1.35, 0]);
});
await page.waitForTimeout(800);
await page.screenshot({ path: path.join(rawDir, 'low.png') });

// 涟漪 + 面板
await page.evaluate(() => {
  const api = window.__bay;
  api.splash(-1.6, 1.4, 0.7);
  api.splash(0.8, 2.0, 0.5);
  api.panel(true);
});
await page.waitForTimeout(1400);
await page.screenshot({ path: path.join(rawDir, 'panel-ripples.png') });
await page.evaluate(() => window.__bay.panel(false));

// 暗色主题
await page.emulateMedia({ colorScheme: 'dark' });
await page.waitForTimeout(500);
await page.screenshot({ path: path.join(rawDir, 'dark.png') });
await page.emulateMedia({ colorScheme: 'light' });

// 新岛屿（回归：重建路径无报错）
await page.evaluate(() => window.__bay.regen(48213));
await page.waitForTimeout(3500);
await page.evaluate(() => {
  const api = window.__bay;
  api.setCamera([3.2, 7.4, 12.6], [0, 1.45, 0]);
});
await page.waitForTimeout(600);
await page.screenshot({ path: path.join(rawDir, 'regen.png') });

// 移动端 390×844
await page.setViewportSize({ width: 390, height: 844 });
await page.waitForTimeout(900);
await page.screenshot({ path: path.join(rawDir, 'mobile.png') });

fs.writeFileSync(path.join(rawDir, 'console.log'), logs.join('\n') || '(no console output)');
console.log(logs.join('\n') || '(no console output)');

// 预览图：hero 1600×1000 + 260×260 缩略图（ImageMagick 编码 webp）
const previewDir = path.join(root, 'works/crescent-lagoon/preview');
fs.mkdirSync(previewDir, { recursive: true });
try {
  execFileSync('magick', [path.join(rawDir, 'hero.png'), '-quality', '82', path.join(previewDir, 'hero-stage.webp')]);
  execFileSync('magick', [path.join(rawDir, 'hero.png'), '-resize', '260x260^', '-gravity', 'center', '-extent', '260x260', '-quality', '82', path.join(previewDir, 'hero-thumb.webp')]);
  console.log('preview →', previewDir);
} catch (e) {
  console.log('magick 不可用，跳过 preview webp');
}

console.log('done →', rawDir);
await browser.close();
