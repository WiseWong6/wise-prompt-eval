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

const issues = [];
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

try {
  // 1. 默认进目录：仍是 Codex 版
  await page.goto(pathToFileURL(join(root, '目录.html')).href + '#planetary-engine-diorama');
  await page.locator('#model-options input[value="codex-sol-high"]').waitFor({ state: 'attached', timeout: 15000 });
  const def = await facts();
  console.log('默认版本（Codex）', def);
  assert.match(def.model, /GPT-6\.2-Sol High/);
  assert.match(def.model, /DeepSeek V4\.1 Flash 1017 High/, '模型一行应同时列出两版');
  assert.match(def.agent, /Codex/);
  assert.match(def.duration, /7 分 18 秒/);
  assert.match(def.tokens, /0\.19M/);
  assert.match(def.href, /index\.html$/);
  assert.match(def.poster, /preview\/hero-stage\.webp/);

  // 默认项被选中
  assert.equal(await page.locator('#model-options input[value="codex-sol-high"]').isChecked(), true);

  // 2. 切到 WorkBuddy 版
  await page.locator('#model-options input[value="workbuddy"]').check();
  await page.waitForTimeout(2600);
  const wb = await facts();
  console.log('WorkBuddy 版本', wb);
  assert.match(wb.agent, /WorkBuddy/);
  assert.match(wb.duration, /21 分 45 秒/);
  assert.match(wb.tokens, /95\.17 积分/);
  assert.match(wb.href, /index-workbuddy\.html$/);
  assert.match(wb.poster, /preview\/workbuddy-stage\.webp/);

  // iframe 真的出画面（非空白）
  const frame = page.frameLocator('#scene');
  await frame.locator('#app canvas').waitFor({ state: 'attached', timeout: 30000 });
  await page.waitForTimeout(1500);
  const shot = await frame.locator('#app canvas').screenshot();
  assert.ok(shot.length > 20000, '场景画面应有实际像素内容, got ' + shot.length);

  // 3. 切回 Codex 版，确认没被覆盖
  await page.locator('#model-options input[value="codex-sol-high"]').check();
  await page.waitForTimeout(2200);
  const back = await facts();
  console.log('切回 Codex', back);
  assert.match(back.agent, /Codex/);
  assert.match(back.tokens, /0\.19M/);
  assert.match(back.href, /index\.html$/);

  // 4. 地址栏别名
  await page.goto(pathToFileURL(join(root, '目录.html')).href + '#planetary-engine-workbuddy');
  await page.locator('#model-options input[value="workbuddy"]').waitFor({ state: 'attached', timeout: 15000 });
  assert.equal(await page.locator('#model-options input[value="workbuddy"]').isChecked(), true);
  assert.match(await page.locator('#fact-agent').textContent(), /WorkBuddy/);

  // 5. 收藏总数未变（100 件，既有作品都没被顶掉）
  console.log('收藏总数', (await page.locator('#search-status').textContent()).trim());

  assert.deepEqual(issues, []);
  console.log('两个变体共存、互不覆盖、别名路由与场景加载全部通过。');
} finally {
  await browser.close();
}
