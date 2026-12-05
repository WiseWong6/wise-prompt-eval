const board=document.querySelector('canvas'),c=board.getContext('2d',{alpha:false,willReadFrequently:true});c.lineCap='round';c.lineJoin='round';
let seed=0x547ab331;const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296),choice=a=>a[Math.floor(rnd()*a.length)],tau=Math.PI*2;
const dark='#524437',sepia='#715c46',cream='#e4d4b2',chalk='#f4e5c8',cinnabar='#9c513d',malachite='#65806a',azure='#52757d';
function P(path,fill,stroke=dark,w=1){const p=typeof path==='string'?new Path2D(path):path;if(fill){c.fillStyle=fill;c.fill(p)}if(stroke){c.strokeStyle=stroke;c.lineWidth=w;c.stroke(p)}return p}
const L=(d,col=dark,w=.85)=>P(d,null,col,w);
function E(x,y,rx,ry,fill,stroke=null,w=.8,angle=0){const p=new Path2D();p.ellipse(x,y,rx,ry,angle,0,tau);return P(p,fill,stroke,w)}
function grad(x,y,X,Y,stops){const g=c.createLinearGradient(x,y,X,Y);stops.forEach((q,i)=>g.addColorStop(i/(stops.length-1),q));return g}
function wash(x,y,r,col){const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,col);g.addColorStop(1,'rgba(148,113,70,0)');c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2)}
// Short, tapered individual marks are clipped to the silhouette of each anatomical part.
function fur(d,b,pal,dir=.45,density=1,kind='hair'){
const p=new Path2D(d),[x,y,w,h]=b,paint=grad(x,y,x+w*.28,y+h,pal);P(p,paint,null);
c.save();c.clip(p);wash(x+w*.60,y+h*.83,w*.64,'rgba(91,66,48,.15)');wash(x+w*.32,y+h*.20,w*.45,'rgba(252,235,200,.22)');
let count=Math.ceil(w*h*.21*density);for(let i=0;i<count;i++){const X=x+rnd()*w,Y=y+rnd()*h,u=(X-x)/w,v=(Y-y)/h,theta=(typeof dir==='function'?dir(u,v):dir+.68*(v-.5)-.54*Math.cos(u*3))+(rnd()-.5)*.32,len=(1.6+rnd()*4.1)*(kind==='short'?.60:1),ox=Math.cos(theta)*len,oy=Math.sin(theta)*len;
 c.strokeStyle=i%4===0?'rgba(250,235,199,.48)':i%4===1?'rgba(73,59,45,.40)':'rgba(110,77,51,.24)';c.lineWidth=.22+rnd()*.27;c.beginPath();c.moveTo(X,Y);if(kind==='curl')c.bezierCurveTo(X+ox-oy*.6,Y+oy+ox*.6,X+ox+oy,Y+oy-ox*.6,X+ox*.42,Y+oy*.52);else c.quadraticCurveTo(X+ox*.64-oy*.12,Y+oy*.42+ox*.12,X+ox,Y+oy);c.stroke()}
c.restore();P(p,null,dark,.96);return p}
function eye(x,y,r=2.15){E(x,y,r*1.42,r*.91,'#b19768',dark,.72,-.10);E(x+.14,y,r*.68,r*.82,'#392f26');E(x-r*.23,y-r*.31,r*.21,r*.18,'#fcf1db')}
function toe(x,y,s=1){for(let i=0;i<3;i++)L(`M${x+i*2.4*s} ${y}q${1.8*s} ${-2.8*s} ${-.2*s} ${-4*s}`,sepia,.57*s)}
function cloven(x,y,w=10){P(`M${x} ${y}q2 -2 ${w*.63} -1l${w*.24} 4q-2 2 ${-w*.93} 1Z`,'#5e5548',dark,.64);L(`M${x+w*.52} ${y+.5}l-1 4`,'#baa889',.54)}
function horn(d,x,y,w,h){P(d,grad(x,y,x+w*.3,y+h,['#5c5544','#c5ad7e','#e2c79b']),dark,.94);const p=new Path2D(d);c.save();c.clip(p);for(let i=0;i<25;i++)L(`M${x+i*w/22} ${y}q-4 ${h*.5} 4 ${h}`,'#7e6b4f77',.65);c.restore()}
function tufts(x,y,n,len,col,angle){for(let i=0;i<n;i++){let a=angle+(rnd()-.5)*.65,xx=x+(rnd()-.5)*7,yy=y+(rnd()-.5)*4,l=len*(.4+rnd()*.65);L(`M${xx} ${yy}q${Math.cos(a)*l*.65} ${Math.sin(a)*l*.2} ${Math.cos(a)*l} ${Math.sin(a)*l}`,col,.52)}}
function cubic(a,b,d,e,t){const u=1-t;return [u*u*u*a[0]+3*u*u*t*b[0]+3*u*t*t*d[0]+t*t*t*e[0],u*u*u*a[1]+3*u*u*t*b[1]+3*u*t*t*d[1]+t*t*t*e[1]]}
function spine(knots,steps=24){let pts=[];for(let i=0;i<knots.length-1;i+=3)for(let j=0;j<steps;j++)pts.push(cubic(knots[i],knots[i+1],knots[i+2],knots[i+3],j/steps));pts.push(knots.at(-1));return pts}
function scaledBody(pts,radius,palette,dragon=false){const edges=pts.map((p,i)=>{const v=pts[Math.min(pts.length-1,i+1)],u=pts[Math.max(0,i-1)],a=Math.atan2(v[1]-u[1],v[0]-u[0]),r=radius(i/(pts.length-1));return {x:p[0],y:p[1],nx:-Math.sin(a),ny:Math.cos(a),a,r}});for(let i=0;i<edges.length-1;i++){const e=edges[i],f=edges[i+1];const d=new Path2D();d.moveTo(e.x+e.nx*e.r,e.y+e.ny*e.r);d.lineTo(f.x+f.nx*f.r,f.y+f.ny*f.r);d.lineTo(f.x-f.nx*f.r,f.y-f.ny*f.r);d.lineTo(e.x-e.nx*e.r,e.y-e.ny*e.r);d.closePath();P(d,grad(e.x-e.nx*e.r,e.y-e.ny*e.r,e.x+e.nx*e.r,e.y+e.ny*e.r,palette),null);for(const s of [-1,1])L(`M${e.x+s*e.nx*e.r} ${e.y+s*e.ny*e.r}L${f.x+s*f.nx*f.r} ${f.y+s*f.ny*f.r}`,sepia,.68);
 if(i%2===0){c.save();c.translate(e.x,e.y);c.rotate(e.a);for(let j=-3;j<=3;j++){const o=j*e.r*.236,off=j%2?1.5:0;c.beginPath();c.moveTo(off-1.7,o-e.r*.12);c.quadraticCurveTo(off+2.5,o,off-1.7,o+e.r*.12);c.strokeStyle=dragon?'#3c5b59aa':'#585a40a9';c.lineWidth=.56;c.stroke()}c.restore()}
 if(dragon&&i%5===0&&e.r>4){c.save();c.translate(e.x-e.nx*e.r,e.y-e.ny*e.r);c.rotate(e.a);P('M-3 0Q-4 -3 -5 -7Q1 -5 3 0Z','#bc9765',sepia,.56);c.restore()}}}
function seal(x,y,sz,word='藏'){c.save();c.translate(x,y);c.rotate(-.025);c.strokeStyle='#a94e39';c.fillStyle='#994b38';c.lineWidth=sz*.052;c.strokeRect(-sz*.46,-sz*.46,sz*.92,sz*.92);c.strokeRect(-sz*.38,-sz*.38,sz*.76,sz*.76);c.font='bold '+sz*.65+'px "Songti SC",serif';c.textAlign='center';c.textBaseline='middle';c.fillText(word,0,0);c.restore()}
function vertical(text,x,y,size,step,color=dark){c.save();c.fillStyle=color;c.textAlign='center';c.textBaseline='middle';c.font=size+'px "Kaiti SC","STKaiti","Songti SC",serif';[...text].forEach((ch,i)=>c.fillText(ch,x,y+i*step));c.restore()}

