import { chromium, launchBrowser } from './browser.mjs';
import fs from 'node:fs';
import path from 'node:path';

// 实际场景截图：1600×1000 桌面、390×844 手机、夜间与喷发检查帧。
// 用 ?embed=1 采集目录内嵌时无自身 UI 的画面，预览图再由这些真实帧裁切生成。
const root = process.cwd();
const outDir = path.join(root, 'shots/volcano-island');
fs.mkdirSync(outDir, { recursive: true });

const browser = await launchBrowser({ headless: true, channel: 'chrome' });
const logs = [];
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 1 });
page.on('console', (message) => logs.push(`[${message.type()}] ${message.text()}`));
page.on('pageerror', (error) => logs.push(`[pageerror] ${error.message}`));

try {
  await page.goto('file://' + path.join(root, 'works/volcano-island/index.html?embed=1'), {
    waitUntil: 'networkidle',
    timeout: 60000
  });
  await page.waitForFunction(
    () => document.getElementById('loader')?.classList.contains('hide'),
    null,
    { timeout: 30000 }
  );
  await page.waitForTimeout(2600);
  await page.screenshot({ path: path.join(outDir, 'hero.png') });

  // 夜间帧：星空、火山口与玻璃缸的发光关系。
  await page.evaluate(() => {
    const el = document.getElementById('timeSlider');
    el.value = '.92';
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await page.waitForTimeout(900);
  await page.screenshot({ path: path.join(outDir, 'night.png') });

  // 回到白天，喷发中段检查帧。
  await page.evaluate(() => {
    const el = document.getElementById('timeSlider');
    el.value = '.42';
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await page.keyboard.down('e');
  await page.waitForTimeout(1250);
  await page.keyboard.up('e');
  await page.waitForTimeout(900);
  await page.screenshot({ path: path.join(outDir, 'eruption.png') });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(900);
  await page.screenshot({ path: path.join(outDir, 'mobile.png') });
} finally {
  fs.writeFileSync(path.join(outDir, 'console.log'), logs.join('\n') || '(no console output)');
  console.log(logs.join('\n') || '(no console output)');
  await browser.close();
  console.log('done', outDir);
}
