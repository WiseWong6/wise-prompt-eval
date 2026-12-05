/**
 * 火山岛 · ZCode 变体（works/volcano-island/index-zcode.html）· 预览图与回归截图
 *
 * 1600×1000 默认视角、喷发、熔岩入海、夜间喷发、小龙、演示模式四个时刻、390×844 手机、
 * WebGL2 回退、目录内嵌 ?embed=1、目录页模型切换、沙盒 iframe（存储被阻止）。同时把控制台输出写到 shots/volcano-island-zcode/console.log，
 * 出现 pageerror / console error 时以非零状态退出。
 *
 * 依赖 Playwright 与本机 Chrome（无头）；不需要服务器，页面直接用 file:// 打开。
 * jsDelivr 卡顿时从 /tmp/three170-local 供给 three r170（URL 不变，页面无需改动）。
 */
import { chromium, launchBrowser } from './browser.mjs';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

const root = process.cwd();
const pageUrl = 'file://' + path.join(root, 'works/volcano-island/index-zcode.html');
const rawDir = path.join(root, 'shots/volcano-island-zcode');
const previewDir = path.join(root, 'works/volcano-island/preview');
const LOCAL_CACHE = '/tmp/three170-local';
fs.mkdirSync(rawDir, { recursive: true });

const browser = await launchBrowser({
  headless: true,
  args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=metal', '--ignore-gpu-blocklist', '--enable-unsafe-webgpu'],
});

const logs = [];
let failed = false;
const t0 = Date.now();
const note = (page, tag) => {
  page.on('console', (m) => {
    const line = `[${tag}][${m.type()}][${Date.now() - t0}ms] ${m.text()}`;
    logs.push(line);
    if (m.type() === 'error') {
      failed = true;
      // 把参数里的贴图信息序列化出来，便于定位是哪张贴图
      Promise.all(m.args().map((a) => a.evaluate((v) => {
        if (!v || typeof v !== 'object') return String(v);
        const tex = v.isTexture ? v : (v.texture && v.texture.isTexture ? v.texture : (v.value && v.value.isTexture ? v.value : null));
        if (tex) return { tex: tex.name, type: tex.type, fmt: tex.format, rt: !!tex.isRenderTargetTexture, data: !!tex.isDataTexture, canvas: !!tex.isCanvasTexture, w: tex.image && tex.image.width, h: tex.image && tex.image.height, ver: tex.version };
        return { cls: v.constructor && v.constructor.name, name: v.name, sampled: !!v.isSampledTexture };
      }).catch(() => '?'))).then((vals) => logs.push(`[error-args] ${JSON.stringify(vals)} @${JSON.stringify(m.location())}`)).catch(() => {});
    }
  });
  page.on('pageerror', (e) => { logs.push(`[${tag}][pageerror] ${e.message}`); failed = true; });
  page.on('requestfailed', (r) => { logs.push(`[${tag}][requestfailed] ${r.url()} ${r.failure()?.errorText}`); failed = true; });
};
const serveCache = async (ctx) => {
  await ctx.route('https://cdn.jsdelivr.net/npm/three@0.170.0/**', (route) => {
    const rel = new URL(route.request().url()).pathname.replace('/npm/three@0.170.0', '');
    const file = path.join(LOCAL_CACHE, rel);
    if (fs.existsSync(file)) return route.fulfill({ path: file, contentType: 'text/javascript' });
    return route.continue();
  });
};
const ready = (page) => page.waitForFunction(() => window.__volc && window.__volc.ready, null, { timeout: 90000 });
const shot = async (page, name) => { await page.screenshot({ path: path.join(rawDir, name + '.png') }); };
const state = (page) => page.evaluate(() => window.__volc.state());

// ── 桌面 ──────────────────────────────────────────────────────────────
const ctx = await browser.newContext({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 1 });
await serveCache(ctx);
const page = await ctx.newPage();
note(page, 'desktop');
await page.goto(pageUrl, { waitUntil: 'load' });
await ready(page);
await page.waitForTimeout(4500);                 // 等首帧稳定、加载提示淡出
await shot(page, 'hero');
console.log('state', JSON.stringify(await state(page)));

await page.evaluate(() => window.__volc.erupt.erupt(0.8));
await page.waitForTimeout(700);
await shot(page, 'eruption');
await page.waitForTimeout(1900);
await shot(page, 'lava-sea');
await page.waitForTimeout(7000);
console.log('after eruption', JSON.stringify(await state(page)));

// 夜间喷发
await page.evaluate(() => { const a = window.__volc.app; a.setTime(0.94); a.ui.syncSlider('sl-time', 0.94); window.__volc.erupt.erupt(0.8); });
await page.waitForTimeout(1300);
await shot(page, 'night');
await page.evaluate(() => { const a = window.__volc.app; a.setTime(0.345); a.ui.syncSlider('sl-time', 0.345); window.__volc.app.resetIsland(); });

