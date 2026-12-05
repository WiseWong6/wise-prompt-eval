import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';

const dev = process.argv.includes('--dev');
const entry = 'src/storm/main.js';
const outFiles = dev
  ? ['临时产物/build/storm/index.html']
  : ['works/north-atlantic-storm/index.html'];
const tpl = fs.readFileSync('src/storm/index.template.html', 'utf8');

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