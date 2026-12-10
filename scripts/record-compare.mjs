/**
 * Gemini × MiniMax 的18组原尺寸4K录制器。
 * 2880×1920单侧，常规108帧/3.6秒、夜市198帧/6.6秒，30fps；4时间子帧、PNG画布直读。
 * 真实页面、模型与相同运镜程序来自 compare-pages.mjs；不改变配色或深度算法。
 * 用法：node scripts/record-compare.mjs [--only=key,key] [--resume]
 *   [--w=2880] [--h=1920] [--frames=108] [--scale=1] [--samples=4]
 *   [--out=目录] [--audit=目录] [--probe]
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { launchBrowser } from './browser.mjs';
import { PAGES, CLIP_FRAMES, CLIP_WIDTH, CLIP_HEIGHT } from './compare-pages.mjs';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FPS = 30;
const STEP_MS = 1000 / FPS;

const arg = (name, fallback) => {
  const hit = process.argv.find((a) => a.startsWith('--' + name + '='));
  return hit ? hit.slice(name.length + 3) : fallback;
};
const only = arg('only', '');
const W = Number(arg('w', String(CLIP_WIDTH)));
const H = Number(arg('h', String(CLIP_HEIGHT)));
const FRAMES = Number(arg('frames', String(CLIP_FRAMES)));
const SCALE = Number(arg('scale', '1'));
const SAMPLES = Number(arg('samples', '4'));
const OUT_DIR = path.resolve(REPO_ROOT, arg('out', 'showreel-gemini-x-minimax-3x4/assets/clips-native-4k'));
const AUDIT_DIR = path.resolve(REPO_ROOT, arg('audit', '临时产物/compare-record-4k'));
const RESUME = process.argv.includes('--resume');
const ANGLE = arg('angle', 'metal');
if (!['metal', 'swiftshader'].includes(ANGLE)) throw new Error('--angle 必须是 metal 或 swiftshader');
if (!(SCALE >= 1 && SCALE <= 4)) throw new Error('--scale 必须在 1–4 之间');
if (!(SAMPLES >= 1 && SAMPLES <= 8)) throw new Error('--samples 必须在 1–8 之间');
if (!(FRAMES >= 2)) throw new Error('--frames 至少为 2');

const targets = only ? PAGES.filter((p) => only.split(',').includes(p.key)) : PAGES;
if (targets.length === 0) throw new Error('--only 没有匹配到页面');
const PAGE_BY_PATH = new Map(PAGES.map((p) => ['/' + p.page, p]));
const DEBUG_FRAMES = (process.env.DEBUG_COMPARE || '').split(',').filter(Boolean).map(Number);
// --probe：只探测相机（页面自己怎么摆相机、渲染前套姿态的钩子是否生效），不录制
const PROBE = process.argv.includes('--probe');
const PROBE_OUT = path.join(AUDIT_DIR, 'camera-probe.json');

// 虚拟时钟：performance.now() 只在录制端推进时前进，场景自己的 rAF 回调排队等录制端逐帧触发
const CLOCK_INIT = `
  (() => {
    const realRAF = window.requestAnimationFrame.bind(window);
    // 画布直读需要绘图缓冲在合成后仍然保留：页面不是每帧都重绘（内部按 30 fps 节流，或完全静止），
    // 不保留时 toDataURL 读到的是清空后的透明画布。只在录制页面内存里改，不动作品文件。
    const origGetContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, attrs) {
      if (typeof type === 'string' && /webgl/i.test(type)) {
        attrs = Object.assign({}, attrs || {}, { preserveDrawingBuffer: true });
      }
      return origGetContext.call(this, type, attrs);
    };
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

function transform(html, target) {
  const scale = target.pixelScale ?? SCALE;
  for (const patch of [target.freezeCamera, target.exposeCamera, ...(target.resolutionPatches || [])]) {
    if (!patch) continue;
    if (!html.includes(patch.find)) throw new Error(target.key + ': 找不到相机入口，拒绝猜测');
    html = html.replace(patch.find, patch.replace);
  }
  let orbitHits = 0;
  let out = html.replace(/(\w+)\.enableDamping\s*=\s*(?:!0|true)/g, (match, name) => {
    orbitHits++;
    return '(globalThis.__recordOrbit=' + name + ',' + match + ')';
  });
  // 页面自己把 devicePixelRatio 封顶在 2；只改浏览器像素比不会提高实际画布采样
  out = out.replace(/Math\.min\(\s*(?:window\.)?devicePixelRatio(\s*\|\|\s*1)?\s*,\s*2\s*\)/g, (_, f = '') => 'Math.min(window.devicePixelRatio' + f + ',' + scale + ')');
  // 上限仅影响录制画布采样，不改材质、配色或模型。覆盖 1.75 / 2 / 2.0 等写法。
  out = out.replace(/Math\.min\(\s*(?:window\.)?devicePixelRatio(\s*\|\|\s*1)?\s*,\s*(?:1\.75|2(?:\.0)?)\s*\)/g, (_, f = '') => 'Math.min(window.devicePixelRatio' + f + ',' + scale + ')');
  return { out, orbitHits };
}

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
      if (/^\/works\/[^/]+\/index\.html$/.test(cleanUrl)) {
        const t = transform(fs.readFileSync(filePath, 'utf8'), PAGE_BY_PATH.get(cleanUrl) || {});
        res.writeHead(200, { 'Content-Type': MIME['.html'] });
        res.end(t.out);
        return;
      }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(filePath).toLowerCase()] || 'application/octet-stream' });
      fs.createReadStream(filePath).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port }));
  });
}

// 本机访问不到公共 CDN 时，用同版本本地副本顶替（交付文件不动）
async function routeCdn(context) {
  await context.route('**/*', async (route) => {
    const u = route.request().url();
    let local = null;
    const m180 = u.match(/three@0\.180\.0\/build\/([\w.-]+)$/);
    const m160 = u.match(/three@0\.160\.0\/(.+)$/);
    if (m180) local = path.join(REPO_ROOT, '临时产物', 'cdn-three-0.180.0', m180[1]);
    else if (m160) local = path.join(REPO_ROOT, '临时产物', 'cdn-three-0.160.0', m160[1]);
    if (local && fs.existsSync(local)) {
      await route.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(local) });
      return;
    }
    await route.continue();
  });
}

