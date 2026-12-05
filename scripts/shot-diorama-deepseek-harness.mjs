/**
 * DeepSeek Harness 版 Diorama 作品的截图与打开验证。
 *
 * 对每个作品打开 works/<id>-deepseek-harness-m4-max/index.html（file://），
 * 等 WebGL 首帧出来后截桌面 1600×1000 与 390px 窄屏两张图，同时记录
 * 控制台报错、页面异常、失败请求和 4xx/5xx 响应，以及是否有横向溢出。
 * 目录封面（hero-thumb / hero-stage）仍由 rebuild-covers.mjs 统一生成。
 *
 * 用法：node scripts/shot-diorama-deepseek-harness.mjs [作品id ...]
 * 输出：shots/<id>__deepseek-harness-m4-max/{desktop,narrow-390}.png 与 report.json（本机产物）
 */
import { launchBrowser } from './browser.mjs';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const VARIANT = 'deepseek-harness-m4-max';
const DEFAULT_IDS = ['autumn-treetop-bookstore', 'sakura-tram-corner', 'cloud-airship-greenhouse', 'deep-sea-dome-base'];
const ids = process.argv.slice(2).filter((arg) => !arg.startsWith('--'));
const works = ids.length ? ids : DEFAULT_IDS;
const WAIT_MS = 6200;

function installDrawProbe() {
  window.__glDraws = 0;
  window.__glWanted = false;
  const getContext = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
    if (typeof type === 'string' && /webgl/i.test(type)) window.__glWanted = true;
    return getContext.call(this, type, ...rest);
  };
  for (const name of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) {
    for (const Proto of [globalThis.WebGLRenderingContext, globalThis.WebGL2RenderingContext]) {
      const original = Proto?.prototype[name];
      if (!original) continue;
      Proto.prototype[name] = function (...args) { window.__glDraws += 1; return original.apply(this, args); };
    }
  }
}

const browser = await launchBrowser({
  headless: true,
  args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=metal', '--ignore-gpu-blocklist']
});

let failed = 0;
for (const id of works) {
  const file = path.join(ROOT, 'works', `${id}-${VARIANT}`, 'index.html');
  const outDir = path.join(ROOT, 'shots', `${id}__${VARIANT}`);
  fs.mkdirSync(outDir, { recursive: true });
  const report = { id, variant: VARIANT, file: path.relative(ROOT, file), consoleErrors: [], pageErrors: [], failedRequests: [], badResponses: [], views: [] };

  for (const view of [{ name: 'desktop', width: 1600, height: 1000 }, { name: 'narrow-390', width: 390, height: 844 }]) {
    const page = await browser.newPage({ viewport: { width: view.width, height: view.height } });
    page.on('console', (msg) => { if (msg.type() === 'error') report.consoleErrors.push(msg.text()); });
    page.on('pageerror', (error) => report.pageErrors.push(String(error).slice(0, 300)));
    page.on('requestfailed', (req) => report.failedRequests.push(`${req.url()} ${req.failure()?.errorText || ''}`));
    page.on('response', (res) => { if (res.status() >= 400) report.badResponses.push(`${res.status()} ${res.url()}`); });
    await page.addInitScript(installDrawProbe);
    await page.goto(`file://${file}`, { waitUntil: 'load', timeout: 45000 });
    await page.waitForFunction(() => !window.__glWanted || window.__glDraws > 0, { timeout: 30000, polling: 500 }).catch(() => {});
    await page.waitForTimeout(WAIT_MS);
    const shot = path.join(outDir, `${view.name}.png`);
    await page.screenshot({ path: shot });
    const metrics = await page.evaluate(() => ({
      title: document.title,
      canvas: [...document.querySelectorAll('canvas')].map((c) => ({ width: c.width, height: c.height })),
      glDraws: window.__glDraws,
      scrollWidth: document.documentElement.scrollWidth,
      scrollHeight: document.documentElement.scrollHeight,
      innerWidth,
      innerHeight,
      externalRequests: performance.getEntriesByType('resource').map((r) => r.name).filter((n) => !n.startsWith('file:') && !n.startsWith('data:') && !n.startsWith('blob:'))
    }));
    report.views.push({ view: view.name, screenshot: path.relative(ROOT, shot), ...metrics });
    await page.close();
  }

  fs.writeFileSync(path.join(outDir, 'report.json'), JSON.stringify(report, null, 1));
  const problems = report.consoleErrors.length + report.pageErrors.length + report.failedRequests.length + report.badResponses.length;
  const overflow = report.views.some((v) => v.scrollWidth > v.innerWidth || v.scrollHeight > v.innerHeight);
  const noFrame = report.views.some((v) => v.glDraws === 0);
  const external = report.views.flatMap((v) => v.externalRequests);
  if (problems || overflow || noFrame) failed += 1;
  console.log(`${id}: 报错 ${problems}，横向/纵向溢出 ${overflow ? '有' : '无'}，首帧 ${noFrame ? '缺失' : '正常'}，外部请求 ${external.length}${external.length ? `（${external.join(', ')}）` : ''}`);
  for (const line of [...report.consoleErrors, ...report.pageErrors, ...report.failedRequests, ...report.badResponses]) console.log(`  ${line}`);
}

await browser.close();
process.exit(failed ? 1 : 0);
