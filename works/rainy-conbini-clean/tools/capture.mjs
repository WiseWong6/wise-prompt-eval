import { createRequire } from 'node:module';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);
let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  const { execSync } = await import('node:child_process');
  const globalRoot = execSync('npm root -g', { encoding: 'utf8' }).trim();
  ({ chromium } = require(`${globalRoot}/playwright`));
}

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..');
const preview = resolve(root, 'preview');
await mkdir(preview, { recursive: true });

const fileUrl = pathToFileURL(resolve(root, 'index.html')).href;
const launchOptions = { headless: true };
if (process.platform === 'darwin') {
  launchOptions.args = [
    '--disable-dev-shm-usage',
    '--disable-background-timer-throttling',
    '--disable-renderer-backgrounding',
    '--disable-backgrounding-occluded-windows',
  ];
}
let browser;
try {
  browser = await chromium.launch({ ...launchOptions, channel: 'chrome' });
} catch {
  browser = await chromium.launch(launchOptions);
}

const context = await browser.newContext({
  viewport: { width: 1600, height: 1000 },
  deviceScaleFactor: 1,
  colorScheme: 'dark',
});
const page = await context.newPage();
const consoleMessages = [];
const pageErrors = [];
const requests = [];
page.on('console', (msg) => {
  if (msg.type() === 'error' || msg.type() === 'warning') {
    consoleMessages.push({ type: msg.type(), text: msg.text() });
  }
});
page.on('pageerror', (err) => pageErrors.push(String(err)));
page.on('request', (req) => requests.push(req.url()));

await page.goto(fileUrl, { waitUntil: 'load' });
await page.waitForFunction(() => window.__RAINY_CLEAN__?.stats, null, { timeout: 30000 });
await page.waitForTimeout(1800);

async function capture(view, file, time) {
  await page.evaluate(([v, t]) => {
    window.__RAINY_CLEAN__.applyView(v);
    window.__RAINY_CLEAN__.setTime(t);
  }, [view, time]);
  await page.waitForTimeout(1000);
  await page.screenshot({ path: resolve(preview, file), fullPage: false });
  return page.evaluate(() => ({
    camera: window.__RAINY_CLEAN__.camera.position.toArray(),
    target: window.__RAINY_CLEAN__.controls.target.toArray(),
    fov: window.__RAINY_CLEAN__.camera.fov,
    bounds: window.__RAINY_CLEAN__.screenBounds(),
    stats: window.__RAINY_CLEAN__.stats,
    fps: window.__RAINY_CLEAN__.fps,
  }));
}

const defaultInfo = await capture('default', '01-default.png', 5.0);
const cornerInfo = await capture('corner', '02-corner.png', 5.0);
const interiorInfo = await capture('interior', '03-interior.png', 5.0);
const topInfo = await capture('top', '04-top.png', 4.6);

// 360-degree orbit check at the default zoom level.
const orbit = await page.evaluate(() => {
  const api = window.__RAINY_CLEAN__;
  api.applyView('default');
  const camera = api.camera;
  const target = api.controls.target.clone();
  const offset = camera.position.clone().sub(target);
  const radius = offset.length();
  const polar = Math.acos(offset.y / radius);
  const az0 = Math.atan2(offset.x, offset.z);
  const rows = [];
  for (let d = 0; d < 360; d += 30) {
    const az = az0 + (d * Math.PI) / 180;
    camera.position.set(
      target.x + radius * Math.sin(polar) * Math.sin(az),
      target.y + radius * Math.cos(polar),
      target.z + radius * Math.sin(polar) * Math.cos(az)
    );
    camera.lookAt(target);
    camera.updateMatrixWorld();
    const b = api.screenBounds();
    rows.push({
      delta: d,
      inside: b.inside,
      minX: +b.minX.toFixed(3),
      maxX: +b.maxX.toFixed(3),
      minY: +b.minY.toFixed(3),
      maxY: +b.maxY.toFixed(3),
    });
  }
  api.applyView('default');
  return { radius: +radius.toFixed(2), polar: +polar.toFixed(3), rows };
});

// Responsive framing checks.
const responsive = [];
for (const [w, h] of [[1600, 1000], [1280, 800], [800, 1000]]) {
  await page.setViewportSize({ width: w, height: h });
  await page.evaluate(() => window.__RAINY_CLEAN__.applyView('default'));
  await page.waitForTimeout(300);
  responsive.push(await page.evaluate(([width, height]) => {
    const api = window.__RAINY_CLEAN__;
    return {
      viewport: [width, height],
      fov: +api.camera.fov.toFixed(2),
      dpr: api.renderer.getPixelRatio(),
      bounds: api.screenBounds(),
    };
  }, [w, h]));
}
await page.setViewportSize({ width: 1600, height: 1000 });
await page.evaluate(() => window.__RAINY_CLEAN__.applyView('default'));
await page.waitForTimeout(400);

