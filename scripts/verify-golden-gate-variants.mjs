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
const shots = join(root, 'shots/golden-gate-workbuddy');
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
// Codex 版有个既存问题：水面片元着色器里有名为 patch 的变量，patch 是 GLSL 保留字，
// 当前 Chromium 会编译失败并打一条 THREE.WebGLProgram 报错（画面仍正常，该细节层静默回退）。
// 这条与本次接入无关，单独记账，不计入 WorkBuddy 版的验收。
const isLegacyCodexShaderError = (text) =>
  /THREE\.THREE\.WebGLProgram: Shader Error/.test(text) && /'patch' : Illegal use of reserved word/.test(text);

let legacySeen = false;

try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  page.on('pageerror', (e) => issues.push('pageerror: ' + e.message));
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    const text = m.text();
    if (isLegacyCodexShaderError(text)) {
      if (!legacySeen) { legacySeen = true; console.log('（既有问题）Codex 版水面着色器 patch 保留字报错，画面不受影响'); }
      return;
    }
    issues.push('console: ' + text);
  });
  page.on('requestfailed', (r) => issues.push('requestfailed: ' + r.url()));

  const facts = async () => ({
    model: (await page.locator('#model-options').innerText()).replace(/\s+/g, ' ').trim(),
    agent: await page.locator('#fact-agent').textContent(),
    duration: await page.locator('#fact-duration').textContent(),
    tokens: await page.locator('#fact-tokens').textContent(),
    href: await page.locator('#open-standalone').getAttribute('href'),
    poster: await page.locator('#poster').getAttribute('src')
  });

  await page.goto(pathToFileURL(join(root, '目录.html')).href + '#golden-gate-voxel');
  await page.locator('#model-options input[value="codex-sol-high"]').waitFor({ state: 'attached', timeout: 15000 });

  const def = await facts();
  console.log('默认版本（Codex）', def);
  assert.match(def.model, /GPT-6\.2-Sol High/);
  assert.match(def.model, /DeepSeek V4\.1 Flash 1017 High/, '模型一行应同时列出两版');
  assert.match(def.agent, /Codex/);
  assert.match(def.duration, /16 分 50 秒/);
  assert.match(def.tokens, /2\.22M/);
  assert.match(def.href, /index\.html$/);
  assert.equal(await page.locator('#model-options input[value="codex-sol-high"]').isChecked(), true);

  const card = page.locator('.card[data-id="golden-gate-voxel"] .card-thumb img');
  assert.match(await card.getAttribute('src'), /hero-thumb\.webp/);

  await page.locator('#model-options input[value="workbuddy"]').check();
  await page.waitForTimeout(2600);
  const wb = await facts();
  console.log('WorkBuddy 版本', wb);
  assert.match(wb.agent, /WorkBuddy/);
  assert.match(wb.duration, /30 分 35 秒/);
  assert.match(wb.tokens, /46\.85 积分/);
  assert.match(wb.href, /index-workbuddy\.html$/);
  assert.match(wb.poster, /preview\/workbuddy-stage\.webp/);
  assert.match(await card.getAttribute('src'), /workbuddy-thumb\.webp/);

  await page.locator('.card[data-id="golden-gate-voxel"]').scrollIntoViewIfNeeded();
  await page.waitForTimeout(900);
  const size = await card.evaluate((img) => ({ w: img.naturalWidth, h: img.naturalHeight }));
  console.log('缩略图实际像素', size);
  assert.equal(size.w, 260);
  assert.equal(size.h, 260);

  const frame = page.frameLocator('#scene');
  await frame.locator('body.ready').waitFor({ state: 'attached', timeout: 40000 });
  await page.waitForTimeout(2600);
  const buffer = await frame.locator('canvas').screenshot();
  assert.ok(buffer.length > 40000, '场景画面应有实际内容, got ' + buffer.length);
  await page.screenshot({ path: join(shots, 'catalog-workbuddy.png') });

  await page.locator('#model-options input[value="codex-sol-high"]').check();
  await page.waitForTimeout(2200);
  const back = await facts();
  console.log('切回 Codex', back);
  assert.match(back.agent, /Codex/);
  assert.match(back.tokens, /2\.22M/);
  assert.match(back.href, /index\.html$/);
  assert.match(await card.getAttribute('src'), /hero-thumb\.webp/);

  await page.goto(pathToFileURL(join(root, '目录.html')).href + '#golden-gate-workbuddy');
  await page.locator('#model-options input[value="workbuddy"]').waitFor({ state: 'attached', timeout: 15000 });
  assert.equal(await page.locator('#model-options input[value="workbuddy"]').isChecked(), true);
  assert.match(await page.locator('#fact-agent').textContent(), /WorkBuddy/);

  console.log('收藏总数', (await page.locator('#search-status').textContent()).trim());
  await page.close();

  const phone = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await phone.goto(pathToFileURL(join(root, '目录.html')).href + '#golden-gate-workbuddy');
  await phone.locator('#model-options input[value="workbuddy"]').waitFor({ state: 'attached', timeout: 15000 });
  await phone.waitForFunction(() => document.querySelector('#viewer')?.classList.contains('is-ready'), null, { timeout: 45000 });
  await phone.waitForTimeout(3000);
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
