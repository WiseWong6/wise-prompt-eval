import * as THREE from 'three';

function canvasTexture(w, h, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

const cream = '#fff1cf', green = '#175a53', mint = '#91cbb5', red = '#d86248';
const jpFont = '"Hiragino Kaku Gothic ProN","Yu Gothic",sans-serif';
function block(ctx, color, x, y, w, h) {
  ctx.fillStyle = color;
  ctx.fillRect(x,y,w,h);
}
function words(ctx, value, x, y, size, color, weight = 700, align = 'left', family = jpFont) {
  ctx.font = `${weight} ${size}px ${family}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(value, x, y);
}
function disc(ctx,x,y,r,color) {
  ctx.beginPath();
  ctx.arc(x,y,r,0,Math.PI*2);
  ctx.fillStyle=color;
  ctx.fill();
}
function star(ctx,x,y,r,c) {
  ctx.beginPath();
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4, l=i%2?r*.27:r;
    const px=x+Math.cos(a)*l,py=y+Math.sin(a)*l;
    if(i===0)ctx.moveTo(px,py); else ctx.lineTo(px,py);
  }
  ctx.closePath(); ctx.fillStyle=c; ctx.fill();
}
export function logo(ctx,x,y,r,field=green,moon=cream) {
  disc(ctx,x,y,r,field);
  disc(ctx,x-r*.06,y+r*.09,r*.63,moon);
  disc(ctx,x+r*.20,y-r*.13,r*.57,field);
  star(ctx,x+r*.28,y-r*.2,r*.26,'#ffd491');
}
function drawBrand(which) {
  const isSide=which==='side';
  return canvasTexture(isSide?1536:2048,256,(ctx,w,h)=>{
    block(ctx,cream,0,0,w,h);
    block(ctx,mint,0,0,w,14);
    block(ctx,green,0,14,w,5);
    block(ctx,red,0,h-32,w,12);
    block(ctx,cream,0,h-20,w,5);
    block(ctx,green,0,h-15,w,15);
    logo(ctx,isSide?117:184,120,77);
    words(ctx,'月見マート',isSide?235:330,120,isSide?139:150,green,900);
    const romanX=isSide?980:1355;
    block(ctx,'#c2bd9d',romanX-48,65,3,107);
    words(ctx,'T S U K I M I',romanX,93,isSide?39:49,green,800,'left','Arial,sans-serif');
    words(ctx,'M A R T',romanX,149,isSide?37:43,green,700,'left','Arial,sans-serif');
    const xx=w-130;
    disc(ctx,xx,118,70,red);
    words(ctx,'24',xx,101,71,cream,900,'center','Arial,sans-serif');
    words(ctx,'HOURS',xx,152,20,cream,800,'center','Arial,sans-serif');
  });
}
function drawRound() {
  return canvasTexture(512,512,ctx=>{
    disc(ctx,256,256,255,cream);
    disc(ctx,256,256,235,mint);
    logo(ctx,256,226,183);
    words(ctx,'T S U K I M I',256,447,30,green,900,'center','Arial,sans-serif');
  });
}
const packColors=['#cc5340','#deb85a','#78a790','#e6c190','#6296a1','#a47193','#b86b48','#84a156',
 '#58796f','#d2735c','#7f80ae','#d09b48','#547e92','#a78b67','#dbb9ba','#af784b'];
const packNames=['のり塩','ポテト','抹茶','バター','ラムネ','ぶどう','カレー','緑 茶',
 '珈 琲','いちご','ソーダ','ゆ ず','天然水','麦 茶','桃','紅 茶'];
function drawPackages() {
  return canvasTexture(1024,512,(ctx)=>{
    for(let i=0;i<16;i++){
      const x=(i%8)*128,y=Math.floor(i/8)*256;
      ctx.save();ctx.translate(x,y);
      block(ctx,packColors[i],0,0,128,256);
      block(ctx,'#fff0cc',0,7,128,5);
      block(ctx,'#503f42',0,14,128,2);
      block(ctx,'rgba(255,255,255,.12)',3,0,10,256);
      words(ctx,'月見印',64,37,19,cream,750,'center');
      ctx.save();ctx.translate(64,154);ctx.rotate(-.2);
      if(i%3===0){
        for(let k=0;k<4;k++) {
          ctx.beginPath();ctx.ellipse(-15+k*11,-9+(k%2)*15,17,28,-.45,0,Math.PI*2);
          ctx.fillStyle=k%2?'#e7b865':'#ffdda1';ctx.fill();ctx.strokeStyle='#a97248';ctx.lineWidth=2;ctx.stroke();
        }
      }else if(i%3===1){
        disc(ctx,-8,0,27,'#f7d291');disc(ctx,13,10,23,'#ffde9f');
        ctx.beginPath();ctx.ellipse(4,-22,6,15,.6,0,Math.PI*2);ctx.fillStyle='#547150';ctx.fill();
      }else{
        for(let k=0;k<3;k++){
          ctx.beginPath();ctx.ellipse(k*8-20,-10+k*8,9,24,.8,0,Math.PI*2);ctx.fillStyle=k%2?'#f5dfa0':'#c9d49e';ctx.fill();
        }
      }
      ctx.restore();
      block(ctx,i%2?'#f6e4bf':'#f9ebd3',0,57,128,45);
      words(ctx,packNames[i],64,82,29,'#584b47',900,'center');
      words(ctx,i<8?'TSUKIMI SELECT':'FRESH DRINK',64,205,12,cream,850,'center','Arial,sans-serif');
      for(let j=0;j<4;j++)block(ctx,cream,32+j*16,223,10,3);
      block(ctx,'rgba(45,43,50,.25)',0,245,128,5);ctx.restore();
    }
  });
}
function poster(type) {
  return canvasTexture(256,352,(ctx,w,h)=>{
    const tea=type==='coffee', food=type==='rice';
    const base=tea?'#dc9d61':food?'#e5bf73':'#bd8f9a', ink=tea?'#543d36':food?'#39534e':'#38495a';
    block(ctx,'#fff1cf',0,0,w,h);block(ctx,base,9,9,w-18,232);
    block(ctx,ink,22,25,89,18);
    words(ctx,'月見商店',67,34,12,cream,700,'center');
    if(tea){
      disc(ctx,132,142,64,'#f9dfaa');
      ctx.fillStyle='#f7e8c4';ctx.beginPath();ctx.moveTo(80,111);ctx.lineTo(178,111);ctx.lineTo(163,204);ctx.lineTo(92,204);ctx.fill();
      block(ctx,ink,77,108,103,12);block(ctx,'#925b40',86,145,83,29);
      words(ctx,'M',127,160,23,cream,900,'center','Georgia,serif');
    }else if(food){
      for(const [px,py,r] of [[96,149,.86],[163,164,.66]]){
        ctx.save();ctx.translate(px,py);ctx.scale(r,r);
        ctx.fillStyle='#fff4d4';ctx.strokeStyle=ink;ctx.lineWidth=3;ctx.lineJoin='round';
        ctx.beginPath();ctx.moveTo(0,-65);ctx.quadraticCurveTo(16,-64,57,14);ctx.quadraticCurveTo(63,29,49,30);
        ctx.lineTo(-49,30);ctx.quadraticCurveTo(-64,28,-56,13);ctx.quadraticCurveTo(-13,-66,0,-65);ctx.fill();ctx.stroke();
        block(ctx,'#384b43',-17,-13,35,44);ctx.restore();
      }
    }else{
      disc(ctx,166,81,46,'#ffedbf');
      for(let i=0;i<3;i++){
        ctx.fillStyle=['#9b8995','#736c82','#535a70'][i];ctx.beginPath();ctx.moveTo(9,177+i*10);
        for(let j=0;j<8;j++)ctx.lineTo(9+j*34,166+16*Math.sin(j*1.3+i)+i*18);
        ctx.lineTo(247,241);ctx.lineTo(9,241);ctx.closePath();ctx.fill();
      }
    }
    words(ctx,tea?'月見珈琲':food?'手むすび':'街のたより',20,267,37,ink,900);
    words(ctx,tea?'自家焙煎  ¥150':food?'毎朝 店内仕込み':'十一月号　入荷',20,306,20,ink,700);
    block(ctx,base,19,330,218,3);
  });
}
function applianceGrill() {
  return canvasTexture(512,256,(ctx,w,h)=>{
    block(ctx,'#78858a',0,0,w,h);block(ctx,'#485963',10,12,w-20,h-24);
    for(let y=20;y<244;y+=9){
      block(ctx,'#8c999a',15,y,w-30,3);
      block(ctx,'#576770',15,y+3,w-30,2);
    }
    for(let x=32;x<512;x+=101)block(ctx,'#727e82',x,12,5,h-24);
  });
}
function fanTexture(){
  return canvasTexture(256,256,(ctx)=>{
    disc(ctx,128,128,125,'#384953');disc(ctx,128,128,116,'#414f56');
    for(let i=0;i<5;i++){
      ctx.save();ctx.translate(128,128);ctx.rotate(i*Math.PI*2/5);
      ctx.fillStyle='#718185';ctx.beginPath();ctx.moveTo(0,0);ctx.bezierCurveTo(-39,-22,-29,-80,5,-101);ctx.quadraticCurveTo(68,-58,12,-7);ctx.closePath();ctx.fill();ctx.restore();
    }
    for(let r=24;r<117;r+=11){
      ctx.strokeStyle='#a6a99f';ctx.lineWidth=2;ctx.beginPath();ctx.arc(128,128,r,0,Math.PI*2);ctx.stroke();
    }
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4;ctx.beginPath();ctx.moveTo(128,128);ctx.lineTo(128+115*Math.cos(a),128+115*Math.sin(a));
      ctx.strokeStyle='#4a5b62';ctx.lineWidth=4;ctx.stroke();
    }
    disc(ctx,128,128,19,'#687880');disc(ctx,128,128,7,'#b4b6a5');
  });
}
function odenCloth(){
  return canvasTexture(576,196,(ctx)=>{
    for(let i=0;i<3;i++){
      const x=i*192;
      const linen=ctx.createLinearGradient(x,0,x+192,0);
      linen.addColorStop(0,'#8a4435');linen.addColorStop(.18,'#b45139');
      linen.addColorStop(.65,'#cc6744');linen.addColorStop(.93,'#ad503b');linen.addColorStop(1,'#904837');
      block(ctx,linen,x,0,192,196);
      for(let j=0;j<8;j++)block(ctx,'rgba(252,210,149,0.065)',x+12+j*24,12,1,176);
      words(ctx,'おでん'[i],x+96,100,115,'#ffdfa1',850,'center');
      block(ctx,'#daa06a',x+8,17,176,2);block(ctx,'#ffc98e',x+11,181,170,2);
    }
  });
}
function smallLabel(a,b,color){
  return canvasTexture(512,120,(ctx,w,h)=>{
    block(ctx,color,0,0,w,h);
    words(ctx,a,27,61,54,cream,850);words(ctx,b,w-19,65,24,cream,750,'right','Arial,sans-serif');
  });
}
export function shopArtwork(){
  return {
    oden:odenCloth(),front:drawBrand('front'),side:drawBrand('side'),round:drawRound(),packs:drawPackages(),
    coffee:poster('coffee'),rice:poster('rice'),paper:poster('paper'),fan:fanTexture(),grill:applianceGrill(),
    chilled:smallLabel('冷たい飲物','DRINKS',green),
    bento:smallLabel('お弁当','BENTO','#b66447'),
    cash:smallLabel('お会計','CASHIER',green),
    staff:smallLabel('関係者','STAFF','#636b67'),
    bags:smallLabel('お菓子','SNACKS','#b4764b'),
    magazine:smallLabel('雑 誌','BOOKS','#716875')
  };
}
