import * as THREE from 'three';
import { logo } from './shop-art.js';

const jpFont = '"Hiragino Kaku Gothic ProN","Yu Gothic",Meiryo,sans-serif';

export function streetTexture(width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  draw(ctx, width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function word(ctx, text, x, y, size, color, align = 'left', weight = 700) {
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.font = `${weight} ${size}px ${jpFont}`;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function dot(ctx, x, y, r, color) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
}

function rect(ctx, x, y, w, h, r, fill) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
}

export function drinkWindow() {
  // The individual cans are printed behind the machine's acrylic display.
  // The selection keys and embossed trim in front of this are separate geometry.
  return streetTexture(512, 540, (c, w, h) => {
    c.fillStyle = '#fff4d6';
    c.fillRect(0, 0, w, h);
    const palette = [
      ['#e67f55','#ffdd9e','蜜柑'], ['#537898','#efe8c1','珈琲'],
      ['#8aa774','#f4ecd8','緑茶'], ['#cba47b','#782f30','MILK'],
      ['#72b3b8','#fff6d8','ラムネ'], ['#d78796','#ffe8bc','桃'],
      ['#d8b855','#fffee7','檸檬'], ['#9983af','#e3d7ef','葡萄'],
    ];
    for (let row = 0; row < 3; row++) {
      const top = 13 + row * 174;
      const lum = c.createLinearGradient(0, top, 0, top + 160);
      lum.addColorStop(0, '#b6b6a7'); lum.addColorStop(.22, '#fffbe3');
      lum.addColorStop(.95, '#fff1c7'); lum.addColorStop(1, '#cad7c4');
      c.fillStyle = lum; c.fillRect(7, top, w-14, 151);
      for (let col = 0; col < 7; col++) {
        const [body,ink,name] = palette[(col + row * 3 + (col>4 ? 1 : 0))%palette.length];
        const x = 18 + col * 69;
        const bottle = (row * 3 + col) % 4 !== 0;
        const low = top+136, height = bottle ? 105 : 78;
        rect(c, x+3,low-7,54,9,5,'#c2ae8b');
        if (bottle) {
          rect(c,x+17,low-height-11,21,18,4,body);
          rect(c,x+16,low-height-12,23,8,2,'#e2dec3');
          rect(c,x+8,low-height,39,height,11,body);
        } else {
          rect(c,x+7,low-height,46,height,6,body);
          rect(c,x+7,low-height,46,5,2,'#d9d5cb');
          rect(c,x+7,low-7,46,4,2,'#d9d5cb');
        }
        rect(c,x+10,low-64,bottle?35:40,40,4,ink);
        word(c,name,x+28,low-44,name.length>2?13:16,body,'center',900);
        rect(c,x+11,low-height+10,3,bottle?32:14,2,'#fff0cb');
        rect(c,x+4,low+3,48,13,2,row===2?'#edc5a6':'#b8dce2');
        word(c,'¥'+(110+10*((col+row)%5)),x+28,low+10,10,'#4f6264','center');
      }
      c.fillStyle = '#a5b3ad'; c.fillRect(4,top+153,w-8,8);
      c.fillStyle = '#ece8cc'; c.fillRect(5,top+154,w-10,3);
    }
  });
}

export function sodaSide() {
  return streetTexture(224, 448, (c, w, h) => {
    c.fillStyle='#bc5344'; c.fillRect(0,0,w,h);
    c.fillStyle='#eab789'; c.fillRect(14,15,4,h-30); c.fillRect(w-18,15,4,h-30);
    word(c,'月見',w/2,90,67,'#fff2ce','center',900);
    word(c,'サイダー',w/2,146,33,'#fff2ce','center');
    dot(c,114,281,59,'#f2bf87');
    c.save(); c.translate(109,279); c.rotate(.18);
    rect(c,-12,-61,24,30,5,'#1b605d'); rect(c,-16,-67,32,9,3,'#f4dfa7');
    rect(c,-27,-37,54,103,13,'#478e77'); rect(c,-24,-11,48,38,3,'#f3e8b4');
    word(c,'SODA',0,6,14,'#487b71','center'); c.restore();
    word(c,'TSUKIMI SODA',w/2,390,20,'#fce7be','center',800);
  });
}

export function teaPoster() {
  return streetTexture(304, 440, (c,w,h) => {
    c.fillStyle = '#f4e3af'; c.fillRect(0,0,w,h);
    c.fillStyle='#416254'; c.fillRect(8,8,w-16,6);
    word(c,'季 節 限 定',w/2,44,21,'#886548','center');
    word(c,'抹茶日和',w/2,100,57,'#36564a','center',900);
    dot(c,151,243,92,'#d5bd80');
    c.save(); c.translate(151,241); c.rotate(-.13);
    c.beginPath(); c.moveTo(-51,0); c.lineTo(-31,83); c.lineTo(32,83); c.lineTo(52,0);
    c.closePath(); c.fillStyle='#bc855c'; c.fill();
    for(let k=0;k<4;k++) {
      dot(c,k%2?4:-2,-k*18+2,52-k*9,['#b2cd8f','#91b077','#b7d09a','#9ab97d'][k]);
    }
    c.restore();
    word(c,'宇治抹茶ソフト',w/2,362,29,'#46624a','center');
    word(c,'税込  280 円',w/2,403,24,'#9d6049','center');
  });
}

export function localMap() {
  return streetTexture(456, 304, (c,w,h) => {
    c.fillStyle='#68756a'; c.fillRect(0,0,w,h);
    c.fillStyle='#fae9bf'; c.fillRect(15,18,255,267);
    word(c,'町内のお知らせ',142,48,25,'#465e56','center');
    c.fillStyle='#bbbf9b'; c.fillRect(32,68,221,153);
    c.strokeStyle='#f5e6ba'; c.lineWidth=13;
    for(let i=0;i<4;i++) { c.beginPath(); c.moveTo(45+i*58,68); c.lineTo(35+i*58,220); c.stroke(); }
    for(let i=0;i<3;i++) { c.beginPath(); c.moveTo(33,83+i*54); c.lineTo(250,93+i*54); c.stroke(); }
    c.strokeStyle='#90b1ae'; c.lineWidth=13; c.beginPath(); c.moveTo(32,203); c.bezierCurveTo(130,178,145,133,253,113); c.stroke();
    dot(c,143,156,8,'#c26c51'); word(c,'こもれび町 二丁目',143,251,19,'#506559','center');
    c.fillStyle='#cf997e'; c.fillRect(282,24,152,150);
    dot(c,361,89,42,'#edcf8c'); dot(c,340,94,35,'#cf997e');
    word(c,'秋の月見会',357,149,22,'#ffebbf','center');
    c.fillStyle='#c9d7c2'; c.fillRect(285,186,144,91);
    word(c,'資源の日',355,214,21,'#577467','center');
    word(c,'毎週木曜日',355,248,16,'#577467','center');
    for(const [x,y] of [[26,30],[260,30],[294,33],[421,34],[297,198],[416,197]]) dot(c,x,y,3,'#718577');
  });
}

export function textLabel(text, background, ink, size=45) {
  return streetTexture(384,102,(c,w,h)=>{
    c.fillStyle=background; c.fillRect(0,0,w,h);
    c.strokeStyle=ink; c.lineWidth=3; c.strokeRect(6,6,w-12,h-12);
    word(c,text,w/2,h/2,size,ink,'center');
  });
}

export function pylonFace() {
  return streetTexture(384,432,(c,w,h)=>{
    c.beginPath(); c.roundRect(2,2,w-4,h-4,25); c.clip();
    c.fillStyle='#9cddc4'; c.fillRect(0,0,w,h);
    c.fillStyle='#c7efd0'; c.fillRect(0,0,w,10);
    logo(c,w/2,177,151,'#3e8980','#ffe0a0');
    c.fillStyle='#fff0ca'; c.fillRect(0,338,w,9);
    c.fillStyle='#d57355'; c.fillRect(0,347,w,70);
    word(c,'2 4   H O U R S',w/2,383,34,'#fff3d2','center',850);
    c.fillStyle='#619f90'; c.fillRect(0,419,w,13);
  });
}
