import * as THREE from 'three';
import { SeededRNG, fbm2D } from '../utils/rng';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function toTex(
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1,
  srgb = true
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

export interface TextureLibrary {
  concreteWall: THREE.CanvasTexture;
  concreteWallGraffiti: THREE.CanvasTexture;
  concreteWallSlogan: THREE.CanvasTexture;
  concreteFloor: THREE.CanvasTexture;
  asphaltRoad: THREE.CanvasTexture;
  sidewalkTile: THREE.CanvasTexture;
  interiorTile: THREE.CanvasTexture;
  plinthStrata: THREE.CanvasTexture;
  rustMetal: THREE.CanvasTexture;
  bark: THREE.CanvasTexture;
  vendingFront: THREE.CanvasTexture;
  busStopSign: THREE.CanvasTexture;
  billboard: THREE.CanvasTexture;
  clockFace: THREE.CanvasTexture;
  pianoKeys: THREE.CanvasTexture;
  paintingA: THREE.CanvasTexture;
  paintingB: THREE.CanvasTexture;
  kioskAwning: THREE.CanvasTexture;
  hazardStripes: THREE.CanvasTexture;
  manhole: THREE.CanvasTexture;
  neonSignA: THREE.CanvasTexture;
  neonSignB: THREE.CanvasTexture;
  leafMass: THREE.CanvasTexture;
  mossSurface: THREE.CanvasTexture;
}

export function createTextureLibrary(): TextureLibrary {
  const rng = new SeededRNG(4096);

  // 1. Clean anime weathered concrete wall (warm grey-cream with gentle rain streaks & moss base)
  const concreteWall = (() => {
    const [c, ctx] = makeCanvas(512, 512);
    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, '#e8e4d8');
    grad.addColorStop(0.65, '#dcd8ca');
    grad.addColorStop(1, '#c3c6b2');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    // Subtle concrete form panel seams
    ctx.strokeStyle = 'rgba(115, 118, 108, 0.22)';
    ctx.lineWidth = 2;
    for (let y = 64; y < 512; y += 128) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(512, y);
      ctx.stroke();
    }
    for (let x = 128; x < 512; x += 128) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 512);
      ctx.stroke();
    }
    // Form tie-rod holes (iconic Japanese reinforced concrete detail)
    ctx.fillStyle = 'rgba(110, 112, 102, 0.34)';
    for (let y = 32; y < 512; y += 64) {
      for (let x = 32; x < 512; x += 64) {
        ctx.beginPath();
        ctx.arc(x, y, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Soft cel-painted watercolor rain streaks
    for (let i = 0; i < 38; i++) {
      const x = rng.range(0, 512);
      const y = rng.range(0, 260);
      const h = rng.range(60, 220);
      const w = rng.range(6, 22);
      const sg = ctx.createLinearGradient(x, y, x, y + h);
      sg.addColorStop(0, 'rgba(92, 115, 96, 0.14)');
      sg.addColorStop(1, 'rgba(92, 115, 96, 0.0)');
      ctx.fillStyle = sg;
      ctx.fillRect(x, y, w, h);
    }
    // Subtle cracks
    ctx.strokeStyle = 'rgba(72, 78, 70, 0.38)';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 6; i++) {
      let cx = rng.range(40, 470);
      let cy = rng.range(40, 470);
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      for (let s = 0; s < 7; s++) {
        cx += rng.range(-18, 18);
        cy += rng.range(10, 26);
        ctx.lineTo(cx, cy);
      }
      ctx.stroke();
    }
    // Soft moss tint along lower edge
    for (let i = 0; i < 45; i++) {
      const x = rng.range(0, 512);
      const y = rng.range(410, 512);
      const r = rng.range(12, 34);
      ctx.fillStyle = rng.chance(0.5)
        ? 'rgba(102, 158, 76, 0.25)'
        : 'rgba(74, 128, 66, 0.22)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    return toTex(c, 1, 1);
  })();

  // 2. Concrete wall with faded nostalgic graffiti & peeling street art
  const concreteWallGraffiti = (() => {
    const [c, ctx] = makeCanvas(512, 512);
    ctx.drawImage(concreteWall.image as HTMLCanvasElement, 0, 0);

    // Faded painted mural / retro street graffiti in pastel teal, coral & mustard
    ctx.save();
    ctx.globalAlpha = 0.56;

    // Abstract stylized wave & sun motif
    ctx.fillStyle = '#e58a65';
    ctx.beginPath();
    ctx.arc(165, 235, 58, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#4e9b99';
    ctx.lineWidth = 16;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(55, 290);
    ctx.bezierCurveTo(130, 220, 210, 340, 310, 250);
    ctx.bezierCurveTo(370, 200, 420, 275, 465, 240);
    ctx.stroke();

    // Stylized bubble letters / graffiti tag
    ctx.font = '900 58px sans-serif';
    ctx.lineWidth = 8;
    ctx.strokeStyle = '#334d56';
    ctx.fillStyle = '#f2c96d';
    ctx.strokeText('KAZE', 110, 348);
    ctx.fillText('KAZE', 110, 348);

    // Faded Japanese stencil slogan
    ctx.font = 'bold 28px serif';
    ctx.fillStyle = '#b45345';
    ctx.fillText('喫茶・古書 みのり', 180, 145);
    ctx.strokeStyle = '#b45345';
    ctx.lineWidth = 3;
    ctx.strokeRect(166, 112, 265, 48);

    // Peeling concrete patches over the graffiti so it feels aged
    ctx.globalAlpha = 0.82;
    ctx.fillStyle = '#ddd9cc';
    for (let i = 0; i < 28; i++) {
      ctx.beginPath();
      ctx.ellipse(
        rng.range(60, 450),
        rng.range(100, 390),
        rng.range(6, 22),
        rng.range(4, 15),
        rng.range(0, Math.PI),
        0,
        Math.PI * 2
      );
      ctx.fill();
    }
    ctx.restore();
    return toTex(c, 1, 1);
  })();

  // 3. Concrete wall with mottled vintage Japanese slogan / poster remnants
  const concreteWallSlogan = (() => {
    const [c, ctx] = makeCanvas(512, 512);
    ctx.drawImage(concreteWall.image as HTMLCanvasElement, 0, 0);

    ctx.save();
    ctx.globalAlpha = 0.62;
    // Vertical faded enamel notice plaque
    ctx.fillStyle = '#2d5c6c';
    ctx.fillRect(62, 110, 88, 250);
    ctx.strokeStyle = '#ece6d5';
    ctx.lineWidth = 4;
    ctx.strokeRect(68, 116, 76, 238);
    ctx.fillStyle = '#f3ecd8';
    ctx.font = 'bold 34px serif';
    const chars = ['火', 'の', '用', '心'];
    chars.forEach((ch, idx) => ctx.fillText(ch, 89, 165 + idx * 54));

    // Faded painted street mural banner
    ctx.fillStyle = '#c86a4c';
    ctx.fillRect(195, 165, 255, 68);
    ctx.fillStyle = '#f6eed9';
    ctx.font = 'bold 32px sans-serif';
    ctx.fillText('青葉商店街', 238, 211);

    // Torn pale vintage poster
    ctx.fillStyle = '#efe5c8';
    ctx.beginPath();
    ctx.moveTo(220, 275);
    ctx.lineTo(360, 270);
    ctx.lineTo(355, 385);
    ctx.lineTo(295, 368);
    ctx.lineTo(232, 398);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#5a8e7c';
    ctx.beginPath();
    ctx.arc(292, 326, 28, 0, Math.PI * 2);
    ctx.fill();

    // Weathering chips
    ctx.fillStyle = '#dbd7c9';
    for (let i = 0; i < 24; i++) {
      ctx.beginPath();
      ctx.arc(rng.range(60, 450), rng.range(110, 400), rng.range(5, 16), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    return toTex(c, 1, 1);
  })();

  // 4. Concrete floor slab (interior upper floors / roof)
  const concreteFloor = (() => {
    const [c, ctx] = makeCanvas(512, 512);
    ctx.fillStyle = '#d3d0c4';
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 90; i++) {
      ctx.fillStyle = rng.chance(0.45)
        ? 'rgba(120, 125, 114, 0.14)'
        : 'rgba(104, 152, 78, 0.14)';
      ctx.beginPath();
      ctx.arc(rng.range(0, 512), rng.range(0, 512), rng.range(8, 36), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(70, 76, 68, 0.35)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 9; i++) {
      let x = rng.range(0, 512);
      let y = rng.range(0, 512);
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let k = 0; k < 6; k++) {
        x += rng.range(-35, 35);
        y += rng.range(-35, 35);
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    return toTex(c, 2, 2);
  })();

  // 5. Cracked Japanese asphalt road (warm blue-grey cel asphalt + subtle fissures + moss)
  const asphaltRoad = (() => {
    const [c, ctx] = makeCanvas(512, 512);
    ctx.fillStyle = '#6f777a';
    ctx.fillRect(0, 0, 512, 512);
    // Clean stylized gravel variation
    for (let i = 0; i < 240; i++) {
      ctx.fillStyle = rng.chance(0.5)
        ? 'rgba(155, 165, 165, 0.14)'
        : 'rgba(74, 84, 88, 0.18)';
      ctx.beginPath();
      ctx.arc(rng.range(0, 512), rng.range(0, 512), rng.range(3, 16), 0, Math.PI * 2);
      ctx.fill();
    }
    // Cracks with tiny moss seams
    for (let i = 0; i < 14; i++) {
      let x = rng.range(0, 512);
      let y = rng.range(0, 512);
      const pts: [number, number][] = [[x, y]];
      for (let s = 0; s < 8; s++) {
        x += rng.range(-36, 36);
        y += rng.range(-36, 36);
        pts.push([x, y]);
      }
      ctx.strokeStyle = 'rgba(76, 134, 62, 0.55)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      pts.forEach(([px, py], idx) => (idx === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
      ctx.stroke();

      ctx.strokeStyle = 'rgba(42, 49, 52, 0.72)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      pts.forEach(([px, py], idx) => (idx === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
      ctx.stroke();
    }
    return toTex(c, 3, 3);
  })();

  // 6. Sidewalk paving tiles (warm cream stone squares + mossy joints)
  const sidewalkTile = (() => {
    const [c, ctx] = makeCanvas(512, 512);
    ctx.fillStyle = '#d5d2c3';
    ctx.fillRect(0, 0, 512, 512);
    const step = 64;
    for (let gx = 0; gx < 512; gx += step) {
      for (let gy = 0; gy < 512; gy += step) {
        const shade = rng.range(-10, 10);
        ctx.fillStyle = `rgb(${214 + shade}, ${210 + shade}, ${195 + shade})`;
        ctx.fillRect(gx + 3, gy + 3, step - 6, step - 6);
        if (rng.chance(0.28)) {
          ctx.fillStyle = 'rgba(98, 152, 72, 0.35)';
          ctx.beginPath();
          ctx.arc(gx + rng.range(4, step - 4), gy + rng.range(4, step - 4), rng.range(5, 16), 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    ctx.strokeStyle = '#6c8759';
    ctx.lineWidth = 3;
    for (let i = 0; i <= 512; i += step) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 512);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(512, i);
      ctx.stroke();
    }
    return toTex(c, 3, 3);
  })();

  // 7. Interior Floor 1 cafe ceramic tile (bright mint & cream checkerboard + rich moss crawl)
  const interiorTile = (() => {
    const [c, ctx] = makeCanvas(512, 512);
    const step = 64;
    for (let gx = 0; gx < 8; gx++) {
      for (let gy = 0; gy < 8; gy++) {
        const even = (gx + gy) % 2 === 0;
        ctx.fillStyle = even ? '#ece8d8' : '#b7d4c6';
        ctx.fillRect(gx * step, gy * step, step, step);
        ctx.strokeStyle = 'rgba(84, 108, 92, 0.42)';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(gx * step + 1, gy * step + 1, step - 2, step - 2);
        // Subtle cracked corner on occasional tiles
        if (rng.chance(0.25)) {
          ctx.strokeStyle = 'rgba(72, 86, 76, 0.45)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(gx * step + 10, gy * step + 6);
          ctx.lineTo(gx * step + 34, gy * step + 28);
          ctx.lineTo(gx * step + 50, gy * step + 54);
          ctx.stroke();
        }
      }
    }
    // Lush emerald moss spreading along tile cracks & patches
    for (let i = 0; i < 65; i++) {
      const mx = rng.range(0, 512);
      const my = rng.range(0, 512);
      const r = rng.range(8, 28);
      ctx.fillStyle = rng.chance(0.55)
        ? 'rgba(92, 158, 72, 0.56)'
        : 'rgba(130, 186, 76, 0.46)';
      ctx.beginPath();
      ctx.arc(mx, my, r, 0, Math.PI * 2);
      ctx.fill();
    }
    return toTex(c, 2, 2);
  })();

  // 8. Plinth side cross-section strata (asphalt crust -> concrete slab -> aggregate -> rich earth)
  const plinthStrata = (() => {
    const [c, ctx] = makeCanvas(512, 256);
    // Top broken asphalt strip (0..32)
    ctx.fillStyle = '#565e62';
    ctx.fillRect(0, 0, 512, 34);
    // Concrete sub-base slab (34..110)
    ctx.fillStyle = '#cbc6b8';
    ctx.fillRect(0, 34, 512, 78);
    // Cracked concrete blocks & mortar joints
    ctx.strokeStyle = '#8b887d';
    ctx.lineWidth = 3;
    for (let x = 0; x < 512; x += 96) {
      ctx.beginPath();
      ctx.moveTo(x + rng.range(-10, 10), 34);
      ctx.lineTo(x + rng.range(-14, 14), 112);
      ctx.stroke();
    }
    // Gravel / rubble transition layer (112..152)
    ctx.fillStyle = '#998974';
    ctx.fillRect(0, 112, 512, 42);
    // Deep compact soil strata (152..256)
    const sg = ctx.createLinearGradient(0, 152, 0, 256);
    sg.addColorStop(0, '#78604b');
    sg.addColorStop(0.5, '#5f4939');
    sg.addColorStop(1, '#4b392c');
    ctx.fillStyle = sg;
    ctx.fillRect(0, 152, 512, 104);

    // Organic wavy layer boundaries
    const drawWave = (yBase: number, col: string, amp: number) => {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(0, yBase);
      for (let x = 0; x <= 512; x += 16) {
        const n = fbm2D(x * 0.02, yBase * 0.1, 3) * 2 - 1;
        ctx.lineTo(x, yBase + n * amp);
      }
      ctx.lineTo(512, yBase + 14);
      ctx.lineTo(0, yBase + 14);
      ctx.closePath();
      ctx.fill();
    };
    drawWave(30, '#cbc6b8', 7);
    drawWave(108, '#998974', 10);
    drawWave(148, '#78604b', 11);

    // Embedded pebbles & concrete chunks in the soil cutaway
    for (let i = 0; i < 95; i++) {
      const px = rng.range(0, 512);
      const py = rng.range(115, 245);
      ctx.fillStyle = rng.pick(['#b4a894', '#8e7f6b', '#d4cec0', '#635042']);
      ctx.beginPath();
      ctx.ellipse(px, py, rng.range(4, 13), rng.range(3, 8), rng.range(0, Math.PI), 0, Math.PI * 2);
      ctx.fill();
    }
    // Rust drip stains beneath concrete slab
    for (let i = 0; i < 16; i++) {
      const rx = rng.range(10, 502);
      ctx.fillStyle = 'rgba(165, 76, 48, 0.34)';
      ctx.fillRect(rx, 55, rng.range(4, 12), rng.range(25, 70));
    }
    return toTex(c, 2, 1);
  })();

  // 9. Stylized rusty painted metal
  const rustMetal = (() => {
    const [c, ctx] = makeCanvas(256, 256);
    ctx.fillStyle = '#9c4c36';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 65; i++) {
      ctx.fillStyle = rng.pick(['#b85d3d', '#7f3726', '#cb7848', '#6b4236']);
      ctx.beginPath();
      ctx.ellipse(
        rng.range(0, 256),
        rng.range(0, 256),
        rng.range(8, 32),
        rng.range(5, 22),
        rng.range(0, Math.PI),
        0,
        Math.PI * 2
      );
      ctx.fill();
    }
    return toTex(c, 1, 1);
  })();

  // 10. Banyan bark (warm sunlit brown-grey with vertical fluted ridges & moss streaks)
  const bark = (() => {
    const [c, ctx] = makeCanvas(256, 512);
    ctx.fillStyle = '#7e6a56';
    ctx.fillRect(0, 0, 256, 512);
    for (let i = 0; i < 48; i++) {
      const x = rng.range(0, 256);
      ctx.strokeStyle = rng.pick(['#5f4e3e', '#947f69', '#6e5c4a', '#5f7e49']);
      ctx.lineWidth = rng.range(3, 11);
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.bezierCurveTo(x + rng.range(-14, 14), 170, x + rng.range(-14, 14), 340, x, 512);
      ctx.stroke();
    }
    return toTex(c, 1, 2);
  })();

  // 11. Retro Japanese Vending Machine Front
  const vendingFront = (() => {
    const [c, ctx] = makeCanvas(256, 512);
    // Vintage cream & faded vermilion-red Japanese vending chassis
    ctx.fillStyle = '#eee7d6';
    ctx.fillRect(0, 0, 256, 512);
    ctx.fillStyle = '#d35642';
    ctx.fillRect(0, 0, 256, 62);
    ctx.fillRect(0, 322, 256, 190);

    // Header Japanese label
    ctx.fillStyle = '#fff8e8';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText('つめたい・あたたかい', 12, 41);

    // Recessed display cabinet window (dark interior with colorful miniature drink cans)
    ctx.fillStyle = '#2e4144';
    ctx.fillRect(18, 76, 220, 226);
    const canColors = ['#e85b4c', '#4ba8d8', '#68c46a', '#f2c44e', '#f087a8', '#e68f40'];
    for (let row = 0; row < 3; row++) {
      const y = 96 + row * 68;
      // Shelf rail
      ctx.fillStyle = '#c8c4b4';
      ctx.fillRect(22, y + 42, 212, 8);
      for (let col = 0; col < 6; col++) {
        if (row === 1 && (col === 2 || col === 3)) continue; // knocked over where glass shattered!
        const x = 30 + col * 33;
        ctx.fillStyle = canColors[(row * 6 + col) % canColors.length];
        ctx.fillRect(x, y + 4, 22, 36);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x + 2, y + 14, 18, 8);
        // Price button underneath
        ctx.fillStyle = row === 2 ? '#d85848' : '#4a8ec2';
        ctx.fillRect(x + 2, y + 51, 18, 9);
      }
    }

    // Shattered spiderweb cracks over window
    ctx.strokeStyle = 'rgba(235, 250, 250, 0.85)';
    ctx.lineWidth = 2.5;
    const cx = 132;
    const cy = 195;
    for (let a = 0; a < 9; a++) {
      const ang = (a / 9) * Math.PI * 2 + 0.2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(ang) * 95, cy + Math.sin(ang) * 95);
      ctx.stroke();
    }
    // Dark jagged hole in the broken glass
    ctx.fillStyle = '#1b2b2d';
    ctx.beginPath();
    ctx.moveTo(94, 168);
    ctx.lineTo(155, 156);
    ctx.lineTo(176, 214);
    ctx.lineTo(118, 232);
    ctx.lineTo(86, 204);
    ctx.closePath();
    ctx.fill();

    // Coin slot & bill acceptor
    ctx.fillStyle = '#3f4547';
    ctx.fillRect(166, 338, 66, 54);
    ctx.fillStyle = '#c6c9c2';
    ctx.fillRect(178, 348, 40, 12);

    // Pickup flap slot at bottom
    ctx.fillStyle = '#2d373a';
    ctx.fillRect(24, 412, 208, 72);
    ctx.strokeStyle = '#a23b2c';
    ctx.lineWidth = 4;
    ctx.strokeRect(24, 412, 208, 72);

    // Rust & moss drips
    for (let i = 0; i < 24; i++) {
      ctx.fillStyle = rng.chance(0.55)
        ? 'rgba(136, 62, 36, 0.42)'
        : 'rgba(84, 146, 68, 0.38)';
      ctx.beginPath();
      ctx.arc(rng.range(0, 256), rng.range(300, 512), rng.range(6, 20), 0, Math.PI * 2);
      ctx.fill();
    }
    return toTex(c, 1, 1);
  })();

  // 12. Rusted Japanese Bus Stop circular sign
  const busStopSign = (() => {
    const [c, ctx] = makeCanvas(256, 256);
    ctx.fillStyle = '#f2ead4';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = '#336b87';
    ctx.beginPath();
    ctx.arc(128, 128, 122, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f4ecd8';
    ctx.beginPath();
    ctx.arc(128, 128, 104, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c8503c';
    ctx.fillRect(20, 96, 216, 64);
    ctx.fillStyle = '#fff7e4';
    ctx.font = 'bold 40px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('青葉町', 128, 142);
    ctx.fillStyle = '#2f5a70';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText('バス停', 128, 82);
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('AOBA-CHO', 128, 194);
    // Rust speckles along rim
    for (let i = 0; i < 26; i++) {
      const a = rng.range(0, Math.PI * 2);
      const r = rng.range(85, 125);
      ctx.fillStyle = 'rgba(148, 68, 38, 0.58)';
      ctx.beginPath();
      ctx.arc(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, rng.range(5, 16), 0, Math.PI * 2);
      ctx.fill();
    }
    return toTex(c, 1, 1);
  })();

  // 13. Fallen Pylon Billboard (retro Japanese coffee & bakery ad)
  const billboard = (() => {
    const [c, ctx] = makeCanvas(512, 256);
    ctx.fillStyle = '#f1e5c8';
    ctx.fillRect(0, 0, 512, 256);
    ctx.fillStyle = '#3d7d7a';
    ctx.fillRect(14, 14, 484, 228);
    ctx.fillStyle = '#f6ecd3';
    ctx.fillRect(26, 26, 460, 204);

    // Retro coffee cup illustration
    ctx.fillStyle = '#d46648';
    ctx.beginPath();
    ctx.arc(110, 134, 52, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff7e2';
    ctx.fillRect(82, 114, 54, 44);
    ctx.strokeStyle = '#fff7e2';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(138, 134, 14, -Math.PI / 2, Math.PI / 2);
    ctx.stroke();

    // Retro lettering
    ctx.fillStyle = '#2d4b52';
    ctx.font = 'bold 54px serif';
    ctx.fillText('純喫茶 みのり', 182, 128);
    ctx.fillStyle = '#c85a3e';
    ctx.font = 'bold 28px sans-serif';
    ctx.fillText('自家焙煎珈琲・軽食  2F', 186, 178);

    // Cracks, rust & dirt smears
    for (let i = 0; i < 34; i++) {
      ctx.fillStyle = rng.chance(0.5)
        ? 'rgba(142, 72, 42, 0.36)'
        : 'rgba(92, 134, 68, 0.32)';
      ctx.beginPath();
      ctx.arc(rng.range(0, 512), rng.range(0, 256), rng.range(6, 24), 0, Math.PI * 2);
      ctx.fill();
    }
    return toTex(c, 1, 1);
  })();

  // 14. Interior Antique Wall Clock Face
  const clockFace = (() => {
    const [c, ctx] = makeCanvas(256, 256);
    ctx.fillStyle = '#f4ecd5';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = '#4c3b2c';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(128, 128, 116, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
      ctx.strokeStyle = '#3c3026';
      ctx.lineWidth = i % 3 === 0 ? 7 : 4;
      ctx.beginPath();
      ctx.moveTo(128 + Math.cos(a) * 86, 128 + Math.sin(a) * 86);
      ctx.lineTo(128 + Math.cos(a) * 104, 128 + Math.sin(a) * 104);
      ctx.stroke();
    }
    // Stopped hands at 3:12 (golden afternoon!)
    ctx.strokeStyle = '#2d241d';
    ctx.lineCap = 'round';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(128, 128);
    ctx.lineTo(186, 134);
    ctx.stroke();
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(128, 128);
    ctx.lineTo(164, 58);
    ctx.stroke();
    ctx.fillStyle = '#9c5c34';
    ctx.beginPath();
    ctx.arc(128, 128, 9, 0, Math.PI * 2);
    ctx.fill();
    return toTex(c, 1, 1);
  })();

  // 15. Upright Piano Keyboard
  const pianoKeys = (() => {
    const [c, ctx] = makeCanvas(512, 128);
    ctx.fillStyle = '#f5eed8';
    ctx.fillRect(0, 0, 512, 128);
    const whiteCount = 28;
    const kw = 512 / whiteCount;
    ctx.strokeStyle = '#6a5e4f';
    ctx.lineWidth = 2;
    for (let i = 0; i < whiteCount; i++) {
      ctx.fillStyle = i % 7 === 3 ? '#e4dab8' : '#f7f1de';
      ctx.fillRect(i * kw, 0, kw, 128);
      ctx.strokeRect(i * kw, 0, kw, 128);
    }
    const blackPattern = [1, 1, 0, 1, 1, 1, 0];
    ctx.fillStyle = '#2a2623';
    for (let i = 0; i < whiteCount - 1; i++) {
      if (blackPattern[i % 7]) {
        ctx.fillRect((i + 0.68) * kw, 0, kw * 0.64, 76);
      }
    }
    return toTex(c, 1, 1);
  })();

  // 16. Framed miniature anime paintings for interior walls
  const paintingA = (() => {
    const [c, ctx] = makeCanvas(256, 192);
    const sky = ctx.createLinearGradient(0, 0, 0, 130);
    sky.addColorStop(0, '#74b8d4');
    sky.addColorStop(1, '#e8f0d8');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 256, 192);
    // Fluffy anime cloud
    ctx.fillStyle = '#fffaf0';
    ctx.beginPath();
    ctx.arc(165, 58, 28, 0, Math.PI * 2);
    ctx.arc(192, 64, 22, 0, Math.PI * 2);
    ctx.arc(140, 66, 20, 0, Math.PI * 2);
    ctx.fill();
    // Rolling green hills
    ctx.fillStyle = '#5da46a';
    ctx.beginPath();
    ctx.moveTo(0, 135);
    ctx.quadraticCurveTo(85, 92, 170, 128);
    ctx.quadraticCurveTo(220, 146, 256, 118);
    ctx.lineTo(256, 192);
    ctx.lineTo(0, 192);
    ctx.closePath();
    ctx.fill();
    // Yellow wildflower field
    ctx.fillStyle = '#e8c456';
    for (let i = 0; i < 24; i++) {
      ctx.beginPath();
      ctx.arc(rng.range(10, 246), rng.range(135, 185), 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    return toTex(c, 1, 1);
  })();

  const paintingB = (() => {
    const [c, ctx] = makeCanvas(192, 256);
    const g = ctx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, '#f2b87a');
    g.addColorStop(0.55, '#f6dd9c');
    g.addColorStop(1, '#5d8e8c');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 192, 256);
    ctx.fillStyle = '#fff5d0';
    ctx.beginPath();
    ctx.arc(96, 118, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3f6d6c';
    ctx.fillRect(0, 152, 192, 104);
    ctx.fillStyle = 'rgba(255, 244, 198, 0.65)';
    for (let y = 162; y < 230; y += 12) {
      ctx.fillRect(72 + rng.range(-12, 12), y, 48 - (y - 160) * 0.35, 4);
    }
    return toTex(c, 1, 1);
  })();

  // 17. Kiosk faded striped awning
  const kioskAwning = (() => {
    const [c, ctx] = makeCanvas(256, 256);
    for (let x = 0; x < 256; x += 32) {
      ctx.fillStyle = (x / 32) % 2 === 0 ? '#c85a47' : '#ece3cc';
      ctx.fillRect(x, 0, 32, 256);
    }
    for (let i = 0; i < 32; i++) {
      ctx.fillStyle = 'rgba(84, 128, 66, 0.36)';
      ctx.beginPath();
      ctx.arc(rng.range(0, 256), rng.range(0, 256), rng.range(8, 22), 0, Math.PI * 2);
      ctx.fill();
    }
    return toTex(c, 1, 1);
  })();

  // 18. Yellow-black Japanese construction barricade hazard stripes
  const hazardStripes = (() => {
    const [c, ctx] = makeCanvas(256, 128);
    ctx.fillStyle = '#e7b83c';
    ctx.fillRect(0, 0, 256, 128);
    ctx.fillStyle = '#2d3133';
    for (let x = -128; x < 384; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 24, 0);
      ctx.lineTo(x - 24, 128);
      ctx.lineTo(x - 48, 128);
      ctx.closePath();
      ctx.fill();
    }
    // Weathered scratches
    for (let i = 0; i < 18; i++) {
      ctx.fillStyle = 'rgba(138, 72, 42, 0.35)';
      ctx.fillRect(rng.range(0, 256), rng.range(0, 128), rng.range(8, 22), rng.range(4, 12));
    }
    return toTex(c, 1, 1);
  })();

  // 19. Cast-iron Japanese patterned manhole cover
  const manhole = (() => {
    const [c, ctx] = makeCanvas(256, 256);
    ctx.fillStyle = '#5a534c';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = '#7e6f63';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(128, 128, 114, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(128, 128, 78, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(128, 128, 36, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(128 + Math.cos(a) * 38, 128 + Math.sin(a) * 38);
      ctx.lineTo(128 + Math.cos(a) * 112, 128 + Math.sin(a) * 112);
      ctx.stroke();
    }
    return toTex(c, 1, 1);
  })();

  // 20. Dead vertical Japanese neon signs (extinguished pastel glass & weathered metal frame)
  const neonSignA = (() => {
    const [c, ctx] = makeCanvas(128, 384);
    ctx.fillStyle = '#385762';
    ctx.fillRect(0, 0, 128, 384);
    ctx.strokeStyle = '#a44b39';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, 118, 374);
    ctx.fillStyle = '#ced5ce';
    ctx.font = 'bold 58px sans-serif';
    ctx.textAlign = 'center';
    ['音', '楽', '喫', '茶'].forEach((ch, idx) => {
      ctx.fillText(ch, 64, 86 + idx * 82);
    });
    // Rust streaks
    for (let i = 0; i < 18; i++) {
      ctx.fillStyle = 'rgba(154, 68, 38, 0.45)';
      ctx.fillRect(rng.range(0, 115), rng.range(0, 360), rng.range(6, 18), rng.range(18, 52));
    }
    return toTex(c, 1, 1);
  })();

  const neonSignB = (() => {
    const [c, ctx] = makeCanvas(256, 128);
    ctx.fillStyle = '#483b44';
    ctx.fillRect(0, 0, 256, 128);
    ctx.strokeStyle = '#9c523b';
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, 248, 120);
    ctx.fillStyle = '#d3cdc2';
    ctx.font = 'bold 46px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('CAFE 24H', 128, 80);
    return toTex(c, 1, 1);
  })();


  // 21. Mottled leaf-mass texture for canopy core volumes (near-white so it can be tinted)
  const leafMass = (() => {
    const [c, ctx] = makeCanvas(512, 512);
    ctx.fillStyle = '#dce6cf';
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 260; i++) {
      const x = rng.range(0, 512);
      const y = rng.range(0, 512);
      const r = rng.range(4, 22);
      ctx.fillStyle = rng.pick([
        'rgba(61, 108, 68, 0.42)',
        'rgba(96, 146, 76, 0.34)',
        'rgba(38, 80, 56, 0.38)',
        'rgba(150, 187, 102, 0.34)',
        'rgba(207, 222, 157, 0.28)',
      ]);
      ctx.beginPath();
      ctx.ellipse(x, y, r * rng.range(0.6, 1.5), r * rng.range(0.35, 0.8), rng.range(0, Math.PI), 0, Math.PI * 2);
      ctx.fill();
    }
    // lots of tiny leaf flecks
    for (let i = 0; i < 950; i++) {
      ctx.fillStyle = rng.chance(0.5)
        ? 'rgba(47, 94, 55, 0.42)'
        : 'rgba(185, 211, 131, 0.5)';
      ctx.beginPath();
      ctx.ellipse(rng.range(0, 512), rng.range(0, 512), rng.range(1.5, 5.5), rng.range(0.8, 2.8), rng.range(0, Math.PI), 0, Math.PI * 2);
      ctx.fill();
    }
    // soft light pockets up top to suggest light filtering through
    for (let i = 0; i < 22; i++) {
      const x = rng.range(0, 512);
      const y = rng.range(0, 360);
      const g = ctx.createRadialGradient(x, y, 0, x, y, rng.range(18, 58));
      g.addColorStop(0, 'rgba(255, 252, 218, 0.22)');
      g.addColorStop(1, 'rgba(255, 252, 218, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - 60, y - 60, 120, 120);
    }
    return toTex(c, 1, 1);
  })();

  // 22. Near-white moss speckle texture, multiplied by the moss palette colours
  const mossSurface = (() => {
    const [c, ctx] = makeCanvas(256, 256);
    ctx.fillStyle = '#eef2df';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 700; i++) {
      ctx.fillStyle = rng.chance(0.55)
        ? `rgba(66, 110, 58, ${rng.range(0.08, 0.32)})`
        : `rgba(212, 226, 170, ${rng.range(0.12, 0.4)})`;
      ctx.beginPath();
      ctx.arc(rng.range(0, 256), rng.range(0, 256), rng.range(1, 7), 0, Math.PI * 2);
      ctx.fill();
    }
    // tiny clover / moss rosette accents
    for (let i = 0; i < 80; i++) {
      const x = rng.range(0, 256);
      const y = rng.range(0, 256);
      ctx.fillStyle = 'rgba(52, 95, 51, 0.26)';
      for (let p = 0; p < 3; p++) {
        ctx.beginPath();
        ctx.arc(x + Math.cos((p / 3) * Math.PI * 2) * 3.3, y + Math.sin((p / 3) * Math.PI * 2) * 3.3, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    return toTex(c, 3, 3);
  })();

  return {
    concreteWall,
    concreteWallGraffiti,
    concreteWallSlogan,
    concreteFloor,
    asphaltRoad,
    sidewalkTile,
    interiorTile,
    plinthStrata,
    rustMetal,
    bark,
    vendingFront,
    busStopSign,
    billboard,
    clockFace,
    pianoKeys,
    paintingA,
    paintingB,
    kioskAwning,
    hazardStripes,
    manhole,
    neonSignA,
    neonSignB,
    leafMass,
    mossSurface,
  };
}
