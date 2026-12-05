import * as THREE from 'three';

const TAU = Math.PI * 2;
const W = 12;
const D = 7;

function randomGenerator(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function canvasTexture(canvas) {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

// A drawing in page coordinates. The same impression spans both leaves.
function printTown() {
  const resolution = 176;
  const canvas = document.createElement('canvas');
  canvas.width = W * resolution;
  canvas.height = D * resolution;
  const ctx = canvas.getContext('2d');
  const rng = randomGenerator(6732);
  const image = ctx.createImageData(canvas.width, canvas.height);
  for (let i = 0; i < image.data.length; i += 4) {
    const g = (rng() + rng() - 1) * 6;
    image.data[i] = 246 + g;
    image.data[i + 1] = 235 + g;
    image.data[i + 2] = 209 + g;
    image.data[i + 3] = 255;
  }
  ctx.putImageData(image, 0, 0);
  ctx.scale(resolution, resolution);
  ctx.translate(W / 2, D / 2);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let i = 0; i < 7000; i++) {
    const x = rng() * W - W / 2,
      z = rng() * D - D / 2;
    ctx.strokeStyle = rng() < 0.6 ? 'rgba(110,87,64,.075)' : 'rgba(255,253,227,.55)';
    ctx.lineWidth = 0.002 + 0.003 * rng();
    ctx.beginPath();
    ctx.moveTo(x, z);
    ctx.quadraticCurveTo(
      x + 0.013,
      z + (rng() - 0.5) * 0.017,
      x + 0.015 + 0.048 * rng(),
      z + (rng() - 0.5) * 0.04,
    );
    ctx.stroke();
  }
  const stroke = (path, color, width) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke(path);
  };
  const fill = (path, color) => {
    ctx.fillStyle = color;
    ctx.fill(path);
  };

  // Small letterpress parks, dotted with an uneven botanical screen.
  function garden(d, tint) {
    const shape = new Path2D(d);
    fill(shape, tint);
    ctx.save();
    ctx.clip(shape);
    for (let i = 0; i < 1250; i++) {
      const x = rng() * W - 6,
        y = rng() * D - 3.5;
      const ink = rng() < 0.5 ? 'rgba(116,137,111,.35)' : 'rgba(255,253,224,.60)';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 0.029, y - 0.014);
      ctx.lineWidth = 0.009;
      ctx.strokeStyle = ink;
      ctx.stroke();
    }
    ctx.restore();
    stroke(shape, '#c2c4a5', 0.012);
  }
  garden(
    'M-5.46,-2.7 Q-5.52,-2.91 -5.25,-2.96 L-3.58,-2.96 Q-3.17,-2.90 -3.33,-2.60 C-3.56,-2.10 -4.37,-2.24 -4.44,-1.57 L-4.47,-.49 Q-4.5,-.19 -5.03,-.16 Q-5.42,-.15 -5.42,-.54 Z',
    '#d6d7b3',
  );
  garden(
    'M-5.48,.66 Q-5.48,.33 -5.18,.34 Q-4.75,.36 -4.56,.65 L-4.39,1.19 Q-4.30,1.5 -4.55,1.65 Q-4.85,1.91 -5.16,2.02 Q-5.44,2.05 -5.45,1.75 Z',
    '#d8d8b9',
  );
  garden(
    'M3.56,-2.67 C3.84,-2.91 4.61,-2.98 5.22,-2.97 Q5.45,-2.97 5.44,-2.65 L5.44,-.85 Q5.47,-.48 5.1,-.42 C4.6,-.37 4.31,-.68 4.05,-.93 Q3.41,-1.60 3.56,-2.67 Z',
    '#cfd4ae',
  );
  garden(
    'M3.76,-.52 Q3.94,-.62 4.18,-.47 C4.49,-.21 4.68,-.06 5.20,-.03 Q5.45,-.03 5.44,.24 L5.44,.82 Q5.43,1.04 5.18,1.04 C4.63,1.04 4.46,.73 3.89,.73 C3.26,.72 3.29,-.07 3.76,-.52 Z',
    '#d4d7b8',
  );
  garden(
    'M-4.70,2.59 C-4.43,2.38 -4.23,2.23 -3.87,2.28 C-3.58,2.29 -3.50,2.52 -3.30,2.66 C-3.11,2.80 -3.28,2.97 -3.56,2.97 L-4.59,2.97 Q-4.96,2.94 -4.70,2.59 Z',
    '#d9d9b5',
  );

  // A little parterre fronts the houses; repeated linocut strokes make the planting read at a distance.
  garden(
    'M-2.75,2.23 C-2.28,2.06 -1.53,2.15 -1.05,2.37 Q-.83,2.50 -1.05,2.66 C-1.49,2.91 -2.39,2.77 -2.81,2.59 Q-3.05,2.42 -2.75,2.23 Z',
    '#d7d6b2',
  );
  function plantBed(x, z, w, h, angle, colored) {
    ctx.save();
    ctx.translate(x, z);
    ctx.rotate(angle);
    ctx.scale(w, h);
    const bed = new Path2D('M-.52,0 C-.36,-.50 .39,-.53 .52,0 C.32,.44 -.33,.47 -.52,0 Z');
    fill(bed, '#c0c6a4');
    stroke(bed, '#a6b294', 0.011);
    ctx.clip(bed);
    for (let j = -2; j <= 2; j++) {
      for (let k = -5; k <= 5; k++) {
        const px = k * 0.089 + (Math.abs(j) % 2) * 0.037,
          py = j * 0.125 + px * px * 0.13;
        ctx.strokeStyle = '#839b7b';
        ctx.lineWidth = 0.013;
        ctx.beginPath();
        ctx.moveTo(px - 0.025, py + 0.048);
        ctx.quadraticCurveTo(px, py + 0.025, px + 0.01, py - 0.03);
        ctx.moveTo(px - 0.008, py + 0.03);
        ctx.lineTo(px - 0.024, py + 0.004);
        ctx.moveTo(px + 0.002, py - 0.008);
        ctx.lineTo(px + 0.028, py - 0.02);
        ctx.stroke();
        if (colored && rng() > 0.29) {
          ctx.fillStyle = rng() > 0.45 ? '#c78f78' : '#f3dec0';
          ctx.beginPath();
          ctx.ellipse(px + 0.012, py - 0.047, 0.021, 0.032, 0, 0, TAU);
          ctx.fill();
        }
      }
    }
    ctx.restore();
  }
  plantBed(-1.99, 2.44, 1.48, 0.58, 0.08, true);
  plantBed(-3.97, 2.68, 0.82, 0.52, 0.12, true);
  plantBed(4.87, 0.6, 0.8, 0.55, 0.3, true);
  plantBed(4.52, -2.55, 1.12, 0.42, -0.16, false);
  plantBed(-5.05, -2.55, 0.64, 0.6, 0.34, false);

  // Light block-printed cobbles follow the street, even around the bends.
  function street(d, width) {
    const path = new Path2D(d);
    stroke(path, '#cab997', width + 0.075);
    stroke(path, '#faf1dc', width + 0.054);
    stroke(path, '#d8c4a5', width + 0.014);
    stroke(path, '#eadbbd', width);
    ctx.setLineDash([0.045, 0.115]);
    stroke(path, 'rgba(169,143,112,.47)', 0.011);
    ctx.setLineDash([]);
  }
  street(
    'M-5.56,2.49 C-4.92,2.42 -4.28,1.89 -3.64,1.72 C-2.61,1.46 -1.69,1.58 -.87,1.73 C.20,1.92 1.32,2.33 2.24,1.78 C2.90,1.40 3.19,1.04 4.03,1.11 Q4.80,1.13 5.56,1.65',
    0.35,
  );
  street(
    'M2.21,1.78 C2.86,1.41 2.56,.74 2.76,.23 C3.05,-.33 3.72,-.38 3.64,-1.26 C3.58,-1.92 3.07,-2.36 3.18,-3.04',
    0.28,
  );
  street(
    'M-4.96,2.32 C-4.42,2.03 -4.20,1.66 -4.28,.98 C-4.33,.08 -4.11,-.77 -4.15,-1.39 Q-4.14,-1.89 -3.70,-2.02 L-2.28,-2.06',
    0.24,
  );
  street(
    'M-3.70,-2.02 C-2.68,-2.05 -1.91,-1.99 -1.06,-2.13 C.54,-2.42 .84,-2.43 1.77,-2.23 Q2.77,-2.00 3.19,-2.48',
    0.23,
  );

  // A fan of setts marks the clock square and the doors open onto little tiled thresholds.
  function square(x, z, r) {
    ctx.save();
    ctx.translate(x, z);
    ctx.scale(1, 0.78);
    ctx.fillStyle = '#e4d2b2';
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TAU);
    ctx.fill();
    for (let i = 1; i <= 5; i++) {
      const rad = (i * r) / 5;
      ctx.beginPath();
      ctx.arc(0, 0, rad, 0, TAU);
      ctx.lineWidth = i === 5 ? 0.015 : 0.009;
      ctx.strokeStyle = '#c6b190';
      ctx.stroke();
      const n = i * 8;
      for (let j = 0; j < n; j++) {
        const a = (TAU * (j + (i % 2) / 2)) / n;
        ctx.beginPath();
        ctx.moveTo((Math.cos(a) * (i - 1) * r) / 5, (Math.sin(a) * (i - 1) * r) / 5);
        ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
        ctx.stroke();
      }
    }
    ctx.restore();
  }
  square(2.65, 0.24, 0.66);
  function paving(x, z, w, h) {
    ctx.fillStyle = '#e8d7b8';
    ctx.fillRect(x, z, w, h);
    ctx.strokeStyle = '#cbb998';
    ctx.lineWidth = 0.01;
    const rows = 4,
      bh = h / rows,
      bw = 0.2;
    for (let i = 0; i <= rows; i++) {
      const y = z + i * bh;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + w, y);
      ctx.stroke();
      if (i === rows) break;
      for (let px = x + ((i % 2) * bw) / 2; px < x + w; px += bw) {
        ctx.beginPath();
        ctx.moveTo(px, y);
        ctx.lineTo(px, y + bh);
        ctx.stroke();
      }
    }
  }
  paving(-4.14, 0.56, 3.13, 0.84);
  paving(-0.83, 1.2, 2.66, 0.57);

  // Fine inside rule, corner registration crosses and folios are actual page impressions.
  for (const s of [-1, 1]) {
    const rule = new Path2D();
    rule.moveTo(s * 0.3, -3.13);
    rule.lineTo(s * 5.46, -3.13);
    rule.quadraticCurveTo(s * 5.62, -3.13, s * 5.62, -2.97);
    rule.lineTo(s * 5.62, 2.98);
    rule.quadraticCurveTo(s * 5.62, 3.14, s * 5.45, 3.14);
    rule.lineTo(s * 0.3, 3.14);
    stroke(rule, '#b8ac8a', 0.014);
    for (const z of [-3.03, 3.04]) {
      const x = s * 5.52;
      ctx.strokeStyle = '#a99578';
      ctx.lineWidth = 0.009;
      ctx.beginPath();
      ctx.moveTo(x - 0.068, z);
      ctx.lineTo(x + 0.068, z);
      ctx.moveTo(x, z - 0.068);
      ctx.lineTo(x, z + 0.068);
      ctx.stroke();
      ctx.strokeStyle = '#bf9a80';
      ctx.beginPath();
      ctx.arc(x + 0.008, z + 0.006, 0.033, 0, TAU);
      ctx.stroke();
    }
    ctx.textAlign = 'center';
    ctx.font = 'italic .12px Georgia, serif';
    ctx.fillStyle = '#a69176';
    ctx.fillText(s < 0 ? 'I' : 'II', s * 5.13, 3.03);
  }
  return canvasTexture(canvas);
}

