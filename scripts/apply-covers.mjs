/**
 * 把 scripts/rebuild-covers.mjs 生成的封面写回作品目录。
 *
 * 规则：
 * - 变体本来就有独立缩略图（*-thumb.webp）：直接覆盖；
 * - 缩略图与加载图共用一张（sol-stage.webp、01-default.png 等）：新建
 *   <前缀>-thumb.webp，并由调用方在 collection/collection.js 里补 thumb 字段。
 *
 * 用法：node scripts/apply-covers.mjs [--dry-run] [--only=id1,id2]
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const OUT = path.join(ROOT, '临时产物/covers-out');
const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, '临时产物/covers-manifest.json'), 'utf8'));
const dry = process.argv.includes('--dry-run');
const onlyArg = process.argv.find((a) => a.startsWith('--only='));
const only = onlyArg ? new Set(onlyArg.slice('--only='.length).split(',').filter(Boolean)) : null;
const local = (u) => u.replace(/^file:\/\//, '').split('?')[0];
const posix = (p) => p.split(path.sep).join('/');

const rows = [];
for (const work of manifest) {
  if (only && !only.has(work.id)) continue;
  for (const v of work.variants) {
    const key = `${work.id}__${v.variant || 'default'}`;
    const generated = path.join(OUT, `${key}-thumb.webp`);
    if (!fs.existsSync(generated)) { rows.push({ key, action: 'missing', thumb: v.thumb }); continue; }
    const toAbs = (u) => {
      const l = local(u);
      return path.isAbsolute(l) ? l : path.join(ROOT, l);
    };
    const thumb = toAbs(v.thumb);
    const poster = toAbs(v.poster);
    const shared = thumb === poster || /-stage\.[a-z]+$/i.test(thumb) || /\/01-default\.png$/i.test(thumb);
    if (shared) {
      const base = path.basename(thumb).replace(/-stage(\.[a-z]+)$/i, '').replace(/^01-default\.png$/i, 'hero');
      const dest = path.join(path.dirname(thumb), `${base}-thumb.webp`);
      if (!dry) fs.copyFileSync(generated, dest);
      rows.push({ key, action: 'new-thumb', dest: path.relative(ROOT, dest), dataThumb: posix(path.relative(ROOT, dest)) });
    } else {
      if (!dry) fs.copyFileSync(generated, thumb);
      rows.push({ key, action: 'overwrite', dest: path.relative(ROOT, thumb) });
    }
  }
}

for (const row of rows) {
  if (row.action === 'new-thumb') console.log(`补 thumb 字段：${row.key} → ${row.dataThumb}`);
  if (row.action === 'missing') console.log(`未生成：${row.key} (${row.thumb})`);
}
console.log(`共 ${rows.length}：覆盖 ${rows.filter((r) => r.action === 'overwrite').length}，新建 ${rows.filter((r) => r.action === 'new-thumb').length}，缺失 ${rows.filter((r) => r.action === 'missing').length}`);
