import * as THREE from 'three';

const ivory = '#f4e6c7';
const cut = new THREE.MeshStandardMaterial({ color: '#f0ddbd', roughness: 1 });
const boardCache = new Map();
const rect = (w, h) => [
  [0, 0],
  [w, 0],
  [w, h],
  [0, h],
];

function rng(seed) {
  let n = seed >>> 0;
  return () => (n = (Math.imul(1664525, n) + 1013904223) >>> 0) / 4294967296;
}

function progress(p, a, b) {
  const t = Math.min(1, Math.max(0, (p - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

// Front art and the narrow, uninked cut are separate surfaces of the same board.
function panel(poly, material, thickness = 0.025) {
  const shape = poly.map(([x, y]) => new THREE.Vector2(x, y));
  if (THREE.ShapeUtils.isClockWise(shape)) shape.reverse();
  const tris = THREE.ShapeUtils.triangulateShape(shape, []);
  const xs = shape.map((v) => v.x),
    ys = shape.map((v) => v.y);
  const x0 = Math.min(...xs),
    x1 = Math.max(...xs);
  const y0 = Math.min(...ys),
    y1 = Math.max(...ys);
  const pos = [],
    uv = [];
  const tri = (a, b, c, za, zb, zc) => {
    for (const [v, z] of [
      [a, za],
      [b, zb],
      [c, zc],
    ]) {
      pos.push(v.x, v.y, z);
      uv.push((v.x - x0) / (x1 - x0 || 1), (v.y - y0) / (y1 - y0 || 1));
    }
  };
  const t = thickness * 0.5;
  for (const [a, b, c] of tris) {
    tri(shape[a], shape[b], shape[c], t, t, t);
    tri(shape[c], shape[b], shape[a], -t, -t, -t);
  }
  const faces = pos.length / 3;
  for (let i = 0; i < shape.length; i++) {
    const a = shape[i],
      b = shape[(i + 1) % shape.length];
    tri(a, a, b, t, -t, -t);
    tri(a, b, b, t, -t, t);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.computeVertexNormals();
  geometry.addGroup(0, faces, 0);
  geometry.addGroup(faces, pos.length / 3 - faces, 1);
  const mesh = new THREE.Mesh(geometry, [material, cut]);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

function print(w, h, paper, seed, draw) {
  const c = document.createElement('canvas');
  c.width = Math.max(64, Math.ceil(w * 245));
  c.height = Math.max(64, Math.ceil(h * 245));
  const g = c.getContext('2d', { willReadFrequently: true });
  g.scale(c.width / w, c.height / h);
  g.fillStyle = paper;
  g.fillRect(0, 0, w, h);
  const random = rng(seed);
  // Printed flecks and short laid fibres survive close inspection without a glossy normal map.
  for (let i = 0; i < Math.ceil(w * h * 285); i++) {
    const x = random() * w,
      y = random() * h;
    g.strokeStyle = random() > 0.46 ? 'rgba(255,248,219,.19)' : 'rgba(77,62,47,.085)';
    g.lineWidth = 0.0015 + random() * 0.004;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + 0.004 + random() * 0.023, y + (random() - 0.5) * 0.009);
    g.stroke();
  }
  if (draw) draw(g, w, h, random);
  const img = g.getImageData(0, 0, c.width, c.height);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (random() + random() - 1) * 8;
    img.data[i] += n;
    img.data[i + 1] += n;
    img.data[i + 2] += n;
  }
  g.putImageData(img, 0, 0);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return new THREE.MeshStandardMaterial({ map, roughness: 1, metalness: 0 });
}

function paper(color) {
  if (!boardCache.has(color)) boardCache.set(color, print(0.65, 0.65, color, 31));
  return boardCache.get(color);
}

function join(parent, object, x = 0, y = 0, z = 0) {
  object.position.set(x, y, z);
  parent.add(object);
  return object;
}

function strip(parent, x, y, z, w, h, color, thick = 0.018) {
  return join(parent, panel(rect(w, h), paper(color), thick), x, y, z);
}

function line(g, x1, y1, x2, y2, color, width = 0.008) {
  g.strokeStyle = color;
  g.lineWidth = width;
  g.beginPath();
  g.moveTo(x1, y1);
  g.lineTo(x2, y2);
  g.stroke();
}

function block(g, x, y, w, h, color) {
  g.fillStyle = color;
  g.fillRect(x, y, w, h);
}
function ellipse(g, x, y, rx, ry, color) {
  g.fillStyle = color;
  g.beginPath();
  g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  g.fill();
}

function path(g, pts, color) {
  g.fillStyle = color;
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
  g.fill();
}

function label(g, word, x, y, size, color, face = 'Georgia, serif', weight = 'bold') {
  g.fillStyle = color;
  g.font = weight + ' ' + size + 'px ' + face;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(word, x, y);
}

function arch(g, x, y, w, h, color, round = w * 0.45) {
  const r = Math.min(round, h * 0.42);
  g.beginPath();
  g.moveTo(x, y + h);
  g.lineTo(x, y + r);
  g.bezierCurveTo(x, y - r * 0.31, x + w, y - r * 0.31, x + w, y + r);
  g.lineTo(x + w, y + h);
  g.closePath();
  g.fillStyle = color;
  g.fill();
}

function windowArt(g, x, y, w, h, options = {}) {
  const r = options.arch ? w * 0.45 : 0.006;
  arch(g, x + 0.012, y + 0.021, w, h, '#726d58', r);
  arch(g, x, y, w, h, options.frame || '#efe0bd', r);
  arch(g, x + 0.037, y + 0.037, w - 0.074, h - 0.071, '#726d59', Math.max(0.001, r - 0.035));
  arch(g, x + 0.052, y + 0.055, w - 0.104, h - 0.104, '#455f62', Math.max(0.001, r - 0.048));
  const xx = x + 0.053,
    yy = y + 0.068,
    ww = w - 0.106,
    hh = h - 0.124;
  const glass = g.createLinearGradient(xx, yy, xx + ww, yy + hh);
  glass.addColorStop(0, '#566e6e');
  glass.addColorStop(0.55, '#74837d');
  glass.addColorStop(1, '#344b50');
  block(g, xx, yy + 0.025, ww, hh - 0.025, glass);
  // A paper curtain on either side breaks up the glazing.
  path(
    g,
    [
      [xx, yy + 0.022],
      [xx + ww * 0.31, yy + 0.022],
      [xx + ww * 0.21, yy + hh * 0.44],
      [xx, yy + hh * 0.69],
    ],
    '#c6bda3',
  );
  path(
    g,
    [
      [xx + ww, yy + 0.022],
      [xx + ww * 0.81, yy + 0.022],
      [xx + ww * 0.87, yy + hh * 0.4],
      [xx + ww, yy + hh * 0.54],
    ],
    '#c4b79f',
  );
  if (options.cat) cat(g, xx + ww * 0.48, yy + hh * 0.94, Math.min(ww * 0.75, 0.23));
  line(g, x + w * 0.5, y + 0.046, x + w * 0.5, y + h - 0.033, '#ddd1ad', 0.02);
  if (h > 0.36) line(g, x + 0.036, y + h * 0.45, x + w - 0.035, y + h * 0.45, '#e5d5b2', 0.021);
  block(g, x - 0.022, y + h - 0.012, w + 0.044, 0.026, '#b69b77');
}

function cat(g, x, y, s) {
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  g.strokeStyle = '#353934';
  g.lineWidth = 0.13;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(0.08, -0.1);
  g.bezierCurveTo(0.53, -0.08, 0.54, -0.64, 0.33, -0.66);
  g.stroke();
  ellipse(g, -0.1, -0.22, 0.26, 0.37, '#45453b');
  ellipse(g, -0.15, -0.61, 0.24, 0.19, '#4d4a3b');
  path(
    g,
    [
      [-0.36, -0.6],
      [-0.38, -0.91],
      [-0.18, -0.73],
      [-0.08, -0.73],
      [0.08, -0.91],
      [0.07, -0.6],
    ],
    '#4d4a3b',
  );
  ellipse(g, -0.2, -0.56, 0.07, 0.05, '#cfb98d');
  ellipse(g, -0.27, -0.64, 0.021, 0.023, '#e9d28a');
  ellipse(g, -0.04, -0.64, 0.021, 0.023, '#e9d28a');
  ellipse(g, -0.16, -0.02, 0.18, 0.056, '#3d4239');
  g.restore();
}

function masonry(g, w, h, rnd, tint) {
  for (let i = 0; i < w * h * 15; i++) {
    let x = rnd() * w,
      y = rnd() * h;
    if (x > 0.19 && x < w - 0.19 && rnd() > 0.2) continue;
    line(g, x, y, x + 0.045 + rnd() * 0.1, y, tint, 0.009);
    if (i % 3 === 0) line(g, x + 0.015, y, x + 0.015, y - 0.038, tint, 0.007);
  }
}

function trims(g, w, h, base) {
  block(g, 0.012, h - 0.135, w - 0.024, 0.135, base);
  line(g, 0, h - 0.147, w, h - 0.147, ivory, 0.016);
  for (const x of [0.042, w - 0.067]) {
    block(g, x, 0, 0.025, h - 0.16, 'rgba(248,225,188,.58)');
    line(g, x + 0.036, 0, x + 0.036, h - 0.16, 'rgba(82,72,57,.25)', 0.009);
  }
}

function door(g, x, y, w, h, tone) {
  arch(g, x + 0.017, y + 0.017, w, h, '#796e58', w * 0.42);
  arch(g, x, y, w, h, '#eddebf', w * 0.42);
  arch(g, x + 0.038, y + 0.041, w - 0.076, h - 0.041, tone, w * 0.32);
  arch(g, x + 0.07, y + 0.069, w - 0.14, h * 0.31, '#465b5a', w * 0.29);
  line(g, x + w * 0.5, y + 0.079, x + w * 0.5, y + h * 0.36, '#cdb88f', 0.018);
  line(g, x + 0.06, y + h * 0.37, x + w - 0.065, y + h * 0.37, '#c0aa80', 0.018);
  for (const dx of [0.18, 0.52]) {
    g.strokeStyle = 'rgba(247,222,177,.47)';
    g.lineWidth = 0.012;
    g.strokeRect(x + w * dx, y + h * 0.48, w * 0.26, h * 0.34);
  }
  ellipse(g, x + w * 0.79, y + h * 0.53, 0.014, 0.015, '#ebc593');
}

function residencePrint(w, eave, peak, scheme, seed, hasCat) {
  return print(w, eave + peak, scheme.wall, seed, (g, W, H, rnd) => {
    masonry(g, W, H, rnd, scheme.detail);
    trims(g, W, H, scheme.base);
    const mid = peak + eave * 0.49;
    block(g, 0, mid + 0.014, W, 0.046, scheme.detail);
    block(g, 0, mid, W, 0.032, '#f0d8ae');
    const ww = W * 0.282,
      hh = eave * 0.255,
      wy = peak + eave * 0.119;
    for (const u of [0.27, 0.73])
      windowArt(g, W * u - ww / 2, wy, ww, hh, { arch: true, cat: hasCat && u > 0.5 });
    windowArt(g, W * 0.13, mid + 0.14, W * 0.31, eave * 0.255, { arch: true });
    door(g, W * 0.55, H - eave * 0.397, W * 0.286, eave * 0.397, scheme.door);
    // A cut pediment, oculus with printed spokes, and mortar picked out in two inks.
    const cx = W / 2,
      cy = peak * 0.64,
      r = Math.min(0.135, peak * 0.225);
    ellipse(g, cx, cy, r + 0.03, r + 0.03, '#a88b6c');
    ellipse(g, cx - 0.005, cy - 0.009, r + 0.022, r + 0.022, ivory);
    ellipse(g, cx - 0.004, cy - 0.009, r - 0.012, r - 0.012, '#536965');
    line(g, cx - r, cy, cx + r, cy, ivory, 0.017);
    line(g, cx, cy - r, cx, cy + r, ivory, 0.017);
    for (const inset of [0.035, 0.089]) {
      line(g, 0.013, peak + inset, W * 0.5, inset, ivory, 0.018);
      line(g, W * 0.5, inset, W - 0.013, peak + inset, ivory, 0.018);
    }
    line(g, 0, peak + 0.02, W, peak + 0.02, scheme.detail, 0.015);
  });
}

function sidePrint(w, h, base, tint, seed, mode) {
  return print(w, h, base, seed, (g, W, H, rnd) => {
    masonry(g, W, H, rnd, tint);
    trims(g, W, H, tint);
    for (const y of [0.2, 0.63]) {
      const ww = Math.min(0.35, W * 0.32);
      if (mode === 'clock' && y < 0.3) continue;
      windowArt(g, W * 0.53 - ww / 2, H * y, ww, H * 0.22, { arch: true });
    }
    for (const y of [H * 0.5, H * 0.53]) line(g, 0, y, W, y, ivory, 0.022);
  });
}

function tilePrint(w, h, color, seed, metal = false) {
  return print(w, h, color, seed, (g, W, H) => {
    const rows = Math.max(4, Math.round(H / 0.115));
    const cell = metal ? 0.16 : 0.13;
    for (let j = 0; j < rows; j++) {
      const y = (j * H) / rows;
      line(g, 0, y + 0.012, W, y + 0.012, 'rgba(240,221,184,.32)', 0.009);
      line(g, 0, y + 0.025, W, y + 0.025, 'rgba(35,54,57,.32)', 0.009);
      for (let x = ((j % 2) * cell) / 2; x < W; x += cell) {
        line(g, x, y + 0.022, x, y + H / rows - 0.004, 'rgba(43,52,53,.34)', 0.008);
        if (!metal)
          line(
            g,
            x + 0.011,
            y + 0.027,
            x + 0.011,
            y + H / rows - 0.008,
            'rgba(246,223,190,.20)',
            0.004,
          );
      }
    }
    block(g, 0, H - 0.043, W, 0.043, '#e3d2ad');
    line(g, 0, H - 0.059, W, H - 0.059, '#565c4d', 0.015);
    for (const x of [0.016, W - 0.018]) line(g, x, 0, x, H, 'rgba(248,230,190,.74)', 0.016);
  });
}

// Four rigid walls make a parallelogram in plan. Their vertical corner hinges
// shear the footprint flat while the whole net pivots about the front foot.
function shell(
  root,
  {
    x,
    z,
    w,
    h,
    d,
    peak = 0,
    frontMat,
    sideMat,
    backMat = frontMat,
    sideSign = 1,
    lift = 0,
    rearHinge = false,
  },
) {
  const foot = join(root, new THREE.Group(), x, 0.071 + lift, z);
  const facade = peak
    ? [
        [0, 0],
        [w, 0],
        [w, h],
        [w * 0.5, h + peak],
        [0, h],
      ]
    : rect(w, h);
  const front = join(foot, panel(facade, frontMat), -w / 2, 0, 0.014);
  const back = join(foot, panel(facade, backMat), -w / 2, 0, -d);
  const right = join(foot, new THREE.Group(), w / 2, 0, -0.007);
  const left = join(foot, new THREE.Group(), -w / 2, 0, -0.017);
  join(right, panel(rect(d, h), sideMat));
  join(left, panel(rect(d, h), sideMat));
  const pivotTrim = print(w, 0.061, '#c4aa82', 145, (g, W, H) => {
    line(g, 0, H * 0.46, W, H * 0.46, '#9f8667', 0.012);
    for (let v = 0.06; v < W; v += 0.116) line(g, v, 0.022, v + 0.047, 0.022, '#ede0bf', 0.011);
  });
  join(front, panel(rect(w, 0.061), pivotTrim, 0.013), 0, 0.004, 0.024);
  const glue = join(root, new THREE.Group(), x, -0.012, z - (rearHinge ? d : 0));
  for (const offset of [-0.33, 0.33]) {
    const pad = join(
      glue,
      panel(
        [
          [-0.115, 0],
          [0.115, 0],
          [0.084, 0.114],
          [-0.084, 0.114],
        ],
        pivotTrim,
        0.01,
      ),
      w * offset,
    );
    pad.rotation.x = rearHinge ? -Math.PI / 2 : Math.PI / 2;
  }
  function set(elevation, expansion, p) {
    const yaw = sideSign * (1 - expansion) * (Math.PI / 2 - 0.009);
    const tilt = (1 - elevation) * (Math.PI / 2 - 0.004);
    const leafOffset = Math.sign(x) * 0.089 * progress(p, 0, 0.4);
    const foldedStack = (1 - elevation) * (0.085 + lift);
    foot.rotation.x = rearHinge ? -tilt : tilt;
    glue.position.x = x + leafOffset;
    foot.position.x = glue.position.x + (rearHinge ? Math.sin(yaw) * d : 0);
    foot.position.y = -0.014 + foldedStack + (rearHinge ? Math.sin(tilt) * Math.cos(yaw) * d : 0);
    foot.position.z = z - (rearHinge ? d - d * Math.cos(yaw) * Math.cos(tilt) : 0);
    right.rotation.y = left.rotation.y = Math.PI / 2 + yaw;
    back.position.x = -w / 2 - Math.sin(yaw) * d;
    back.position.z = -0.044 - Math.cos(yaw) * d;
  }
  return { foot, front, right, left, back, set, w, d, h, sideSign };
}

function gable(s, rise, color, seed, withChimney = false) {
  const half = s.w * 0.5 + 0.048;
  const len = Math.hypot(half, rise + 0.035);
  const depth = s.d + 0.11,
    mat = tilePrint(depth, len, color, seed);
  // Each half has a transverse score: the ridge-side flap doubles back over
  // the eave-side flap, so even the broad shop roof fits inside the closed leaf.
  function scoredHalf(wall, y, z) {
    const split = 0.53;
    const parts = [
      [0, split],
      [split, 1],
    ].map(([a, b]) => {
      const part = panel(rect(depth, len * (b - a)), mat, 0.02);
      const uvs = part.geometry.attributes.uv;
      for (let i = 0; i < uvs.count; i++) uvs.setY(i, a + uvs.getY(i) * (b - a));
      return part;
    });
    const base = join(wall, parts[0], -0.05, y, z);
    const tip = join(base, parts[1], 0, len * split, 0);
    return { base, tip };
  }
  const left = scoredHalf(s.left, s.h + 0.013, -0.037);
  const right = scoredHalf(s.right, s.h + 0.023, 0.037);
  const stack = withChimney ? chimney(right.base, depth * 0.68, len * 0.405) : null;
  return (amount) => {
    const angle = Math.atan2(half, rise + 0.035) * amount;
    right.base.rotation.x = -angle;
    left.base.rotation.x = angle;
    if (stack) stack(amount, angle);
    const folded = 1 - progress(amount, 0, 0.65);
    for (const { tip } of [left, right]) {
      tip.rotation.x = s.sideSign * folded * (Math.PI - 0.006);
      tip.position.z = s.sideSign * (0.001 + 0.021 * folded);
    }
  };
}

function chimney(roof, x, y) {
  const w = 0.265,
    h = 0.67,
    d = 0.23,
    mat = print(w, h, '#ae775f', 223, (g, W, H) => {
      const mortar = '#d4ad8c';
      for (let i = 0; i < 7; i++) {
        const a = i * 0.093;
        line(g, 0, a, W, a, mortar, 0.01);
        line(
          g,
          i % 2 ? W * 0.29 : W * 0.6,
          a,
          i % 2 ? W * 0.29 : W * 0.6,
          a + 0.092,
          mortar,
          0.009,
        );
      }
      block(g, 0, 0.015, W, 0.064, '#caa285');
      line(g, 0, 0.082, W, 0.082, '#805d52', 0.013);
    });
  const mount = join(roof, new THREE.Group(), x, y, 0.023);
  const front = join(mount, panel(rect(w, h), mat, 0.018), -w / 2);
  const rear = join(mount, panel(rect(w, h), mat, 0.018), -w / 2, 0, -d);
  const left = join(mount, panel(rect(d, h), mat, 0.016), -w / 2);
  const right = join(mount, panel(rect(d, h), mat, 0.016), w / 2);
  const rim = join(
    front,
    panel(rect(w + 0.044, 0.065), paper('#cfa987'), 0.026),
    -0.022,
    h - 0.069,
    0.012,
  );
  const lid = join(rim, panel(rect(w + 0.044, d + 0.012), paper('#765f54'), 0.018), 0, 0.067, 0);
  return (amount, angle) => {
    const t = progress(amount, 0.17, 0.97),
      turn = (t * Math.PI) / 2;
    mount.rotation.set(Math.PI + (angle - Math.PI) * t, -turn, 0, 'XYZ');
    left.rotation.y = right.rotation.y = turn;
    rear.position.x = -w / 2 + d * Math.cos(turn);
    rear.position.z = -0.026 - d * Math.sin(turn);
    lid.rotation.x = -Math.PI + (t * Math.PI) / 2;
  };
}

function shutters(front, cx, bottom, w, h, color) {
  const art = print(w / 2, h, color, 417, (g, W, H) => {
    for (let y = 0.047; y < H - 0.03; y += 0.039) {
      block(g, 0.02, y, W - 0.04, 0.012, '#76877a');
      line(g, 0.021, y - 0.008, W - 0.022, y - 0.008, '#ded3b3', 0.007);
    }
    g.strokeStyle = '#d8cda9';
    g.lineWidth = 0.012;
    g.strokeRect(0.008, 0.008, W - 0.016, H - 0.016);
  });
  const left = join(front, new THREE.Group(), cx - w * 0.5, bottom, 0.039);
  const right = join(front, new THREE.Group(), cx + w * 0.5, bottom, 0.039);
  join(left, panel(rect(w / 2, h), art, 0.015));
  join(right, panel(rect(w / 2, h), art, 0.015), -w * 0.5);
  return (t) => {
    left.rotation.y = -t * 2.69;
    right.rotation.y = t * 2.69;
  };
}

function herbBox(parent, cx, sill, w, seed) {
  const h = 0.145;
  const silhouette = [
    [0, 0],
    [w, 0],
    [w, 0.067],
    [w * 0.93, 0.067],
    [w * 0.94, 0.105],
    [w * 0.87, 0.096],
    [w * 0.82, 0.128],
    [w * 0.76, 0.107],
    [w * 0.67, h],
    [w * 0.62, 0.103],
    [w * 0.53, 0.12],
    [w * 0.49, 0.094],
    [w * 0.42, 0.135],
    [w * 0.34, 0.105],
    [w * 0.26, 0.139],
    [w * 0.25, 0.099],
    [w * 0.15, 0.119],
    [w * 0.13, 0.092],
    [w * 0.06, 0.105],
    [w * 0.07, 0.065],
    [0, 0.065],
  ];
  const art = print(w, h, '#7e8b6b', seed, (g, W, H, rnd) => {
    for (let i = 0; i < 27; i++) {
      const x = rnd() * W,
        y = 0.027 + rnd() * 0.054;
      ellipse(g, x, y, 0.008 + rnd() * 0.01, 0.009, i % 3 ? '#a2a582' : '#657b63');
    }
    for (const u of [0.25, 0.41, 0.66, 0.82]) {
      ellipse(g, W * u, 0.045, 0.023, 0.015, '#b97261');
      ellipse(g, W * u - 0.006, 0.038, 0.012, 0.01, '#d99576');
    }
    block(g, 0, H - 0.06, W, 0.06, '#b88165');
    block(g, 0, H - 0.061, W, 0.014, '#e1c09a');
    line(g, 0, H - 0.011, W, H - 0.011, '#946f54', 0.009);
  });
  return join(parent, panel(silhouette, art, 0.018), cx - w * 0.5, sill - 0.042, 0.046);
}

function residence(root, opt) {
  const { w, h, d, rise, scheme, seed } = opt;
  const s = shell(root, {
    ...opt,
    peak: rise,
    frontMat: residencePrint(w, h, rise, scheme, seed, opt.cat),
    sideMat: sidePrint(d, h, scheme.side, scheme.detail, seed + 1),
    backMat: residencePrint(w, h, rise, scheme, seed + 2, false),
  });
  const roof = gable(s, rise, scheme.roof, seed + 4, opt.cat);
  const midY = h * 0.51,
    upperBottom = h * (1 - 0.119 - 0.255);
  strip(s.front, -0.025, midY - 0.055, 0.028, w + 0.05, 0.047, '#ebd6b4');
  for (const u of [0.27, 0.73])
    strip(s.front, w * u - w * 0.157, upperBottom - 0.014, 0.032, w * 0.316, 0.035, '#e3cbaa');
  strip(s.front, w * 0.107, h * 0.51 - 0.14 - h * 0.255 - 0.016, 0.031, w * 0.36, 0.038, '#e7d3af');
  if (!opt.cat) {
    herbBox(s.front, w * 0.27, upperBottom, w * 0.33, 315);
    herbBox(s.front, w * 0.73, upperBottom, w * 0.33, 529);
  }
  const openCat = opt.cat
    ? shutters(s.front, w * 0.73, upperBottom, w * 0.282, h * 0.255, '#a7ad93')
    : () => {};
  return (p) => {
    s.set(
      progress(p, opt.delay, 0.45 + opt.delay),
      progress(p, 0.035 + opt.delay, 0.359 + opt.delay),
      p,
    );
    roof(progress(p, 0.08 + opt.delay, 0.357 + opt.delay));
    openCat(progress(p, 0.66, 0.85));
  };
}

function cafePrint(w, h, rise) {
  return print(w, h + rise, '#e8c879', 775, (g, W, totalHeight, rnd) => {
    const H = totalHeight - rise;
    const cx = W * 0.5;
    for (const dy of [0.015, 0.052]) {
      line(g, 0.012, rise + dy, cx, dy, '#f1dfb7', 0.015);
      line(g, cx, dy, W - 0.012, rise + dy, '#f1dfb7', 0.015);
    }
    path(
      g,
      [
        [cx - 0.076, rise * 0.68],
        [cx, rise * 0.38],
        [cx + 0.076, rise * 0.68],
        [cx, rise * 0.85],
      ],
      '#b5966b',
    );
    g.translate(0, rise);
    masonry(g, W, H, rnd, '#ba9d67');
    trims(g, W, H, '#bda77a');
    block(g, 0.09, 0.16, W - 0.18, 0.4, '#d5b579');
    block(g, 0.13, 0.193, W - 0.26, 0.31, '#f4e5c3');
    g.strokeStyle = '#947f61';
    g.lineWidth = 0.012;
    g.strokeRect(0.154, 0.213, W - 0.308, 0.273);
    label(g, 'CAFÉ', W * 0.5, 0.356, 0.238, '#445a53');
    for (const x of [0.26, W - 0.26]) {
      ellipse(g, x, 0.35, 0.024, 0.024, '#ae7c5d');
      line(g, x - 0.058, 0.35, x + 0.058, 0.35, '#ae7c5d', 0.007);
    }
    door(g, W * 0.405, H - 0.875, W * 0.19, 0.875, '#567768');
    for (const x of [0.16, W * 0.615]) {
      const ww = W * 0.32,
        yy = H - 0.865,
        hh = 0.7;
      block(g, x - 0.029, yy - 0.027, ww + 0.058, hh + 0.065, '#a8976b');
      block(g, x - 0.014, yy - 0.014, ww + 0.028, hh + 0.029, '#e4d5ae');
      const glass = g.createLinearGradient(x, yy, x + ww, yy + hh);
      glass.addColorStop(0, '#879792');
      glass.addColorStop(0.52, '#5d797a');
      glass.addColorStop(1, '#415958');
      block(g, x + 0.021, yy + 0.021, ww - 0.042, hh - 0.042, glass);
      path(
        g,
        [
          [x + 0.028, yy + 0.062],
          [x + 0.3, yy + 0.062],
          [x + 0.028, yy + 0.34],
        ],
        'rgba(227,221,186,.21)',
      );
      block(g, x + 0.044, yy + hh * 0.73, ww - 0.088, 0.025, '#dbc7a4');
      for (let j = 0; j < 3; j++) {
        const bx = x + 0.13 + j * 0.17;
        ellipse(g, bx, yy + hh * 0.71 - (j % 2) * 0.017, 0.06, 0.033, '#ddb680');
        line(g, bx - 0.022, yy + hh * 0.69, bx - 0.008, yy + hh * 0.666, '#a37b58', 0.007);
      }
      line(g, x + ww * 0.52, yy + 0.014, x + ww * 0.52, yy + hh - 0.014, '#dcd0aa', 0.029);
      line(g, x, yy + hh * 0.29, x + ww, yy + hh * 0.29, '#dcd0aa', 0.023);
    }
  });
}

function awning(front, w, y) {
  const depth = 0.57,
    stripes = 11,
    ww = w - 0.15;
  const textile = (g, W, H) => {
    for (let i = 0; i < stripes; i++) {
      block(g, (i * W) / stripes, 0, W / stripes + 0.002, H, i % 2 ? '#f0ddbb' : '#b96f59');
      line(
        g,
        (i * W) / stripes + 0.009,
        0,
        (i * W) / stripes + 0.009,
        H,
        'rgba(255,235,197,.39)',
        0.008,
      );
    }
    line(g, 0, H - 0.015, W, H - 0.015, '#b79173', 0.012);
  };
  const arm = join(front, new THREE.Group(), 0.075, y, 0.045);
  join(arm, panel(rect(ww, depth), print(ww, depth, '#f0ddbb', 874, textile), 0.021), 0, -depth, 0);
  const hem = join(arm, new THREE.Group(), 0, -depth, 0.007);
  const fringe = 0.143,
    pts = [
      [0, 0],
      [ww, 0],
      [ww, -fringe * 0.61],
    ];
  for (let i = stripes - 1; i >= 0; i--) {
    for (let j = 7; j >= 0; j--) {
      const f = j / 7;
      pts.push([((i + f) * ww) / stripes, -fringe * (0.59 + 0.41 * Math.sin(Math.PI * f))]);
    }
  }
  join(hem, panel(pts, print(ww, fringe, '#f0ddbb', 875, textile), 0.015));
  return (p) => {
    const angle = progress(p, 0.19, 0.75) * 1.24;
    arm.rotation.x = -angle;
    hem.rotation.x = angle * 0.96;
  };
}

function cafe(root) {
  const w = 2.32,
    h = 1.71,
    d = 1.24;
  const s = shell(root, {
    x: 0.39,
    z: 1.2,
    w,
    h,
    d,
    peak: 0.23,
    sideSign: 1,
    lift: 0.013,
    rearHinge: true,
    frontMat: cafePrint(w, h, 0.23),
    sideMat: sidePrint(d, h, '#dbbe80', '#af996c', 290),
    backMat: cafePrint(w, h, 0.23),
  });
  // A shallow terracotta pitched roof and parapet trim distinguish the shop from the two steep gables.
  const roof = gable(s, 0.23, '#bb8669', 844);
  strip(s.front, -0.055, h - 0.075, 0.031, w + 0.11, 0.066, '#cfab7c');
  strip(s.front, -0.062, h - 0.012, 0.04, w + 0.124, 0.049, '#ece0bc');
  const canopy = awning(s.front, w, 1.16);
  return (p) => {
    s.set(progress(p, 0.011, 0.43), progress(p, 0.063, 0.36), p);
    roof(progress(p, 0.1, 0.37));
    canopy(p);
  };
}

function clockArtwork(g, cx, cy, r) {
  ellipse(g, cx + 0.011, cy + 0.016, r * 1.1, r * 1.1, '#92795c');
  ellipse(g, cx, cy, r * 1.07, r * 1.07, '#e9d7ad');
  ellipse(g, cx, cy, r * 0.964, r * 0.964, '#4d615a');
  ellipse(g, cx, cy, r * 0.91, r * 0.91, '#efdfb8');
  for (let i = 0; i < 60; i++) {
    const a = (i * Math.PI) / 30 - Math.PI / 2;
    const inner = r * (i % 5 === 0 ? 0.735 : 0.82),
      outer = r * 0.87;
    line(
      g,
      cx + Math.cos(a) * inner,
      cy + Math.sin(a) * inner,
      cx + Math.cos(a) * outer,
      cy + Math.sin(a) * outer,
      '#536258',
      i % 5 === 0 ? 0.013 : 0.006,
    );
  }
  for (const [str, x, y] of [
    ['XII', 0, -0.62],
    ['III', 0.64, 0],
    ['VI', 0, 0.65],
    ['IX', -0.63, 0],
  ])
    label(g, str, cx + x * r, cy + y * r, r * 0.212, '#48574d');
  line(g, cx, cy, cx - 0.32 * r, cy - 0.28 * r, '#3b4b45', 0.028);
  line(g, cx, cy, cx + 0.36 * r, cy - 0.52 * r, '#3b4b45', 0.021);
  ellipse(g, cx, cy, 0.033, 0.033, '#a7784c');
}

function towerPrint(w, h, side) {
  return print(w, h, side ? '#c1a780' : '#d4b889', 325 + (side ? 1 : 0), (g, W, H, rnd) => {
    masonry(g, W, H, rnd, '#a18d6e');
    for (const x of [0.03, W - 0.145]) {
      block(g, x, 0, 0.115, H, '#e2cda5');
      for (let i = 0; i < H / 0.18; i++) {
        const y = i * 0.18;
        line(g, x, y, x + 0.112, y, '#b39b7a', 0.009);
        if (i % 2 === 0) block(g, x - 0.012, y + 0.01, 0.14, 0.043, '#ead6ae');
      }
    }
    const center = W / 2,
      clockY = 0.57,
      radius = Math.min(W * 0.289, 0.32);
    block(g, 0.1, 0.16, W - 0.2, 0.84, '#bd876f');
    block(g, 0.123, 0.18, W - 0.246, 0.794, '#c49279');
    clockArtwork(g, center, clockY, radius);
    for (const yy of [0.095, 0.99, 1.07, H - 0.17]) {
      block(g, 0, yy, W, 0.055, '#9c896c');
      block(g, 0, yy - 0.019, W, 0.043, '#e9d7b1');
    }
    for (const u of [0.35, 0.65]) {
      const ww = W * 0.207,
        yy = 1.29,
        hh = 0.49;
      arch(g, W * u - ww / 2 - 0.019, yy - 0.026, ww + 0.038, hh + 0.041, '#eddbb8');
      arch(g, W * u - ww / 2, yy, ww, hh, '#5d6a60');
      for (let y = yy + 0.12; y < yy + hh - 0.024; y += 0.053) {
        line(g, W * u - ww * 0.42, y, W * u + ww * 0.42, y, '#a9a78c', 0.014);
        line(g, W * u - ww * 0.42, y + 0.013, W * u + ww * 0.42, y + 0.013, '#3e514d', 0.009);
      }
    }
    if (!side) door(g, W * 0.3, H - 0.86, W * 0.4, 0.86, '#6e7b69');
    else windowArt(g, W * 0.35, H - 0.82, W * 0.3, 0.43, { arch: true });
  });
}

function turretRoof(side, width, len, mat, x, y, z) {
  return join(
    side,
    panel(
      [
        [-width * 0.5, 0],
        [width * 0.5, 0],
        [width * 0.435, 0.095],
        [0, len],
        [-width * 0.435, 0.095],
      ],
      mat,
    ),
    x,
    y,
    z,
  );
}

function tower(root) {
  const w = 1.23,
    d = 1.11,
    h = 2.91,
    cap = 0.88;
  const s = shell(root, {
    x: 2.31,
    z: -0.65,
    w,
    h,
    d,
    sideSign: 1,
    lift: 0.024,
    frontMat: towerPrint(w, h, false),
    sideMat: towerPrint(d, h, true),
    backMat: towerPrint(w, h, true),
  });
  const lf = Math.hypot(cap, d * 0.5),
    ls = Math.hypot(cap, w * 0.5),
    color = '#718a84';
  const mat = tilePrint(w + 0.14, lf, color, 927, true),
    matSide = tilePrint(d + 0.14, ls, '#64827e', 928, true);
  const a = turretRoof(s.front, w + 0.14, lf, mat, w / 2, h, 0.0);
  const b = turretRoof(s.back, w + 0.14, lf, mat, w / 2, h, -0.005);
  const l = turretRoof(s.left, d + 0.14, ls, matSide, d / 2, h, -0.005);
  const r = turretRoof(s.right, d + 0.14, ls, matSide, d / 2, h, 0.005);
  const finial = join(a, new THREE.Group(), 0, lf - 0.012, 0);
  const spire = [
    [-0.03, 0],
    [0.03, 0],
    [0.022, 0.072],
    [0.087, 0.104],
    [0.031, 0.14],
    [0.013, 0.173],
    [0, 0.314],
    [-0.018, 0.169],
    [-0.032, 0.14],
    [-0.085, 0.104],
    [-0.022, 0.07],
  ];
  join(finial, panel(spire, paper('#ab8755'), 0.017));
  for (const [y, color, height] of [
    [h - 0.08, '#c0a882', 0.052],
    [h - 0.019, '#f0dfbd', 0.055],
    [h - 1.12, '#e2cba5', 0.054],
  ]) {
    strip(s.front, -0.042, y, 0.027, w + 0.084, height, color);
    for (const side of [s.left, s.right]) strip(side, -0.024, y, 0.019, d + 0.048, height, color);
  }
  return (p) => {
    s.set(progress(p, 0.018, 0.43), progress(p, 0.057, 0.345), p);
    const q = progress(p, 0.095, 0.345);
    const frontAngle = Math.atan2(d / 2, cap) * q,
      sideAngle = Math.atan2(w / 2, cap) * q;
    a.rotation.x = -frontAngle;
    b.rotation.x = frontAngle;
    l.rotation.x = sideAngle;
    r.rotation.x = -sideAngle;
    finial.rotation.x = frontAngle + Math.PI * (1 - progress(p, 0.067, 0.33));
  };
}

export function createArchitecture() {
  const group = new THREE.Group();
  group.name = 'Hinged printed architecture';
  const houses = [
    residence(group, {
      x: -3.37,
      z: 0.48,
      w: 1.43,
      h: 1.96,
      d: 1.15,
      rise: 0.6,
      seed: 214,
      sideSign: 1,
      delay: 0.01,
      scheme: {
        wall: '#a0af97',
        side: '#8f9d87',
        detail: '#80917f',
        base: '#a29478',
        door: '#657d71',
        roof: '#859ea7',
      },
    }),
    residence(group, {
      x: -1.84,
      z: 0.46,
      w: 1.49,
      h: 2.22,
      d: 1.28,
      rise: 0.66,
      seed: 871,
      sideSign: 1,
      delay: 0,
      cat: true,
      lift: 0.011,
      scheme: {
        wall: '#cb8e76',
        side: '#bb806b',
        detail: '#a37560',
        base: '#b39476',
        door: '#607b76',
        roof: '#749098',
      },
    }),
    cafe(group),
    tower(group),
  ];
  function update(p) {
    for (const set of houses) set(p);
  }
  update(0);
  return { group, update };
}
