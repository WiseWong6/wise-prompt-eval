/**
 * 成片、封面与核对：八秒动画课（视频分栏，条目在 collection/videos.js）
 *
 * 用法：node scripts/shot-animation-principles-loop.mjs [render] [poster] [catalog]
 *   默认    打开源页面核对规格、循环闭合与控制台，并把第 0、360 帧截到 shots/animation-principles-loop/
 *   render  逐帧渲染成片，写 videos/animation-principles-loop/animation-principles-loop-1080p.mp4
 *   poster  用第 360 帧写 videos/animation-principles-loop/poster.webp
 *   catalog 另在 目录.html 的视频分栏里验证条目、播放与下载
 *
 * 源页面是 1080×1080 的方形舞台，renderAt(t) 只由时间算出每一帧，所以成片按 60 fps 逐帧取
 * 第 0 到 479 帧；第 480 帧等于第 0 帧，不另输出。封面固定用第 360 帧（翻转最高点、五条原则
 * 标签全亮），方形画面居中、两侧留黑边，与播放时一致。
 * 环境变量 CRF（默认 16）与 FRAMES（默认 480）只用于试渲，试渲文件写在 shots/ 下。
 *
 * 页面从 jsDelivr 加载 three.js、从 Google Fonts 加载 Geist Mono，渲染时需要联网。
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { execFileSync, spawn } from 'node:child_process';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
import { launchBrowser } from './browser.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const id = 'animation-principles-loop';
const source = join(root, 'works', id, 'index.html');
const shots = join(root, 'shots', id);
const outDir = join(root, 'videos', id);
const film = join(outDir, `${id}-1080p.mp4`);
const poster = join(outDir, 'poster.webp');
const SIZE = 1080, FPS = 60, LOOP_FRAMES = 480;
const FRAMES = Number(process.env.FRAMES || LOOP_FRAMES), CRF = process.env.CRF || '16';
const POSTER_FRAME = 360;
const wantRender = process.argv.includes('render');
const wantPoster = process.argv.includes('poster');
const wantCatalog = process.argv.includes('catalog');
const still = (frame) => pathToFileURL(source).href + `?capture=1&frame=${frame}`;

await mkdir(shots, { recursive: true });
const browser = await launchBrowser({
  headless: true,
  args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=metal', '--ignore-gpu-blocklist', '--force-color-profile=srgb'],
});
const issues = [];
function monitor(p) {
  p.on('pageerror', (e) => { issues.push(e.message); console.error(e.message); });
  p.on('console', (m) => { if (m.type() === 'error') { issues.push(m.text()); console.error(m.text()); } });
  p.on('requestfailed', (r) => issues.push(r.url() + ' ' + (r.failure()?.errorText || '')));
}

// 舞台按原尺寸占满 1080×1080 的视口，截下来的就是一帧成片。
async function openStage(frame) {
  const page = await browser.newPage({ viewport: { width: SIZE, height: SIZE }, deviceScaleFactor: 1 });
  monitor(page);
  await page.goto(still(frame));
  const spec = await page.evaluate(() => window.animationReady);
  assert.deepEqual([spec.width, spec.height, spec.fps, spec.frames, spec.duration], [SIZE, SIZE, FPS, LOOP_FRAMES, LOOP_FRAMES / FPS], '页面规格应与成片一致');
  const stage = await page.evaluate(() => {
    const rect = document.querySelector('#stage').getBoundingClientRect();
    const canvas = document.querySelector('#stage > canvas');
    return { rect: [rect.x, rect.y, rect.width, rect.height], canvas: [canvas.width, canvas.height], font: document.fonts.check('28px "Geist Mono"') };
  });
  assert.deepEqual(stage.rect, [0, 0, SIZE, SIZE], '舞台应按原尺寸占满视口');
  assert.deepEqual(stage.canvas, [SIZE, SIZE]);
  assert.ok(stage.font, 'Geist Mono 应已加载');
  return page;
}

// renderAt 会先暂停播放，再同步画出这一帧；等两帧让文字与画布都提交到合成器再截。
async function draw(page, frame) {
  const drawn = await page.evaluate(async (f) => {
    window.renderAt(f / 60);
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    return window.lastRenderedFrame;
  }, frame);
  assert.equal(drawn, frame % LOOP_FRAMES, '页面应停在请求的这一帧');
  return page.screenshot({ type: 'png', clip: { x: 0, y: 0, width: SIZE, height: SIZE } });
}

// 封面在页面里用 canvas 合成：720×720 的一帧居中放在 1280×720 的黑底上，交给浏览器编码成 WebP。
async function writePoster(page, png, out) {
  const dataUrl = await page.evaluate(async (base64) => {
    const image = new Image();
    await new Promise((resolve, reject) => { image.onload = resolve; image.onerror = reject; image.src = `data:image/png;base64,${base64}`; });
    const canvas = document.createElement('canvas');
    canvas.width = 1280; canvas.height = 720;
    const context = canvas.getContext('2d');
    context.fillStyle = '#000';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.imageSmoothingQuality = 'high';
    context.drawImage(image, (canvas.width - canvas.height) / 2, 0, canvas.height, canvas.height);
    return canvas.toDataURL('image/webp', 0.9);
  }, png.toString('base64'));
  await writeFile(out, Buffer.from(dataUrl.slice(dataUrl.indexOf(',') + 1), 'base64'));
}

function startEncoder(out) {
  const ff = spawn('ffmpeg', ['-y', '-v', 'error',
    '-f', 'image2pipe', '-framerate', String(FPS), '-i', '-',
    '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p',
    '-c:v', 'libx264', '-preset', 'slow', '-crf', CRF,
    '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
    '-movflags', '+faststart', out], { stdio: ['pipe', 'inherit', 'inherit'] });
  // ffmpeg 一旦退出就停止喂帧，不要卡在没人读的管道上。
  let dead = null;
  ff.on('exit', (code, signal) => { if (code !== 0) dead = `exit code ${code ?? signal}`; });
  ff.stdin.on('error', (error) => { dead ||= error.message; });
  const done = new Promise((resolve) => ff.on('close', resolve));
  const check = () => { if (dead) throw new Error(`ffmpeg 已停止（${dead}）`); };
  return {
    async write(png) {
      check();
      if (!ff.stdin.write(png)) await Promise.race([new Promise((resolve) => ff.stdin.once('drain', resolve)), done]);
      check();
    },
    async close() { ff.stdin.end(); await done; check(); },
  };
}

try {
  // 1) 源页面：规格、循环闭合、乱序取帧一致。
  const stage = await openStage(0);
  assert.equal(await stage.evaluate(() => getComputedStyle(document.querySelector('#transport')).display), 'none', 'capture 模式应隐藏播放控件');
  const first = await draw(stage, 0);
  const wrap = await draw(stage, LOOP_FRAMES);
  assert.ok(first.equals(wrap), '第 480 帧应与第 0 帧逐像素一致');
  await draw(stage, 240);
  const peak = await draw(stage, POSTER_FRAME);
  assert.equal(await stage.evaluate(() => document.querySelectorAll('#checklist li.active').length), 5, '第 360 帧五条标签应全部点亮');
  await draw(stage, 240);
  assert.ok(peak.equals(await draw(stage, POSTER_FRAME)), '同一帧重复取应逐像素一致');
  await writeFile(join(shots, 'frame-000.png'), first);
  await writeFile(join(shots, `frame-${POSTER_FRAME}.png`), peak);
  await stage.close();
  console.log(`源页面通过：1080×1080、60 fps、480 帧；第 480 帧等于第 0 帧，乱序取帧一致。浏览器 ${browser.version()}`);

  // 2) 默认打开：自动播放、控制台无报错。
  const live = await browser.newPage({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 1 });
  monitor(live);
  await live.goto(pathToFileURL(source).href);
  await live.evaluate(() => window.animationReady);
  const before = await live.evaluate(() => window.lastRenderedFrame);
  await live.waitForTimeout(700);
  assert.notEqual(await live.evaluate(() => window.lastRenderedFrame), before, '默认打开应自动播放');
  await live.close();

  // 3) 成片。
  if (wantRender) {
    await mkdir(outDir, { recursive: true });
    const full = FRAMES === LOOP_FRAMES;
    const out = full ? film : join(shots, `trial-${FRAMES}f-crf${CRF}.mp4`);
    const page = await openStage(0);
    const encoder = startEncoder(out);
    const started = Date.now();
    for (let frame = 0; frame < FRAMES; frame++) {
      await encoder.write(await draw(page, frame));
      if (frame % 120 === 0) console.log(`  第 ${frame}/${FRAMES} 帧  ${((Date.now() - started) / 1000).toFixed(0)}s`);
    }
    await encoder.close();
    await page.close();
    const info = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', out], { encoding: 'utf8' }));
    const [video] = info.streams;
    assert.deepEqual([video.codec_name, video.width, video.height, video.r_frame_rate, Number(video.nb_frames), video.pix_fmt], ['h264', SIZE, SIZE, '60/1', FRAMES, 'yuv420p']);
    console.log(`${full ? '成片' : '试渲'} ${video.width}×${video.height}、${video.nb_frames} 帧、${info.format.duration} s、CRF ${CRF}、${(Number(info.format.size) / 1048576).toFixed(2)} MB，用时 ${((Date.now() - started) / 1000).toFixed(0)}s。`);
    if (!full) console.log('试渲文件在 shots/ 下，不是正式成片。');
    else assert.ok(Math.abs(Number(info.format.duration) - LOOP_FRAMES / FPS) < 1e-3, '成片应为 8.000 秒');
  }

  // 4) 封面。
  if (wantPoster) {
    await mkdir(outDir, { recursive: true });
    const page = await browser.newPage({ viewport: { width: SIZE, height: SIZE } });
    await page.goto('about:blank');
    await writePoster(page, peak, poster);
    await page.close();
    console.log(`封面已写：取第 ${POSTER_FRAME} 帧，1280×720。`);
  }

  // 5) 目录页的视频分栏。
  if (wantCatalog) {
    const catalog = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
    monitor(catalog);
    await catalog.goto(pathToFileURL(join(root, '目录.html')).href);
    await catalog.click('button[data-kind="video"]');
    const card = catalog.locator(`#video-list .card[data-id="${id}"]`);
    await card.waitFor({ state: 'visible', timeout: 15000 });
    await card.click();
    await catalog.locator('#video-player').evaluate((video) => video.play());
    await catalog.waitForTimeout(1200);
    const facts = await catalog.evaluate(() => {
      const text = (selector) => document.querySelector(selector).textContent.trim();
      const video = document.querySelector('#video-player');
      video.pause();
      return {
        title: text('#video-title'), source: text('#video-fact-source'), model: text('#video-fact-model'), effort: text('#video-fact-effort'), agent: text('#video-fact-agent'),
        duration: text('#video-fact-duration'), tokens: text('#video-fact-tokens'), parallel: text('#video-fact-parallel'),
        promptHead: text('#video-prompt-text').slice(0, 60), promptRounds: document.querySelector('#video-prompt-text').textContent.split('\n\n').length,
        src: video.getAttribute('src'), seconds: video.duration, size: [video.videoWidth, video.videoHeight],
        download: document.querySelector('#video-download').dataset.href,
        miniatureListed: !!document.querySelector('#collection-list .card[data-id="animation-principles-loop"]'),
      };
    });
    assert.equal(facts.title, '八秒动画课');
    assert.equal(facts.source, '摇光');
    assert.equal(facts.model, 'GPT-6 Astra');
    assert.equal(facts.effort, 'Ultra');
    assert.equal(facts.agent, 'Codex');
    assert.equal(facts.duration, '14 分 18 秒');
    assert.equal(facts.tokens, '1.96M');
    assert.equal(facts.parallel, '存在');
    assert.match(facts.promptHead, /^Build a 3D animation-principles loop\./);
    assert.equal(facts.src, `videos/${id}/${id}-1080p.mp4`);
    assert.deepEqual([facts.seconds, ...facts.size], [LOOP_FRAMES / FPS, SIZE, SIZE], '播放器应读到 8 秒的 1080×1080 成片');
    assert.equal(facts.download, `https://github.com/WiseWong6/wise-prompt-eval/releases/download/projects-v1/${id}-project.zip`);
    assert.ok(!facts.miniatureListed, '微缩分栏不应再列出这件作品');
    await catalog.screenshot({ path: join(shots, 'catalog.png') });
    console.log('目录页视频分栏通过：' + JSON.stringify(facts));
    await catalog.close();
  }

  assert.deepEqual(issues, [], '控制台与网络不应有报错');
  console.log('控制台 0 报错。');
} finally {
  await browser.close();
}
