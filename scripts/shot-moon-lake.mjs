import { chromium, launchBrowser } from './browser.mjs';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const pageUrl = 'file://' + path.join(root, '月球湖泊.html');
const rawDir = path.join(root, 'shots/moon-lake');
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
await page.waitForTimeout(4200);
await page.screenshot({ path: path.join(rawDir, 'hero.png') });

// Low view to inspect water/strata alignment
await page.evaluate(() => window.__moon.setCamera([11.5, 7.0, 16.5], [0, 2.4, 0.2]));
await page.waitForTimeout(700);
await page.screenshot({ path: path.join(rawDir, 'low.png') });

// right wall / fossil
await page.evaluate(() => window.__moon.setCamera([18.8, 6.2, 8.2], [1.2, 2.4, 2.0]));
await page.waitForTimeout(700);
await page.screenshot({ path: path.join(rawDir, 'fossil.png') });

// top / layout
await page.evaluate(() => window.__moon.setCamera([5.5, 20.0, 15.0], [0, 2.2, -0.2]));
await page.waitForTimeout(700);
await page.screenshot({ path: path.join(rawDir, 'top.png') });

// ripples: actual click on water
await page.evaluate(() => window.__moon.resetCamera());
await page.waitForTimeout(600);
const state = await page.evaluate(() => window.__moon.getState());
console.log('state', state);
await page.evaluate(() => {
  window.__moon.addRippleAt(1.2, 2.1, 0.9);
});
await page.waitForTimeout(900);
await page.screenshot({ path: path.join(rawDir, 'ripple.png') });

// mobile
await page.setViewportSize({ width: 390, height: 844 });
await page.waitForTimeout(900);
await page.screenshot({ path: path.join(rawDir, 'mobile.png') });

fs.writeFileSync(path.join(rawDir, 'console.log'), logs.join('\n') || '(no console output)');
console.log(logs.join('\n') || '(no console output)');
console.log('done', rawDir);
await browser.close();
