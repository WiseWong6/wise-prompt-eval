import { chromium, launchBrowser } from './browser.mjs';
import fs from 'node:fs';


const url = 'file://' + process.cwd() + '/works/rainy-conbini/index.html';
const outDir = 'works/rainy-conbini/preview';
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
await page.waitForTimeout(4200);

const shots = [
  { name: 'hero', cam: [-27.7, 15.3, 34.2], target: [0.5, 2.05, -1.1] },
  { name: 'front', cam: [-2.0, 6.4, 22.0], target: [1.0, 2.1, -1.0] },
  { name: 'close', cam: [-6.2, 4.4, 12.0], target: [2.2, 1.7, 0.4] },
  { name: 'interior', cam: [-1.2, 3.4, 7.4], target: [2.6, 1.5, -4.2] },
  { name: 'corner', cam: [-15.0, 6.2, 11.0], target: [0.0, 1.9, -2.0] },
  { name: 'alley', cam: [14.5, 7.2, 10.0], target: [4.0, 1.8, -3.0] },
  { name: 'top', cam: [-7.0, 24.0, 16.0], target: [0.0, 0.0, -1.0] },
];

for (const s of shots) {
  await page.evaluate(
    ([cam, target]) => {
      const api = window.__rainy;
      if (!api) return;
      api.controls.autoRotate = false;
      api.camera.position.set(cam[0], cam[1], cam[2]);
      api.controls.target.set(target[0], target[1], target[2]);
      api.controls.update();
    },
    [s.cam, s.target]
  );
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${outDir}/shot-${s.name}.png` });
}

const info = await page.evaluate(() => {
  const c = document.querySelector('canvas');
  const gl = c?.getContext('webgl2');
  return { canvas: c ? [c.width, c.height] : null, webgl: !!gl, renderer: gl?.getParameter(gl.RENDERER) ?? null };
});
console.log(JSON.stringify({ info, logs: logs.slice(0, 40) }, null, 2));
await browser.close();
