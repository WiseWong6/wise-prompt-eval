// 黄昏雨后广州骑楼 · ZCode 变体的验收与截图：用无头 Chromium 走真实 file:// 路径，
// 检查首帧、控制台和交互，并截取桌面 / 近景 / 窄屏画面。
// 用法：node scripts/shot-guangzhou-arcade-zcode.mjs            输出到 shots/guangzhou-arcade-zcode
//       node scripts/shot-guangzhou-arcade-zcode.mjs preview    另写回 works/guangzhou-arcade/preview 的两张预览图
import { mkdir } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
import { launchBrowser } from './browser.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const shots = join(root, 'shots/guangzhou-arcade-zcode');
const dir = join(root, 'works/guangzhou-arcade');
const preview = join(dir, 'preview');
const scene = join(dir, 'index-zcode.html');
const url = pathToFileURL(scene).href;
await mkdir(shots, { recursive: true });

const browser = await launchBrowser({
  headless: true,
  args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=metal', '--ignore-gpu-blocklist']
});

const issues = [];
const requests = new Set();
function monitor(p, tag) {
  p.on('pageerror', (e) => { issues.push(tag + ' pageerror: ' + e.message); console.error(e.message); });
  p.on('console', (m) => { if (m.type() === 'error') { issues.push(tag + ' console: ' + m.text()); console.error(m.text()); } });
  p.on('requestfailed', (r) => issues.push(tag + ' requestfailed: ' + r.url() + ' ' + r.failure()?.errorText));
  p.on('response', (r) => {
    if (!/^https?:/.test(r.url())) return;
    requests.add(`${r.status()} ${r.url()}`);
    if (r.status() >= 400) issues.push(tag + ' http ' + r.status() + ': ' + r.url());
  });
}

// 记录第一笔 WebGL 绘制发生的时刻，作为「首帧已画出」的依据。
const firstDrawHook = () => {
  for (const name of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) {
    for (const Proto of [globalThis.WebGLRenderingContext, globalThis.WebGL2RenderingContext]) {
      if (!Proto?.prototype?.[name]) continue;
      const original = Proto.prototype[name];
      Proto.prototype[name] = function (...args) { window.__firstDraw ??= performance.now(); return original.apply(this, args); };
    }
  }
};
async function open(tag, ctx, hash = '') {
  const p = await browser.newPage(ctx);
  monitor(p, tag);
  await p.addInitScript(firstDrawHook);
  await p.goto(url + hash);
  await p.waitForFunction(() => window.__firstDraw !== undefined, null, { timeout: 60000 });
  const ms = await p.evaluate(() => window.__firstDraw);
  await p.waitForTimeout(2600);   // 让天空、反射和开场动画稳定下来
  return { p, firstDrawMs: Math.round(ms) };
}
const overflow = (p) => p.evaluate(() => ({
  x: document.documentElement.scrollWidth - window.innerWidth,
  y: document.documentElement.scrollHeight - window.innerHeight
}));

