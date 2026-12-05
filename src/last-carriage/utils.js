/* 最后一节车厢 · 通用数学、随机与几何小工具 */
import * as THREE from 'three';

export const TAU = Math.PI * 2;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const invLerp = (a, b, v) => clamp((v - a) / (b - a), 0, 1);
export const smoothstep = (a, b, v) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
export const easeInOut = (t) => t * t * (3 - 2 * t);
export const damp = (current, target, lambda, dt) =>
  lerp(current, target, 1 - Math.exp(-lambda * dt));

/** 确定性随机数（同一颗种子每次生成同样的世界） */
export function makeRng(seed = 0x9e3779b9) {
  let s = seed >>> 0;
  return function rng() {
    s |= 0;
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 平滑值噪声（用于地形与程序化贴图） */
export function makeNoise(seed = 1) {
  const rnd = makeRng(seed);
  const perm = new Uint8Array(512);
  const p = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [p[i], p[j]] = [p[j], p[i]];
  }
  for (let i = 0; i < 512; i++) perm[i] = p[i & 255];
  const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  const grad = (h, x, y) => {
    const u = (h & 1) ? x : y;
    const v = (h & 2) ? x : y;
    return ((h & 4) ? -u : u) + ((h & 8) ? -v : v);
  };
  const noise2 = (x, y) => {
    const X = Math.floor(x) & 255;
    const Y = Math.floor(y) & 255;
    x -= Math.floor(x);
    y -= Math.floor(y);
    const u = fade(x);
    const v = fade(y);
    const a = perm[X] + Y;
    const b = perm[X + 1] + Y;
    return lerp(
      lerp(grad(perm[a], x, y), grad(perm[b], x - 1, y), u),
      lerp(grad(perm[a + 1], x, y - 1), grad(perm[b + 1], x - 1, y - 1), u),
      v
    );
  };
  const fbm = (x, y, oct = 4) => {
    let sum = 0;
    let amp = 0.5;
    let freq = 1;
    for (let i = 0; i < oct; i++) {
      sum += noise2(x * freq, y * freq) * amp;
      freq *= 2.03;
      amp *= 0.5;
    }
    return sum;
  };
  return { noise2, fbm };
}

export function makeCanvas(w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return { canvas, ctx: canvas.getContext('2d') };
}

export function canvasTexture(canvas, repeat = 1, srgb = true) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.anisotropy = 8;
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function roundRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function radialTexture(size = 128, inner = 'rgba(0,0,0,1)', outer = 'rgba(0,0,0,0)') {
  const { canvas, ctx } = makeCanvas(size, size);
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, inner);
  g.addColorStop(0.45, inner);
  g.addColorStop(1, outer);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return canvas;
}

export function softShadowTexture(size = 256) {
  const { canvas, ctx } = makeCanvas(size, size);
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(0,0,0,0.55)');
  g.addColorStop(0.55, 'rgba(0,0,0,0.26)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return canvas;
}

export function glowTexture(size = 128, color = '255,216,158') {
  const { canvas, ctx } = makeCanvas(size, size);
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, `rgba(${color},0.95)`);
  g.addColorStop(0.25, `rgba(${color},0.5)`);
  g.addColorStop(0.6, `rgba(${color},0.11)`);
  g.addColorStop(1, `rgba(${color},0)`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return canvas;
}

/** 生成一片叶子的轮廓（用于叶簇贴片） */
export function leafTexture() {
  const { canvas, ctx } = makeCanvas(128, 128);
  ctx.clearRect(0, 0, 128, 128);
  const g = ctx.createLinearGradient(0, 20, 0, 118);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(1, 'rgba(255,255,255,0.7)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(64, 6);
  ctx.bezierCurveTo(98, 26, 116, 56, 64, 120);
  ctx.bezierCurveTo(12, 56, 30, 26, 64, 6);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.28)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(64, 14);
  ctx.lineTo(64, 116);
  ctx.stroke();
  for (let i = 0; i < 5; i++) {
    const y = 28 + i * 17;
    ctx.beginPath();
    ctx.moveTo(64, y);
    ctx.lineTo(44 - i * 2, y + 9);
    ctx.moveTo(64, y);
    ctx.lineTo(84 + i * 2, y + 9);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function textTexture(lines, opts = {}) {
  const {
    width = 512,
    height = 256,
    bg = 'rgba(0,0,0,0)',
    color = '#f0e2c8',
    font = '600 64px Georgia, serif',
    lineHeight = 84,
    align = 'center',
    padding = 24,
    letterSpacing = 0,
  } = opts;
  const { canvas, ctx } = makeCanvas(width, height);
  if (bg !== 'transparent') {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);
  }
  ctx.fillStyle = color;
  ctx.font = font;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  const x = align === 'left' ? padding : width / 2;
  const total = lines.length * lineHeight;
  let y = height / 2 - total / 2 + lineHeight / 2;
  for (const line of lines) {
    ctx.save();
    if (letterSpacing) {
      const chars = [...line];
      const widths = chars.map((c) => ctx.measureText(c).width + letterSpacing);
      const w = widths.reduce((a, b) => a + b, 0) - letterSpacing;
      let cx = align === 'left' ? padding : width / 2 - w / 2;
      ctx.textAlign = 'left';
      chars.forEach((c, i) => {
        ctx.fillText(c, cx, y);
        cx += widths[i];
      });
    } else {
      ctx.fillText(line, x, y);
    }
    ctx.restore();
    y += lineHeight;
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

export function material(parameters) {
  return new THREE.MeshStandardMaterial(parameters);
}

export function addMesh(parent, geometry, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geometry, mat);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

export function box(parent, w, h, d, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

export function shadowDisc(size, opacity = 0.35) {
  const tex = new THREE.CanvasTexture(softShadowTexture(128));
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    opacity,
    depthWrite: false,
    color: 0x08090f,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.renderOrder = 1;
  return mesh;
}

/** 沿 y 轴收窄的锥形圆柱，用于树干、铁杆 */
export function taperCylinder(rTop, rBottom, height, radial = 8, heightSeg = 1) {
  return new THREE.CylinderGeometry(rTop, rBottom, height, radial, heightSeg, false);
}

/** 把一段曲线管做成“曲线上的盒子”（用于扶手、铁轨、藤蔓） */
export function tubeAlong(points, radius, radialSegments = 5, closed = false) {
  const curve = new THREE.CatmullRomCurve3(points, closed, 'catmullrom', 0.5);
  return new THREE.TubeGeometry(curve, Math.max(12, points.length * 8), radius, radialSegments, closed);
}

export function bezierPoint(p0, p1, p2, p3, t) {
  const it = 1 - t;
  return new THREE.Vector3(
    it * it * it * p0.x + 3 * it * it * t * p1.x + 3 * it * t * t * p2.x + t * t * t * p3.x,
    it * it * it * p0.y + 3 * it * it * t * p1.y + 3 * it * t * t * p2.y + t * t * t * p3.y,
    it * it * it * p0.z + 3 * it * it * t * p1.z + 3 * it * t * t * p2.z + t * t * t * p3.z
  );
}

/** 对 BoxGeometry 顶点做轻微弯折，让墙面不那么“完美” */
export function bowGeometry(geo, amount = 0.015, axis = 'x') {
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    if (axis === 'x') v.x += Math.sin(v.y * 2.1 + v.z * 0.7) * amount * 0.5;
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}

export function setShadows(object, cast = true, receive = true) {
  object.traverse((child) => {
    if (child.isMesh || child.isInstancedMesh) {
      child.castShadow = cast;
      child.receiveShadow = receive;
    }
  });
  return object;
}