// 画布直读：推进时钟（或重画）与读像素放在同一个任务里，WebGL/WebGPU 绘图缓冲此时仍然有效。
// 顺带把画布缩到 68x45 读回像素，量出近黑占比、透明占比和平均亮度，供保护逻辑使用。
const readFrame = ({ ms, redraw, composite, frameIndex }) => {
  if (frameIndex !== undefined) window.__recordFrameIndex = frameIndex;
  if (redraw) window.__clock.redraw(); else window.__clock.advance(ms);
  const c = document.querySelector('canvas');
  // 等待GPU完成本帧，避免Metal后处理尚未写完就读出部分清空的缓冲。
  const gl = c.getContext('webgl2') || c.getContext('webgl');
  gl?.finish();
  let src = c;
  if (composite) {
    // 页面背景是 CSS 画的：把单独截下的背景垫在画布下面，合成出浏览器里真正看到的那一帧
    const out = window.__compositeCanvas;
    const octx = window.__compositeCtx;
    octx.clearRect(0, 0, out.width, out.height);
    octx.drawImage(window.__backdropImage, 0, 0, out.width, out.height);
    octx.drawImage(c, 0, 0);
    src = out;
  }
  const url = src.toDataURL('image/png');
  if (!window.__probeCanvas) {
    window.__probeCanvas = document.createElement('canvas');
    window.__probeCanvas.width = 68;
    window.__probeCanvas.height = 45;
    window.__probeCtx = window.__probeCanvas.getContext('2d', { willReadFrequently: true });
  }
  const ctx = window.__probeCtx;
  ctx.clearRect(0, 0, 68, 45);
  ctx.drawImage(src, 0, 0, 68, 45);
  const d = ctx.getImageData(0, 0, 68, 45).data;
  let black = 0, transparent = 0, luma = 0;
  let minX = 68, maxX = -1, minY = 45, maxY = -1;
  for (let i = 0; i < d.length; i += 4) {
    const cell = i / 4;
    const x = cell % 68;
    const y = (cell - x) / 68;
    const yy = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    luma += yy;
    if (d[i + 3] < 250) transparent++;
    else if (yy < 8) {
      black++;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }
  const n = d.length / 4;
  // 近黑格的包围盒与填充率：黑块缺陷是「边缘笔直的实心矩形」（填充率≈1），夜景的深色是散布的（填充率很低）
  const bbox = black ? (maxX - minX + 1) * (maxY - minY + 1) : 0;
  // 68x45 的亮度图，录制端用它做时间离群检测（某个子帧突然和上一个差很多）
  const probe = new Array(n);
  for (let i = 0; i < n; i++) probe[i] = Math.round(0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2]);
  return {
    url, w: src.width, h: src.height,
    black: black / n, transparent: transparent / n, luma: luma / n,
    rectArea: bbox / n, rectFill: bbox ? black / bbox : 0,
    probe,
  };
};