// 小龙：洞穴特写与唤醒
await page.evaluate(() => { window.__volc.hideHud(true); window.__volc.setCamera([-1.2, -1.2, 8.2], [-2.45, -1.9, 5]); });
await page.waitForTimeout(2600);
await shot(page, 'dragon');
await page.evaluate(() => { window.__volc.dragon.click(); window.__volc.resetCamera(); });
await page.waitForTimeout(2300);
await shot(page, 'dragon-fly');
await page.evaluate(() => window.__volc.hideHud(false));
await ctx.close();

// ── 演示模式：确定性 4 秒循环的四个时刻 ────────────────────────────────
{
  const c = await browser.newContext({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 1 });
  await serveCache(c);
  const p = await c.newPage();
  note(p, 'demo');
  await p.goto(pageUrl + '?demo=1', { waitUntil: 'load' });
  await ready(p);
  const names = ['demo-0.5', 'demo-1.6', 'demo-2.6', 'demo-3.6'];
  const times = [0.5, 1.6, 2.6, 3.6];
  for (let i = 0; i < times.length; i++) {
    const stats = await p.evaluate((t) => window.__volc.demoSeek(t), times[i]);
    await p.waitForTimeout(60);
    await shot(p, names[i]);
    console.log(names[i], JSON.stringify(stats));
  }
  console.log('demo ui hidden', await p.evaluate(() => getComputedStyle(document.querySelector('.card')).display === 'none' && document.body.classList.contains('demo')));
  await c.close();
}

// ── WebGL2 回退 ────────────────────────────────────────────────────────
{
  const c = await browser.newContext({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 1 });
  await serveCache(c);
  const p = await c.newPage();
  note(p, 'webgl');
  await p.goto(pageUrl + '?webgl=1', { waitUntil: 'load' });
  await ready(p);
  await p.waitForTimeout(3000);
  await shot(p, 'webgl');
  console.log('webgl label', await p.evaluate(() => document.getElementById('render-label').textContent), 'backend webgpu =', await p.evaluate(() => window.__volc.state().webgpu));
  await c.close();
}

// ── 手机 390×844 ───────────────────────────────────────────────────────
{
  const c = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await serveCache(c);
  const p = await c.newPage();
  note(p, 'mobile');
  await p.goto(pageUrl, { waitUntil: 'load' });
  await ready(p);
  await p.waitForTimeout(3500);
  await shot(p, 'mobile');
  await p.click('#card-head');
  await p.waitForTimeout(700);
  await shot(p, 'mobile-open');
  await c.close();
}

// ── 目录内嵌 ?embed=1：隐藏自身界面、不创建音频、场景铺满 ───────────────
{
  const c = await browser.newContext({ viewport: { width: 840, height: 944 }, deviceScaleFactor: 1 });
  await serveCache(c);
  const p = await c.newPage();
  note(p, 'embed');
  await p.goto(pageUrl + '?embed=1', { waitUntil: 'load' });
  await ready(p);
  await p.waitForTimeout(3000);
  await shot(p, 'embed');
  console.log('embed', JSON.stringify(await p.evaluate(() => ({
    cls: document.body.className,
    card: getComputedStyle(document.getElementById('card')).display,
    brand: getComputedStyle(document.querySelector('.brand')).display,
    corner: getComputedStyle(document.querySelector('.corner')).display,
    canvas: [document.getElementById('view').clientWidth, document.getElementById('view').clientHeight],
    audio: window.__volc.app.sound.ok,
    controls: !!window.__volc.controls,
    fit: +window.__volc.fit.toFixed(1),
  }))));
  await c.close();
}

