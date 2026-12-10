#!/usr/bin/env node
// 生成 scripts/showreel/cost-data.mjs：录屏 id → { tokens, duration }
// 数据来源：collection/collection.js（目录数据）加上目录里给 window.CITY_COLLECTION_PENDING 赋值的数据文件
// 用法：node scripts/make-cost-data.mjs [--report]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GPT62_WORKS } from './gpt62-works.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const REPORT = process.argv.includes('--report');

// collection.js 是浏览器端 IIFE：数据在前面，后面一大段是 DOM 交互。
// 这里给一组“什么都能调”的桩把整个文件跑完；DOM 部分出错无所谓（try/catch），只要 WORKS 拿到。
const stub = () => {
  let p;
  p = new Proxy(function () {}, {
    get(t, k) {
      if (k === Symbol.toPrimitive) return () => '';
      if (k === 'toString' || k === 'valueOf') return () => '';
      if (k === Symbol.iterator) return function* () {};
      if (k === 'then') return undefined;
      if (k === 'length') return 0;
      if (k === 'hidden') return true;
      return p;
    },
    apply: () => p,
    construct: () => p,
    set: () => true,
    has: () => true,
    deleteProperty: () => true,
  });
  return p;
};

globalThis.window = {
  location: { hash: '', href: 'file:///' },
  addEventListener() {},
  removeEventListener() {},
  setTimeout: () => 0,
  clearTimeout() {},
  setInterval: () => 0,
  requestAnimationFrame: () => 0,
  getSelection: () => stub(),
  history: { replaceState() {}, pushState() {} },
  isSecureContext: false,
  innerWidth: 1920,
  innerHeight: 1080,
  devicePixelRatio: 1,
  scrollTo() {},
  matchMedia: () => stub(),
};
globalThis.document = stub();
globalThis.HTMLElement = function () {};
globalThis.CSS = { escape: (s) => String(s) };
globalThis.localStorage = stub();
try { globalThis.navigator = stub(); } catch { /* Node 自带 navigator，只读 */ }

const collDir = path.join(ROOT, 'collection');
for (const f of fs.readdirSync(collDir).filter((x) => x.endsWith('.js') && x !== 'collection.js')) {
  const text = fs.readFileSync(path.join(collDir, f), 'utf8');
  if (!/CITY_COLLECTION_PENDING\s*=/.test(text)) continue;
  try {
    new Function(text)();
    console.log('待测数据载入：' + f);
  } catch (e) {
    console.log('待测数据跳过：' + f + '（' + e.message + '）');
  }
}

// collection.js 的读取与插桩在下面
const src = fs.readFileSync(path.join(collDir, 'collection.js'), 'utf8');
// 数据和变体都在前面，DOM 交互在后面：在第一处 DOM 代码之前把 WORKS 取出来，后面整段包进 try
const MARKERS = [
  'const $ =',
  'const panesEl',
  'const listEl',
  'const search =',
  'function renderList',
  'function renderModelFilter',
  'document.querySelector',
  'document.getElementById',
  'document.addEventListener',
];
let cut = -1;
let used = '';
for (const m of MARKERS) {
  const i = src.indexOf(m);
  if (i !== -1 && (cut === -1 || i < cut)) {
    cut = i;
    used = m;
  }
}
const endTag = '})();';
const endIdx = src.lastIndexOf(endTag);
let instrumented;
if (cut === -1 || endIdx === -1) {
  instrumented = src.slice(0, endIdx) + 'globalThis.__COLL_WORKS = WORKS;\n' + src.slice(endIdx);
} else {
  const head = src.slice(0, cut);
  const tail = src.slice(cut, endIdx) + '} catch (e) { globalThis.__COLL_ERR = e; }\n' + src.slice(endIdx);
  console.log('在「' + used + '」之前取出 WORKS（数据段 ' + head.split('\n').length + ' 行）');
  instrumented = head + '\n  globalThis.__COLL_WORKS = WORKS;\n  try {' + tail;
}
new Function(instrumented)();
const WORKS = globalThis.__COLL_WORKS;
if (!Array.isArray(WORKS)) {
  console.error('没拿到 WORKS：', globalThis.__COLL_ERR);
  process.exit(1);
}
if (globalThis.__COLL_ERR) console.log('（DOM 部分报错，已忽略：' + globalThis.__COLL_ERR.message + '）');

const clipId = (w) =>
  w.slug + (w.file === 'index-sol.html' ? '@sol' : w.file === 'index-sol-high.html' ? '@sol-high' : w.file === 'index-astra.html' ? '@astra' : '');
const base = (href) => String(href || '').split('?')[0].split('/').pop();

// 《接入规范》§2.4：目录统一显示为百万 Token（M），四舍五入两位小数；1,240K → 1.24M，1B → 1000.00M
const normTokens = (raw) => {
  const s = String(raw ?? '').trim();
  if (!s) return '未记录';
  if (s.includes('积分')) return s;
  const m = s.match(/^([\d,]+(?:\.\d+)?)\s*([MmKkB])?$/);
  if (!m) return s;
  let v = Number(m[1].replace(/,/g, ''));
  const unit = (m[2] || '').toUpperCase();
  if (unit === 'K') v *= 1e3;
  else if (unit === 'B') v *= 1e9;
  return (v / 1e6).toFixed(2) + 'M';
};
const normDuration = (raw) => String(raw ?? '').trim() || '未记录';