// 相机接管：把相机姿态变成「帧号的纯函数」。
// - 没有运镜程序时等价于锁定相机（姿态恒等于页面默认取景）；
// - 有运镜程序时按帧号绕场景中心环绕，并可按 smootherstep 推近成特写；
// - 姿态在 camera.updateMatrixWorld 里套用：页面自己的相机代码、控制器阻尼和自动旋转都覆盖不了它，
//   也不会因为截图耗时不同而忽快忽慢；控制器 update 仍返回 true，按需渲染的页面不会停画。
async function setupCamera(page, target, frames) {
  return page.evaluate(({ nativeMotion, program, frames }) => {
    const controls = globalThis.__recordOrbit;
    const cam = controls?.object?.isCamera ? controls.object : (window.__recordStreetCamera || null);
    if (!cam) return { mode: 'unlocked', reason: '页面没有暴露相机' };
    const zoomTo = program?.zoom ?? 1;
    const zoomFrom = program?.zoomFrom ?? 1;
    const zooming = zoomTo !== 1 || zoomFrom !== 1;
    // 页面自带连续运镜（夜市电影运镜、街景骑行）：只做画幅放大，姿态完全交给页面
    const poseNative = !!nativeMotion || program?.pose === 'native';
    const V = cam.position.constructor;
    const Q = cam.quaternion.constructor;
    const clamp1 = (v) => Math.max(-1, Math.min(1, v));
    const basePos = cam.position.clone();
    const baseQuat = cam.quaternion.clone();
    const fwd = new V();
    cam.getWorldDirection(fwd);
    // 环绕中心：优先用页面自己的控制器目标，其次用世界原点（微缩场景基本都以原点为中心），最后退到视线上的一点
    let center = null;
    let centerSource = 'none';
    if (controls?.target) {
      const toT = controls.target.clone().sub(basePos);
      if (toT.length() > 1e-6 && Math.acos(clamp1(fwd.dot(toT.normalize()))) < 0.12) { center = controls.target.clone(); centerSource = 'controls.target'; }
    }
    if (!center) {
      const toO = basePos.clone().negate();
      if (toO.length() > 1e-6 && Math.acos(clamp1(fwd.dot(toO.normalize()))) < 0.35) { center = new V(0, 0, 0); centerSource = 'origin'; }
    }
    if (!center) { center = basePos.clone().addScaledVector(fwd, basePos.length() * 0.8); centerSource = 'forward'; }
    const parent = cam.parent || null;
    const worldUp = parent ? new V(0, 1, 0) : cam.up.clone().normalize();
    const offset = basePos.clone().sub(center);
    const radius = offset.length();
    const parentInv = parent ? parent.matrixWorld.clone().invert() : null;
    const parentQuatInv = parent ? parent.getWorldQuaternion(new Q()).invert() : null;
    const origUpdate = cam.updateMatrixWorld.bind(cam);
    const orbit = (program?.orbit || 0) * Math.PI / 180;
    const pan = (program?.pan || 0) * Math.PI / 180;
    const dir = program?.dir || 1;
    const dolly = program?.dolly ?? 1;
    const ease = (index) => {
      const p = Math.max(0, Math.min(1, index / (frames - 1)));
      return p * p * p * (p * (p * 6 - 15) + 10);
    };
    const setPose = (index) => {
      const e = ease(index);
      const k = 1 + (dolly - 1) * e;
      // 环绕：位置绕世界 up 轴转，姿态跟着同一个旋转；原地摇镜（pan）只转姿态
      const rot = new Q().setFromAxisAngle(worldUp, (orbit + pan) * (index / (frames - 1) - 0.5) * dir);
      const quat = rot.clone().multiply(baseQuat);
      const pos = orbit
        ? offset.clone().applyQuaternion(rot).multiplyScalar(k).add(center)
        : basePos.clone().addScaledVector(fwd, radius * (k - 1));
      if (parent) {
        cam.position.copy(pos.applyMatrix4(parentInv));
        cam.quaternion.copy(parentQuatInv.clone().multiply(quat));
      } else {
        cam.position.copy(pos);
        cam.quaternion.copy(quat);
      }
    };
    // 画幅放大：只缩放投影矩阵的 x/y 分量（等价于收窄视角），相机位置一点不动，
    // 所以不会穿进模型，也不会干扰页面自己的运镜。用「我上次输出的矩阵」当哨兵，重复调用不会累乘。
    let mine = null;
    let pageProj = null;
    const baseZoom = cam.zoom;
    const setZoom = (k) => {
      // 正交相机的反射/后处理会复制camera.zoom；只改矩阵会让各渲染通道取景不一致。
      if (cam.isOrthographicCamera) {
        cam.zoom = baseZoom / k;
        cam.updateProjectionMatrix();
        return;
      }
      const m = cam.projectionMatrix;
      if (mine && m.equals(mine)) m.copy(pageProj);
      pageProj = m.clone();
      m.elements[0] /= k;
      m.elements[5] /= k;
      cam.projectionMatrixInverse.copy(m).invert();
      mine = m.clone();
    };
    const applyFrame = (index) => {
      if (!poseNative) setPose(index);
      if (zooming) setZoom(zoomFrom + (zoomTo - zoomFrom) * ease(index));
    };
    cam.updateMatrixWorld = function (...args) { applyFrame(window.__recordFrameIndex ?? 0); return origUpdate(...args); };
    window.__recordCameraFrame = () => { applyFrame(window.__recordFrameIndex ?? 0); if (!poseNative) origUpdate(true); };
    if (controls && !poseNative) {
      controls.enabled = false;
      controls.autoRotate = false;
      controls.update = () => { applyFrame(window.__recordFrameIndex ?? 0); return true; };
    }
    applyFrame(0);
    return {
      mode: poseNative ? (zooming ? 'native+zoom' : 'native-motion') : (program ? 'program' : 'locked'),
      centerSource, center: center.toArray(), radius,
      orbitDegrees: orbit * 180 / Math.PI, panDegrees: pan * 180 / Math.PI, dir, dolly, zoomFrom, zoom: zoomTo,
      isOrthographic: !!cam.isOrthographicCamera, pos: basePos.toArray(), quat: baseQuat.toArray(), fov: cam.fov, aspect: cam.aspect, near: cam.near, parent: !!parent,
    };
  }, { nativeMotion: !!target.nativeMotion, program: target.camera || null, frames });
}

