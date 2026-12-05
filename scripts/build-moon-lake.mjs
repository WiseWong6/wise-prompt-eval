import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';

const entry = 'src/moon-lake/main.js';
const template = fs.readFileSync('src/moon-lake/index.template.html', 'utf8');
const outFiles = ['works/moon-lake/index.html'];

const result = await build({
  entryPoints: [entry],
  bundle: true,
  minify: true,
  sourcemap: false,
  format: 'iife',
  target: ['es2020'],
  write: false,
  legalComments: 'inline',
  loader: { '.js': 'js' },
});

const js = result.outputFiles[0].text;
const html = template.replace('/*__BUNDLE__*/', () => js);
for (const outFile of outFiles) {
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  fs.writeFileSync(outFile, html);
  console.log(`built ${outFile} — ${(html.length / 1024).toFixed(0)} KB`);
}
