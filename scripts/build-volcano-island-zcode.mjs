import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';

// 火山岛 · ZCode 变体：src/volcano-island/*.js → 单文件 works/volcano-island/index-zcode.html
// 同目录的 index.html 是另一个 Agent（DeepSeek Harness）的正式版本，由 build-volcano-island.mjs 负责；
// 这里只写自己的变体文件，不碰 index.html。
// three r170 与 addons 保持裸模块导入，运行时由页面里的 import map 指到 jsDelivr。
const entry = 'src/volcano-island/main.js';
const template = fs.readFileSync('src/volcano-island/index.template.html', 'utf8');
const outFile = 'works/volcano-island/index-zcode.html';

const result = await build({
  entryPoints: [entry],
  bundle: true,
  minify: process.argv.includes('--min'),
  sourcemap: false,
  format: 'esm',
  target: ['es2022'],
  write: false,
  legalComments: 'none',
  external: ['three', 'three/webgpu', 'three/tsl', 'three/addons/*'],
  logLevel: 'warning',
});

const js = result.outputFiles[0].text;
const html = template.replace('/*__BUNDLE__*/', () => js);
fs.mkdirSync(path.dirname(outFile), { recursive: true });
fs.writeFileSync(outFile, html);
console.log(`built ${outFile} — ${(html.length / 1024).toFixed(0)} KB`);
