// The road paint is part of the asphalt so its reflection and grain continue through each stripe.
import * as THREE from 'three';

const HALF = 6.75;

function makeCanvas(size) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  return [canvas, canvas.getContext('2d')];
}

function asTexture(canvas) {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function randomGenerator(seed) {
  return () => {
    seed = Math.imul(seed, 1664525) + 1013904223 | 0;
    return (seed >>> 0) / 4294967296;
  };
}

export function makeRoadPaint() {
  const [canvas, c] = makeCanvas(1536);
  const scale = canvas.width / (HALF * 2);
  const random = randomGenerator(5941);
  c.translate(canvas.width / 2, canvas.height / 2);
  c.scale(scale, scale);
  const rect = (x, z, w, h) => c.fillRect(x, z, w, h);
  c.fillStyle = '#25324a';
  rect(-HALF, -HALF, HALF * 2, HALF * 2);
  c.fillStyle = '#bdc3bf';
  // Crossing and approach line on the near street.
  for (let i = 0; i < 7; i++) rect(.58, 2.71 + i * .565, 1.98, .27);
  rect(3.13, 4.94, .105, 1.55);
  // The narrow feeder lane carries a weathered Japanese stop marking.
  c.fillStyle = '#a4b4b6';
  rect(5.12, 1.17, 1.35, .14);
  c.save();
  c.translate(5.76, .64);
  c.rotate(Math.PI);
  c.scale(.78, 1.0);
  c.font = 'bold .77px "Hiragino Kaku Gothic ProN", "Yu Gothic", sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  ['止', 'ま', 'れ'].forEach((ch, i) => c.fillText(ch, 0, i * .70));
  c.restore();
  // A restrained centre dash and a painted edge locate the turn without gridding the street.
  c.fillStyle = '#b6996d';
  rect(-6.65, 4.53, 1.47, .048);
  rect(-3.94, 4.53, 1.45, .048);
  rect(-1.20, 4.53, .98, .048);
  c.fillStyle = '#9aaab2';
  rect(4.95, -6.62, .062, 1.14);
  rect(4.95, -4.34, .062, 1.14);
  rect(4.95, -2.04, .062, .81);
  c.fillStyle = '#424f61';
  for (let i = 0; i < 22000; i++) {
    c.globalAlpha = random() * .38;
    rect(-HALF + random() * HALF * 2, -HALF + random() * HALF * 2, .013 + random() * .045, .006);
  }
  c.globalAlpha = 1;
  return asTexture(canvas);
}

export function makePaving() {
  const [canvas, c] = makeCanvas(512);
  const random = randomGenerator(6187);
  c.fillStyle = '#68737a';
  c.fillRect(0, 0, 512, 512);
  const stone = ['#869196','#899399','#929997','#899398','#838f95','#90989a','#939a9a'];
  for (let y = 0; y < 4; y++) {
    for (let x = -1; x < 3; x++) {
      const sx = 256 * x + (y % 2) * 128, sy = 128 * y;
      c.fillStyle = stone[Math.floor(random() * stone.length)];
      c.fillRect(sx + 1.5, sy + 1.5, 253, 125);
      c.fillStyle = 'rgba(205,215,210,.22)';
      c.fillRect(sx + 2, sy + 2, 251, 1.4);
    }
  }
  for (let i = 0; i < 9100; i++) {
    c.fillStyle = random() > .5 ? 'rgba(33,42,54,.055)' : 'rgba(213,211,193,.12)';
    c.fillRect(random()*512, random()*512, random()*1.8+.3, .8);
  }
  const texture = asTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(.56, .56);
  return texture;
}

export function makeManhole() {
  const [canvas, c] = makeCanvas(512);
  c.translate(256, 256);
  const circle = (r, color, width) => {
    c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2); c.lineWidth = width; c.strokeStyle = color; c.stroke();
  };
  c.fillStyle = '#334454';
  c.fillRect(-256, -256, 512, 512);
  c.save();
  c.beginPath(); c.arc(0, 0, 201, 0, Math.PI * 2); c.clip();
  for (let row = -5; row < 7; row++) {
    for (let col = -4; col < 5; col++) {
      const x = col * 82 + (Math.abs(row)%2)*41, y = row * 41 + 12;
      for (const radius of [38,29,20,11]) {
        c.beginPath(); c.arc(x, y, radius, Math.PI, Math.PI*2);
        c.lineWidth = 4; c.strokeStyle = '#60717a'; c.stroke();
        c.beginPath(); c.arc(x, y+3, radius, Math.PI, Math.PI*2);
        c.lineWidth = 2; c.strokeStyle = '#1f2e3e'; c.stroke();
      }
    }
  }
  c.restore();
  circle(245, '#142536', 12);
  circle(233, '#789097', 6);
  circle(203, '#829196', 6);
  for (let i = 0; i < 46; i++) {
    c.save(); c.rotate(i * Math.PI * 2 / 46);
    c.fillStyle = '#506371'; c.fillRect(-3, -227, 6, 12);
    c.restore();
  }
  c.beginPath(); c.arc(0, 0, 63, 0, Math.PI * 2); c.fillStyle = '#364a58'; c.fill();
  circle(63, '#81959d', 5);
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = 'bold 41px serif'; c.fillStyle = '#9aa9a6';
  c.fillText('雨水', 0, 3);
  for (const x of [-180,180]) {
    c.fillStyle = '#1b2836'; c.fillRect(x - 6, -22, 12, 44);
  }
  return asTexture(canvas);
}
