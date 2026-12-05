import { fileURLToPath, pathToFileURL } from 'node:url';
import { homedir } from 'node:os';
import path from 'node:path';

const { chromium } = await import('playwright').catch(() =>
  import(pathToFileURL(path.join(homedir(), '.npm-global/lib/node_modules/playwright/index.mjs')).href)
);

const pageUrl = pathToFileURL(fileURLToPath(new URL('../works/hakurei-shrine/index.html', import.meta.url))).href;
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=metal', '--ignore-gpu-blocklist'],
});
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 1 });
const logs = [];
page.on('console', (m) => {
  if (m.type() === 'error' || m.type() === 'warning') logs.push(`[${m.type()}] ${m.text()}`);
});
page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
await page.goto(pageUrl, {
  waitUntil: 'load',
});
await page.waitForTimeout(4500);
await page.screenshot({ path: 'shots/hakurei-hero.png' });
console.log(logs.length ? logs.join('\n') : 'no console errors');
await browser.close();