function pageProfile(u) {
  return -0.018 - 0.06 * Math.exp(-u * 62) + 0.028 * Math.exp(-u * 13) - 0.01 * u * u;
}

// The deckled signatures share the curved page outline, including the dip at the binding.
function leafGeometry(side, halfWidth, halfDepth, y, thickness, printed = false) {
  const nx = 42,
    nz = 12;
  const positions = [],
    uvs = [],
    indices = [];
  function addVertex(x, h, z) {
    positions.push(x, h, z);
    uvs.push(x / W + 0.5, 0.5 - z / D);
    return positions.length / 3 - 1;
  }
  function addQuad(a, b, c, d) {
    indices.push(a, b, d, b, c, d);
  }
  const coord = (i, j) => {
    const u = i / nx,
      v = j / nz;
    const radius = 0.12;
    const edgeZ = Math.min(v, 1 - v) * 2 * halfDepth;
    const trim =
      edgeZ < radius ? radius - Math.sqrt(Math.max(0, radius * radius - (radius - edgeZ) ** 2)) : 0;
    // The front edge gently bows into the gutter like a sewn signature.
    return [
      side * (0.018 + (halfWidth - trim - 0.018) * u),
      y + pageProfile(u),
      (v * 2 - 1) * (halfDepth - 0.118 * Math.exp(-u * 20) + 0.03 * Math.sin(u * Math.PI)),
    ];
  };
  const top = [];
  for (let j = 0; j <= nz; j++) {
    for (let i = 0; i <= nx; i++) {
      const [x, h, z] = coord(i, j);
      top.push(addVertex(x, h, z));
      if (!i || !j) continue;
      const a = top.length - nx - 3,
        b = a + 1,
        c = b + nx + 1,
        d = c - 1;
      if (side > 0) addQuad(a, d, c, b);
      else addQuad(a, b, c, d);
    }
  }
  const surfaceCount = indices.length;
  function edge(i0, j0, i1, j1) {
    const a = coord(i0, j0),
      b = coord(i1, j1);
    const a0 = addVertex(...a),
      b0 = addVertex(...b),
      b1 = addVertex(b[0], b[1] - thickness, b[2]),
      a1 = addVertex(a[0], a[1] - thickness, a[2]);
    if (side > 0) addQuad(a0, a1, b1, b0);
    else addQuad(a0, b0, b1, a1);
  }
  for (let i = 0; i < nx; i++) {
    edge(i, 0, i + 1, 0);
    edge(i + 1, nz, i, nz);
  }
  for (let j = 0; j < nz; j++) {
    edge(nx, j, nx, j + 1);
    edge(0, j + 1, 0, j);
  }
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  if (printed) {
    geom.addGroup(0, surfaceCount, 0);
    geom.addGroup(surfaceCount, indices.length - surfaceCount, 1);
  }
  return geom;
}

