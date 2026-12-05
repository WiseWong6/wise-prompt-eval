import { build } from 'esbuild';
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..');
const src = resolve(root, 'src/main.js');
const templatePath = resolve(root, 'src/template.html');
const outfile = resolve(root, 'index.html');

const result = await build({
  entryPoints: [src],
  bundle: true,
  format: 'iife',
  platform: 'browser',
  target: ['es2020'],
  minify: true,
  write: false,
  sourcemap: false,
  legalComments: 'none',
  logLevel: 'info',
});

const js = result.outputFiles[0].text;
if (js.includes('</script')) {
  throw new Error('Bundle contains a closing script tag; cannot inline safely.');
}
const template = await readFile(templatePath, 'utf8');
const html = template.replace('/*__BUNDLE__*/', () => js);
await writeFile(outfile, html, 'utf8');
console.log(`Built ${outfile} (${(Buffer.byteLength(html) / 1024).toFixed(1)} KiB)`);
