/**
 * 北大西洋风暴 · 验收截图（headless Chromium, file://，无网络依赖）
 */
import { chromium, launchBrowser } from './browser.mjs';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const pageUrl = 'file://' + path.join(root, 'works/north-atlantic-storm/index.html');
const outDir = path.join(root, 'shots/storm');
fs.mkdirSync(outDir, { recursive: true });

const browser = await launchBrowser({
  headless: true,
  args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=metal', '--ignore-gpu-blocklist'],
});

const logs = [];
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 1 });
page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}\n${e.stack || ''}`));

await page.goto(pageUrl, { waitUntil: 'load' });
await page.waitForFunction(() => document.body.classList.contains('loaded'), null, { timeout: 60000 });
await page.waitForTimeout(3500);
await page.screenshot({ path: path.join(outDir, '01-start.png') });

// 启动（Enter）
await page.keyboard.press('Enter');
await page.waitForTimeout(5000);
const info1 = await page.evaluate(() => window.__storm.state);
console.log('STATE after start', JSON.stringify(info1));
await page.screenshot({ path: path.join(outDir, '02-auto-low.png') });

// 追拍
await page.evaluate(() => window.__storm.setShot(1));
await page.waitForTimeout(4500);
await page.screenshot({ path: path.join(outDir, '03-chase.png') });

// 灯塔广角
await page.evaluate(() => window.__storm.setShot(2));
await page.waitForTimeout(4500);
await page.screenshot({ path: path.join(outDir, '04-wide-lighthouse.png') });

// 驾驶台翼桥
await page.evaluate(() => window.__storm.setShot(3));
await page.waitForTimeout(4000);
await page.screenshot({ path: path.join(outDir, '05-bridge.png') });

// 满风暴 + 闪电
await page.evaluate(() => { window.__storm.setStorm(1); window.__storm.setShot(0); });
await page.waitForTimeout(5000);
await page.evaluate(() => window.__storm.strike());
await page.waitForTimeout(140);
await page.screenshot({ path: path.join(outDir, '06-lightning.png') });
await page.waitForTimeout(2500);
await page.screenshot({ path: path.join(outDir, '07-storm-full.png') });

// 船体细节近景
const shipPos = await page.evaluate(() => {
  const s = window.__storm.state.ship;
  return [s.x, s.z];
});
await page.evaluate(([x, z]) => window.__storm.setCamera([x + 34, 14, z + 30], [x, 4, z]), shipPos);
await page.waitForTimeout(2500);
await page.screenshot({ path: path.join(outDir, '08-ship-detail.png') });

// 灯塔近景
await page.evaluate(() => window.__storm.setCamera([58, 22, 66], [0, 24, 0]));
await page.waitForTimeout(2500);
await page.screenshot({ path: path.join(outDir, '09-lighthouse-detail.png') });

// 低风暴对照
await page.evaluate(() => { window.__storm.setStorm(0.25); window.__storm.setShot(1); });
await page.waitForTimeout(6000);
await page.screenshot({ path: path.join(outDir, '10-calm.png') });

const info2 = await page.evaluate(() => window.__storm.state);
console.log('STATE final', JSON.stringify(info2));

// 移动端
await page.setViewportSize({ width: 390, height: 844 });
await page.evaluate(() => { window.__storm.setStorm(0.78); window.__storm.setShot(2); });
await page.waitForTimeout(3500);
await page.screenshot({ path: path.join(outDir, '11-mobile.png') });

fs.writeFileSync(path.join(outDir, 'console.log'), logs.join('\n') || '(no console output)');
console.log(logs.slice(0, 60).join('\n') || '(no console output)');
console.log('done', outDir);
await browser.close();