import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';

const entry = 'src/jingbo/main.ts';
const outFile = '静泊.html';
const tpl = fs.readFileSync('src/jingbo/index.template.html', 'utf8');

const result = await build({
  entryPoints: [entry],
  bundle: true,
  minify: true,
  format: 'iife',
  target: ['es2020'],
  write: false,
  legalComments: 'inline',
  loader: { '.ts': 'ts' },
});

const js = result.outputFiles[0].text;
const html = tpl.replace('/*__BUNDLE__*/', () => js);
fs.mkdirSync(path.dirname(outFile), { recursive: true });
fs.writeFileSync(outFile, html);
fs.mkdirSync('works/resin-harbor', { recursive: true });
fs.writeFileSync('works/resin-harbor/index.html', html);
console.log(`built ${outFile} and works/resin-harbor/index.html — ${(html.length / 1024).toFixed(0)} KB`);
