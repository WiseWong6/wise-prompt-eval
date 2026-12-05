/**
 * 机芯爆炸图（独立单文件静态作品）· 截图回归 + 目录预览图
 * 1920×1080 设计画布整图 + 中央局部放大；同时读出页面自检数据（零件数、标注数、引线交叉）。
 * `node scripts/shot-movement.mjs preview` 另外生成 works/movement-exploded-view/preview/ 下的
 * hero-stage.webp（1600×1000）与 hero-thumb.webp（260×260 居中裁切）。
 * 依赖 Playwright 的无头 Chromium（直接 file:// 加载，无外部资源）。
 */
import { chromium, launchBrowser } from './browser.mjs';
import fs from 'node:fs';
import path from 'node:path';

// 浏览器由 browser.mjs 统一解析：本地 Playwright 优先，缺失时回退系统 Chrome。
const root = process.cwd();
const pageUrl = 'file://' + path.join(root, 'works/movement-exploded-view/index.html');
const stamp = new Date().toISOString().slice(11, 19).replace(/:/g, '');   // 每次渲染独立目录，避免读到旧图
const rawDir = path.join(root, 'shots/movement', stamp + (process.argv.includes('detail') ? '-detail' : ''));
fs.mkdirSync(rawDir, { recursive: true });

const browser = await launchBrowser({ headless: true });
const logs = [];
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
page.on('pageerror', (e) => logs.push('[pageerror] ' + e.message + ' | ' + String(e.stack).replace(/\n/g, ' <= ')));
page.on('request', (r) => { if (!r.url().startsWith('file:')) logs.push(`[network] ${r.url()}`); });

const t0 = Date.now();
await page.goto(pageUrl, { waitUntil: 'load' });
const info = await page.evaluate(() => {
  const svg = document.getElementById('art');
  const texts = [...svg.querySelectorAll('text')].map((t) => {
    const b = t.getBBox();
    return { s: t.textContent, x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) };
  });
  const out = texts.filter((t) => t.x < 0 || t.x + t.w > 1920 || t.y < 0 || t.y + t.h > 1080);
  return {
    mv: window.__mv,
    nodes: svg.querySelectorAll('*').length,
    outOfCanvasText: out,
    leftCount: texts.filter((t) => t.x < 960).length,
    rightCount: texts.filter((t) => t.x > 960).length,
    leftMinX: Math.min(...texts.filter((t) => t.x < 960).map((t) => t.x)),
    rightMaxX: Math.max(...texts.filter((t) => t.x > 960).map((t) => t.x + t.w)),
    stage: document.getElementById('stage').getBoundingClientRect().toJSON(),
    file: location.href
  };
});
const elapsed = Date.now() - t0;
await page.screenshot({ path: path.join(rawDir, 'full.png') });
// 中央局部（3 倍像素密度）便于看细节：node scripts/shot-movement.mjs detail
const crops = JSON.parse(process.argv.slice(2).find((v) => v.startsWith('[')) || 'null') || [
  ['d1-top', 820, 30, 300, 290], ['d2-motion', 900, 270, 330, 130], ['d3-plate', 840, 380, 280, 210],
  ['d4-lower', 840, 570, 280, 250], ['d5-case', 840, 800, 300, 260]
];
if (process.argv.includes('detail')) {
  const page3 = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 3 });
  await page3.goto(pageUrl, { waitUntil: 'load' });
  for (const [name, x, y, w, h] of crops) await page3.screenshot({ path: path.join(rawDir, name + '.png'), clip: { x, y, width: w, height: h } });
  await page3.close();
}
// 预览图：1600×1000 加载图 + 260×260 居中缩略图（接入收藏目录用）
if (process.argv.includes('preview')) {
  const ctx2 = await browser.newContext({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 1 });
  const p2 = await ctx2.newPage();
  await p2.goto(pageUrl, { waitUntil: 'load' });
  await p2.waitForTimeout(300);
  const stagePng = path.join(rawDir, 'stage-1600.png');
  await p2.screenshot({ path: stagePng });
  await ctx2.close();
  const { execFileSync } = await import('node:child_process');
  const dir = path.join(root, 'works/movement-exploded-view/preview');
  fs.mkdirSync(dir, { recursive: true });
  execFileSync('magick', [stagePng, '-quality', '82', path.join(dir, 'hero-stage.webp')]);
  execFileSync('magick', [stagePng, '-gravity', 'center', '-crop', '260x260+0+0', '+repage', '-quality', '82', path.join(dir, 'hero-thumb.webp')]);
  console.log('preview ->', dir);
}
await browser.close();

console.log(JSON.stringify(info, null, 1));
console.log('elapsed ms', elapsed);
console.log('shots ->', rawDir);
console.log(logs.join('\n') || '(console clean)');