// ── 目录页：默认 GPT 与 DeepSeek、ZCode 的版本链接 ──────────────────────
{
  const c = await browser.newContext({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 1 });
  await serveCache(c);
  const p = await c.newPage();
  note(p, 'catalog');
  const facts = () => p.evaluate(() => ({
    hash: location.hash,
    checked: (document.querySelector('input[name="work-model"]:checked') || {}).value,
    options: [...document.querySelectorAll('input[name="work-model"]')].map((r) => r.parentElement.textContent.trim()),
    radiosRow: (() => { const el = document.getElementById("model-options"); return el && el.closest(".fact") ? el.closest(".fact").querySelector(".fact-label").textContent.trim() : null; })(),
    modelTextVisible: !document.getElementById("fact-model").hidden,
    agentRowHasRadios: !!document.querySelector("#fact-agent-row input"),
    model: document.getElementById('fact-model').textContent,
    agent: (document.getElementById('fact-agent') || {}).textContent,
    duration: document.getElementById('fact-duration').textContent,
    tokens: document.getElementById('fact-tokens').textContent,
    poster: document.getElementById('poster').getAttribute('src'),
    standalone: document.getElementById('open-standalone').getAttribute('href'),
    iframe: document.getElementById('scene').getAttribute('src'),
  }));
  const catalog = 'file://' + path.join(root, '目录.html');
  await p.goto(catalog + '#volcano-island-playable', { waitUntil: 'load' });
  const first = await facts();
  await p.goto(catalog + '#volcano-island-playable:deepseek', { waitUntil: 'load' });
  await p.waitForFunction(() => document.querySelector('input[name="work-model"]:checked')?.value === 'deepseek');
  const old = await facts();
  await p.goto(catalog + '#volcano-island-zcode', { waitUntil: 'load' });
  await p.waitForTimeout(4500);
  const mine = await facts();
  const frame = p.frames().find((f) => f !== p.mainFrame());
  const frameInfo = await frame.evaluate(() => ({ cls: document.body.className, ready: !!(window.__volc && window.__volc.ready), audio: window.__volc.app.sound.ok }));
  await shot(p, 'catalog');
  console.log('catalog default', JSON.stringify(first));
  console.log('catalog deepseek', JSON.stringify(old));
  console.log('catalog zcode', JSON.stringify({ ...mine, frame: frameInfo }));
  const expect = (label, ok) => { if (!ok) { failed = true; logs.push(`[catalog][check] ${label} 不符合预期`); } };
  expect('作品主链接默认 GPT', first.checked === 'codex-sol' && first.model === 'GPT-6.2-Sol Ultra' && first.agent === 'Codex');
  expect('DeepSeek 专属链接', old.checked === 'deepseek' && old.model === 'DeepSeek V4.1 Flash 1017 Max' && old.agent === 'DeepSeek Harness' && old.tokens === '94.30M');
  expect('三个选项按模型名显示', JSON.stringify(first.options) === JSON.stringify(['DeepSeek V4.1 Flash 1017 Max', 'GLM-5.4 Max', 'GPT-6.2-Sol Ultra']));
  // 用户要求：单选切换的是模型，放在「模型」行；Agent 行只显示所选变体的 Agent
  expect('单选在模型行', mine.radiosRow === '模型' && mine.modelTextVisible === false && mine.agentRowHasRadios === false);
  expect('ZCode 变体信息', mine.checked === 'zcode' && mine.model === 'GLM-5.4 Max' && mine.agent === 'ZCode' && mine.duration === '4 小时 12 分' && mine.tokens === '100.50M');
  expect('ZCode 海报与地址', /hero-stage-zcode\.webp$/.test(mine.poster || '') && /index-zcode\.html$/.test(mine.standalone || '') && /index-zcode\.html\?embed=1$/.test(mine.iframe || ''));
  expect('内嵌帧已就绪', frameInfo.ready && /\bembed\b/.test(frameInfo.cls) && frameInfo.audio === false);
  await c.close();
}

// ── 沙盒 iframe：没有 allow-same-origin，存储被阻止 ──────────────────────
{
  const server = http.createServer((req, res) => {
    const u = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (u === '/__sandbox') {
      res.setHeader('content-type', 'text/html; charset=utf-8');
      res.end('<!doctype html><meta charset="utf-8"><style>html,body{margin:0;height:100%;background:#111}iframe{border:0;width:100%;height:100%;display:block}</style>' +
        '<iframe sandbox="allow-scripts allow-pointer-lock" src="/works/volcano-island/index-zcode.html"></iframe>');
      return;
    }
    const file = path.join(root, u);
    if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.statusCode = 404; res.end('not found'); return; }
    res.setHeader('content-type', { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript' }[path.extname(file)] || 'application/octet-stream');
    fs.createReadStream(file).pipe(res);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const c = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  await serveCache(c);
  const p = await c.newPage();
  note(p, 'sandbox');
  await p.goto(`http://127.0.0.1:${server.address().port}/__sandbox`, { waitUntil: 'load' });
  const frame = p.frames().find((f) => f !== p.mainFrame());
  await frame.waitForFunction(() => window.__volc && window.__volc.ready, null, { timeout: 90000 });
  await p.waitForTimeout(3000);
  await shot(p, 'sandbox');
  console.log('sandbox', JSON.stringify(await frame.evaluate(() => {
    let ls; try { localStorage.getItem('x'); ls = 'accessible'; } catch (e) { ls = e.name; }
    window.__volc.ui.setBest(3);            // 触发一次存储写入，应被 try/catch 接住
    return { localStorage: ls, best: document.getElementById('best').textContent, label: document.getElementById('render-label').textContent };
  })));
  await c.close();
  server.close();
}

await browser.close();
fs.writeFileSync(path.join(rawDir, 'console.log'), logs.join('\n') || '(no console output)');
console.log(logs.length ? [...new Set(logs)].join('\n') : '(no console output)');
console.log(failed ? 'FAILED: see console.log' : 'console clean');

// ── 预览图：1600×1000 加载图 + 260×260 缩略图（文件名带 -zcode，不覆盖同目录另一变体）──
try {
  fs.mkdirSync(previewDir, { recursive: true });
  const hero = path.join(rawDir, 'hero.png');
  execFileSync('magick', [hero, '-quality', '82', path.join(previewDir, 'hero-stage-zcode.webp')]);
  execFileSync('magick', [hero, '-resize', '260x260^', '-gravity', 'center', '-extent', '260x260', '-quality', '82', path.join(previewDir, 'hero-thumb-zcode.webp')]);
  console.log('preview →', previewDir);
} catch (e) {
  console.log('magick 不可用，跳过 preview webp');
}
console.log('done →', rawDir);
process.exit(failed ? 1 : 0);
