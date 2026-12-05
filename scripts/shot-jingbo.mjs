import { chromium, launchBrowser } from './browser.mjs';
import fs from 'node:fs';


const outDir = 'shots/jingbo';
fs.mkdirSync(outDir, { recursive: true });
const browser = await launchBrowser({
  headless: true,
  args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=metal', '--ignore-gpu-blocklist'],
});
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 1 });
const logs = [];
page.on('console', (m) => {
  if (m.type() === 'error' || m.type() === 'warning') logs.push(`[${m.type()}] ${m.text()}`);
});
page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}\n${e.stack ?? ''}`));
await page.goto('file://' + process.cwd() + '/works/resin-harbor/index.html', { waitUntil: 'load' });
await page.waitForTimeout(4200);

const views = [
  { name: 'hero', cam: [14.4, 12.8, 19.8], target: [0, 1.1, 0.4] },
  { name: 'left', cam: [-15.5, 12.2, 19.2], target: [0, 1.0, 0.3] },
  { name: 'front', cam: [1.6, 10.4, 25.2], target: [0, 1.0, 0.2] },
  { name: 'top', cam: [2.6, 28.5, 7.5], target: [0, 0.8, 0.3] },
  { name: 'low', cam: [12.6, 5.8, 21.0], target: [0, 1.8, 0.2] },
  { name: 'dock', cam: [9.8, 7.2, 14.5], target: [1.2, 0.4, 2.2] },
  { name: 'rear', cam: [-10.5, 14.2, -14.5], target: [0, 1.6, -1.5] },
];

for (const v of views) {
  await page.evaluate(
    ([cam, target]) => window.__jingbo.setView(cam[0], cam[1], cam[2], target[0], target[1], target[2]),
    [v.cam, v.target]
  );
  await page.waitForTimeout(550);
  await page.screenshot({ path: `${outDir}/${v.name}.png` });
}

const mobile = await browser.newPage({ viewport: { width: 430, height: 820 }, deviceScaleFactor: 1 });
mobile.on('pageerror', (e) => logs.push(`[mobile pageerror] ${e.message}`));
await mobile.goto('file://' + process.cwd() + '/works/resin-harbor/index.html', { waitUntil: 'load' });
await mobile.waitForTimeout(3800);
await mobile.screenshot({ path: `${outDir}/mobile.png` });

const info = await page.evaluate(() => {
  const c = document.querySelector('canvas');
  const gl = c?.getContext('webgl2');
  return {
    canvas: c ? [c.width, c.height] : null,
    webgl: !!gl,
    renderer: gl?.getParameter(gl.RENDERER) ?? null,
    drawCalls: window.__jingbo?.renderer.info.render.calls,
    triangles: window.__jingbo?.renderer.info.render.triangles,
  };
});
console.log(JSON.stringify({ info, logs: logs.slice(0, 30) }, null, 2));
await browser.close();