const matte = (color) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.98, side: THREE.DoubleSide });
function mesh(parent, geom, mat) {
  const obj = new THREE.Mesh(geom, mat);
  obj.castShadow = true;
  obj.receiveShadow = true;
  parent.add(obj);
  return obj;
}
function cutout(parent, shape, thickness, face, edge) {
  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: false,
    curveSegments: 7,
  });
  return mesh(parent, geom, [face, edge]);
}
function polygon(points) {
  const shape = new THREE.Shape();
  points.forEach(([x, y], i) => (i ? shape.lineTo(x, y) : shape.moveTo(x, y)));
  shape.closePath();
  return shape;
}
function smooth(start, end, value) {
  return THREE.MathUtils.smoothstep(value, start, end);
}

// Half-crowns are separately cut and scored along one continuous vertical hinge.
// All printed twigs are attached to their own moving half; no billboard faces the camera.
function makeTree(parent, o, paperEdge) {
  const stand = new THREE.Group();
  parent.add(stand);
  stand.position.set(o.x, 0.01, o.z);
  stand.rotation.y = o.yaw;
  const hinge = new THREE.Group();
  stand.add(hinge);
  const h = o.h,
    w = o.w,
    bottom = h * 0.3,
    ch = h - bottom;
  const stem = polygon([
    [-h * 0.035, 0],
    [h * 0.04, 0],
    [h * 0.022, h * 0.37],
    [h * 0.15, h * 0.55],
    [h * 0.123, h * 0.565],
    [h * 0.026, h * 0.451],
    [h * 0.008, h * 0.64],
    [-h * 0.014, h * 0.63],
    [-h * 0.021, h * 0.41],
    [-h * 0.131, h * 0.5],
    [-h * 0.145, h * 0.485],
    [-h * 0.031, h * 0.35],
  ]);
  cutout(hinge, stem, 0.018, matte(o.bark || '#ae8060'), paperEdge);
  const panels = [];
  const ink = matte(o.line);
  const cutEdge = matte('#d8d6b0');
  const widths = [1, 0.81, 0.95, 1.04, 0.87, 0.92];
  const heights = [1, 0.89, 0.96, 0.99, 0.85, 0.92];
  const angles = [0.12, 1.1, 2.24, 3.27, 4.28, 5.31];
  for (let i = 0; i < angles.length; i++) {
    const panel = new THREE.Group();
    hinge.add(panel);
    panels.push(panel);
    panel.position.z = (i - 2.5) * 0.015;
    const top = ch * heights[i],
      breadth = w * widths[i];
    const crown = new THREE.Shape();
    const y = (a) => bottom + top * a;
    crown.moveTo(0, y(0));
    if (o.slim) {
      crown.bezierCurveTo(
        breadth * 0.36,
        y(-0.07),
        breadth * 0.82,
        y(0.015),
        breadth * 0.79,
        y(0.14),
      );
      crown.bezierCurveTo(breadth * 1.05, y(0.17), breadth * 0.99, y(0.36), breadth * 0.85, y(0.4));
      crown.bezierCurveTo(
        breadth * 0.99,
        y(0.49),
        breadth * 0.83,
        y(0.64),
        breadth * 0.63,
        y(0.67),
      );
      crown.bezierCurveTo(breadth * 0.6, y(0.78), breadth * 0.24, y(0.93), 0, y(1));
    } else {
      crown.bezierCurveTo(
        breadth * 0.26,
        y(-0.075),
        breadth * 0.51,
        y(-0.003),
        breadth * 0.53,
        y(0.075),
      );
      crown.bezierCurveTo(breadth * 0.8, y(0.01), breadth * 1.04, y(0.13), breadth * 0.92, y(0.26));
      crown.bezierCurveTo(
        breadth * 1.14,
        y(0.31),
        breadth * 1.12,
        y(0.49),
        breadth * 0.96,
        y(0.55),
      );
      crown.bezierCurveTo(
        breadth * 1.08,
        y(0.68),
        breadth * 0.88,
        y(0.81),
        breadth * 0.72,
        y(0.79),
      );
      crown.bezierCurveTo(
        breadth * 0.7,
        y(0.93),
        breadth * 0.45,
        y(0.99),
        breadth * 0.31,
        y(0.935),
      );
      crown.bezierCurveTo(breadth * 0.24, y(1), breadth * 0.08, y(1.015), 0, y(0.99));
    }
    crown.lineTo(0, bottom);
    crown.closePath();
    cutout(panel, crown, 0.014, matte(o.colors[i % o.colors.length]), cutEdge);
    const verts = [];
    // Tapered printed trunk with forked limbs, on both sides of the die cut.
    function mark(x1, y1, x2, y2, r1, r2) {
      const x = (y2 - y1) / Math.hypot(x2 - x1, y2 - y1),
        y = -(x2 - x1) / Math.hypot(x2 - x1, y2 - y1);
      for (const z of [-0.0015, 0.0155]) {
        const a = [x1 + x * r1, y1 + y * r1, z],
          b = [x2 + x * r2, y2 + y * r2, z],
          c = [x2 - x * r2, y2 - y * r2, z],
          d = [x1 - x * r1, y1 - y * r1, z];
        verts.push(...a, ...b, ...c, ...a, ...c, ...d);
      }
    }
    mark(0.005, y(0.03), breadth * 0.07, y(0.36), breadth * 0.021, breadth * 0.015);
    mark(breadth * 0.07, y(0.36), breadth * 0.105, y(0.76), breadth * 0.015, breadth * 0.0035);
    for (const [base, reach, gain] of [
      [0.13, 0.67, 0.235],
      [0.35, 0.69, 0.22],
      [0.53, 0.49, 0.18],
    ]) {
      const x0 = breadth * (0.01 + base * 0.13),
        x1 = breadth * reach * 0.62,
        x2 = breadth * reach;
      mark(x0, y(base), x1, y(base + gain * 0.49), breadth * 0.016, breadth * 0.011);
      mark(x1, y(base + gain * 0.49), x2, y(base + gain), breadth * 0.011, breadth * 0.0025);
      mark(
        x1 * 0.86,
        y(base + gain * 0.41),
        x1 * 0.94,
        y(base + gain * 0.97),
        breadth * 0.01,
        breadth * 0.002,
      );
    }
    const veins = new THREE.BufferGeometry();
    veins.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    veins.computeVertexNormals();
    const twigs = mesh(panel, veins, ink);
    twigs.castShadow = false;
  }
  return (p) => {
    const erect = smooth(o.start, o.end, p);
    const spread = smooth(o.start + 0.09, Math.min(0.98, o.end + 0.25), p);
    // The little stack rests on its calipers; the trunk settles back into its slit when standing.
    stand.position.y = pageProfile(Math.abs(o.x) / 5.88) + 0.006 + 0.036 * (1 - erect);
    hinge.rotation.x = (Math.PI / 2) * (1 - erect);
    for (let i = 0; i < panels.length; i++) {
      const folded = i < 3 ? 0 : Math.PI;
      panels[i].rotation.y = THREE.MathUtils.lerp(folded, angles[i], spread);
    }
  };
}

