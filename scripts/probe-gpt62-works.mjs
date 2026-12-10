/**
 * 探测 GPT-6.2 作品能否在无头 Chromium 里渲染，并各取一帧静帧。
 * 用法：node scripts/probe-gpt62-works.mjs [--only=slug,slug] [--out=目录] [--jobs=3]
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { launchBrowser } from './browser.mjs';
import { GPT62_WORKS } from './gpt62-works.mjs';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (name, fallback) => {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : fallback;
};
const only = arg('only', '');
const jobs = Number(arg('jobs', '3'));
const OUT_DIR = path.resolve(REPO_ROOT, arg('out', '临时产物/showreel-gpt62-scratch/probe'));
fs.mkdirSync(OUT_DIR, { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.wasm': 'application/wasm',
};

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const cleanUrl = decodeURIComponent((req.url || '/').split('?')[0]);
      const filePath = path.join(REPO_ROOT, cleanUrl);
      if (!filePath.startsWith(REPO_ROOT) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        res.writeHead(404); res.end('Not found'); return;
      }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(filePath).toLowerCase()] || 'application/octet-stream' });
      fs.createReadStream(filePath).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port }));
  });
}

// 虚拟时钟：performance.now / Date.now / requestAnimationFrame 都由录制端推进
export const CLOCK_INIT = `
  (() => {
    const realRAF = window.requestAnimationFrame.bind(window);
    const baseDate = 1796390000000;
    let now = 0;
    const queue = [];
    performance.now = () => now;
    Date.now = () => baseDate + now;
    window.requestAnimationFrame = (cb) => { queue.push(cb); return queue.length; };
    window.cancelAnimationFrame = () => {};
    window.__realRAF = realRAF;
    window.__clock = {
      advance(ms) { now += ms; const run = queue.splice(0); for (const cb of run) cb(now); },
      redraw() { const run = queue.splice(0); for (const cb of run) cb(now); },
      pending() { return queue.length; },
      now() { return now; },
    };
  })();
`;

// 只留 WebGL / WebGPU 画布（及其祖先链），其余界面元素隐藏
export const ISOLATE_CANVAS = `
  (() => {
    const canvases = Array.from(document.querySelectorAll('canvas'));
    const isGL = (c) => { try { return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; } };
    let target = canvases.find(isGL);
    let kind = target ? 'webgl' : '';
    if (!target) {
      try { target = canvases.find((c) => !!c.getContext('webgpu')); } catch {}
      if (target) kind = 'webgpu';
    }
    if (!target && canvases.length) { target = canvases[0]; kind = 'canvas'; }
    const style = document.createElement('style');
    style.textContent = '*, *::before, *::after { visibility: hidden !important; }';
    document.head.appendChild(style);
    if (target) {
      let node = target;
      while (node && node.nodeType === 1) {
        node.style.setProperty('visibility', 'visible', 'important');
        node = node.parentElement;
      }
    }
    const gl = target && kind === 'webgl' ? (target.getContext('webgl2') || target.getContext('webgl')) : null;
    let renderer = '';
    if (gl) {
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      renderer = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    }
    return {
      kind, canvases: canvases.length,
      size: target ? [target.width, target.height] : null,
      cssSize: target ? [target.clientWidth, target.clientHeight] : null,
      renderer,
      pending: window.__clock ? window.__clock.pending() : -1,
    };
  })();
`;

const targets = only ? GPT62_WORKS.filter((w) => only.split(',').includes(w.slug) || only.split(',').includes(w.slug + '@' + w.file)) : GPT62_WORKS;
const results = [];

async function probeOne(browser, port, work, index) {
  const id = work.file === 'index.html' ? work.slug : `${work.slug}@${work.file.replace(/^index-|\.html$/g, '')}`;
  const t0 = Date.now();
  const context = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  await context.addInitScript(CLOCK_INIT);
  const page = await context.newPage();
  const logs = [];
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) logs.push(`[${m.type()}] ${m.text().slice(0, 200)}`); });
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message.slice(0, 200)}`));
  page.on('requestfailed', (r) => logs.push(`[requestfailed] ${r.url().slice(0, 120)}`));
  let info = null;
  let status = 'ok';
  try {
    await page.goto(`http://127.0.0.1:${port}/works/${work.slug}/${work.file}`, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForSelector('canvas', { timeout: 20000 });
    await page.waitForTimeout(2500);
    info = await page.evaluate(ISOLATE_CANVAS);
    const step = (n) => page.evaluate(({ n, ms }) => { for (let i = 0; i < n; i++) window.__clock.advance(ms); }, { n, ms: 1000 / 30 });
    await step(15);
    await page.waitForTimeout(300);
    await step(75);
    await page.evaluate(() => new Promise((r) => window.__realRAF(() => window.__realRAF(r))));
    await page.screenshot({ path: path.join(OUT_DIR, `${String(index).padStart(2, '0')}_${id}.jpg`), type: 'jpeg', quality: 88 });
  } catch (err) {
    status = 'FAIL: ' + String(err.message || err).split('\n')[0].slice(0, 160);
  }
  await context.close();
  const dt = ((Date.now() - t0) / 1000).toFixed(1);
  const line = `${status === 'ok' ? '✓' : '✗'} ${String(index).padStart(2, '0')} ${id.padEnd(42)} ${(info?.kind || '-').padEnd(7)} ${info?.size ? info.size.join('x') : '-'} ${dt}s ${status === 'ok' ? '' : status}`;
  console.log(line + (logs.length ? `\n    ${logs.slice(0, 3).join(' | ')}` : ''));
  results.push({ index, id, slug: work.slug, file: work.file, tier: work.tier, status, info, logs: logs.slice(0, 8), seconds: Number(dt) });
}

const { server, port } = await startServer();
const browser = await launchBrowser({
  headless: true,
  args: ['--use-gl=angle', '--use-angle=metal', '--enable-webgl', '--enable-unsafe-webgpu', '--ignore-gpu-blocklist',
    '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--autoplay-policy=no-user-gesture-required'],
});
try {
  const queue = targets.map((w, i) => ({ w, i }));
  const worker = async () => { while (queue.length) { const { w, i } = queue.shift(); await probeOne(browser, port, w, i); } };
  await Promise.all(Array.from({ length: Math.max(1, jobs) }, worker));
} finally {
  await browser.close();
  server.close();
}
results.sort((a, b) => a.index - b.index);
fs.writeFileSync(path.join(OUT_DIR, 'probe.json'), JSON.stringify(results, null, 2));
const failed = results.filter((r) => r.status !== 'ok');
console.log(`\nprobed ${results.length}, failed ${failed.length}`);