const byId = new Map(WORKS.map((w) => [w.id, w]));
// 目录 id 和 works/ 下的目录名有十件对不上，依次按 id → workDir → 变体 href → 标题找
const dirBase = (p) => String(p || '').split('?')[0].split('/').filter(Boolean).pop() || '';
const findWork = (w) => {
  const direct = byId.get(w.slug);
  if (direct) return [direct, 'id'];
  const byDir = WORKS.find((x) => dirBase(x.workDir) === w.slug);
  if (byDir) return [byDir, 'workDir'];
  const byHref = WORKS.find((x) =>
    (x.variants || []).some((v) => String(v.href || '').includes(w.slug + '/') || String(v.sceneHref || '').includes(w.slug + '/')),
  );
  if (byHref) return [byHref, 'href'];
  const byTitle = WORKS.find((x) => x.title === w.zh);
  if (byTitle) return [byTitle, 'title'];
  return [null, ''];
};
const COST = {};
const problems = [];
for (const w of GPT62_WORKS) {
  const id = clipId(w);
  const [work, how] = findWork(w);
  if (!work) {
    problems.push(id + '：作品不在目录里');
    continue;
  }
  if (how !== 'id') console.log('  ' + id + '：按 ' + how + ' 匹配到目录 id「' + work.id + '」（' + (work.workDir || '') + '）');
  const variants = Array.isArray(work.variants) ? work.variants : [];
  // 同一件作品可能有多个 href 同名的变体：优先路径里带本片目录名、且模型与档位一致的
  const tierWords = w.tier.toLowerCase().split(/\s+/);
  const modelOk = (x) => {
    const m = String(x.model || '').toLowerCase().replace(/[-_]/g, ' ');
    return tierWords.every((t) => m.includes(t));
  };
  const sameFile = variants.filter((x) => base(x.href) === w.file);
  const v =
    sameFile.find((x) => String(x.href || '').includes(w.slug + '/') && modelOk(x)) ||
    sameFile.find(modelOk) ||
    sameFile.find((x) => String(x.href || '').includes(w.slug + '/')) ||
    sameFile[0];
  if (!v) {
    problems.push(id + '：没有 ' + w.file + ' 的变体（现有 ' + variants.map((x) => base(x.href)).join(' / ') + '）');
    continue;
  }
  if (!modelOk(v)) problems.push(id + '：警告——选中的变体模型是「' + (v.model || '?') + '」，与档位 ' + w.tier + ' 不一致');
  COST[id] = { tokens: normTokens(v.tokens), duration: normDuration(v.duration), model: v.model || '', agent: v.agent || '' };
}

// 找不到的：把目录里可能相关的条目列出来，方便手工对
for (const w of GPT62_WORKS) {
  const id = clipId(w);
  if (COST[id]) continue;
  const keys = [w.slug, w.zh, w.en].filter(Boolean).map((s) => s.toLowerCase());
  const hits = WORKS.filter((x) => {
    const hay = [x.id, x.workDir, x.title, ...(x.variants || []).map((v) => [v.href, v.sceneHref].join(' '))].join(' ').toLowerCase();
    return keys.some((k) => hay.includes(k));
  });
  console.log('未匹配 ' + id + '：候选 ' + hits.length + ' 条');
  for (const x of hits) {
    console.log('    id=' + x.id + ' workDir=' + (x.workDir || '') + ' title=' + (x.title || ''));
    for (const v of x.variants || []) {
      console.log('       href=' + (v.href || '') + ' sceneHref=' + (v.sceneHref || '') + ' model=' + (v.model || '') + ' duration=' + (v.duration || '') + ' tokens=' + (v.tokens || ''));
    }
  }
}

const out = path.join(HERE, 'showreel', 'cost-data.mjs');
fs.writeFileSync(
  out,
  '// 由 scripts/make-cost-data.mjs 生成：录屏 id → Token 与耗时（来源 collection/collection.js）\n' +
    'export const COST = ' +
    JSON.stringify(COST, null, 2) +
    ';\n',
);

const missingTok = Object.entries(COST).filter(([, c]) => c.tokens === '未记录').map(([k]) => k);
const missingDur = Object.entries(COST).filter(([, c]) => c.duration === '未记录').map(([k]) => k);
console.log('写入 ' + path.relative(ROOT, out) + '：' + Object.keys(COST).length + ' 条');
console.log('缺 Token：' + (missingTok.length ? missingTok.join(', ') : '无'));
console.log('缺耗时：' + (missingDur.length ? missingDur.join(', ') : '无'));
if (problems.length) console.log('问题：\n  ' + problems.join('\n  '));
if (REPORT) {
  for (const [id, c] of Object.entries(COST)) console.log('  ' + id.padEnd(40) + c.model.padEnd(24) + c.tokens.padStart(9) + '  ' + c.duration);
}