// Cut-paper primroses share a scored base. Their colored faces remain visible after folding.
function makeFlowers(parent, x, z, rotation, count, stock) {
  const foot = new THREE.Group();
  parent.add(foot);
  foot.position.set(x, 0.022, z);
  foot.rotation.y = rotation;
  const stemInk = matte('#88967a'),
    tips = [matte('#c38a72'), matte('#f1d5ae'), matte('#e7bd78')];
  const hinges = [];
  for (let i = 0; i < count; i++) {
    const joint = new THREE.Group();
    foot.add(joint);
    hinges.push(joint);
    joint.position.set((i - (count - 1) / 2) * 0.095, 0, (i % 2) * 0.032);
    joint.rotation.z = ((i % 3) - 1) * 0.19;
    const h = [0.22, 0.29, 0.18, 0.245, 0.175][i % 5];
    const foliage = polygon([
      [-0.009, 0],
      [-0.012, h * 0.31],
      [-0.081, h * 0.68],
      [-0.055, h * 0.7],
      [0.002, h * 0.48],
      [0, h],
      [0.012, h],
      [0.011, h * 0.57],
      [0.057, h * 0.78],
      [0.085, h * 0.76],
      [0.012, h * 0.4],
      [0.01, 0],
    ]);
    cutout(joint, foliage, 0.01, stemInk, stock);
    const petals = new THREE.Shape();
    for (let j = 0; j <= 30; j++) {
      const a = (TAU * j) / 30,
        r = 0.039 + 0.009 * Math.cos(a * 5);
      if (j === 0) petals.moveTo(r * Math.cos(a), h + r * Math.sin(a));
      else petals.lineTo(r * Math.cos(a), h + r * Math.sin(a));
    }
    const flower = cutout(joint, petals, 0.01, tips[i % 3], stock);
    flower.position.z = 0.011;
  }
  return (p) => {
    const f = smooth(0.22, 0.8, p);
    foot.position.y = pageProfile(Math.abs(x) / 5.88) + 0.004 + 0.028 * (1 - f);
    for (const joint of hinges) joint.rotation.x = ((1 - f) * Math.PI) / 2;
  };
}

