// node scripts/shot-paper-city.mjs [preview]
// 打开本地离线成品，操作真实控件并保存实景截图。preview 会同步生成目录用图。
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mkdir, readFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const { chromium } = await import('playwright').catch((error) => {
  if (error.code !== 'ERR_MODULE_NOT_FOUND') throw error;
  return import(
    pathToFileURL(join(homedir(), '.npm-global/lib/node_modules/playwright/index.mjs')).href
  );
});
const root = fileURLToPath(new URL('../', import.meta.url));
const work = join(root, 'works/paper-city');
const shots = join(root, 'shots/paper-city');
const standalone = join(work, 'index.html');
const preview = join(work, 'preview');
const url = pathToFileURL(standalone).href;
const hash = (buffer) => createHash('sha256').update(buffer).digest('hex');
const pageData = await readFile(standalone);
await mkdir(shots, { recursive: true });

const issues = new Set();
const otherPreviews = new Set();
const worksUrl = pathToFileURL(join(root, 'works') + '/').href;
function monitor(page, catalog = false) {
  function report(message, resource = '') {
    const relative = resource.startsWith(worksUrl) ? resource.slice(worksUrl.length) : '';
    const foreignPreview =
      /^[^/]+\/preview\/[^/]+\.(webp|png|jpe?g)$/i.test(relative) &&
      !relative.startsWith('paper-city/');
    if (catalog && foreignPreview && message.includes('ERR_FILE_NOT_FOUND')) {
      otherPreviews.add(relative);
    } else {
      issues.add([message, resource].filter(Boolean).join(' — '));
    }
  }
  page.on('pageerror', (error) => issues.add(error.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') report(msg.text(), msg.location().url);
  });
  page.on('requestfailed', (req) => report(req.failure()?.errorText || '资源加载失败', req.url()));
  page.on('request', (req) => {
    if (/^https?:/i.test(req.url())) issues.add('发起外部网络请求 ' + req.url());
  });
  page.on('response', (res) => {
    if (res.status() >= 400) issues.add(res.status() + ' ' + res.url());
  });
}

const ready = (page) =>
  page.locator('body[data-ready="true"]').waitFor({ state: 'attached', timeout: 45_000 });
const value = (page) => page.locator('#fold').inputValue().then(Number);
const settle = (page) =>
  page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  );
const rect = (page, id) => page.locator(id).boundingBox();
const center = (box) => ({ x: box.x + box.width / 2, y: box.y + box.height / 2 });
async function capture(page, name) {
  await settle(page);
  return page.screenshot({ path: join(shots, name + '.png') });
}

async function endpoints(page) {
  const range = page.locator('#fold');
  await range.press('Home');
  const a = center(await rect(page, '#physical-target'));
  await range.press('End');
  const b = center(await rect(page, '#physical-target'));
  return { x: b.x - a.x, y: b.y - a.y };
}

async function physical(page, travel, goal, cdp, hold = false) {
  const current = await value(page);
  const box = await rect(page, '#physical-target');
  const start = center(box);
  assert.ok(box.width >= 44 && box.height >= 44, '书上的拉环触控面积至少为 44×44');
  const hits = await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.id, start);
  assert.equal(hits, 'physical-target', '纸环可以直接抓取');
  const length = Math.hypot(travel.x, travel.y);
  const endPad = goal === 1 ? 3 / length : goal === 0 ? -3 / length : 0;
  const distance = goal - current + endPad;
  const dest = { x: start.x + distance * travel.x, y: start.y + distance * travel.y };
  const down = cdp
    ? () => cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [start] })
    : async () => {
        await page.mouse.move(start.x, start.y);
        await page.mouse.down();
      };
  const up = cdp
    ? () => cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    : () => page.mouse.up();
  await down();
  for (let i = 1; i <= 6; i++) {
    const x = start.x + ((dest.x - start.x) * i) / 6;
    const y = start.y + ((dest.y - start.y) * i) / 6;
    if (cdp)
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y }] });
    else await page.mouse.move(x, y);
  }
  // CDP acknowledges the native touch move before Chrome delivers its coalesced
  // PointerEvent at the next frame. Sample the visible state after that frame.
  if (cdp) await settle(page);
  const actual = await value(page);
  if (goal === 0 || goal === 1) assert.equal(actual, goal, '可用实体纸环到达端点');
  else {
    assert.ok(Math.abs(actual - goal) <= 1.6 / length, '拉环开度与指针位移一致');
    const tip = center(await rect(page, '#physical-target'));
    assert.ok(Math.hypot(tip.x - dest.x, tip.y - dest.y) <= 1.8, '拖动期间纸环跟随指针');
  }
  if (hold) {
    await page.waitForTimeout(380);
    assert.equal(await value(page), actual, '抓住纸环静止时位置精确保持');
  }
  await up();
  if (hold) {
    await page.waitForTimeout(450);
    assert.equal(await value(page), actual, '松开纸环后位置精确保持');
  }
  return actual;
}

