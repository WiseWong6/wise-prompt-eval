import { chromium, launchBrowser } from './browser.mjs';

const browser = await launchBrowser({
  headless: true,
  args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=metal', '--ignore-gpu-blocklist'],
});
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 1 });
const logs = [];
page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
await page.goto('http://127.0.0.1:5173/', { waitUntil: 'networkidle' });
await page.waitForTimeout(5000);
const info = await page.evaluate(() => {
  const c = document.querySelector('canvas');
  const gl = c?.getContext('webgl2');
  return {
    canvas: c ? [c.width, c.height] : null,
    webgl: !!gl,
    renderer: gl?.getParameter(gl.RENDERER) ?? null,
    vendor: gl?.getParameter(gl.VENDOR) ?? null,
  };
});
console.log(JSON.stringify({ info, logs }, null, 2));
await page.screenshot({ path: 'shots/baseline.png' });
await browser.close();
