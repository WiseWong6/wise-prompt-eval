/** 快速检视：开场、桌面与竖屏 */
import { chromium, launchBrowser } from './browser.mjs';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const pageUrl = 'file://' + path.join(root, '临时产物/build/last-carriage/index.html');
const outDir = path.join(root, 'shots/last-carriage');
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
await page.waitForTimeout(2500);
await page.screenshot({ path: path.join(outDir, 'dev-desktop.png') });
console.log('INFO', JSON.stringify(await page.evaluate(() => window.__lastCarriage?.getInfo())));
await page.setViewportSize({ width: 390, height: 844 });
await page.waitForTimeout(1500);
await page.screenshot({ path: path.join(outDir, 'dev-mobile.png') });
fs.writeFileSync(path.join(outDir, 'dev-console.log'), logs.join('\n') || '(none)');
console.log(logs.join('\n') || '(no console output)');
await browser.close();
