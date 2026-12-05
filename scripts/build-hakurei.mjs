import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(process.cwd());
const result = await build({
  entryPoints: [resolve(root, 'src/hakurei/main.ts')],
  bundle: true,
  format: 'iife',
  platform: 'browser',
  target: ['es2020'],
  minify: true,
  write: false,
  legalComments: 'inline',
  sourcemap: false,
  logLevel: 'info',
});
const js = result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const template = readFileSync(resolve(root, 'src/hakurei/index.template.html'), 'utf8');
const html = template.replace('__BUNDLE__', () => js);
mkdirSync(resolve(root, 'works/hakurei-shrine'), { recursive: true });
writeFileSync(resolve(root, 'works/hakurei-shrine/index.html'), html);
console.log(`built works/hakurei-shrine/index.html (${(html.length / 1024).toFixed(0)} KiB)`);
