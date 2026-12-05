import { chromium, launchBrowser } from './browser.mjs';
const browser = await launchBrowser({ headless: true, args: ['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=metal','--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 1 });
const errs=[]; page.on('pageerror',e=>errs.push(e.message));
await page.goto('http://127.0.0.1:5173/', { waitUntil:'networkidle' });
await page.waitForTimeout(3000);
const views = [
 ['hero-new', 21.8,15.4,23.2, -0.35,3.7,-0.15],
 ['left-interior', -11,4.8,9.5, -3.8,1.7,-2.5],
 ['front-interior-low', -3.0,2.4,8.6, -3.8,1.3,-3.4],
 ['front-interior-high', -1.0,7.0,9.0, -3.2,1.3,-2.8],
 ['right-interior', 8.5,3.6,0.8, -2.0,1.5,-3.0],
];
for (const [name,cx,cy,cz,tx,ty,tz] of views) {
  await page.evaluate(a => window.__setView(...a), [cx,cy,cz,tx,ty,tz]);
  await page.waitForTimeout(700);
  await page.screenshot({path:'shots/int-'+name+'.png'});
}
console.log(errs.join('\n')||'no errors');
await browser.close();