const report = { scene: 'works/guangzhou-arcade/index-zcode.html', views: {}, interactions: {} };
try {
  // 1. 桌面：普通打开，和双击文件一致。
  const desk = await open('desktop', { viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 1 });
  report.views.desktopFirstDrawMs = desk.firstDrawMs;
  report.views.desktopOverflow = await overflow(desk.p);
  await desk.p.screenshot({ path: join(shots, 'desktop-default.png') });
  await desk.p.close();

  // 2. 桌面 + 调试钩子：用真实鼠标事件验证两个底座按钮、拖拽和滚轮。
  // 只改地址栏的 #debug 不会重新执行脚本，所以直接带参数打开。
  const dbg = await open('debug', { viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 1 }, '#debug');
  const p = dbg.p;
  await p.waitForFunction(() => window.__qilou?.ready === true, null, { timeout: 60000 });
  // 播放键和音符键是底座正面的实体，按世界坐标投影到屏幕上再点。
  const screenOf = (action) => p.evaluate((action) => {
    const q = window.__qilou;
    let node = null;
    q.scene.traverse((o) => { if (!node && o.userData?.action === action) node = o; });
    const v = node.getWorldPosition(new q.THREE.Vector3()).project(q.camera);
    return { x: (v.x + 1) / 2 * window.innerWidth, y: (1 - v.y) / 2 * window.innerHeight };
  }, action);
  const play = await screenOf('play');
  await p.mouse.move(play.x, play.y);
  await p.waitForTimeout(300);
  assert.ok(await p.evaluate(() => document.querySelector('canvas').classList.contains('is-hot')), '悬停播放键时光标应为手型');
  const silent = await p.evaluate(() => window.__qilou.stats());
  await p.mouse.click(play.x, play.y);
  await p.waitForTimeout(1500);
  const playing = await p.evaluate(() => window.__qilou.stats());
  assert.ok(playing.live && playing.playing, `点击播放键后应切到真实音频分析: ${JSON.stringify(playing)}`);
  await p.screenshot({ path: join(shots, 'desktop-playing.png') });
  await p.mouse.click(play.x, play.y);
  await p.waitForTimeout(600);
  const paused = await p.evaluate(() => window.__qilou.stats());
  assert.ok(!paused.playing, '再点播放键应暂停');
  report.interactions.buttons = { silent, playing, paused };

  await p.mouse.move(800, 420);
  const yaw0 = await p.evaluate(() => window.__qilou.view.yaw);
  await p.mouse.down();
  await p.mouse.move(1010, 450, { steps: 12 });
  await p.mouse.up();
  await p.waitForTimeout(900);
  const yaw1 = await p.evaluate(() => window.__qilou.view.yaw);
  assert.ok(Math.abs(yaw1 - yaw0) > 0.05, `拖拽应改变方位角: ${yaw0} -> ${yaw1}`);
  const d0 = await p.evaluate(() => window.__qilou.view.dist);
  await p.mouse.wheel(0, -360);
  await p.waitForTimeout(900);
  const d1 = await p.evaluate(() => window.__qilou.view.dist);
  assert.ok(d1 < d0 - 0.2, `滚轮应拉近: ${d0} -> ${d1}`);
  report.interactions.orbit = { yaw: [yaw0, yaw1], dist: [d0, d1] };

  // 3. 取景：setView(方位角, 俯仰角, 距离, 目标 x, y, z)。
  const poses = [
    ['view-default', [0.30, 0.45, 20.5, 0, 1.2, -0.4]],
    ['close-front', [0.05, 0.22, 9.5, 0, 2.2, -3.2]],
    ['close-right', [-0.5, 0.2, 6.5, 3.0, 1.6, -3.4]],
    ['close-left', [0.5, 0.2, 6.5, -3.2, 1.6, -3.6]],
    ['close-laundry', [0.0, 0.05, 7, 0, 5.4, -4.2]],
    ['close-puddle', [0.3, 0.85, 7, 0, 0, 1.5]],
    ['back', [3.44, 0.45, 20.5, 0, 1.2, -0.4]],
    ['top', [0.3, 1.42, 22, 0, 0, -0.4]]
  ];
  for (const [name, v] of poses) {
    await p.evaluate((v) => window.__qilou.setView(...v), v);
    await p.waitForTimeout(1200);
    await p.screenshot({ path: join(shots, name + '.png') });
    report.views[name] = await p.evaluate(() => window.__qilou.stats());
  }
  // 无声打开时靠合成频谱驱动节拍，计拍数应持续增长。
  const beats0 = await p.evaluate(() => window.__qilou.stats().beats);
  await p.waitForTimeout(12000);
  const beats1 = await p.evaluate(() => window.__qilou.stats().beats);
  assert.ok(beats1 > beats0, `静默演示下应持续检出节拍: ${beats0} -> ${beats1}`);
  report.interactions.beats = { before: beats0, after: beats1 };
  await p.close();

  // 4. 窄屏 390px。
  const phone = await open('mobile', { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  report.views.mobileFirstDrawMs = phone.firstDrawMs;
  report.views.mobileOverflow = await overflow(phone.p);
  await phone.p.screenshot({ path: join(shots, 'mobile-default.png') });
  await phone.p.close();

  assert.deepEqual(issues, []);
  report.requests = [...requests];

  if (process.argv.includes('preview')) {
    await mkdir(preview, { recursive: true });
    const source = join(shots, 'desktop-default.png');
    execFileSync('magick', [source, '-quality', '90', join(preview, 'zcode-stage.webp')]);
    // 16:10 画面里底座略偏左，按主体位置取 4:3 后缩到 520×390。
    execFileSync('magick', [
      source, '-crop', '1333x1000+34+0', '+repage', '-resize', '520x390!', '-quality', '90',
      join(preview, 'zcode-thumb.webp')
    ]);
  }

  console.log(JSON.stringify(report, null, 1));
  console.log('首帧已画出；播放键、拖拽、滚轮、节拍检测正常；控制台无报错、无失败请求。');
} finally {
  await browser.close();
}
