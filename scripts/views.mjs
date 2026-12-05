import { chromium, launchBrowser } from './browser.mjs';
const browser = await launchBrowser({ headless: true, args: ['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=metal','--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 1 });
const logs = [];
page.on('pageerror', e => logs.push('ERR ' + e.message));
page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') logs.push('[' + m.type() + '] ' + m.text()); });
await page.goto('http://127.0.0.1:5173/', { waitUntil: 'networkidle' });
await page.waitForTimeout(3500);
const views = [
  ['hero', 19.5,13.8,20.5, -0.2,3.3,-0.2],
  ['front-high', 13,17,21, 0,2.7,0],
  ['interior', -4.6,3.0,8.0, -3.2,1.5,-2.2],
  ['interior-wide', 2.5,4.2,9.5, -2.8,2.0,-2.0],
  ['street-right', 19,7,3, 3.2,2.0,-1.0],
  ['back-cut', -18,9,-16, 0,1.5,0],
  ['top', 0.1,27,0.1, 0,2.5,0],
];
for (const [name, cx,cy,cz,tx,ty,tz] of views) {
  await page.evaluate(([cx,cy,cz,tx,ty,tz]) => window.__setView(cx,cy,cz,tx,ty,tz), [cx,cy,cz,tx,ty,tz]);
  await page.waitForTimeout(900);
  await page.screenshot({ path: 'shots/view-' + name + '.png' });
}
console.log(logs.join('\n') || 'no errors');
await browser.close();
