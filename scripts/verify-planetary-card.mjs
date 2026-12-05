import { join } from 'node:path';
import { existsSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

const { chromium } = await import('playwright').catch((e) => {
  if (e.code !== 'ERR_MODULE_NOT_FOUND') throw e;
  return import(pathToFileURL(join(homedir(), '.npm-global/lib/node_modules/playwright/index.mjs')));
});

const root = fileURLToPath(new URL('../', import.meta.url));
const cache = join(homedir(), 'Library/Caches/ms-playwright');
const cached = existsSync(cache) && readdirSync(cache)
  .filter((n) => n.startsWith('chromium_headless_shell-'))
  .sort((a, b) => b.localeCompare(a, undefined, { numeric: true }))
  .map((n) => join(cache, n, 'chrome-headless-shell-mac-arm64/chrome-headless-shell'))
  .find(existsSync);

const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.CHROMIUM_PATH || cached || undefined,
  args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=metal', '--ignore-gpu-blocklist']
});

try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  await page.goto(pathToFileURL(join(root, '目录.html')).href + '#planetary-engine-diorama');
  await page.locator('#model-options input[value="workbuddy"]').waitFor({ state: 'attached', timeout: 15000 });

  const card = page.locator('.card[data-id="planetary-engine-diorama"] .card-thumb img');
  console.log('Codex 版缩略图', await card.getAttribute('src'));
  assert.match(await card.getAttribute('src'), /hero-thumb\.webp/);

  await page.locator('#model-options input[value="workbuddy"]').check();
  await page.waitForTimeout(700);
  console.log('WorkBuddy 版缩略图', await card.getAttribute('src'));
  assert.match(await card.getAttribute('src'), /workbuddy-thumb\.webp/);

  // 卡片在列表第 100 位，缩略图是懒加载，先滚进视口再等图落地。
  await page.locator('.card[data-id="planetary-engine-diorama"]').scrollIntoViewIfNeeded();
  await page.waitForTimeout(900);
  const size = await card.evaluate((img) => ({ complete: img.complete, w: img.naturalWidth, h: img.naturalHeight }));
  console.log('缩略图实际像素', size);
  assert.equal(size.w, 260, '缩略图应加载为 260px');
  assert.equal(size.h, 260, '缩略图应为方形');

  // 卡片定位到视图内截一张，确认第 100 张卡片呈 WorkBuddy 画面
  await page.locator('.card[data-id="planetary-engine-diorama"]').scrollIntoViewIfNeeded();
  await page.waitForTimeout(400);
  await page.locator('.card[data-id="planetary-engine-diorama"]').screenshot({
    path: join(root, 'shots/planetary-engine-workbuddy/card-workbuddy.png')
  });

  // 切回后卡片缩略图复原
  await page.locator('#model-options input[value="codex-sol-high"]').check();
  await page.waitForTimeout(600);
  assert.match(await card.getAttribute('src'), /hero-thumb\.webp/);

  await page.close();

  // 窄屏 390px
  const phone = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await phone.goto(pathToFileURL(join(root, '目录.html')).href + '#planetary-engine-workbuddy');
  await phone.locator('#model-options input[value="workbuddy"]').waitFor({ state: 'attached', timeout: 15000 });
  await phone.screenshot({ path: join(root, 'shots/planetary-engine-workbuddy/catalog-mobile.png') });
  const overflow = await phone.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  console.log('窄屏横向溢出', overflow);
  assert.ok(overflow <= 1, '窄屏不应横向溢出');
  await phone.close();

  console.log('卡片缩略图随版本切换、切回复原、窄屏无溢出，均通过。');
} finally {
  await browser.close();
}