function makeMenu(parent, edge) {
  const base = new THREE.Group();
  parent.add(base);
  base.position.set(1.96, 0.02, 1.8);
  base.rotation.y = 0.21;
  const joint = new THREE.Group();
  base.add(joint);
  const h = 0.51,
    w = 0.37;
  const silhouette = polygon([
    [-w / 2, 0],
    [-0.12, 0],
    [-0.11, 0.058],
    [0.11, 0.058],
    [0.12, 0],
    [w / 2, 0],
    [w / 2, h],
    [-w / 2, h],
  ]);
  const stock = matte('#a48160');
  cutout(joint, silhouette, 0.012, stock, edge);
  const drawing = document.createElement('canvas');
  drawing.width = 192;
  drawing.height = 212;
  const c = drawing.getContext('2d');
  c.fillStyle = '#485d52';
  c.fillRect(0, 0, 192, 212);
  c.strokeStyle = '#dbd5ad';
  c.lineWidth = 2.5;
  c.strokeRect(8, 8, 176, 196);
  c.fillStyle = '#f2e5c9';
  c.font = 'italic 32px Georgia, serif';
  c.textAlign = 'center';
  c.fillText('Menu', 96, 55);
  c.lineWidth = 4;
  c.beginPath();
  c.moveTo(65, 88);
  c.lineTo(121, 88);
  c.bezierCurveTo(119, 126, 71, 129, 65, 88);
  c.stroke();
  c.beginPath();
  c.arc(122, 96, 10, -0.5 * Math.PI, 0.5 * Math.PI);
  c.stroke();
  c.beginPath();
  c.moveTo(63, 127);
  c.quadraticCurveTo(94, 135, 128, 127);
  c.stroke();
  c.lineWidth = 2;
  for (const [y, len] of [
    [156, 72],
    [167, 98],
    [178, 49],
  ]) {
    c.beginPath();
    c.moveTo(96 - len / 2, y);
    c.lineTo(96 + len / 2, y);
    c.stroke();
  }
  const front = mesh(
    joint,
    new THREE.PlaneGeometry(0.302, 0.355),
    new THREE.MeshStandardMaterial({ map: canvasTexture(drawing), roughness: 1 }),
  );
  front.position.set(0, 0.282, 0.014);
  const rear = new THREE.Group();
  joint.add(rear);
  rear.position.set(0, h, -0.01);
  const opposite = cutout(rear, silhouette, 0.01, stock, edge);
  opposite.position.y = -h;
  return (p) => {
    const f = smooth(0.17, 0.73, p);
    base.position.y = pageProfile(1.96 / 5.88) + 0.0045 + 0.03 * (1 - f);
    joint.rotation.x = ((1 - f) * Math.PI) / 2 - f * 0.17;
    rear.rotation.x = f * 0.34;
  };
}

