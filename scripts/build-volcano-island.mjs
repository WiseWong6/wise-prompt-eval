import fs from 'node:fs';

// 火山岛（Volcano Island）现在以 works/volcano-island/index.html 作为唯一正式产物：
// 单文件、全部几何/纹理/着色器/音频内联，three.js 与字体走运行时 CDN。
// 早先的 src/volcano-island/*.js 模块化试作仅作存档，不再生成正式页面。
// 这里只校验正式场景仍是可用的单文件页面，并打印体积。
const source = 'works/volcano-island/index.html';
const html = fs.readFileSync(source, 'utf8');
if (!html.includes('Volcano Island') || !html.includes('type="importmap"')) {
  throw new Error(`${source} 不像是火山岛的正式单文件场景`);
}

console.log(`${source} 是正式单文件场景（${(html.length / 1024).toFixed(0)} KB）。`);
