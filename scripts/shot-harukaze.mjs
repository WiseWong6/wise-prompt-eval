import { chromium, launchBrowser } from './browser.mjs';
import fs from 'node:fs';

const url = 'file://' + process.cwd() + '/works/harukaze-station/index.html';
const outDir = 'shots/harukaze';
fs.mkdirSync(outDir, { recursive: true });

const browser = await launchBrowser({
  headless: true,
  args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=metal', '--ignore-gpu-blocklist'],
});
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 1 });
const logs = [];
page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}\n${e.stack ?? ''}`));
await page.goto(url, { waitUntil: 'load' });
await page.waitForTimeout(3500);

await page.screenshot({ path: `${outDir}/01-initial.png` });

// Train stopped at platform, hero view
await page.evaluate(() => {
  const api = window.__harukaze;
  api.controls.autoRotate = false;
  api.setDir(1);
  api.setCycleTime(8);
  api.setCamera([9.5, 5.2, 14.5], [-5.5, 1.4, 1.6]);
  api.hideHud(true);
});
await page.waitForTimeout(800);
await page.screenshot({ path: `${outDir}/02-platform.png` });

// Crossing active: arms down, lamps blinking, train approaching
await page.evaluate(() => {
  const api = window.__harukaze;
  api.setDir(1);
  api.setCycleTime(12.6);
  api.setCamera([17.5, 4.5, 10.5], [11.7, 1.6, 0]);
});
await page.waitForTimeout(700);
await page.screenshot({ path: `${outDir}/03-crossing.png` });

// Straight-on view down the road: both barrier arms visible
await page.evaluate(() => {
  const api = window.__harukaze;
  api.setCamera([11.7, 5.5, 15.5], [11.7, 1.4, -2]);
});
await page.waitForTimeout(500);
await page.screenshot({ path: `${outDir}/03b-crossing-straight.png` });
const crossState = await page.evaluate(() => window.__harukaze.state());
console.log('crossing state:', JSON.stringify(crossState));

// Train mid-crossing
await page.evaluate(() => {
  window.__harukaze.setCycleTime(16.6);
});
await page.waitForTimeout(400);
await page.screenshot({ path: `${outDir}/04-crossing-train.png` });

// West tunnel portal + sign close
await page.evaluate(() => {
  const api = window.__harukaze;
  api.setCycleTime(9);
  api.setCamera([-24, 4.2, 8.5], [-16, 2.4, 0.5]);
});
await page.waitForTimeout(600);
await page.screenshot({ path: `${outDir}/05-west-portal.png` });

// Station building + name board close
await page.evaluate(() => {
  const api = window.__harukaze;
  api.setCamera([7.5, 3.6, 11.5], [0.5, 1.6, 4.5]);
});
await page.waitForTimeout(600);
await page.screenshot({ path: `${outDir}/06-station.png` });

// Night overview
await page.evaluate(() => {
  const api = window.__harukaze;
  api.setNight(true);
  api.setCycleTime(8);
  api.setCamera([24, 13.5, 26], [0, 0.9, 0]);
});
await page.waitForTimeout(2200);
await page.screenshot({ path: `${outDir}/07-night.png` });

// Night platform close
await page.evaluate(() => {
  window.__harukaze.setCamera([4.5, 3.2, 10.5], [-5.5, 1.6, 2.2]);
});
await page.waitForTimeout(700);
await page.screenshot({ path: `${outDir}/08-night-platform.png` });

// Night crossing glow
await page.evaluate(() => {
  const api = window.__harukaze;
  api.setCycleTime(13.2);
  api.setCamera([16.5, 3.8, 9.5], [11.7, 1.8, 0.5]);
});
await page.waitForTimeout(700);
await page.screenshot({ path: `${outDir}/09-night-crossing.png` });

// UI visible, day, overview + mobile portrait
await page.evaluate(() => {
  const api = window.__harukaze;
  api.setNight(false);
  api.hideHud(false);
  api.setCycleTime(8);
  api.setCamera([24, 13.5, 26], [0, 0.9, 0]);
});
await page.waitForTimeout(1800);
await page.screenshot({ path: `${outDir}/10-ui.png` });

await page.setViewportSize({ width: 390, height: 844 });
await page.waitForTimeout(900);
await page.screenshot({ path: `${outDir}/11-mobile.png` });

const info = await page.evaluate(() => {
  const api = window.__harukaze;
  const r = api.renderer;
  return {
    canvas: [r.domElement.width, r.domElement.height],
    drawCalls: r.info.render.calls,
    triangles: r.info.render.triangles,
    state: api.state(),
  };
});
console.log(JSON.stringify({ info, logs: logs.slice(0, 80) }, null, 2));
await browser.close();
