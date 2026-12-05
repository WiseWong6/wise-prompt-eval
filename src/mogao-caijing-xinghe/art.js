// Coordinate plan in metres. East = +z, y = up. Cut opening at (0,0,0).
// Passage ends at -5. Chamber spans x ±4 and z -5…-13, recessed niche continues to -14.6.
// Roof joins y 4.2 to 7, half-width 1.75. Inner coffer ±1.05 recesses to y 7.35.
const C={red:'#a75542',rust:'#874635',soil:'#a87b56',jade:'#608c79',green:'#799584',blue:'#456d7a',milk:'#d7bc90',sand:'#be9c70',ink:'#563c32',gold:'#d6ad6b',skin:'#dbac80'};
let artSeed=38713;const rand=()=>((artSeed=Math.imul(artSeed,1664525)+1013904223>>>0)/4294967296);
const canvas=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h});
function ellipse(c,x,y,rx,ry,fill,stroke,angle=0){c.beginPath();c.ellipse(x,y,rx,ry,angle,0,Math.PI*2);if(fill){c.fillStyle=fill;c.fill()}if(stroke){c.strokeStyle=stroke;c.stroke()}}
function ink(c,path,fill,stroke=C.ink,w=1.3){const p=new Path2D(path);if(fill){c.fillStyle=fill;c.fill(p)}if(stroke){c.strokeStyle=stroke;c.lineWidth=w;c.stroke(p)}}
function pose(c,x,y,scale,fn){c.save();c.translate(x,y);c.scale(scale,scale);fn();c.restore()}
const palettes=[[C.jade,C.milk,C.red,C.blue],[C.red,C.gold,C.blue,C.milk],[C.blue,C.sand,C.jade,C.rust],[C.gold,C.jade,C.rust,C.milk]];
function buddha(c,x,y,s,variant=0){pose(c,x,y,s,()=>{const [halo,ring,robe,line]=palettes[variant%4];ellipse(c,0,-5,16,22,halo,C.ink);ellipse(c,0,-15,9,10,ring,C.ink);ellipse(c,0,-17,5,6,C.ink);ellipse(c,0,-15,4.3,5.7,C.skin);ellipse(c,0,-23,2.5,2.5,C.ink);ink(c,'M-4 -10 Q-11 -9 -12 4 Q-24 14 -11 16 Q0 20 13 15 Q23 11 11 5 Q9 -7 4 -10 Q0 -7 -4 -10Z',robe);ink(c,'M-5 -6 Q-1 1 8 4 M-10 9 Q-4 12 3 10 M-9 13 Q3 16 10 12',null,line,1);ellipse(c,0,4,4.7,1.6,C.skin);for(let i=-2;i<=2;i++)ellipse(c,i*5,17,4,2.1,i%2?C.jade:C.red,C.ink,-i*.2)})}
function lotus(c,x,y,r){c.save();c.translate(x,y);for(let a=0;a<3;a++){const n=[16,12,8][a];for(let j=0;j<n;j++){c.save();c.rotate(j*Math.PI*2/n+a*.16);c.scale(r*(1-a*.23)/100,r*(1-a*.23)/100);ink(c,'M0 0 C-14 -15 -19 -58 0 -96 C16 -71 21 -28 0 0Z',[C.jade,C.red,C.milk][a],C.ink,1.7);ink(c,'M0 -8 Q-5 -42 0 -82',null,a===0?C.milk:C.gold,1.7);c.restore()}}ellipse(c,0,0,r*.13,r*.13,C.gold,C.ink);c.restore()}
function scroll(c,x,y,w,h){c.fillStyle=C.red;c.fillRect(x,y,w,h);let n=Math.round(w/h*.71);for(let i=0;i<n;i++){c.save();c.translate(x+(i+.5)*w/n,y+h/2);c.scale(h/40,h/40);ink(c,'M-31 5 C-14 -15 2 -15 12 -3 Q22 7 30 -9 M-12 -3 Q-9 -17 8 -13 Q4 -3 -12 -3 M5 -5 Q10 11 23 9 Q18 -2 5 -5',C.jade,C.milk,1.45);c.restore()}}
function band(c,y,w,h,t){c.fillStyle=t===0?C.blue:C.rust;c.fillRect(0,y,w,h);for(let x=h*.5;x<w;x+=h){if(t===0)ellipse(c,x,y+h*.5,h*.22,h*.22,C.milk);else{ink(c,`M${x-h*.45} ${y+h*.5} l${h*.45} ${-h*.42} l${h*.45} ${h*.42} l${-h*.45} ${h*.42}Z`,C.gold,C.ink,.8)}}}
function canopy(c,w,y,h){const step=w/20;for(let j=0;j<20;j++){let x=j*step;ink(c,`M${x} ${y}l${step} 0l${-step/2} ${h}Z`,j%2?C.red:C.jade,C.gold,2);c.beginPath();c.moveTo(x,y+5);c.quadraticCurveTo(x+step*.5,y+h*1.5,x+step,y+5);c.strokeStyle=C.gold;c.stroke();ellipse(c,x+step/2,y+h+3,2.8,4.6,C.gold)}}
function donor(c,x,y,s){pose(c,x,y,s,()=>{ellipse(c,0,-18,4,6,C.skin,C.ink);ellipse(c,-2,-24,4,3,C.ink);ink(c,'M-3 -12 Q-11 -11 -8 3 L-13 21 Q-1 25 8 20 L5 -2 Q10 -4 10 -12 L6 -15 L4 -9Z',C.jade);ink(c,'M-5 -5 Q1 0 7 -9 M-6 6 L-9 18',null,C.milk,1.2)})}
function aged(c,w,h,strength=1){c.save();for(let j=0;j<w*h/58;j++){const x=rand()*w,y=rand()*h,v=rand();c.fillStyle=v>.55?'rgba(245,220,171,.15)':'rgba(64,42,35,.12)';c.fillRect(x,y,.45+rand()*2.7,rand()*2+.6)}
for(let i=0;i<65*strength;i++){const x=rand()*w,y=rand()*h,r=rand()*w*.06+3,g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'rgba(77,49,34,.11)');g.addColorStop(1,'rgba(87,56,38,0)');c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r)}
for(let i=0;i<30*strength;i++){let x=rand()*w,y=rand()*h;c.beginPath();c.moveTo(x,y);for(let j=0;j<7;j++){x+=(rand()-.42)*9;y+=rand()*8;c.lineTo(x,y)}c.strokeStyle='rgba(66,42,29,.34)';c.lineWidth=.75;c.stroke()}
for(let i=0;i<w*h/340;i++){let x=rand()*w,y=rand()*h;ink(c,`M${x} ${y}l3 -2l3 1l-2 2Z`,'rgba(226,200,156,.37)',null)}c.restore()}
function mural(type){const w=1024,h=type==='slope'?500:560,cv=canvas(w,h),c=cv.getContext('2d');c.fillStyle=C.soil;c.fillRect(0,0,w,h);scroll(c,0,0,w,45);band(c,45,w,11,0);const start=83,rows=type==='slope'?8:7,cols=22;for(let j=0;j<rows;j++)for(let i=-1;i<cols;i++)buddha(c,(i+.5+(j%2)*.5)*w/cols,start+j*49,1.16,(i+j+8)%4);
if(type==='slope'){canopy(c,w,48,33);band(c,h-23,w,14,1)}else{
const yy=430;c.fillStyle=C.blue;c.fillRect(0,yy,w,h-yy);for(let i=0;i<14;i++){let x=i*w/14;ink(c,`M${x+1} 541V478q17 -5 34 -27q13 21 36 27v63Z`,C.red,C.gold,3);donor(c,x+34,502,.83)}band(c,yy-8,w,12,0);scroll(c,0,543,w,17);
if(type==='side'){ellipse(c,w/2,230,144,161,C.rust,C.gold);ellipse(c,w/2,218,115,145,C.jade,C.milk);buddha(c,w/2,226,4.7);for(const side of [-1,1])for(let j=0;j<3;j++)donor(c,w/2+side*(66+j*22),324-j*5,1.37);canopy(c,250,0,18)}
if(type==='east')for(let i=0;i<7;i++)buddha(c,357+i*51,119,1.4,i%4)}
aged(c,w,h);return cv}
function apsara(i){const cv=canvas(360,240),c=cv.getContext('2d');c.translate(4,2);const robe=[C.red,C.jade,C.blue,C.gold][i],edge='#614332';c.lineCap='round';
ink(c,'M145 132 C101 163 55 101 14 150 C49 124 88 188 154 153 Q172 145 184 129Z',C.jade,edge,2.2);
ink(c,'M190 115 C153 118 137 145 99 150 Q67 158 38 126 Q60 183 111 181 Q147 184 156 199 Q152 175 177 164 Q200 155 214 127Z',robe,edge,2.5);
ink(c,'M156 148 Q103 185 67 154 M168 149 Q137 164 128 176 M168 135 Q117 169 97 165',null,C.gold,2);
ink(c,'M188 115 Q199 102 208 92 Q211 86 221 88 L232 98 Q249 99 248 105 Q237 122 221 129 Q206 140 190 133Z',C.skin,edge,2);
ink(c,'M213 102 Q227 91 231 78 L241 77 Q237 96 229 104 Q220 121 204 121Z',C.skin,edge,2);
ink(c,'M192 114 Q201 112 208 118 L218 133 Q203 147 186 143 L176 134Z',C.blue,edge,2);
ink(c,'M228 81 Q228 68 238 57 Q250 47 260 59 Q273 72 263 81 L266 84 L260 86 Q258 97 247 96 L238 88Z',C.skin,edge,2);
ink(c,'M231 77 Q224 68 228 59 Q225 46 239 44 Q250 42 257 48 Q268 50 269 63 Q259 61 251 57 Q247 67 235 70Z',C.ink,edge,2);ellipse(c,237,42,9,13,C.ink,edge,-.3);ellipse(c,232,34,7,8,C.ink);ink(c,'M229 53 Q240 48 249 50',null,C.gold,3);ink(c,'M252 74q4 2 8 -1 M251 87q4 2 7 -1',null,edge,1.6);ellipse(c,238,77,2,5,C.gold);
ink(c,'M220 101 Q242 110 257 101 L282 84 Q288 80 293 86 Q292 91 285 93 Q267 116 248 120 Q227 124 216 113Z',C.skin,edge,2);
ink(c,'M219 111 C191 107 180 83 153 88 C128 94 109 122 74 112 C56 108 42 87 28 93 C54 76 61 118 99 99 C124 86 144 63 169 72 Q197 76 210 98Z',C.milk,edge,2);ink(c,'M212 111 C194 138 165 150 152 141 C174 143 191 116 204 105Z',C.red,edge,2);
if(i===0){ellipse(c,291,83,22,4,C.gold,edge);for(let n=0;n<5;n++)ellipse(c,277+n*6,79-Math.sin(n)*2,4,4,C.red)}
if(i===1){ink(c,'M286 87 Q302 69 295 56',null,C.jade,2.5);for(let k=-2;k<=2;k++)ellipse(c,295+k*2.6,54,3.6,8,C.red,edge,k*.27)}
if(i===2){ink(c,'M253 86L302 79',null,edge,5);ink(c,'M253 85L302 78',null,C.gold,2)}
if(i===3)for(let k=0;k<8;k++)ellipse(c,288+k*5,82-k*.7+Math.sin(k*2)*5,3,1.8,C.red,edge,k);
return cv}
function cloud(c,x,y,scale,rotation){c.save();c.translate(x,y);c.rotate(rotation);c.scale(scale,scale);ink(c,'M-44 4 Q-27 7 -29 -5 Q-31 -16 -18 -16 Q-11 -30 4 -21 Q14 -27 25 -18 Q39 -14 30 -4 Q27 3 18 0 Q8 -6 14 -12 Q4 -12 0 -2 Q-7 10 -24 11 L-44 4Z',C.jade,C.gold,1.9);c.restore()}
function coffer(){const w=1024,cv=canvas(w,w),c=cv.getContext('2d');c.fillStyle=C.rust;c.fillRect(0,0,w,w);for(let i=0;i<4;i++){c.save();c.translate(512,512);c.rotate(i*Math.PI/2);c.translate(-512,-512);scroll(c,0,0,w,54);band(c,56,w,20,0);band(c,77,w,34,1);canopy(c,w,111,37);c.restore()}c.fillStyle=C.blue;c.fillRect(160,160,704,704);c.strokeStyle=C.gold;c.lineWidth=12;c.strokeRect(160,160,704,704);c.save();c.translate(512,512);c.rotate(Math.PI/4);c.fillStyle=C.jade;c.fillRect(-241,-241,482,482);c.strokeStyle=C.milk;c.lineWidth=5;c.strokeRect(-241,-241,482,482);c.restore();lotus(c,512,512,264);for(let j=0;j<4;j++){let a=j*Math.PI/2;cloud(c,512+Math.cos(a)*289,512+Math.sin(a)*289,1.05,a+Math.PI/2)}for(const x of [210,814])for(const y of [210,814])lotus(c,x,y,38);aged(c,w,w);return cv}