// Flat punch-out street furniture rises off a scored foot on the right-hand leaf.
function makeBench(parent, edge) {
  const base = new THREE.Group();
  parent.add(base);
  base.position.set(4.62, 0.015, 1.26);
  base.rotation.y = -0.16;
  const joint = new THREE.Group();
  base.add(joint);
  const iron = matte('#626f5e'),
    wood = matte('#ba8d67');
  const rail = (x, y, z, w, h, d, mat) => {
    const obj = mesh(joint, new THREE.BoxGeometry(w, h, d), mat);
    obj.position.set(x, y, z);
    return obj;
  };
  for (const x of [-0.275, 0.275]) {
    rail(x, 0.174, -0.014, 0.034, 0.348, 0.03, iron);
    rail(x, 0.016, 0.029, 0.105, 0.023, 0.059, iron);
  }
  for (const y of [0.25, 0.322]) rail(0, y, 0.014, 0.76, 0.053, 0.025, wood);
  const seatPivot = new THREE.Group();
  joint.add(seatPivot);
  seatPivot.position.set(0, 0.167, 0.014);
  const seat = cutout(
    seatPivot,
    polygon([
      [-0.38, 0.0],
      [0.38, 0.0],
      [0.38, 0.177],
      [-0.38, 0.177],
    ]),
    0.018,
    wood,
    edge,
  );
  seat.position.z = 0.002;
  return (p) => {
    const f = smooth(0.14, 0.72, p);
    base.position.y = pageProfile(4.62 / 5.88) + 0.01 + 0.061 * (1 - f);
    joint.rotation.x = ((1 - f) * Math.PI) / 2;
    seatPivot.rotation.x = (f * Math.PI) / 2;
  };
}

