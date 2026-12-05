// TSL 里的过程噪声：hash / 值噪声 / fbm / 细胞噪声，全部是节点函数。
import { Fn, fract, vec2, vec3, floor, mix, float, sqrt, If } from 'three/tsl';

export const hash21 = /*@__PURE__*/ Fn(([p]) => {
  const p3 = fract(vec3(p.x, p.y, p.x).mul(0.1031)).toVar();
  p3.addAssign(vec3(p3.dot(p3.yzx.add(33.33))));
  return fract(p3.x.add(p3.y).mul(p3.z));
});

// p 坐标，s 种子偏移；返回 0..1
export const vnoise = /*@__PURE__*/ Fn(([p, s = float(0)]) => {
  const ps = p.add(s).toVar();
  const i = floor(ps).toVar();
  const f = fract(ps).toVar();
  const u = f.mul(f).mul(f.mul(-2.0).add(3.0)).toVar();
  const a = hash21(i);
  const b = hash21(i.add(vec2(1.0, 0.0)));
  const c = hash21(i.add(vec2(0.0, 1.0)));
  const d = hash21(i.add(vec2(1.0, 1.0)));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
});

// 分形噪声，返回约 -1..1
export const fbm = /*@__PURE__*/ Fn(([p, s = float(0), oct = 3]) => {
  const sum = float(0).toVar();
  const q = p.toVar();
  let amp = 0.5;
  for (let i = 0; i < oct; i++) {
    sum.addAssign(vnoise(q, s.add(i * 37.17)).sub(0.5).mul(amp * 2.0));
    q.mulAssign(2.07).addAssign(vec2(13.5, 7.3));
    amp *= 0.5;
  }
  return sum;
});

// 细胞噪声：x = 到最近点的距离，y = 该点的随机 id
export const cellular = /*@__PURE__*/ Fn(([p, s = float(0)]) => {
  const sv = vec2(s, s.mul(0.37));            // 种子偏移（二维）
  const ps = p.add(sv).toVar();
  const i = floor(ps).toVar();
  const f = fract(ps).toVar();
  const d1 = float(9.0).toVar();
  const id = float(0.0).toVar();
  for (let y = -1; y <= 1; y++) {
    for (let x = -1; x <= 1; x++) {
      const g = vec2(x, y);
      const c = i.add(g);
      const o = vec2(hash21(c.add(vec2(11.3, 0.0))), hash21(c.add(vec2(0.0, 27.7)))).mul(0.8).add(0.1);
      const r = g.add(o).sub(f);
      const d = r.dot(r);
      If(d.lessThan(d1), () => {
        d1.assign(d);
        id.assign(hash21(c.add(vec2(5.1, 9.4))));
      });
    }
  }
  return vec3(sqrt(d1), id, 0.0);
});