// 探测：不接管相机，先看页面自己怎么摆相机，再验证「渲染前套姿态」的钩子是否真的改变画面
async function probeCamera(page, step, target) {
  const snap = () => page.evaluate(() => {
    const controls = globalThis.__recordOrbit;
    const cam = controls?.object?.isCamera ? controls.object : (window.__recordStreetCamera || null);
    if (!cam) return null;
    const V = cam.position.constructor;
    const pos = cam.position.clone();
    const fwd = new V();
    cam.getWorldDirection(fwd);
    const toO = pos.clone().negate();
    const dO = toO.length();
    const angO = dO > 1e-6 ? Math.acos(Math.max(-1, Math.min(1, fwd.dot(toO.normalize())))) * 180 / Math.PI : null;
    const tgt = controls?.target ? controls.target.clone() : null;
    const toT = tgt ? tgt.clone().sub(pos) : null;
    const dT = toT ? toT.length() : null;
    const angT = toT && dT > 1e-6 ? Math.acos(Math.max(-1, Math.min(1, fwd.dot(toT.normalize())))) * 180 / Math.PI : null;
    return {
      pos: pos.toArray(), quat: cam.quaternion.toArray(), fwd: fwd.toArray(), distToOrigin: dO, angleToOrigin: angO,
      target: tgt ? tgt.toArray() : null, distToTarget: dT, angleToTarget: angT,
      fov: cam.fov, aspect: cam.aspect, near: cam.near, far: cam.far, zoom: cam.zoom,
      isPerspective: !!cam.isPerspectiveCamera, parent: !!cam.parent,
      matrixWorldAutoUpdate: cam.matrixWorldAutoUpdate, matrixAutoUpdate: cam.matrixAutoUpdate, up: cam.up.toArray(),
    };
  });
  const pixelsAfterStep = (ms) => page.evaluate((ms) => {
    window.__clock.advance(ms);
    const c = document.querySelector('canvas');
    if (!window.__probeCanvas) {
      window.__probeCanvas = document.createElement('canvas');
      window.__probeCanvas.width = 68;
      window.__probeCanvas.height = 45;
      window.__probeCtx = window.__probeCanvas.getContext('2d', { willReadFrequently: true });
    }
    const ctx = window.__probeCtx;
    ctx.clearRect(0, 0, 68, 45);
    ctx.drawImage(c, 0, 0, 68, 45);
    const d = ctx.getImageData(0, 0, 68, 45).data;
    const out = [];
    for (let i = 0; i < d.length; i += 4) out.push(Math.round(0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]));
    return out;
  }, ms);
  const diff = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += Math.abs(a[i] - b[i]); return s / a.length; };

  const a = await snap();
  await step(15);
  const b = await snap();
  const pageMoves = a && b ? Math.abs(a.pos[0] - b.pos[0]) + Math.abs(a.pos[1] - b.pos[1]) + Math.abs(a.pos[2] - b.pos[2]) : null;
  // 哨兵：把相机挪开一步，看下一步是否被页面自己摆回去
  await page.evaluate(() => {
    const controls = globalThis.__recordOrbit;
    const cam = controls?.object?.isCamera ? controls.object : (window.__recordStreetCamera || null);
    if (cam) cam.position.x += 1;
  });
  await step(1);
  const c = await snap();
  const pageResets = b && c ? Math.abs(c.pos[0] - b.pos[0]) < 1e-6 : null;
  // 钩子：装上「渲染前套姿态」并转 25°，看画面是否真的跟着变
  const before = await pixelsAfterStep(STEP_MS);
  await page.evaluate(({ poseNative }) => {
    const controls = globalThis.__recordOrbit;
    const cam = controls?.object?.isCamera ? controls.object : (window.__recordStreetCamera || null);
    if (!cam) return;
    const Q = cam.quaternion.constructor;
    const orig = cam.updateMatrixWorld.bind(cam);
    const axis = cam.up.clone().normalize();
    cam.updateMatrixWorld = function (...args) {
      cam.quaternion.premultiply(new Q().setFromAxisAngle(axis, 0.436));
      return orig(...args);
    };
    if (controls && !poseNative) { controls.enabled = false; controls.autoRotate = false; controls.update = () => true; }
  }, { poseNative: !!target.nativeMotion || target.camera?.pose === 'native' });
  const after = await pixelsAfterStep(STEP_MS);
  const hookDiff = diff(before, after);
  if (b) {
    await page.evaluate(({ pos, quat }) => {
      const controls = globalThis.__recordOrbit;
      const cam = controls?.object?.isCamera ? controls.object : (window.__recordStreetCamera || null);
      if (!cam) return;
      delete cam.updateMatrixWorld; // 拆掉探测用的旋转钩子，别让它污染后面的取景中心判定
      cam.position.fromArray(pos);
      cam.quaternion.fromArray(quat);
      cam.updateMatrixWorld(true);
    }, { pos: b.pos, quat: b.quat });
  }
  const setup = await setupCamera(page, target, FRAMES);
  const line = {
    key: target.key, pageMoves: pageMoves === null ? null : +pageMoves.toFixed(4), pageResets, hookDiff: +hookDiff.toFixed(2),
    mode: setup.mode, centerSource: setup.centerSource, radius: setup.radius === undefined ? null : +setup.radius.toFixed(2),
    near: setup.near, fov: setup.fov, parent: setup.parent,
  };
  console.log('· ' + target.key.padEnd(42) + 'moves=' + String(line.pageMoves).padEnd(8) + 'resets=' + String(line.pageResets).padEnd(6) +
    'hook=' + String(line.hookDiff).padEnd(7) + 'center=' + String(line.centerSource).padEnd(16) + 'r=' + String(line.radius).padEnd(8) +
    'near=' + String(line.near).padEnd(6) + 'fov=' + String(line.fov).padEnd(5) + 'parent=' + line.parent);
  return { key: target.key, page: target.page, pageMoves: line.pageMoves, pageResets, hookDiff: line.hookDiff, base: b, setup };
}