async function checkLayout(page) {
  assert.ok(
    await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    '页面无横向溢出',
  );
  for (const id of ['#physical-target', '#preview', '#reset', '#sound']) {
    assert.ok(await page.locator(id).isVisible(), id + ' 可见');
  }
}

function generatePreview() {
  const full = join(shots, 'full.png');
  execFileSync('magick', [full, '-quality', '88', join(preview, 'hero-stage.webp')]);
  execFileSync('magick', [
    full,
    '-resize',
    '260x260^',
    '-gravity',
    'center',
    '-extent',
    '260x260',
    '-quality',
    '88',
    join(preview, 'hero-thumb.webp'),
  ]);
}

const browser = await chromium.launch({ channel: 'chrome', headless: true });
try {
  const page = await browser.newPage({
    viewport: { width: 1600, height: 1000 },
    deviceScaleFactor: 1,
  });
  monitor(page);
  await page.goto(url);
  await ready(page);
  await checkLayout(page);
  const initial = await value(page);
  assert.ok(initial > 0 && initial < 0.5);
  await capture(page, 'initial');
  const travel = await endpoints(page);
  await physical(page, travel, 0);
  await capture(page, 'flat');
  await physical(page, travel, 0.5, null, true);
  const halfway = await value(page);
  await capture(page, 'half');
  await physical(page, travel, 1);
  await capture(page, 'full');
  await physical(page, travel, 0.5, null, true);
  assert.ok(Math.abs(halfway - (await value(page))) <= 2 / Math.hypot(travel.x, travel.y));
  await physical(page, travel, 0);
  const range = page.locator('#fold');
  const gauge = await rect(page, '.gauge');
  await page.mouse.click(gauge.x + gauge.width * 0.62, gauge.y + 20);
  assert.ok(Math.abs((await value(page)) - 0.62) < 0.01, '下方刻度尺可设置开度');
  await range.press('ArrowRight');
  assert.ok(Math.abs((await value(page)) - 0.63) < 0.01, '键盘可微调开度');
  await range.press('Home');
  await range.press('PageUp');
  assert.ok(Math.abs((await value(page)) - 0.1) < 0.001);

  // Compare a crop of the actual rendered canvas across an orbit and a repeated pose.
  await range.press('End');
  const canvas = page.locator('#city');
  const c = await canvas.boundingBox();
  const clip = {
    x: Math.round(c.x + c.width * 0.4),
    y: Math.round(c.y + c.height * 0.35),
    width: 340,
    height: 220,
  };
  const patch = async () => {
    await settle(page);
    return hash(await page.screenshot({ clip }));
  };
  await range.press('Home');
  for (let i = 0; i < 5; i++) await range.press('PageUp');
  const openingHalf = await patch();
  await range.press('End');
  for (let i = 0; i < 5; i++) await range.press('PageDown');
  assert.equal(await patch(), openingHalf, '从全开或折平进入相同的半开状态，实景像素相同');
  await range.press('End');
  const firstView = await patch();
  const anchor = center(c);
  await page.mouse.move(anchor.x, anchor.y);
  await page.mouse.down();
  await page.mouse.move(anchor.x + 85, anchor.y + 29, { steps: 5 });
  await page.mouse.up();
  assert.equal(await value(page), 1);
  assert.notEqual(await patch(), firstView, '全开时拖动可环绕');
  await page.locator('#reset').click();
  assert.equal(await value(page), initial);
  await range.press('End');
  assert.equal(await patch(), firstView, '重开同一机位时画面相同');
  await page.locator('#reset').click();
  const partialView = await patch();
  await page.mouse.move(anchor.x, anchor.y);
  await page.mouse.down();
  await page.mouse.move(anchor.x + 85, anchor.y + 29, { steps: 5 });
  await page.mouse.up();
  assert.equal(await patch(), partialView, '未全开时场景机位固定');

  const sound = page.locator('#sound');
  assert.equal(await sound.getAttribute('aria-pressed'), 'false');
  await sound.click();
  await page.waitForSelector('#sound[aria-pressed="true"]');
  await physical(page, travel, 0.72);
  await sound.click();
  await page.waitForSelector('#sound[aria-pressed="false"]');
  const play = page.locator('#preview');
  await page.locator('#reset').click();
  await play.click();
  await page.waitForFunction(() => Number(document.querySelector('#fold').value) > 0.45);
  await play.click();
  const paused = await value(page);
  await page.waitForTimeout(450);
  assert.equal(await value(page), paused, '预览可以暂停');
  await play.click();
  // Grabbing the real tab before releasing it takes control from the preview.
  const tip = center(await rect(page, '#physical-target'));
  await page.mouse.move(tip.x, tip.y);
  await page.mouse.down();
  assert.equal(await play.getAttribute('aria-pressed'), 'false');
  await page.mouse.up();
  await page.locator('#reset').click();
  await play.click();
  for (const goal of [1, 0, 1]) {
    await page.waitForFunction(
      (expected) => Number(document.querySelector('#fold').value) === expected,
      goal,
      { timeout: 35_000 },
    );
  }
  await page.waitForSelector('#preview[aria-pressed="false"]');
  assert.equal(await value(page), 1, '自动预览完成正、逆、正向循环');
  await page.close();

  if (process.argv.includes('preview')) {
    await mkdir(preview, { recursive: true });
    generatePreview();
  }
  const phone = await browser.newPage({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 1,
    isMobile: true,
    hasTouch: true,
  });
  monitor(phone);
  await phone.goto(pathToFileURL(standalone).href);
  await ready(phone);
  await checkLayout(phone);
  await capture(phone, 'mobile');
  const touchAxis = await endpoints(phone);
  const cdp = await phone.context().newCDPSession(phone);
  await physical(phone, touchAxis, 0, cdp);
  await physical(phone, touchAxis, 0.56, cdp, true);
  await physical(phone, touchAxis, 1, cdp);
  await physical(phone, touchAxis, 0, cdp);
  await cdp.detach();
  await phone.close();

  const catalog = await browser.newPage({
    viewport: { width: 1600, height: 1000 },
    deviceScaleFactor: 1,
  });
  monitor(catalog, true);
  await catalog.goto(pathToFileURL(join(root, '目录.html')).href + '#paper-city');
  const frame = catalog.frameLocator('#scene');
  await ready(frame);
  assert.equal(await frame.locator('#title').textContent(), '纸上都市');
  assert.equal(await frame.locator('#city').isVisible(), true);
  await frame.locator('#fold').press('End');
  assert.equal(await value(frame), 1);
  assert.equal(await catalog.locator('#work-title').textContent(), '纸上都市');
  assert.match(
    await catalog.locator('#open-standalone').getAttribute('href'),
    /works\/paper-city\/index\.html/,
  );
  assert.match(
    await catalog.locator('#prompt-text').textContent(),
    /验证完整的正向和反向循环，包括中途停止。/,
  );
  for (const [filename, size] of [
    ['hero-stage.webp', '1600x1000'],
    ['hero-thumb.webp', '260x260'],
  ]) {
    const dimensions = execFileSync(
      'magick',
      ['identify', '-format', '%wx%h', join(preview, filename)],
      { encoding: 'utf8' },
    );
    assert.equal(dimensions, size);
  }
  assert.deepEqual([...issues], [], '控制台错误、加载失败或外部请求');
  console.log(
    '通过：桌面/触屏纸环、双向端点与中停、刻度尺与键盘、自动预览、复位、视角、声音开关、离线入口与收藏目录。',
  );
  console.log('SHA-256', hash(pageData));
  console.log('实景截图', shots);
} finally {
  for (const missing of otherPreviews) console.warn('目录中其他作品的预览尚未生成：' + missing);
  if (issues.size) console.error([...issues].join('\n'));
  await browser.close();
}
