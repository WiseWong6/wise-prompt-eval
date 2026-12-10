/**
 * 用固定步长录制「无尽微缩街景」，供 showreel 使用。
 *
 * 场景平时按真实流逝时间推进模拟（单帧最多 0.05 秒）。无头录制时每截一屏要等上百毫秒，
 * 场景趁这段时间多跑了几步，截下来的帧再按 30 帧回放就会快 2–3 倍。
 * 这里先按空格暂停场景自己的时钟，每截一帧前调用场景自带的 window.__forge.step(秒)，
 * 每帧推进的模拟时间只由步长决定，回放速度恒定且没有重复帧。
 *
 * 用法：node scripts/record-street-stepped.mjs [--speed=1] [--frames=108] [--out=<mp4>]
 *   --speed  相对真实速度的倍率，1 为原速，0.8 即慢两成
 *   --frames 截帧数，按 30 帧回放；108 帧约 3.6 秒
 *   --out    输出路径，默认写到 showreel-gemini4neon-3x4/assets/clips_v7/
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { launchBrowser } from './browser.mjs';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const WORK_ID = 'endless-miniature-street';
const FPS = 30;
const W = 1080;
const H = 1440;
const WARMUP_MS = 2800;

const arg = (name, fallback) => {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : fallback;
};
const speed = Number(arg('speed', '1'));
const frames = Number(arg('frames', '108'));
const outMp4 = path.resolve(REPO_ROOT, arg('out', `showreel-gemini4neon-3x4/assets/clips_v7/${WORK_ID}.mp4`));
if (!(speed > 0 && speed <= 2)) throw new Error('--speed 需在 (0, 2] 之内');
if (!(frames >= 2)) throw new Error('--frames 至少为 2');
const stepSeconds = speed / FPS;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.wasm': 'application/wasm',
};

// 只读静态服务：场景是单文件页面，需要经 HTTP 打开
function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const cleanUrl = (req.url || '/').split('?')[0];
      const filePath = path.join(REPO_ROOT, decodeURIComponent(cleanUrl));
      if (!filePath.startsWith(REPO_ROOT) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      if (cleanUrl === `/works/${WORK_ID}/index.html`) {
        const html = fs.readFileSync(filePath, 'utf8');
        const marker = 'function updateCamera(dt) {';
        if (!html.includes(marker)) throw new Error('找不到街景相机更新入口');
        res.writeHead(200, { 'Content-Type': MIME['.html'] });
        res.end(html.replace(marker, `${marker}\n      window.__recordStreetCamera = camera;\n      if (window.__recordFixedCamera) return;`));
        return;
      }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(filePath).toLowerCase()] || 'application/octet-stream' });
      fs.createReadStream(filePath).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port }));
  });
}

const shot = (page) => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
const simTime = (page) => page.evaluate(() => window.__forge.getStats().simTime);

async function record() {
  fs.mkdirSync(path.dirname(outMp4), { recursive: true });
  const { server, port } = await startServer();
  const browser = await launchBrowser({
    headless: true,
    args: [
      '--use-gl=angle',
      '--use-angle=metal',
      '--enable-webgl',
      '--enable-unsafe-webgpu',
      '--ignore-gpu-blocklist',
      '--disable-background-timer-throttling',
      '--disable-renderer-backgrounding',
    ],
  });
  const tStart = Date.now();
  try {
    const context = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    await page.goto(`http://127.0.0.1:${port}/works/${WORK_ID}/index.html`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForSelector('canvas', { timeout: 60000 });
    await page.waitForFunction(() => window.__forge && window.__forge.getStats, null, { timeout: 60000 });
    await page.waitForTimeout(WARMUP_MS);
    await page.addStyleTag({
      content: '#corner-badge, #forge-toggle, #forge-panel, #steer-controls, #loader { display: none !important; }',
    });

    // 空格暂停后，模拟时间不应再随真实时间变化
    await page.keyboard.press('Space');
    const pausedAt = await simTime(page);
    await page.waitForTimeout(600);
    const pausedLater = await simTime(page);
    if (pausedLater !== pausedAt) throw new Error(`场景没有暂停：simTime ${pausedAt} -> ${pausedLater}`);
    console.log(`backend=${await page.evaluate(() => window.__forge.getBackend())} paused at simTime=${pausedAt.toFixed(3)}`);

    // 固定机位：保留街道前进和骑行动画，停止鼠标环视及相机呼吸。
    await page.evaluate(() => { window.__recordFixedCamera = true; });

    const ff = spawn('ffmpeg', [
      '-y',
      '-f', 'image2pipe',
      '-vcodec', 'mjpeg',
      '-framerate', String(FPS),
      '-i', '-',
      '-c:v', 'libx264',
      '-preset', 'fast',
      '-crf', '15',
      '-pix_fmt', 'yuv420p',
      '-g', '10',
      '-keyint_min', '10',
      '-movflags', '+faststart',
      '-an',
      outMp4,
    ], { stdio: ['pipe', 'ignore', 'pipe'] });
    let ffErr = '';
    ff.stderr.on('data', (d) => { ffErr += d.toString(); });

    let prevSize = 0;
    let retries = 0;
    const cameraSamples = [];
    for (let i = 0; i < frames; i++) {
      await page.evaluate((s) => window.__forge.step(s), stepSeconds);
      await shot(page);
      let { data } = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 94 });
      let buf = Buffer.from(data, 'base64');

      // 合成器偶发丢帧时截图会明显变小，重截同一帧即可；模拟已暂停，画面状态不变
      let guard = 0;
      while (prevSize > 0 && buf.length < prevSize * 0.72 && guard < 3) {
        guard++;
        retries++;
        await shot(page);
        ({ data } = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 94 }));
        buf = Buffer.from(data, 'base64');
      }
      prevSize = buf.length;
      cameraSamples.push(await page.evaluate(() => {
        const camera = window.__recordStreetCamera;
        return { position: camera.position.toArray(), quaternion: camera.quaternion.toArray() };
      }));

      if (!ff.stdin.write(buf)) {
        await new Promise((r) => ff.stdin.once('drain', r));
      }
    }
    const simEnd = await simTime(page);

    ff.stdin.end();
    await new Promise((resolve, reject) => {
      ff.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`ffmpeg ${code}: ${ffErr.slice(-300)}`))));
    });
    const cameraDir = path.join(REPO_ROOT, '临时产物', 'record-dioramas', path.basename(path.dirname(outMp4)));
    fs.mkdirSync(cameraDir, { recursive: true });
    fs.writeFileSync(path.join(cameraDir, `${WORK_ID}.camera.json`), JSON.stringify({
      scene: WORK_ID, fps: FPS, frames, mode: 'fixed-street', simulationSeconds: simEnd - pausedAt,
      samples: cameraSamples,
    }));
    await context.close();

    const seconds = frames / FPS;
    console.log(
      `✓ ${outMp4}\n  ${W}x${H} ${frames} 帧 / ${seconds.toFixed(2)} 秒，速度 ${speed}x，` +
      `模拟推进 ${(simEnd - pausedAt).toFixed(2)} 秒，重截 ${retries} 次，用时 ${((Date.now() - tStart) / 1000).toFixed(1)} 秒`
    );
  } finally {
    await browser.close();
    server.close();
  }
}

record().catch((err) => {
  console.error(err);
  process.exit(1);
});