function makeSpine(group) {
  // A cloth hinge underneath the two sewn page blocks remains visible down the gutter.
  const verts = [],
    uv = [],
    indices = [];
  const pts = [
    [-0.32, -0.124],
    [-0.2, -0.141],
    [-0.105, -0.136],
    [0, -0.107],
    [0.105, -0.136],
    [0.2, -0.141],
    [0.32, -0.124],
  ];
  for (const [x, y] of pts) {
    const i = verts.length / 3;
    verts.push(x, y, -3.32, x, y, 3.32);
    uv.push(0, 0, 1, 1);
    if (i >= 2) indices.push(i - 2, i - 1, i, i, i - 1, i + 1);
  }
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  mesh(group, geom, matte('#bdab88'));
  const backbone = mesh(group, new THREE.BoxGeometry(0.23, 0.125, 6.87), matte('#73877c'));
  backbone.position.y = -0.316;
  // A short, fork-cut woven bookmark emerges between signatures and drops over the cover.
  const ribPts = [
    [-0.17, -0.172, 3.27],
    [0.095, -0.172, 3.27],
    [-0.205, -0.173, 3.43],
    [0.055, -0.173, 3.45],
    [-0.235, -0.191, 3.54],
    [0.014, -0.201, 3.57],
    [-0.26, -0.351, 3.64],
    [-0.137, -0.3, 3.63],
    [-0.012, -0.367, 3.66],
  ];
  const rb = new THREE.BufferGeometry();
  rb.setAttribute('position', new THREE.Float32BufferAttribute(ribPts.flat(), 3));
  rb.setIndex([0, 2, 1, 1, 2, 3, 2, 4, 3, 3, 4, 5, 4, 6, 7, 4, 7, 5, 5, 7, 8]);
  rb.computeVertexNormals();
  mesh(group, rb, matte('#ab6550'));
}

