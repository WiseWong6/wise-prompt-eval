import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';

// 月夜沼泽 · ZCode 变体：src/stillwater-moonlit-swamp-zcode/{index.html, styles.css, src/*.js}
// → 单文件 works/stillwater-moonlit-swamp/index-zcode.html
// 同目录的 index.html 是另一个 Agent（Codex）的正式版本，这里只写自己的变体文件，不碰它。
//
// 制作会话交付的是多文件工程：入口页用 importmap 指向本地 vendor 里的 three r187 与 addons，
// 要靠本地服务器打开。这里把 three、addons、全部模块和样式一起打进一个 HTML，双击即可离线打开。
//
// 用法：node scripts/build-stillwater-moonlit-swamp-zcode.mjs --vendor=<目录> [--no-min]
//   --vendor  放 three 的目录，两种布局都认：
//             制作目录的 vendor/（three.module.js、three.core.js、addons/），或 three@0.187.0 的包目录（build/、examples/jsm/）。
const args = process.argv.slice(2);
const vendorArg = args.find((a) => a.startsWith('--vendor='));
if (!vendorArg) {
  console.error('缺少 --vendor=<目录>：请指向制作目录的 vendor/，或 npm i three@0.187.0 后的 node_modules/three。');
  process.exit(1);
}
const vendor = path.resolve(vendorArg.slice('--vendor='.length));
const [threeFile, addonsDir] = fs.existsSync(path.join(vendor, 'three.module.js'))
  ? ['three.module.js', 'addons']
  : fs.existsSync(path.join(vendor, 'build', 'three.module.js'))
    ? [path.join('build', 'three.module.js'), path.join('examples', 'jsm')]
    : null;
if (!threeFile) {
  console.error(`在 ${vendor} 下找不到 three.module.js`);
  process.exit(1);
}

const source = 'src/stillwater-moonlit-swamp-zcode';
const page = fs.readFileSync(path.join(source, 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(source, 'styles.css'), 'utf8');
const outFile = 'works/stillwater-moonlit-swamp/index-zcode.html';

const result = await build({
  entryPoints: [path.join(source, 'src/main.js')],
  bundle: true,
  minify: !args.includes('--no-min'),
  sourcemap: false,
  format: 'iife',
  target: ['es2022'],
  write: false,
  charset: 'utf8',
  legalComments: 'inline',
  logLevel: 'warning',
  plugins: [{
    name: 'stillwater-three',
    setup(b) {
      // 源码里写的是裸导入 'three' 和 'three/addons/…'，改指到给定的 three 目录。
      b.onResolve({ filter: /^three$/ }, () => ({ path: path.resolve(vendor, threeFile) }));
      b.onResolve({ filter: /^three\/addons\// }, (a) => ({ path: path.resolve(vendor, addonsDir, a.path.slice('three/addons/'.length)) }));
    },
  }],
});

const js = result.outputFiles[0].text;
for (const [name, text] of [['脚本', js], ['样式', css]]) {
  if (/<\/script|<\/style/i.test(text)) throw new Error(`${name}里出现了会截断内联标签的闭合标签`);
}
// 每一处替换都要求恰好命中一次，入口页结构变了就报错，不悄悄生成坏页面。
const replaceOnce = (html, search, replacement, label) => {
  const parts = html.split(search);
  if (parts.length !== 2) throw new Error(`${label}应恰好出现一次，实际 ${parts.length - 1} 次`);
  return parts[0] + replacement + parts[1];
};
const importmap = page.match(/<script type="importmap">[\s\S]*?<\/script>\n/);
if (!importmap) throw new Error('入口页里找不到 importmap');
let html = page;
html = replaceOnce(html, '<link rel="stylesheet" href="./styles.css">', `<style>\n${css}\n</style>`, '样式表引用');
html = replaceOnce(html, importmap[0], '', 'importmap');
html = replaceOnce(html, '<script type="module" src="./src/main.js"></script>', `<script>\n${js}\n</script>`, '入口脚本');

fs.mkdirSync(path.dirname(outFile), { recursive: true });
fs.writeFileSync(outFile, html);
console.log(`built ${outFile} — ${(Buffer.byteLength(html) / 1024).toFixed(0)} KB（three 取自 ${vendor}）`);