// Real pointer drag, then hold still and check that the camera does not auto-rotate.
const beforeDrag = await page.evaluate(() => window.__RAINY_CLEAN__.camera.position.toArray());
await page.mouse.move(800, 520);
await page.mouse.down();
await page.mouse.move(1120, 520, { steps: 20 });
await page.mouse.up();
await page.waitForTimeout(700);
const afterDrag = await page.evaluate(() => window.__RAINY_CLEAN__.camera.position.toArray());
await page.waitForTimeout(3000);
const afterSettle = await page.evaluate(() => window.__RAINY_CLEAN__.camera.position.toArray());
const settleDelta = Math.hypot(...afterDrag.map((v, i) => v - afterSettle[i]));
const noAutoRotate = await page.evaluate(() => window.__RAINY_CLEAN__.controls.autoRotate === false);

// Extreme tilt / zoom: the camera must stay above the plinth and controls must not flip.
const limits = await page.evaluate(async () => {
  const api = window.__RAINY_CLEAN__;
  api.applyView('default');
  api.controls.target.set(0, -1.6, 0.2);
  api.camera.position.set(0.25, -0.5, 5.25);
  api.controls.update();
  await new Promise((r) => setTimeout(r, 500));
  const y = api.camera.position.y;
  return {
    cameraY: +y.toFixed(3),
    cameraAbovePlinth: y >= 1.0,
    minPolar: api.controls.minPolarAngle,
    maxPolar: api.controls.maxPolarAngle,
    minDistance: api.controls.minDistance,
    maxDistance: api.controls.maxDistance,
    target: api.controls.target.toArray(),
  };
});

const ui = await page.evaluate(() => ({
  bodyText: document.body.innerText.trim(),
  bodyChildren: Array.from(document.body.children).map((el) => el.tagName),
  canvasCount: document.querySelectorAll('canvas').length,
}));

const appConsole = consoleMessages.filter(
  (m) => !m.text.includes('GL Driver Message') && !m.text.includes('GPU stall due to ReadPixels')
);
const driverConsole = consoleMessages.filter((m) => m.text.includes('GL Driver Message'));
const externalRequests = requests.filter(
  (u) => !u.startsWith('file:') && !u.startsWith('data:') && !u.startsWith('blob:')
);

const result = {
  fileUrl,
  viewport: '1600x1000',
  defaultInfo,
  cornerInfo,
  interiorInfo,
  topInfo,
  orbit,
  responsive,
  drag: {
    beforeDrag,
    afterDrag,
    afterSettle,
    moved: beforeDrag.join() !== afterDrag.join(),
    stableAfterDrag: settleDelta < 0.05,
    settleDelta,
    noAutoRotate,
  },
  limits,
  ui,
  appConsole,
  driverConsoleCount: driverConsole.length,
  pageErrors,
  externalRequests,
  requestCount: requests.length,
};
await writeFile(resolve(root, 'tools/capture-report.json'), JSON.stringify(result, null, 2));

// Confirm the DPR cap and measure FPS at a Retina-like device scale.
await context.close();
const retina = await browser.newContext({
  viewport: { width: 1600, height: 1000 },
  deviceScaleFactor: 2,
  colorScheme: 'dark',
});
const retinaPage = await retina.newPage();
await retinaPage.goto(fileUrl, { waitUntil: 'load' });
await retinaPage.waitForFunction(() => window.__RAINY_CLEAN__?.stats, null, { timeout: 30000 });
await retinaPage.waitForTimeout(3000);
const retinaResult = await retinaPage.evaluate(() => ({
  dpr: window.__RAINY_CLEAN__.renderer.getPixelRatio(),
  cssSize: [window.innerWidth, window.innerHeight],
  drawingBuffer: [window.__RAINY_CLEAN__.renderer.domElement.width, window.__RAINY_CLEAN__.renderer.domElement.height],
  fps: window.__RAINY_CLEAN__.fps,
}));
await retina.close();
await browser.close();

result.retina = retinaResult;
await writeFile(resolve(root, 'tools/capture-report.json'), JSON.stringify(result, null, 2));
console.log(JSON.stringify({
  default: { bounds: defaultInfo.bounds, fps: defaultInfo.fps, stats: defaultInfo.stats },
  orbitAllInside: orbit.rows.every((r) => r.inside),
  orbitRows: orbit.rows,
  responsive: responsive.map((r) => ({ viewport: r.viewport, fov: r.fov, inside: r.bounds.inside, bounds: r.bounds })),
  drag: result.drag,
  limits,
  ui,
  appConsole,
  pageErrors,
  externalRequests,
  retina: retinaResult,
}, null, 2));
