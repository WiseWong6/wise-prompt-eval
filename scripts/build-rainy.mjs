import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';

const outDir = 'works/rainy-conbini';
const result = await build({
  entryPoints: ['src/rainy/main.ts'],
  bundle: true,
  minify: true,
  format: 'iife',
  target: ['es2020'],
  write: false,
  legalComments: 'inline',
  loader: { '.ts': 'ts' },
});

const js = result.outputFiles[0].text;
const tpl = fs.readFileSync('src/rainy/index.template.html', 'utf8');
const html = tpl.replace('/*__BUNDLE__*/', () => js);

fs.mkdirSync(path.join(outDir, 'preview'), { recursive: true });
fs.writeFileSync(path.join(outDir, 'index.html'), html);
console.log(`built ${outDir}/index.html  ${(html.length / 1024).toFixed(0)} KB`);
