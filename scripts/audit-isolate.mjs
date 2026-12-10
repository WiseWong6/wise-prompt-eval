// 逐个作品加载页面、执行界面隐藏，列出仍然可见、又不属于画面画布的元素（用来查漏掉的界面）。
// 用法：node scripts/audit-isolate.mjs [--only=id,id]
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { launchBrowser } from './browser.mjs';
import { GPT62_WORKS } from './gpt62-works.mjs';
import { ISOLATE, ISOLATE_LIGHT } from './record-isolate.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (name, fallback) => {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : fallback;
};
const only = arg('only', '').split(',').filter(Boolean);
const SKIP = new Set(['movement-exploded-view@sol', 'living-asteroid']);
const workId = (w) => (w.file === 'index.html' ? w.slug : `${w.slug}@${w.file.replace(/^index-|\.html$/g, '')}`);
const works = GPT62_WORKS.map((w) => ({ id: workId(w), slug: w.slug, file: w.file })).filter((w) => !SKIP.has(w.id) && (!only.length || only.includes(w.id)));

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.mjs': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.wasm': 'application/wasm' };
const server = http.createServer((req, res) => {
  const cleanUrl = decodeURIComponent((req.url || '/').split('?')[0]);
  const filePath = path.join(ROOT, cleanUrl);
  if (!filePath.startsWith(ROOT) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) { res.writeHead(404); res.end('Not found'); return; }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(filePath).toLowerCase()] || 'application/octet-stream' });
  fs.createReadStream(filePath).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;

// 仍然可见、且不在画面画布祖先链上的元素：有底色 / 边框 / 文字，或是 svg / 图片 / 视频 / 小画布
const AUDIT = `
  (() => {
    const vw = window.innerWidth, vh = window.innerHeight, area = vw * vh;
    const box = (el) => el.getBoundingClientRect();
    const shown = (el) => { const cs = getComputedStyle(el); return cs.visibility !== 'hidden' && cs.display !== 'none'; };
    const bigCanvas = Array.from(document.querySelectorAll('canvas')).filter((c) => { const r = box(c); return r.width * r.height >= area * 0.2; });
    const chain = new Set();
    for (const c of bigCanvas) { let n = c; while (n) { chain.add(n); n = n.parentElement; } }
    const kind = (el) => {
      const cs = getComputedStyle(el);
      const paint = (cs.backgroundColor && cs.backgroundColor !== 'rgba(0, 0, 0, 0)') || cs.backgroundImage !== 'none' ||
        ['Top', 'Right', 'Bottom', 'Left'].some((s) => parseFloat(cs['border' + s + 'Width']) > 0 && cs['border' + s + 'Style'] !== 'none');
      const media = ['svg', 'img', 'canvas', 'video', 'picture', 'iframe'].includes(el.tagName.toLowerCase());
      const text = Array.from(el.childNodes).some((n) => n.nodeType === 3 && n.nodeValue.trim());
      return paint ? 'paint' : media ? 'media' : text ? 'text' : '';
    };
    const out = [];
    for (const el of document.body.querySelectorAll('*')) {
      if (chain.has(el) || !shown(el)) continue;
      const r = box(el);
      if (r.width < 1 || r.height < 1) continue;
      const k = kind(el);
      if (!k) continue;
      // 祖先里已经有同样大小、同样会被报出的元素时，只报最外层
      let skip = false;
      for (let p = el.parentElement; p && !chain.has(p); p = p.parentElement) {
        if (!shown(p)) continue;
        const pr = box(p);
        if (Math.abs(pr.width - r.width) < 2 && Math.abs(pr.height - r.height) < 2 && kind(p)) { skip = true; break; }
      }
      if (skip) continue;
      out.push(k + ':' + el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (el.getAttribute('class') ? '.' + el.getAttribute('class').split(/\s+/).join('.') : '') + ' @' + Math.round(r.left) + ',' + Math.round(r.top) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height));
    }
    return out;
  })();
`;

const browser = await launchBrowser({
  headless: true,
  args: ['--use-gl=angle', '--use-angle=metal', '--enable-webgl', '--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--autoplay-policy=no-user-gesture-required'],
});
const report = [];
try {
  const queue = [...works];
  const worker = async () => {
    while (queue.length) {
      const w = queue.shift();
      const context = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
      const page = await context.newPage();
      let items = [];
      try {
        await page.goto(`http://127.0.0.1:${port}/works/${w.slug}/${w.file}`, { waitUntil: 'domcontentloaded', timeout: 30000 });
        await page.waitForSelector('canvas', { timeout: 20000 });
        await page.waitForTimeout(2600);
        const info = await page.evaluate(ISOLATE);
        await page.mouse.move(960, 540);
        await page.mouse.move(980, 560);
        await page.waitForTimeout(200);
        await page.evaluate(ISOLATE_LIGHT);
        items = await page.evaluate(AUDIT);
        report.push({ ...w, info, items });
      } catch (err) {
        report.push({ ...w, error: String(err.message || err).split('\n')[0].slice(0, 160), items: [] });
      }
      await context.close();
    }
  };
  await Promise.all(Array.from({ length: 3 }, worker));
} finally {
  await browser.close();
  server.close();
}
report.sort((a, b) => a.id.localeCompare(b.id));
fs.writeFileSync(path.join(ROOT, '临时产物/v4-fit/audit.json'), JSON.stringify(report, null, 1));
let clean = 0;
for (const r of report) {
  if (!r.items.length) { clean++; continue; }
  console.log(`${r.id}${r.error ? '  [错误] ' + r.error : ''}`);
  for (const it of r.items.slice(0, 12)) console.log('    ' + it);
  if (r.items.length > 12) console.log(`    … 共 ${r.items.length} 个`);
}
console.log(`
${report.length} 个作品；没有残留界面 ${clean} 个，有残留 ${report.length - clean} 个`);
