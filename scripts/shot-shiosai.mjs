/**
 * shiosai° · acceptance screenshots (headless Chromium, file://)
 */
import { chromium, launchBrowser } from './browser.mjs';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const pageUrl = 'file://' + path.join(root, 'works/shiosai-shrine/index.html');
const outDir = path.join(root, 'shots/shiosai');
fs.mkdirSync(outDir, { recursive: true });
const LOCAL_CACHE = '/tmp/three160-local';

const browser = await launchBrowser({
  headless: true,
  args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=metal', '--ignore-gpu-blocklist']
});

const logs = [];
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 1 });
page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}\n${e.stack || ''}`));

await page.route('https://cdn.jsdelivr.net/npm/three@0.160.0/**', (route) => {
  const u = new URL(route.request().url());
  const rel = u.pathname.replace('/npm/three@0.160.0', '');
  const f = path.join(LOCAL_CACHE, rel);
  if (fs.existsSync(f)) return route.fulfill({ path: f, contentType: 'text/javascript' });
  return route.continue();
});

await page.goto(pageUrl, { waitUntil: 'load' });
await page.waitForFunction(() => document.body.classList.contains('ready'), null, { timeout: 60000 }).catch(() => {});
await page.waitForTimeout(5000);

const info = await page.evaluate(() => ({
  ready: document.body.classList.contains('ready'),
  counts: window.__shiosai?.counts,
  state: window.__shiosai ? {
    waterY: window.__shiosai.state.waterY,
    season: window.__shiosai.state.seasonTarget,
    clock: window.__shiosai.state.clock,
    fps: window.__shiosai.state.fps,
  } : null,
}));
console.log('INFO', JSON.stringify(info));

await page.evaluate(() => { window.__shiosai.finishIntro(); window.__shiosai.controls.autoRotate = false; });
await page.waitForTimeout(800);
await page.screenshot({ path: path.join(outDir, 'hero.png') });

await page.evaluate(() => window.__shiosai.setCamera([6.2, 2.6, 9.0], [0, 0.9, 0.2]));
await page.waitForTimeout(700);
await page.screenshot({ path: path.join(outDir, 'low.png') });

await page.evaluate(() => window.__shiosai.setCamera([0.4, 2.4, 7.6], [0, 0.9, 0.6]));
await page.waitForTimeout(700);
await page.screenshot({ path: path.join(outDir, 'front.png') });

await page.evaluate(() => window.__shiosai.setCamera([0.2, 10.6, 6.6], [0, 0.6, -0.6]));
await page.waitForTimeout(700);
await page.screenshot({ path: path.join(outDir, 'top.png') });

await page.evaluate(() => { window.__shiosai.setCamera([9.55, 7.15, 13.55], [0, 0.82, 0.12]); window.__shiosai.setSeason(2); });
await page.waitForTimeout(2400);
await page.screenshot({ path: path.join(outDir, 'autumn.png') });

await page.evaluate(() => window.__shiosai.setSeason(3));
await page.waitForTimeout(2400);
await page.screenshot({ path: path.join(outDir, 'winter.png') });

await page.evaluate(() => { window.__shiosai.setSeason(0); window.__shiosai.setClock(18.55); });
await page.waitForTimeout(2400);
await page.screenshot({ path: path.join(outDir, 'dusk.png') });

await page.evaluate(() => { window.__shiosai.setClock(16.3); window.__shiosai.setTide(false); });
await page.waitForTimeout(3000);
await page.screenshot({ path: path.join(outDir, 'lowtide.png') });

await page.evaluate(() => { window.__shiosai.setTide(true); window.__shiosai.panel(true); });
await page.waitForTimeout(1400);
await page.screenshot({ path: path.join(outDir, 'panel.png') });
await page.evaluate(() => window.__shiosai.panel(false));

await page.setViewportSize({ width: 390, height: 844 });
await page.waitForTimeout(1200);
await page.screenshot({ path: path.join(outDir, 'mobile.png') });
await page.evaluate(() => window.__shiosai.panel(true));
await page.waitForTimeout(700);
await page.screenshot({ path: path.join(outDir, 'mobile-panel.png') });

await page.emulateMedia({ colorScheme: 'dark' });
await page.evaluate(() => window.__shiosai.panel(false));
await page.setViewportSize({ width: 1600, height: 1000 });
await page.waitForTimeout(900);
await page.screenshot({ path: path.join(outDir, 'dark.png') });

fs.writeFileSync(path.join(outDir, 'console.log'), logs.join('\n') || '(no console output)');
console.log(logs.slice(0, 80).join('\n') || '(no console output)');
console.log('done', outDir);
await browser.close();
