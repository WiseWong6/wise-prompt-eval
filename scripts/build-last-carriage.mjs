/**
 * 构建 THE LAST CARRIAGE 单文件 HTML。
 * 用法：node scripts/build-last-carriage.mjs [--dev]
 */
import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';

const dev = process.argv.includes('--dev');
const entry = 'src/last-carriage/main.js';
const outFiles = dev
  ? ['临时产物/build/last-carriage/index.html']
  : ['works/the-last-carriage/index.html'];
const tpl = fs.readFileSync('src/last-carriage/index.template.html', 'utf8');

const result = await build({
  entryPoints: [entry],
  bundle: true,
  minify: !dev,
  sourcemap: false,
  format: 'iife',
  target: ['es2020'],
  write: false,
  legalComments: 'inline',
  loader: { '.js': 'js' },
});

const js = result.outputFiles[0].text;
const html = tpl.replace('/*__BUNDLE__*/', () => js);
for (const outFile of outFiles) {
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  fs.writeFileSync(outFile, html);
  console.log(`built ${outFile} — ${(html.length / 1024).toFixed(0)} KB`);
}
