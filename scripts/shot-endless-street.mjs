/**
 * 无尽微缩街景 · Endless Pixel Street (WebGPU)
 * Playwright 视觉回归巡检与预览图生成：
 * - Desktop 1600×1000: 默认黄昏阵雨、Forge 参数面板展开、低角贴水水花特写、追尾胎痕视角、深夜霓虹、雨后初晴、掌中星球
 * - Mobile 390×844: 移动端视口 + Forge 底部抽屉
 * - 输出 1600×1000 加载海报（hero-stage.webp）与 260×260 缩略图（hero-thumb.webp）
 */
import { chromium, launchBrowser } from './browser.mjs';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const pageUrl = 'file://' + path.join(root, 'works/endless-miniature-street/index.html');
const outDir = path.join(root, 'works/endless-miniature-street/preview');
const rawDir = path.join(root, 'shots/endless-street');
fs.mkdirSync(outDir, { recursive: true });
fs.mkdirSync(rawDir, { recursive: true });

const browser = await launchBrowser({
  headless: true,
  args: [
    '--enable-unsafe-webgpu',
    '--enable-unsafe-swiftshader',
    '--use-gl=angle',
    '--use-angle=metal',
    '--ignore-gpu-blocklist'
  ]
});

async function setupRoute(page) {
  await page.route('https://cdn.jsdelivr.net/npm/three@0.172.0/**', (route) => {
    const u = new URL(route.request().url());
    const rel = u.pathname.replace('/npm/three@0.172.0/', '');
    const localFile = path.join(root, 'node_modules/three', rel);
    if (fs.existsSync(localFile)) {
      return route.fulfill({ path: localFile, contentType: 'text/javascript' });
    }
    return route.continue();
  });
}

const logs = [];
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 1 });
page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
await setupRoute(page);

await page.goto(pageUrl, { waitUntil: 'load' });
await page.waitForFunction(() => Boolean(window.__forge), { timeout: 15000 });
await page.waitForTimeout(1200);

const stats0 = await page.evaluate(() => window.__forge.getStats());
console.log('Init stats:', stats0);

// 1. Hero shot: Dusk Drizzle with lively puddle ripples & splash burst!
await page.evaluate(() => {
  window.__forge.step(1.2);
  window.__forge.triggerHeroSplash();
  window.__forge.step(0.14);
});
await page.waitForTimeout(260);
await page.screenshot({ path: path.join(rawDir, '01-hero-dusk.png') });

// 2. Forge studio panel expanded
await page.evaluate(() => {
  window.__forge.setPanelOpen(true);
});
await page.waitForTimeout(380);
await page.screenshot({ path: path.join(rawDir, '02-forge-panel.png') });

// 3. Low Puddle close-up (highlighting mirror reflection, ripples, splashes & fading tire tracks!)
await page.evaluate(() => {
  window.__forge.setPanelOpen(false);
  window.__forge.setParam('cameraPreset', 'lowPuddle');
  window.__forge.triggerHeroSplash();
  window.__forge.step(0.18);
});
await page.waitForTimeout(420);
await page.screenshot({ path: path.join(rawDir, '03-low-puddle.png') });

// 4. Chase camera (highlighting fading tire tracks & curved horizon road ahead!)
await page.evaluate(() => {
  window.__forge.setParam('cameraPreset', 'chase');
  window.__forge.step(0.6);
  window.__forge.triggerHeroSplash();
  window.__forge.step(0.12);
});
await page.waitForTimeout(420);
await page.screenshot({ path: path.join(rawDir, '04-chase-tracks.png') });

// 5. Midnight Neon preset
await page.evaluate(() => {
  window.__forge.applyPreset('midnight');
  window.__forge.step(0.8);
  window.__forge.triggerHeroSplash();
  window.__forge.step(0.12);
});
await page.waitForTimeout(420);
await page.screenshot({ path: path.join(rawDir, '05-midnight-neon.png') });

// 6. Golden Sunshower preset
await page.evaluate(() => {
  window.__forge.applyPreset('sunshower');
  window.__forge.step(0.8);
  window.__forge.triggerHeroSplash();
  window.__forge.step(0.12);
});
await page.waitForTimeout(420);
await page.screenshot({ path: path.join(rawDir, '06-sunshower.png') });

// 7. Tiny Planet extreme curve preset
await page.evaluate(() => {
  window.__forge.applyPreset('planet');
  window.__forge.step(0.8);
  window.__forge.triggerHeroSplash();
  window.__forge.step(0.12);
});
await page.waitForTimeout(420);
await page.screenshot({ path: path.join(rawDir, '07-tiny-planet.png') });

// 8. Square 1:1 thumbnail composition
await page.setViewportSize({ width: 900, height: 900 });
await page.evaluate(() => {
  window.__forge.applyPreset('dusk');
  window.__forge.step(0.5);
  window.__forge.triggerHeroSplash();
  window.__forge.step(0.12);
});
await page.waitForTimeout(400);
await page.screenshot({ path: path.join(rawDir, '08-thumb-src.png') });

// 9. Mobile phone 390×844 viewport + Forge drawer test!
const mobilePage = await browser.newPage({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  hasTouch: true,
  isMobile: true
});
mobilePage.on('console', (m) => logs.push(`[mobile:${m.type()}] ${m.text()}`));
mobilePage.on('pageerror', (e) => logs.push(`[mobile:pageerror] ${e.message}`));
await setupRoute(mobilePage);
await mobilePage.goto(pageUrl, { waitUntil: 'load' });
await mobilePage.waitForFunction(() => Boolean(window.__forge), { timeout: 15000 });
await mobilePage.waitForTimeout(900);
await mobilePage.evaluate(() => {
  window.__forge.step(0.6);
  window.__forge.triggerHeroSplash();
  window.__forge.step(0.12);
});
await mobilePage.waitForTimeout(300);
await mobilePage.screenshot({ path: path.join(rawDir, '09-mobile-hero.png') });
await mobilePage.evaluate(() => window.__forge.setPanelOpen(true));
await mobilePage.waitForTimeout(380);
await mobilePage.screenshot({ path: path.join(rawDir, '10-mobile-forge.png') });

await browser.close();

if (logs.length) {
  console.log('Logs:\n' + logs.join('\n'));
} else {
  console.log('Zero console/page errors!');
}

const convert = (src, dest, size, grade = []) => {
  const args = [src, ...grade];
  if (size) args.push('-resize', `${size[0]}x${size[1]}^`, '-gravity', 'center', '-extent', `${size[0]}x${size[1]}`);
  args.push('-strip', '-quality', '88', '-define', 'webp:method=6', dest);
  execFileSync('magick', args, { stdio: 'inherit' });
};

convert(path.join(rawDir, '01-hero-dusk.png'), path.join(outDir, 'hero-stage.webp'), [1600, 1000]);
convert(path.join(rawDir, '08-thumb-src.png'), path.join(outDir, 'hero-thumb.webp'), [260, 260]);
console.log('Previews written to', outDir);