async function recordPage(browser, port, target) {
  const SCALE = target.pixelScale ?? Number(arg('scale', '1'));
  const FRAMES = Number(arg('frames', String(target.frames)));
  if (!(FRAMES >= 2)) throw new Error('场景帧数至少为2');
  const outMp4 = path.join(OUT_DIR, target.key + '.mp4');
  console.log('▶ ' + target.key);
  const tStart = Date.now();
  if (RESUME && fs.existsSync(outMp4)) {
    const auditFile = path.join(AUDIT_DIR, target.key + '.json');
    const a = fs.existsSync(auditFile) ? JSON.parse(fs.readFileSync(auditFile)) : null;
    const check = spawnSync('ffprobe', ['-v','error','-select_streams','v:0','-show_entries','stream=width,height,nb_frames','-of','csv=p=0',outMp4]).stdout.toString().trim();
    if (a && !a.substitutedFrames && !a.pageErrors.length && a.page === target.page && a.width === W && a.height === H && a.frames === FRAMES && a.temporalSamples === SAMPLES && JSON.stringify(a.cameraProgram) === JSON.stringify(target.camera) && check === [W,H,FRAMES].join(',')) { console.log('↪ 已验证片段 ' + target.key); return; }
  }
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const context = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: SCALE });
  await context.addInitScript(CLOCK_INIT);
  await routeCdn(context);
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message.slice(0, 200)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)); });

  await page.goto('http://127.0.0.1:' + port + '/' + target.page, { waitUntil: 'domcontentloaded', timeout: 45000 });
  await page.waitForSelector('canvas', { timeout: 30000 });
  if (target.hide?.length) await page.addStyleTag({ content: target.hide.join(',') + '{display:none!important}' });
  const warmMs = target.warmMs || 3500;
  await page.waitForTimeout(warmMs);
  const step = (n) => page.evaluate(({ n, ms }) => { for (let i = 0; i < n; i++) window.__clock.advance(ms); }, { n, ms: STEP_MS });
  // 预热：真实时间等资源，虚拟时钟走进场动画；中途留一点真实时间给首帧后才加载的资源
  await step(6);
  await page.waitForTimeout(500);
  await step((target.warmSteps || 90) - 6);
  const pending = await page.evaluate(() => window.__clock.pending());
  if (pending === 0) throw new Error(target.key + ': 没有登记 rAF 回调，场景的循环驱动方式需要单独处理');

  const canvasSize = await page.locator('canvas').first().evaluate((c) => [c.width, c.height]);
  // 所有页面都必须达到单侧交付像素，禁止低分辨率放大混过4K检查。
  if (canvasSize[0] < W || canvasSize[1] < H) {
    throw new Error(target.key + ': 画布 ' + canvasSize.join('x') + ' 小于目标 ' + W + 'x' + H);
  }
  if (target.freezeCamera) await page.evaluate(() => { window.__recordFixedCamera = true; });
  if (target.cinematicTime !== undefined) {
    const ok = await page.evaluate((s) => {
      if (typeof window.__diorama?.setCinematicTime !== 'function') return false;
      window.__diorama.setCinematicTime(s);
      return true;
    }, target.cinematicTime);
    if (!ok) throw new Error(target.key + ': 页面没有 setCinematicTime，无法跳到指定运镜时刻');
    await step(2);
  }

  if (PROBE) {
    const info = await probeCamera(page, step, target);
    await context.close();
    return info;
  }

  const camera = await setupCamera(page, target, FRAMES);

  if (camera.mode === 'unlocked') throw new Error(target.key + ': 相机接管失败，拒绝录制不同步运镜');

  const camSample = () => page.evaluate(() => {
    const controls = globalThis.__recordOrbit;
    const cam = controls?.object?.isCamera ? controls.object : (window.__recordStreetCamera || null);
    return cam ? { pos: cam.position.toArray(), quat: cam.quaternion.toArray() } : null;
  });
  const cam0 = await camSample();
  await step(15);
  const cam1 = await camSample();
  const cameraDrift = cam0 && cam1 ? (JSON.stringify(cam0.pos) !== JSON.stringify(cam1.pos) || JSON.stringify(cam0.quat) !== JSON.stringify(cam1.quat)) : null;

  const scaleFlags = target.scaleFlags || 'lanczos';
  const postZoom = target.camera?.postZoom;
  if (postZoom && (canvasSize[0] < Math.ceil(W / postZoom) || canvasSize[1] < Math.ceil(H / postZoom))) throw new Error(target.key + ': 特写末端源像素不足，拒绝放大');
  const p = 'min(n/' + (FRAMES - 1) + ',1)';
  const e = 'pow(' + p + ',3)*(' + p + '*(' + p + '*6-15)+10)';
  const zoomFactor = '1+(' + (postZoom - 1) + ')*(' + e + ')';
  const spatial = postZoom
    ? "scale=w='trunc(" + W + '/(' + zoomFactor + ")/2)*2':h='trunc(" + H + '/(' + zoomFactor + ")/2)*2':eval=frame:flags=lanczos,crop=" + W + ':' + H
    : 'scale=' + W + ':' + H + ':flags=' + scaleFlags;
  const filters = SAMPLES > 1
    ? 'tmix=frames=' + SAMPLES + ',select=eq(mod(n\\,' + SAMPLES + ')\\,' + (SAMPLES - 1) + '),setpts=N/(' + FPS + '*TB),' + spatial
    : spatial;
  const ff = spawn('ffmpeg', [
    '-y', '-f', 'image2pipe', '-vcodec', 'png', '-framerate', String(FPS * SAMPLES), '-i', '-',
    '-vf', filters, '-r', String(FPS),
    '-c:v', 'libx264', '-preset', 'fast', '-crf', '15', '-pix_fmt', 'yuv420p',
    '-g', '10', '-keyint_min', '10', '-movflags', '+faststart', '-an',
    outMp4.replace(/\.mp4$/, '.partial.mp4'),
  ], { stdio: ['pipe', 'ignore', 'pipe'] });
  let ffErr = '';
  ff.stderr.on('data', (d) => { ffErr += d.toString(); });

  // 背景是 CSS 画的页面：先隐藏画布单独截一张 1 倍背景，再交给页面在画布下面垫底合成
  let composite = false;
  if (target.backdrop) {
    const settle = () => page.evaluate(() => new Promise((r) => window.__realRAF(() => window.__realRAF(r))));
    await page.evaluate(() => { document.querySelector('canvas').style.visibility = 'hidden'; });
    await settle();
    const { data } = await cdp.send('Page.captureScreenshot', { format: 'png' });
    const backdrop = Buffer.from(data, 'base64');
    await page.evaluate(() => { document.querySelector('canvas').style.visibility = ''; });
    await settle();
    await page.evaluate(async (dataUrl) => {
      const img = new Image();
      img.src = dataUrl;
      await img.decode();
      const c = document.querySelector('canvas');
      const out = document.createElement('canvas');
      out.width = c.width;
      out.height = c.height;
      window.__backdropImage = img;
      window.__compositeCanvas = out;
      window.__compositeCtx = out.getContext('2d');
    }, 'data:image/png;base64,' + backdrop.toString('base64'));
    composite = true;
  }

  const read = (ms, redraw, frameIndex) => page.evaluate(readFrame, { ms, redraw, composite, frameIndex });
  const toBuf = (url) => Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');

  // 画面缺陷判据：透明（页面没画）、整帧全黑、或一整块边缘笔直的实心黑矩形
  const defect = (r) => {
    if (r.transparent > 0.002) return '透明';
    if (r.black > 0.98) return '全黑';
    if (r.black >= 0.02 && r.rectFill >= 0.9 && r.rectArea <= 0.9) return '黑块';
    return null;
  };
  // 时间离群：某个子帧与上一个已接受子帧的差异远超近期中位数（黑块被平均稀释后不再是纯黑，靠这条抓）
  const diffVs = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += Math.abs(a[i] - b[i]); return s / a.length; };
  const medianOf = (arr) => { const s = [...arr].sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : 0; };
  let prevProbe = null;
  const diffHist = [];
  let retries = 0;
  let defects = 0;
  let extraAdvances = 0;
  let substituted = 0;
  let lastGood = null;
  let firstLuma = null;

  // 每次读取（包括重试）都用同一套判据：只查黑块/透明会让被平均稀释的灰矩形在重试后蒙混过关
  const judge = (sample) => {
    let why = defect(sample);
    let diff = null;
    if (!why && prevProbe) {
      diff = diffVs(sample.probe, prevProbe);
      const med = medianOf(diffHist.slice(-20));
      if (diffHist.length >= 5 && diff > 2.5 * med && diff > 1) why = '跳变';
    }
    return { why, diff };
  };

  if (SAMPLES > 1) await page.evaluate(({ ms, samples }) => { window.__recordFrameIndex = 0.5 / samples - 0.5; window.__clock.advance(ms); }, { ms: STEP_MS * (0.5 - 0.5 / SAMPLES), samples: SAMPLES });
  for (let i = 0; i < FRAMES; i++) {
    for (let s = 0; s < SAMPLES; s++) {
      const frameIndex = i + (s + 0.5) / SAMPLES - 0.5;
      let r = await read(STEP_MS / SAMPLES, false, frameIndex);
      let buf = toBuf(r.url);
      if (firstLuma === null) firstLuma = r.luma;
      let { why, diff: stepDiff } = judge(r);
      let retriesThisSample = 0;
      if (DEBUG_FRAMES.includes(i)) {
        console.log('  [dbg] f' + i + ' s' + s + ' black=' + r.black.toFixed(3) + ' fill=' + r.rectFill.toFixed(2) + ' area=' + r.rectArea.toFixed(2) +
          ' step=' + (stepDiff === null ? '-' : stepDiff.toFixed(2)) + ' med=' + medianOf(diffHist.slice(-20)).toFixed(2) + ' why=' + (why || 'ok'));
      }
      if (why) {
        defects++;
        // 先不推进时间重画两次；仍不行就多走一个子帧再试——这类黑块只在个别帧出现，时间一动就过去
        for (let k = 0; k < 2 && why; k++) { retries++; retriesThisSample++; r = await read(0, true, frameIndex); buf = toBuf(r.url); why = judge(r).why; }
        for (let k = 0; k < 4 && why; k++) { retries++; retriesThisSample++; extraAdvances++; r = await read(STEP_MS / SAMPLES, false, frameIndex); buf = toBuf(r.url); why = judge(r).why; }
        if (why) {
          fs.mkdirSync(AUDIT_DIR, { recursive: true });
          fs.writeFileSync(path.join(AUDIT_DIR, target.key + '.rejected.png'), buf);
          await page.screenshot({ path: path.join(AUDIT_DIR, target.key + '.rejected-screen.png') });
          ff.stdin.destroy();
          ff.kill('SIGTERM');
          throw new Error(target.key + ': 第 ' + i + ' 帧子帧' + s + ' 拒录（' + why + '），禁止沿用旧帧');
        }
      }
      if (!why) {
        lastGood = buf;
        // 只有一次就读到的干净样本才进历史：绕行缺陷后的样本跨过了更多时间，差异偏大，会把中位数抬高、让阈值变松
        if (stepDiff !== null && retriesThisSample === 0) diffHist.push(stepDiff);
        prevProbe = r.probe;
      }
      if (!ff.stdin.write(buf)) await new Promise((res) => ff.stdin.once('drain', res));
    }
    if ((i + 1) % 30 === 0) console.log('  ' + target.key + ' ' + (i + 1) + '/' + FRAMES + ' 帧');
  }
  ff.stdin.end();
  await new Promise((resolve, reject) => {
    ff.on('close', (code) => (code === 0 ? resolve() : reject(new Error('ffmpeg ' + code + ': ' + ffErr.slice(-300)))));
  });

  fs.renameSync(outMp4.replace(/\.mp4$/, '.partial.mp4'), outMp4);
  const probe = spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-count_frames',
    '-show_entries', 'stream=width,height,r_frame_rate,nb_read_frames', '-of', 'csv=p=0', outMp4]).stdout.toString().trim();
  await context.close();
  const audit = {
    key: target.key, page: target.page, width: W, height: H, fps: FPS, frames: FRAMES,
    pixelScale: SCALE, temporalSamples: SAMPLES, captureMethod: 'canvas-readback', captureFormat: 'png', angle: ANGLE, postZoom: postZoom || null,
    preserveNativeDepth: true, canvasSize, scaleFlags,
    cssBackdropComposited: composite,
    defectSamples: defects, extraAdvances, substitutedFrames: substituted,
    camera, cameraProgram: target.camera || null, cameraDrift, firstFrameLuma: firstLuma === null ? null : +firstLuma.toFixed(2),
    retries, pageErrors: errors.slice(0, 6), ffprobe: probe,
    seconds: +((Date.now() - tStart) / 1000).toFixed(1),
  };
  fs.mkdirSync(AUDIT_DIR, { recursive: true });
  fs.writeFileSync(path.join(AUDIT_DIR, target.key + '.json'), JSON.stringify(audit, null, 1));
  const sz = (fs.statSync(outMp4).size / 1024).toFixed(0);
  console.log('✓ ' + target.key.padEnd(40) + W + 'x' + H + '  ' + sz.padStart(6) + ' KB  ' + audit.seconds + 's  cam=' + camera.mode +
    ' drift=' + cameraDrift + ' canvas=' + canvasSize.join('x') + ' 缺陷子帧=' + defects + ' 绕行=' + extraAdvances + ' 顶替=' + substituted + ' probe=' + probe);
}

async function main() {
  const { server, port } = await startServer();
  const browser = await launchBrowser({
    headless: true,
    args: ['--use-gl=angle', '--use-angle=' + ANGLE, '--enable-webgl', '--enable-unsafe-webgpu', '--ignore-gpu-blocklist',
      '--disable-background-timer-throttling', '--disable-renderer-backgrounding'],
  });
  try {
    const results = [];
    for (const t of targets) {
      const r = await recordPage(browser, port, t);
      if (PROBE) results.push(r);
    }
    if (PROBE) {
      fs.mkdirSync(AUDIT_DIR, { recursive: true });
      fs.writeFileSync(PROBE_OUT, JSON.stringify(results, null, 1));
      console.log('探测结果：' + PROBE_OUT);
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
