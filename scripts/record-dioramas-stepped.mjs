/**
 * 用虚拟时钟录制微缩场景，供 showreel 使用（无尽微缩街景另有 record-street-stepped.mjs）。
 *
 * 场景平时用 requestAnimationFrame + THREE.Clock 按真实流逝时间驱动。无头录制时每截一屏要
 * 100–300 毫秒不等，场景的时钟在这段时间里走了不等长的时间，回放时旋转就会忽快忽慢。
 * 这里在页面加载前接管 performance.now()：它只在录制端推进时按固定步长前进，
 * 场景自己的 rAF 循环被拦下，改由录制端逐帧调度，所以每帧经过的模拟时间完全相等。
 *
 * 取景与调色补丁沿用 Antigravity 的 record-harmonized-v4.mjs（只在内存里改，works/ 下的原文件不动）。
 * 默认以 2 倍像素比录制；局部表面修复的七个场景用 3 倍空间采样、每帧 4 次时间采样，
 * 无损截图后合成为一帧，再缩小回目标尺寸，减少运镜中细线和纹理的跳闪。
 *
 * 相机直接按帧号设置环绕角，固定目标、距离和仰角；不再边录边拖鼠标或累积惯性。
 * 用法：node scripts/record-dioramas-stepped.mjs [--only=id,id] [--out=clips_v9] [--scale=3] [--samples=4]
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { launchBrowser } from './browser.mjs';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FPS = 30;
const STEP_MS = 1000 / FPS;
// 这些场景包含自定义描边/玻璃或反射通道，不能强制混用对数深度。
// 保留原生深度设置，并提高细栏杆、纹理和透明层的空间采样；原作品不改。
const SURFACE_FIX = new Set([
  'clocktower-tram-station', 'canal-side-restaurant', 'cloud-airship-greenhouse',
  'mountain-city-block', 'rainy-night-konbini', 'attic-music-studio', 'deep-sea-dome-base',
]);

const SCENES = [
  { id: 'autumn-treetop-bookstore', w: 1080, h: 1440, frames: 108, wheelOut: 140, orbitDirection: 1, bgCss: '#ebe7df',
    patches: [['bg:15132900', 'bg:15460319']] },
  { id: 'clocktower-tram-station', w: 1080, h: 1440, frames: 108, wheelOut: 110, orbitDirection: -1, bgCss: '#eae5dc',
    patches: [['"#d9c1c2"', '"#eae5dc"'], ['"#c8aeb4"', '"#e1dbd1"'], ['"#e1c9c8"', '"#eeeae2"'], ['"#bca1a7"', '"#dad3c9"'], ['"#f4dfd6"', '"#f6efe5"']] },
  { id: 'giant-treehouse', w: 1080, h: 1440, frames: 108, wheelOut: 60, orbitDirection: 1,
    bgCss: 'linear-gradient(180deg, #d7e3dc 0%, #e7eee9 55%, #e3eae5 100%)',
    patches: [['"#1f5b6b"', '"#d4e1da"'], ['"#347c86"', '"#dde8e2"'], ['"#5a9fa0"', '"#e7efe9"'], ['"#86c0ba"', '"#ecece4"'], ['"#a6d3ca"', '"#e3e9e3"'], ['"#d8f3e3"', '"#f6f4ea"']] },
  { id: 'sakura-tram-corner', w: 1080, h: 720, frames: 126, wheelOut: 60, orbitDirection: -1,
    bgCss: 'radial-gradient(circle at 50% 48%, #edf0f3 0%, #e4e9ee 62%, #dce2e8 100%)', patches: [] },
  { id: 'canal-side-restaurant', w: 1080, h: 720, frames: 126, wheelOut: 50, orbitDirection: 1, bgCss: '#e4eaee',
    patches: [['"#cfdce8"', '"#e4eaee"'], ['"#bfd0e0"', '"#dde5eb"'], ['"#dbe6f0"', '"#ecf1f4"'], ['"#c3d1de"', '"#dce4ea"']] },
  { id: 'amalfi-in-suitcase', w: 1080, h: 720, frames: 126, wheelOut: 115, orbitDirection: -1, bgCss: '#f3efe7',
    patches: [['15789542', '16513777'], ['16118507', '16579831'], ['15723748', '16447987'], ['15131095', '15987180']] },
  { id: 'island-lighthouse', w: 1080, h: 720, frames: 126, wheelOut: 85, orbitDirection: 1, bgCss: '#ece8df',
    patches: [['vec3(0.953, 0.896, 0.910)', 'vec3(0.945, 0.930, 0.902)'], ['vec3(0.866, 0.806, 0.828)', 'vec3(0.884, 0.866, 0.834)'], ['vec3(0.014, 0.010, 0.012)', 'vec3(0.010, 0.011, 0.012)']] },
  { id: 'cloud-airship-greenhouse', w: 1080, h: 720, frames: 126, wheelOut: 65, orbitDirection: 1, bgCss: '#eae8e1',
    patches: [['15394525', '15395041']] },
  { id: 'cloud-railway-bridge', w: 1080, h: 720, frames: 126, wheelOut: 145, orbitDirection: -1,
    bgCss: 'linear-gradient(180deg, #c6d6e4 0%, #e4e8ec 52%, #efe7db 100%)',
    patches: [['"#5287c2"', '"#b9cde0"'], ['"#86b1db"', '"#cedce8"'], ['"#cad4df"', '"#e4e8ec"'], ['"#f7cea7"', '"#efe5d8"'], ['"#fbe0c4"', '"#f2eae0"'], ['"#ffe0b0"', '"#f7ebd9"']] },
  { id: 'snowy-onsen-inn', w: 1080, h: 1440, frames: 108, wheelOut: 165, orbitDirection: -1, bgCss: '#081226',
    patches: [['"#091834"', '"#081329"'], ['"#050d22"', '"#060e20"'], ['"#10254d"', '"#0f2144"'], ['"#07132b"', '"#071126"']] },
  { id: 'mountain-city-block', w: 1080, h: 1440, frames: 108, wheelOut: 85, orbitDirection: 1, bgCss: '#09142a',
    patches: [['"#0d1c38"', '"#09142a"'], ['"#061026"', '"#060e21"'], ['"#12264e"', '"#102245"'], ['"#071228"', '"#071126"']] },
  { id: 'rainy-night-konbini', w: 1080, h: 1440, frames: 108, wheelOut: 155, orbitDirection: -1, bgCss: '#081226', patches: [] },
  { id: 'attic-music-studio', w: 1080, h: 720, frames: 126, wheelOut: 30, orbitDirection: 1, bgCss: '#0a1326',
    patches: [['"#2f3136"', '"#0a1326"'], ['"#27292e"', '"#070f21"'], ['"#3a3c42"', '"#13203b"'], ['"#25272b"', '"#060d1c"']] },
  { id: 'open-magic-book', w: 1080, h: 720, frames: 126, wheelOut: 65, orbitDirection: -1, bgCss: '#070f21',
    patches: [['594472', '330522'], ['1453402', '661042'], ['792886', '396574'], ['991039', '462626'], ['2378117', '1057086']] },
  { id: 'polar-iceberg-station', w: 1080, h: 720, frames: 126, wheelOut: -110, orbitDirection: 1, bgCss: '#071126', patches: [] },
  { id: 'deep-sea-dome-base', w: 1080, h: 720, frames: 126, wheelOut: 55, orbitDirection: -1, bgCss: '#060f22', patches: [] },
  { id: 'shenzhen-voxel-night-market', w: 1080, h: 1440, frames: 108, wheelOut: 0, orbitDirection: 0, bgCss: null, patches: [], warmupMs: 2800, resetCamera: 24.5 },
];

const arg = (name, fallback) => {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : fallback;
};
const only = arg('only', '');
const outDirName = arg('out', 'clips_v9');
const scaleOverride = arg('scale', '');
const samplesOverride = arg('samples', '');
if (scaleOverride && (!Number.isFinite(Number(scaleOverride)) || Number(scaleOverride) < 1 || Number(scaleOverride) > 4)) {
  throw new Error('--scale 必须在 1–4 之间');
}
if (samplesOverride && (!Number.isInteger(Number(samplesOverride)) || Number(samplesOverride) < 1 || Number(samplesOverride) > 8)) {
  throw new Error('--samples 必须为 1–8 的整数');
}
const targets = only ? SCENES.filter((s) => only.split(',').includes(s.id)) : SCENES;
if (targets.length === 0) throw new Error('--only 没有匹配到场景');
const OUT_DIR = path.join(REPO_ROOT, 'showreel-gemini4neon-3x4', 'assets', outDirName);
const CAMERA_DIR = path.join(REPO_ROOT, '临时产物', 'record-dioramas', outDirName);
const SCENE_MAP = new Map(SCENES.map((s) => [s.id, s]));

// 复用 Playwright 自带的 PNG 解码器，避免每张无损截图都另起 FFmpeg 并等待管道结束。
let PNG;
if (targets.some((scene) => SURFACE_FIX.has(scene.id))) {
  for (const base of [import.meta.url, path.join(homedir(), '.npm-global/lib/node_modules/playwright/package.json')]) {
    try { ({ PNG } = createRequire(base)('playwright-core/lib/utilsBundle')); break; } catch {}
  }
  if (!PNG) throw new Error('未找到已有 Playwright 的 PNG 解码器');
}

// 在页面脚本之前安装：performance.now() 变成虚拟时钟，requestAnimationFrame 的回调排队，
// 由 window.__clock.advance(毫秒) 逐帧触发；真实的 rAF 留给录制端等合成用
const CLOCK_INIT = `
  (() => {
    const realRAF = window.requestAnimationFrame.bind(window);
    let now = 0;
    const queue = [];
    performance.now = () => now;
    window.requestAnimationFrame = (cb) => { queue.push(cb); return queue.length; };
    window.cancelAnimationFrame = () => {};
    window.__realRAF = realRAF;
    window.__clock = {
      advance(ms) {
        now += ms;
        window.__recordCameraFrame?.();
        const run = queue.splice(0);
        for (const cb of run) cb(now);
      },
      // 时间不变，只把排队的回调再跑一遍：让场景把同一瞬间重画一次
      redraw() {
        window.__recordCameraFrame?.();
        const run = queue.splice(0);
        for (const cb of run) cb(now);
      },
      pending() { return queue.length; },
    };
  })();
`;

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.wasm': 'application/wasm',
};

// 只读静态服务：场景是单文件页面，需要经 HTTP 打开；调色补丁与对数深度缓冲只在内存里改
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
      const m = cleanUrl.match(/^\/works\/([^/]+)\/index\.html$/);
      if (m && SCENE_MAP.has(m[1])) {
        const sc = SCENE_MAP.get(m[1]);
        const html = fs.readFileSync(filePath, 'utf8');
        // 只补丁用户场景代码（three.js 核心库之后）
        const cut = Math.min(html.length, 420000);
        let head = html.slice(0, cut);
        let tail = html.slice(cut);
        let hits = 0;
        for (const [findStr, repStr] of sc.patches) {
          if (tail.includes(findStr)) {
            tail = tail.split(findStr).join(repStr);
            hits++;
          }
        }
        // 对数深度缓冲：场景自己的渲染器参数写的是 antialias:!0（压缩过）或 antialias: true（未压缩），
        // 渲染器可能位于分界线之前，所以前后两段都查
        let logZ = false;
        for (const [find, rep] of SURFACE_FIX.has(sc.id) ? [] : [['antialias:!0', 'antialias:!0,logarithmicDepthBuffer:!0'], ['antialias: true', 'antialias: true, logarithmicDepthBuffer: true']]) {
          if (head.includes(find)) { head = head.replace(find, rep); logZ = true; }
          if (tail.includes(find)) { tail = tail.replace(find, rep); logZ = true; }
        }
        // 只在录制页面暴露已有控制器，原作品文件不变。每个场景必须恰好匹配一次。
        let orbitHits = 0;
        const expose = (part) => part.replace(/(\w+)\.enableDamping\s*=\s*(?:!0|true)/g, (match, name) => {
          orbitHits++;
          return `(globalThis.__recordOrbit=${name},${match})`;
        });
        head = expose(head);
        tail = expose(tail);
        if (orbitHits !== 1) throw new Error(`${sc.id}: 相机控制器匹配 ${orbitHits} 次，拒绝猜测`);
        console.log(`  [stepped] ${sc.id}: palette ${hits}/${sc.patches.length}, logZ ${logZ ? 'on' : 'off'}, ${sc.resetCamera ? 'native' : 'direct'} camera`);
        res.writeHead(200, { 'Content-Type': MIME['.html'] });
        // 原场景把 devicePixelRatio 封顶为 2；只改浏览器像素比不会提高实际画布采样。
        let result = head + tail;
        if (SURFACE_FIX.has(sc.id)) {
          const pixelScale = Number(scaleOverride || 3);
          result = result.replace(/Math\.min\(window\.devicePixelRatio(\|\|1)?,2\)/g,
            (_, fallback = '') => `Math.min(window.devicePixelRatio${fallback},${pixelScale})`);
        }
        res.end(result);
        return;
      }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(filePath).toLowerCase()] || 'application/octet-stream' });
      fs.createReadStream(filePath).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port }));
  });
}

async function recordScene(browser, port, scene) {
  const surfaceFix = SURFACE_FIX.has(scene.id);
  const scale = Number(scaleOverride || (surfaceFix ? 3 : 2));
  const temporalSamples = Number(samplesOverride || (surfaceFix ? 4 : 1));
  const captureOptions = surfaceFix ? { format: 'png' } : { format: 'jpeg', quality: 94 };
  const outMp4 = path.join(OUT_DIR, `${scene.id}.mp4`);
  const tStart = Date.now();
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const context = await browser.newContext({
    viewport: { width: scene.w, height: scene.h },
    deviceScaleFactor: scale,
  });
  await context.addInitScript(CLOCK_INIT);
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  const url = `http://127.0.0.1:${port}/works/${scene.id}/index.html`;
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForSelector('canvas', { timeout: 20000 });

  const warmMs = scene.warmupMs || 2100;
  // 真实时间等资源加载；这期间虚拟时钟不走，场景停在第一帧
  await page.waitForTimeout(warmMs);
  if (scene.bgCss) {
    await page.addStyleTag({ content: `html, body { background: ${scene.bgCss} !important; }` }).catch(() => {});
  }
  const step = (n) => page.evaluate(({ n, ms }) => {
    for (let i = 0; i < n; i++) window.__clock.advance(ms);
  }, { n, ms: STEP_MS });
  // 预热用虚拟时钟走完原来的等待时长，让入场动画、粒子进入稳态；中途留一点真实时间给首帧后才开始加载的资源
  const warm = Math.round(warmMs / STEP_MS);
  await step(6);
  await page.waitForTimeout(400);
  await step(warm - 6);
  const pending = await page.evaluate(() => window.__clock.pending());
  if (pending === 0) throw new Error(`${scene.id}: 没有登记 rAF 回调，场景的循环驱动方式需要单独处理`);
  const canvasSize = await page.locator('canvas').first().evaluate((canvas) => [canvas.width, canvas.height]);
  if (surfaceFix && (canvasSize[0] !== scene.w * scale || canvasSize[1] !== scene.h * scale)) {
    throw new Error(`${scene.id}: 画布 ${canvasSize.join('×')} 未达到 ${scale} 倍采样`);
  }
  // 自带环绕运镜的场景有一条周期闭合的相机曲线（夜市一圈 30 秒）。曲线开头是从高空急速下坠，中段贴着招牌穿行；
  // 从 24.5 秒起是绕过屋顶、缓缓降回主视角的一段，构图开阔、运动平缓
  if (scene.resetCamera) {
    await page.evaluate((sec) => window.__diorama.setCinematicTime(sec), scene.resetCamera);
    await step(1);
  }

  const startX = scene.w * 0.50;
  const startY = scene.h * 0.50;
  if (scene.wheelOut !== 0) {
    await page.mouse.move(startX, startY);
    const steps = 6;
    for (let s = 0; s < steps; s++) {
      await page.mouse.wheel(0, scene.wheelOut / steps);
      await step(2);
    }
    await step(11);
  }
  // 把取景缩放的剩余惯性完全走完，再冻结控制器。轨迹总共 12°，匀速绕固定中心，
  // 无垂直起伏、无推拉，也不依赖输入事件是否及时派发。夜市保留原生电影运镜。
  const directOrbit = scene.orbitDirection !== 0;
  if (directOrbit) await step(120);
  const cameraSetup = await page.evaluate(({ directOrbit, direction, frames }) => {
    const controls = window.__recordOrbit;
    if (!controls?.object?.isCamera) throw new Error('未取得场景相机');
    const camera = controls.object;
    const target = controls.target.clone();
    const offset = camera.position.clone().sub(target);
    const up = camera.up.clone().normalize();
    const span = -direction * Math.PI / 15;
    window.__recordFrameIndex = 0;
    if (directOrbit) {
      controls.enabled = false;
      controls.autoRotate = false;
      controls.update = () => false;
      window.__recordCameraFrame = () => {
        const p = window.__recordFrameIndex / (frames - 1);
        camera.position.copy(offset).applyAxisAngle(up, span * (p - 0.5)).add(target);
        camera.lookAt(target);
        camera.updateMatrixWorld(true);
      };
      window.__recordCameraFrame();
    }
    window.__recordCameraSample = () => {
      const aim = target.clone().project(camera);
      return { position: camera.position.toArray(), quaternion: camera.quaternion.toArray(),
        radius: camera.position.distanceTo(target), aim: [aim.x, aim.y] };
    };
    return { mode: directOrbit ? 'direct-orbit' : 'native-cinematic', target: target.toArray(),
      orbitDegrees: directOrbit ? span * 180 / Math.PI : null };
  }, { directOrbit, direction: scene.orbitDirection, frames: scene.frames });

  const filters = temporalSamples > 1
    ? `tmix=frames=${temporalSamples},select=eq(mod(n\\,${temporalSamples})\\,${temporalSamples - 1}),setpts=N/(${FPS}*TB),scale=${scene.w}:${scene.h}:flags=lanczos`
    : `scale=${scene.w}:${scene.h}:flags=lanczos`;
  const ff = spawn('ffmpeg', [
    '-y', '-f', 'image2pipe', '-vcodec', surfaceFix ? 'png' : 'mjpeg', '-framerate', String(FPS * temporalSamples), '-i', '-',
    '-vf', filters, '-r', String(FPS),
    '-c:v', 'libx264', '-preset', 'fast', '-crf', '15', '-pix_fmt', 'yuv420p',
    '-g', '10', '-keyint_min', '10', '-movflags', '+faststart', '-an',
    outMp4,
  ], { stdio: ['pipe', 'ignore', 'pipe'] });
  let ffErr = '';
  ff.stderr.on('data', (d) => { ffErr += d.toString(); });

  // 等合成器把新画布帧提交上去（用真实 rAF，不受虚拟时钟影响）
  const shot = () => page.evaluate(() => new Promise((r) => window.__realRAF(() => window.__realRAF(r))));
  // 截图里近黑像素的占比（缩到 1/16 再数，开销很小）
  const blackShare = (capture) => {
    const w = Math.ceil(scene.w / 16), h = Math.ceil(scene.h / 16);
    if (captureOptions.format === 'png') {
      const image = PNG.sync.read(capture);
      let black = 0;
      for (let gy = 0; gy < h; gy++) {
        const y0 = Math.floor(gy * image.height / h), y1 = Math.floor((gy + 1) * image.height / h);
        for (let gx = 0; gx < w; gx++) {
          const x0 = Math.floor(gx * image.width / w), x1 = Math.floor((gx + 1) * image.width / w);
          let r = 0, g = 0, b = 0;
          for (let y = y0; y < y1; y++) {
            for (let x = x0; x < x1; x++) {
              const p = (y * image.width + x) * 4;
              r += image.data[p]; g += image.data[p + 1]; b += image.data[p + 2];
            }
          }
          if ((0.299 * r + 0.587 * g + 0.114 * b) / ((x1 - x0) * (y1 - y0)) < 8) black++;
        }
      }
      return black / (w * h);
    }
    // 输入是一张完整截图，明确格式和单帧边界，避免 FFmpeg 等待不存在的后续图片。
    const out = spawnSync('ffmpeg', ['-v', 'error', '-nostdin', '-f', 'image2pipe',
      '-vcodec', captureOptions.format === 'png' ? 'png' : 'mjpeg', '-i', '-',
      '-frames:v', '1', '-vf', `scale=${w}:${h}:flags=area`, '-f', 'rawvideo', '-pix_fmt', 'gray', '-'],
    { input: capture, maxBuffer: 1 << 24, timeout: 10000, killSignal: 'SIGKILL' });
    if (out.error || out.status !== 0 || out.stdout.length !== w * h) {
      throw new Error(`${scene.id}: 截图检查失败：${out.error?.message || out.stderr.toString().slice(-200)}`);
    }
    let n = 0;
    for (const v of out.stdout) if (v < 8) n++;
    return n / (w * h);
  };

  let prevSize = 0;
  let retries = 0;
  const cameraSamples = [];
  // 每帧的曝光中心与旧版的时间、相机位置一致。子帧均匀覆盖前后半帧，
  // 场景仍按真实秒数驱动，最终帧率和镜头轨迹不变。
  if (temporalSamples > 1) {
    await page.evaluate((ms) => window.__clock.advance(ms), STEP_MS * (0.5 - 0.5 / temporalSamples));
  }
  for (let i = 0; i < scene.frames; i++) {
    const centerSample = temporalSamples > 1 ? await page.evaluate((index) => {
      window.__recordFrameIndex = index;
      window.__recordCameraFrame?.();
      return window.__recordCameraSample();
    }, i) : null;
    for (let sample = 0; sample < temporalSamples; sample++) {
      await page.evaluate(({ index, ms }) => {
        window.__recordFrameIndex = index;
        window.__clock.advance(ms);
      }, { index: i + (sample + 0.5) / temporalSamples - 0.5, ms: STEP_MS / temporalSamples });
      await shot();
      let { data } = await cdp.send('Page.captureScreenshot', captureOptions);
      let buf = Buffer.from(data, 'base64');

      // 画面不完整时重画这一帧再截：截图明显变小（丢帧），或画面里出现黑格（场景偶尔交出一块没画的画面，
      // 时钟不走、只重跑一次渲染即可恢复）。深色背景的场景本身就近黑，只按大小判断
      let guard = 0;
      const dark = !scene.bgCss || /^#0[0-9a-f]{5}|^#1[0-9a-f]{5}|^#2[0-9a-f]{5}$/i.test(scene.bgCss);
      let black = dark ? 0 : blackShare(buf);
      while (guard < 8 && ((prevSize > 0 && buf.length < prevSize * 0.72) || black > 0.002)) {
        guard++;
        retries++;
        if (black > 0.002) await page.evaluate(() => window.__clock.redraw());
        await shot();
        ({ data } = await cdp.send('Page.captureScreenshot', captureOptions));
        buf = Buffer.from(data, 'base64');
        black = dark ? 0 : blackShare(buf);
      }
      if (guard >= 8 && black > 0.002) throw new Error(`${scene.id}: 第 ${i} 帧重画 ${guard} 次后黑格占比仍为 ${black.toFixed(3)}`);
      prevSize = buf.length;
      if (!ff.stdin.write(buf)) {
        await new Promise((r) => ff.stdin.once('drain', r));
      }
    }
    cameraSamples.push(centerSample ?? await page.evaluate(() => window.__recordCameraSample()));
  }

  ff.stdin.end();
  await new Promise((resolve, reject) => {
    ff.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`ffmpeg ${code}: ${ffErr.slice(-300)}`))));
  });
  fs.mkdirSync(CAMERA_DIR, { recursive: true });
  fs.writeFileSync(path.join(CAMERA_DIR, `${scene.id}.camera.json`), JSON.stringify({
    scene: scene.id, fps: FPS, frames: scene.frames, pixelScale: scale,
    temporalSamples, shutterAngle: temporalSamples > 1 ? 360 : 0,
    captureFormat: captureOptions.format, preserveNativeDepth: surfaceFix, canvasSize,
    ...cameraSetup, samples: cameraSamples,
  }));
  await context.close();
  const sz = (fs.statSync(outMp4).size / 1024).toFixed(0);
  const dt = ((Date.now() - tStart) / 1000).toFixed(1);
  console.log(`✓ ${scene.id.padEnd(29)} ${scene.w}x${scene.h}  ${sz.padStart(5)} KB  (${dt}s, ${temporalSamples} samples/frame, retries=${retries})`);
}

async function main() {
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
  try {
    for (const sc of targets) {
      await recordScene(browser, port, sc);
    }
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