export function createBook() {
  const group = new THREE.Group();
  group.name = 'Sewn paper town';
  const map = printTown();
  const top = new THREE.MeshStandardMaterial({ map, side: THREE.DoubleSide, roughness: 1 });
  const cover = matte('#84968a'),
    coverLip = matte('#a6ae95'),
    paperEdge = matte('#f3e4c8');
  const leaves = [],
    mechanisms = [];
  makeSpine(group);
  const deck = ['#d6c4a1', '#e5d4b4', '#decdac', '#efdfbd', '#d9c8a7', '#e7d8b7', '#ebddc1'];
  for (const side of [-1, 1]) {
    // A thin overhanging board protects the pale edges of the signatures.
    mesh(group, leafGeometry(side, 6.03, 3.53, -0.258, 0.076, true), [cover, cover]);
    mesh(group, leafGeometry(side, 6.02, 3.515, -0.253, 0.012, true), [coverLip, coverLip]);
    const page = new THREE.Group();
    group.add(page);
    leaves.push(page);
    for (let i = 0; i < deck.length; i++) {
      const offset = [0, 0.019, -0.003, 0.013, -0.007, 0.018, 0.002][i];
      const edge = matte(deck[i]);
      mesh(
        page,
        leafGeometry(side, 5.865 + offset, 3.38 + offset * 0.6, -0.222 + i * 0.0315, 0.035),
        edge,
      );
    }
    mesh(page, leafGeometry(side, 5.88, 3.39, 0, 0.038, true), [top, paperEdge]);
  }
  const sage = ['#a4b189', '#c0c6a0', '#8b9f7e', '#aebc92', '#879a78', '#bbbf92'];
  const olive = ['#c6bd83', '#d3cc9a', '#a5ab78', '#c8c799', '#aaaf7b', '#d4cb94'];
  const spruce = ['#84a494', '#b0bd9f', '#719485', '#a2b99e', '#718e7e', '#b7c5aa'];
  const trees = [
    {
      x: -4.77,
      z: -1.47,
      h: 1.88,
      w: 0.5,
      yaw: -2.91,
      colors: spruce,
      line: '#738c77',
      start: 0.025,
      end: 0.52,
      slim: true,
    },
    {
      x: -4.9,
      z: 0.99,
      h: 1.44,
      w: 0.59,
      yaw: -0.19,
      colors: sage,
      line: '#79896c',
      start: 0.012,
      end: 0.4,
    },
    {
      x: 4.22,
      z: -1.89,
      h: 2.08,
      w: 0.57,
      yaw: 1.94,
      colors: sage,
      line: '#859675',
      start: 0.02,
      end: 0.46,
      slim: true,
    },
    {
      x: 4.41,
      z: -0.1,
      h: 1.58,
      w: 0.64,
      yaw: 1.18,
      colors: spruce,
      line: '#678374',
      start: 0.055,
      end: 0.43,
    },
    {
      x: 3.58,
      z: 0.35,
      h: 0.89,
      w: 0.36,
      yaw: 0.25,
      colors: olive,
      line: '#929764',
      start: 0.24,
      end: 0.76,
    },
  ];
  for (const tree of trees)
    mechanisms.push(makeTree(tree.x < 0 ? leaves[0] : leaves[1], tree, paperEdge));
  mechanisms.push(makeMenu(leaves[1], paperEdge), makeBench(leaves[1], paperEdge));
  mechanisms.push(
    makeFlowers(leaves[0], -4.46, 2.65, -0.18, 5, paperEdge),
    makeFlowers(leaves[1], 5.07, 0.75, 0.18, 5, paperEdge),
  );
  mechanisms.push(makeFlowers(leaves[1], 4.94, -2.31, 0.42, 3, paperEdge));
  function update(p) {
    const separate = smooth(0, 0.4, p);
    for (let i = 0; i < leaves.length; i++) {
      const sign = i ? 1 : -1;
      leaves[i].position.x = sign * 0.089 * separate;
      leaves[i].rotation.z = sign * -0.0022 * (1 - separate);
    }
    for (const fold of mechanisms) fold(p);
  }
  update(0);
  return { group, update };
}
