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
const shots = join(root, 'shots/polgrain-workbuddy');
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

const issues = [];
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  page.on('pageerror', (e) => issues.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') issues.push('console: ' + m.text()); });
  page.on('requestfailed', (r) => issues.push('requestfailed: ' + r.url()));

  const facts = async () => ({
    model: (await page.locator('#model-options').innerText()).replace(/\s+/g, ' ').trim(),
    agent: await page.locator('#fact-agent').textContent(),
    duration: await page.locator('#fact-duration').textContent(),
    tokens: await page.locator('#fact-tokens').textContent(),
    href: await page.locator('#open-standalone').getAttribute('href'),
    poster: await page.locator('#poster').getAttribute('src')
  });

  await page.goto(pathToFileURL(join(root, '目录.html')).href + '#polgrain-pier-fishing');
  await page.locator('#model-options input[value="codex-sol-high"]').waitFor({ state: 'attached', timeout: 15000 });

  const def = await facts();
  console.log('默认版本（Codex）', def);
  assert.match(def.model, /GPT-6\.2-Sol High/);
  assert.match(def.model, /DeepSeek V4\.1 Flash 1017 Max/, '模型一行应同时列出两版');
  assert.match(def.agent, /Codex/);
  assert.match(def.duration, /15 分 49 秒/);
  assert.match(def.tokens, /0\.72M/);
  assert.match(def.href, /index\.html$/);
  assert.equal(await page.locator('#model-options input[value="codex-sol-high"]').isChecked(), true);

  const card = page.locator('.card[data-id="polgrain-pier-fishing"] .card-thumb img');
  assert.match(await card.getAttribute('src'), /hero-thumb\.webp/);

  // 切到 WorkBuddy 版
  await page.locator('#model-options input[value="workbuddy"]').check();
  await page.waitForTimeout(2400);
  const wb = await facts();
  console.log('WorkBuddy 版本', wb);
  assert.match(wb.agent, /WorkBuddy/);
  assert.match(wb.duration, /40 分 53 秒/);
  assert.match(wb.tokens, /50\.49 积分/);
  assert.match(wb.href, /index-workbuddy\.html$/);
  assert.match(wb.poster, /preview\/workbuddy-stage\.webp/);
  assert.match(await card.getAttribute('src'), /workbuddy-thumb\.webp/);

  // 卡片缩略图是懒加载，先滚进视口再核对实际像素
  await page.locator('.card[data-id="polgrain-pier-fishing"]').scrollIntoViewIfNeeded();
  await page.waitForTimeout(900);
  const size = await card.evaluate((img) => ({ w: img.naturalWidth, h: img.naturalHeight }));
  console.log('缩略图实际像素', size);
  assert.equal(size.w, 260);
  assert.equal(size.h, 260);

  // 场景真的出画
  const frame = page.frameLocator('#scene');
  await frame.locator('#cv').waitFor({ state: 'attached', timeout: 30000 });
  await page.waitForTimeout(1800);
  const buffer = await frame.locator('#cv').screenshot();
  assert.ok(buffer.length > 8000, '场景画面应有实际像素内容, got ' + buffer.length);
  await page.screenshot({ path: join(shots, 'catalog-workbuddy.png') });

  // 切回 Codex，确认旧版没被顶掉
  await page.locator('#model-options input[value="codex-sol-high"]').check();
  await page.waitForTimeout(2000);
  const back = await facts();
  console.log('切回 Codex', back);
  assert.match(back.agent, /Codex/);
  assert.match(back.tokens, /0\.72M/);
  assert.match(back.href, /index\.html$/);
  assert.match(await card.getAttribute('src'), /hero-thumb\.webp/);

  // 别名
  await page.goto(pathToFileURL(join(root, '目录.html')).href + '#polgrain-pier-workbuddy');
  await page.locator('#model-options input[value="workbuddy"]').waitFor({ state: 'attached', timeout: 15000 });
  assert.equal(await page.locator('#model-options input[value="workbuddy"]').isChecked(), true);
  assert.match(await page.locator('#fact-agent').textContent(), /WorkBuddy/);

  console.log('收藏总数', (await page.locator('#search-status').textContent()).trim());
  await page.close();

  // 窄屏
  const phone = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await phone.goto(pathToFileURL(join(root, '目录.html')).href + '#polgrain-pier-workbuddy');
  await phone.locator('#model-options input[value="workbuddy"]').waitFor({ state: 'attached', timeout: 15000 });
  await phone.waitForFunction(() => document.querySelector('#viewer')?.classList.contains('is-ready'), null, { timeout: 40000 });
  await phone.waitForTimeout(2600);
  await phone.screenshot({ path: join(shots, 'catalog-mobile.png') });
  const overflow = await phone.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  console.log('窄屏横向溢出', overflow);
  assert.ok(overflow <= 1, '窄屏不应横向溢出');
  await phone.close();

  assert.deepEqual(issues, []);
  console.log('两版共存、切换、卡片缩略图、别名路由、场景出画与窄屏，全部通过。');
} finally {
  await browser.close();
}
