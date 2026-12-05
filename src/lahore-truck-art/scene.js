import * as T from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
const scene=new T.Scene(),camera=new T.PerspectiveCamera(34,1,.035,200);
const canvas=document.querySelector('canvas');
const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));
renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.13;
const pm=new T.PMREMGenerator(renderer),room=new RoomEnvironment(),env=pm.fromScene(room,.04);scene.environment=env.texture;room.dispose();pm.dispose();
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const TAU=Math.PI*2,clamp=T.MathUtils.clamp,lerp=T.MathUtils.lerp;
let seed=17311;function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
function group(parent=scene){const g=new T.Group();parent.add(g);return g}
const materialCache=new Map();
function mat(color,kind='satin'){
 if(typeof color==='object')return color;const id=color+kind;if(materialCache.has(id))return materialCache.get(id);
 const opt={color,roughness:.53,metalness:.03};
 if(kind==='candy')Object.assign(opt,{roughness:.13,clearcoat:1,clearcoatRoughness:.075,metalness:.055,emissive:color,emissiveIntensity:.09});
 if(kind==='metal')Object.assign(opt,{roughness:.28,metalness:.8});
 if(kind==='shine')Object.assign(opt,{emissive:color,emissiveIntensity:1.05,roughness:.25});
 const m=new T.MeshPhysicalMaterial(opt);materialCache.set(id,m);return m
}
const geomCache=new Map();
function geometry(k,fn){if(!geomCache.has(k))geomCache.set(k,fn());return geomCache.get(k)}
function mesh(p,geo,c,x=0,y=0,z=0,k){const m=new T.Mesh(geo,mat(c,k));m.position.set(x,y,z);p.add(m);return m}
function box(p,x,y,z,w,h,d,c,k){const o=mesh(p,geometry('box',()=>new T.BoxGeometry(1,1,1)),c,x,y,z,k);o.scale.set(w,h,d);return o}
function ball(p,x,y,z,w,h,d,c,k){const o=mesh(p,geometry('ball',()=>new T.SphereGeometry(1,24,16)),c,x,y,z,k);o.scale.set(w,h,d);return o}
function cyl(p,x,y,z,rt,rb,h,c,n=32,k){return mesh(p,geometry(['cy',rt,rb,h,n].join(),()=>new T.CylinderGeometry(rt,rb,h,n)),c,x,y,z,k)}
function tor(p,x,y,z,r,t,c,k,n=72){return mesh(p,geometry(['tor',r,t,n].join(),()=>new T.TorusGeometry(r,t,8,n)),c,x,y,z,k)}
function rod(p,a,b,r,c,k,n=10){const A=v(...a),B=v(...b),o=cyl(p,0,0,0,r,r,A.distanceTo(B),c,n,k);o.position.copy(A).lerp(B,.5);o.quaternion.setFromUnitVectors(v(0,1,0),B.sub(A).normalize());return o}
function curve(p,coords,r,c,k){return mesh(p,new T.TubeGeometry(new T.CatmullRomCurve3(coords.map(a=>v(...a))),Math.max(10,coords.length*5),r,8,false),c,0,0,0,k)}
function lights(warm='#ffdfba',cool='#a8d4ff',strength=3){scene.add(new T.HemisphereLight(0xffffff,0x90817b,1.25));for(const [col,p,s] of [[warm,[-5,9,6],strength],[cool,[6,5,-3],strength*.75]]){const l=new T.DirectionalLight(col,s);l.position.set(...p);scene.add(l)}}
function softTexture(){const n=64,data=new Uint8Array(n*n*4);for(let i=0;i<n*n;i++){const r=Math.hypot((i%n+.5)/n*2-1,(Math.floor(i/n)+.5)/n*2-1);data.set([255,255,255,Math.round(255*Math.max(0,1-r*r)**3)],i*4)}const t=new T.DataTexture(data,n,n);t.magFilter=T.LinearFilter;t.minFilter=T.LinearFilter;t.needsUpdate=true;return t}
const glowMap=softTexture();
function glow(p,x,y,z,w,h,color,opacity){const m=new T.Sprite(new T.SpriteMaterial({map:glowMap,color,opacity,transparent:true,depthWrite:false,toneMapped:false}));m.position.set(x,y,z);m.scale.set(w,h,1);p.add(m);return m}
function contact(p,x,y,z,w,d,opacity=.35,color='#1d1314'){const o=mesh(p,new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({color,map:glowMap,transparent:true,opacity,depthWrite:false}),x,y,z);o.rotation.x=-Math.PI/2;return o}
function glassMaterial(tint='#c1e9f8',alpha=.8){return new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.FrontSide,uniforms:{ink:{value:new T.Color(tint)},alpha:{value:alpha}},vertexShader:`varying vec3 wn,wp;void main(){wp=(modelMatrix*vec4(position,1.)).xyz;wn=normalize(mat3(viewMatrix)*mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}`,fragmentShader:`uniform vec3 ink;uniform float alpha;varying vec3 wn,wp;float softPanel(vec2 uv,vec2 c,vec2 s){vec2 q=(uv-c)/s;return exp(-pow(abs(q.x),4.)-pow(abs(q.y),4.));}void main(){vec3 n=normalize(wn),d=normalize((viewMatrix*vec4(cameraPosition-wp,0.)).xyz);float f=pow(1.-abs(dot(n,d)),2.65);float a=softPanel(n.xy,vec2(-.62,.51),vec2(.085,.20))*.43+softPanel(n.xy,vec2(.68,.36),vec2(.028,.18))*.52+softPanel(n.xy,vec2(-.47,.55),vec2(.019,.15))*.28;gl_FragColor=vec4(mix(ink,vec3(1.),min(1.,a+f)),alpha*(.015+f*.87+a));}`})}
let clock=0,angle=0,pitch=.24,zoom=1,autoSpin=0,drag=null;
const keys=new Set();let customDown=()=>'',customDrag=()=>false,customTap=()=>{},keyAction=()=>{},frame=()=>{};
canvas.addEventListener('pointerdown',e=>{canvas.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY,sx:e.clientX,sy:e.clientY,mode:customDown(e)}});
canvas.addEventListener('pointermove',e=>{if(!drag)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(!customDrag(dx,dy,e,drag.mode)){angle-=dx*.008;pitch=clamp(pitch+dy*.005,-.05,1.09)}drag.x=e.clientX;drag.y=e.clientY});
canvas.addEventListener('pointerup',e=>{if(drag&&Math.hypot(e.clientX-drag.sx,e.clientY-drag.sy)<7)customTap(e);drag=null});
canvas.addEventListener('pointercancel',()=>drag=null);
canvas.addEventListener('wheel',e=>{e.preventDefault();zoom=clamp(zoom*Math.exp(e.deltaY*.001),.72,1.65)},{passive:false});
addEventListener('keydown',e=>{if(e.target.matches('input,textarea,select'))return;keys.add(e.key.toLowerCase());if(!e.repeat)keyAction(e.key.toLowerCase(),e)});
addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));addEventListener('blur',()=>keys.clear());
function fit(){renderer.setSize(innerWidth,innerHeight,false);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()}
addEventListener('resize',fit);fit();
function orbit(target, dist, a = angle, b = pitch) {
  const distance = dist * zoom * Math.max(1, 1.24 / camera.aspect);
  camera.position.set(
    target.x + Math.sin(a) * Math.cos(b) * distance,
    target.y + Math.sin(b) * distance,
    target.z + Math.cos(a) * Math.cos(b) * distance
  );
  camera.lookAt(target);
}
function hit(e,objects){const ray=new T.Raycaster();ray.setFromCamera(new T.Vector2(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2),camera);return ray.intersectObjects(objects,true)[0]}
function button(id,label,fn,key=''){const b=document.createElement('button');b.id=id;b.type='button';b.innerHTML=(key?'<kbd>'+key+'</kbd>':'')+'<span>'+label+'</span>';b.addEventListener('click',()=>{fn();b.animate([{filter:'brightness(1.5)'},{filter:'brightness(1)'}],{duration:330})});document.querySelector('nav').append(b);return b}
function active(id,on){document.getElementById(id)?.setAttribute('aria-pressed',String(!!on))}
function nameButton(id,label){document.querySelector('#'+id+' span').textContent=label}
function init(){let last=performance.now();renderer.setAnimationLoop(now=>{const dt=Math.min(.055,(now-last)/1000);last=now;clock+=dt;if(!drag)angle+=dt*autoSpin;frame(dt);renderer.render(scene,camera);document.body.dataset.ready='true'});}
function tone(hz=560,len=.25){try{const ac=tone.ac||(tone.ac=new AudioContext());if(ac.state==='suspended')ac.resume();const osc=ac.createOscillator(),g=ac.createGain();osc.type='sine';osc.frequency.setValueAtTime(hz,ac.currentTime);g.gain.setValueAtTime(.09,ac.currentTime);g.gain.exponentialRampToValueAtTime(.0001,ac.currentTime+len);osc.connect(g).connect(ac.destination);osc.start();osc.stop(ac.currentTime+len)}catch{}}


const PI=Math.PI,truck=group(),body=group(truck),lamps=group(body),street=group(),rims=[],bells=[],fringe=[],gold='#e9aa42',teal='#007d7c',red='#bc3839',blue='#154d91',pink='#d44671',ivory='#f6ddae';
scene.background=new T.Color('#182944');scene.fog=new T.Fog('#23334b',9,45);lights('#ffbf83','#8cb6f3',1.85);scene.environmentIntensity=.49;renderer.toneMappingExposure=.85;
const skyGeo=new T.SphereGeometry(73,42,22),skyMat=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{up:{value:new T.Color('#0b1833')},low:{value:new T.Color('#585067')}},vertexShader:'varying float ht;void main(){ht=position.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying float ht;uniform vec3 up,low;void main(){gl_FragColor=vec4(mix(low,up,smoothstep(-2.,26.,ht)),1.);\n#include <colorspace_fragment>\n}'});mesh(scene,skyGeo,skyMat);
const stars=new Float32Array(165*3);for(let i=0;i<165;i++){const a=rand()*TAU,b=rand()*.9+.14;stars.set([38*Math.cos(a)*Math.cos(b),38*Math.sin(b),38*Math.sin(a)*Math.cos(b)],i*3)}const stgeo=new T.BufferGeometry();stgeo.setAttribute('position',new T.BufferAttribute(stars,3));scene.add(new T.Points(stgeo,new T.PointsMaterial({color:'#d0d4de',size:.031,transparent:true,opacity:.65,depthWrite:false})));
ball(scene,-12,10,-29,.59,.59,.59,'#f1dfb7','shine');glow(scene,-12,10,-29,3,3,'#eabf86',.22);
function paint(w,h,draw){const cn=document.createElement('canvas');cn.width=w;cn.height=h;const ctx=cn.getContext('2d');draw(ctx,w,h);const tex=new T.CanvasTexture(cn);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());const m=new T.MeshStandardMaterial({map:tex,roughness:.48,metalness:.05,emissiveMap:tex,emissive:'#ffffff',emissiveIntensity:.19,side:T.DoubleSide});return m}
function oval(c,x,y,rx,ry,col,rot=0){c.fillStyle=col;c.beginPath();c.ellipse(x,y,rx,ry,rot,0,TAU);c.fill()}
function flower(c,x,y,r){for(let i=0;i<8;i++){let a=i*PI/4;oval(c,x+Math.cos(a)*r*.54,y+Math.sin(a)*r*.54,r*.42,r*.23,i%2?'#ffc13b':'#ff7481',a)}oval(c,x,y,r*.26,r*.26,'#fff1b5');oval(c,x,y,r*.13,r*.13,'#37517c')}
function peacock(c,x,y,s,flip){c.save();c.translate(x,y);c.scale(flip?-s:s,s);for(let j=0;j<21;j++){let a=(-.8+j/20*2.17),l=86+Math.sin(j/20*PI)*35,xx=-Math.cos(a)*l,yy=-Math.sin(a)*l;
 c.strokeStyle='#f3b23d';c.lineWidth=2.8;c.beginPath();c.moveTo(-17,5);c.quadraticCurveTo(xx*.6,yy*.76,xx,yy);c.stroke();c.save();c.translate(xx,yy);c.rotate(a+PI/2);for(const [r,h,col] of [[10,19,'#f2ba50'],[8,16,'#2ca681'],[6,11,'#1752a1'],[3,6,'#41cdb9']])oval(c,0,0,r,h,col);c.restore()}
 oval(c,-10,3,33,18,'#ecc971',-.21);oval(c,-8,1,31,15,'#136cac',-.21);oval(c,-11,0,16,8,'#40aaa3',-.25);c.lineWidth=13;c.strokeStyle='#2878aa';c.beginPath();c.moveTo(11,1);c.bezierCurveTo(43,-2,15,-34,30,-45);c.stroke();oval(c,32,-46,10,8,'#257ab3');oval(c,34,-47,3,3,'#fff2b4');oval(c,34,-47,1.5,1.5,'#172b3b');c.fillStyle='#ffb742';c.beginPath();c.moveTo(38,-48);c.lineTo(51,-46);c.lineTo(38,-43);c.fill();for(let k=-1;k<=1;k++){c.strokeStyle='#f6d168';c.lineWidth=1.7;c.beginPath();c.moveTo(30,-50);c.lineTo(29+k*5,-63);c.stroke();oval(c,29+k*5,-64,2,3,'#55c6b1')}c.restore()}
function border(c,w,h){const band=['#ffcc57','#ab3344','#2ca094','#ffe7a0'];band.forEach((color,i)=>{c.strokeStyle=color;c.lineWidth=i===0?8:3;c.strokeRect(5+i*5,5+i*5,w-10-i*10,h-10-i*10)});for(let i=30;i<w-20;i+=19){for(const y of [17,h-17]){c.fillStyle=i%2?'#f29e43':'#f8cc68';c.beginPath();c.moveTo(i-5,y);c.lineTo(i,y-4);c.lineTo(i+5,y);c.lineTo(i,y+4);c.fill()}}}
const sideArt=paint(1152,352,(c,w,h)=>{c.fillStyle='#943845';c.fillRect(0,0,w,h);for(let i=0;i<5;i++){const x=25+i*220;c.fillStyle=i===2?'#143e78':i%2?'#247a74':'#214975';c.fillRect(x,28,211,293);c.strokeStyle='#ffc35c';c.lineWidth=4;c.strokeRect(x+3,32,204,285);c.strokeStyle='#63c6aa';c.lineWidth=2;c.strokeRect(x+9,39,192,273);if(i===2){c.save();c.translate(x+107,162);for(let j=0;j<17;j++){c.rotate(TAU/17);oval(c,0,-56,13,36,'#db635e');oval(c,0,-56,7,26,'#ffc051')}flower(c,0,0,44);c.restore()}else{peacock(c,x+(i%2?75:140),189,.91,i%2===1);flower(c,x+32,66,17);flower(c,x+181,280,19)}
 for(let j=0;j<8;j++){const px=x+19+j*25;oval(c,px,299+Math.sin(j)*3,6,3,'#f6d16c',.44)}}border(c,w,h)});
const floral=paint(512,256,(c,w,h)=>{c.fillStyle='#087674';c.fillRect(0,0,w,h);for(let j=0;j<11;j++){const x=28+j*45,y=h/2+Math.sin(j*.79)*33;c.strokeStyle='#f2c061';c.lineWidth=4;c.beginPath();c.moveTo(x-26,y+15);c.quadraticCurveTo(x,y-23,x+25,y+2);c.stroke();flower(c,x,y,j%2?18:25);oval(c,x+23,y-13,13,5,'#a6c951',-.62)}border(c,w,h)});
const signArt=paint(640,180,(c,w,h)=>{c.fillStyle='#183f75';c.fillRect(0,0,w,h);border(c,w,h);c.textAlign='center';c.textBaseline='middle';c.font='bold 89px Geeza Pro, serif';c.fillStyle='#ffc753';c.fillText('لاہور',w/2,h*.48);for(const x of [95,545])flower(c,x,h/2,41)});
function panel(p,x,y,z,w,h,m,ry=0){const a=mesh(p,new T.PlaneGeometry(w,h),m,x,y,z);a.rotation.y=ry;return a}
function band(p,x,y,z,w,h,d,c){return box(p,x,y,z,w,h,d,c,'candy')}
function bulb(p,x,y,z,c,s=.031){const b=ball(p,x,y,z,s,s,s,c,'shine');if(s>.040)glow(p,x,y,z,s*6,s*6,c,.33);return b}
const wheelMat=mat('#252a35'),wheelMetal='#af9e82';
for(const x of [-1.71,-.90,1.70])for(const s of [-1,1]){const p=group(truck);p.position.set(x,.445,s*.72);p.rotation.x=PI/2;cyl(p,0,0,0,.438,.438,.238,wheelMat,44);cyl(p,0,s*.128,0,.285,.285,.032,'#b9ae93',36,'metal');cyl(p,0,s*.155,0,.20,.20,.043,x>0?teal:red,32,'candy');cyl(p,0,s*.187,0,.088,.10,.066,gold,16,'metal');for(let i=0;i<9;i++){let a=i*TAU/9;ball(p,.157*Math.cos(a),s*.188,.157*Math.sin(a),.029,.018,.029,gold,'metal')}rims.push(p)}
box(body,-.08,.61,0,5.48,.20,1.32,'#29434b');band(body,-.69,.98,0,4.02,.25,1.57,teal);box(body,-.79,1.57,0,3.78,1.15,1.49,red);
for(const s of [-1,1]){panel(body,-.80,1.59,s*.752,3.74,1.1,sideArt,s<0?PI:0);band(body,-.79,2.16,s*.763,3.90,.091,.088,gold);band(body,-.79,.999,s*.79,3.92,.11,.09,blue);
 for(let i=0;i<42;i++){const x=-2.68+i*.092;bulb(lamps,x,2.17,s*.824,[gold,'#f68a61','#71ddbf'][i%3],.022);if(i%2===0)box(body,x,.943,s*.80,.054,.058,.036,i%4===0?pink:'#63b8a4')}
 for(let i=0;i<8;i++){const x=-2.62+i*.51;rod(body,[x,2.18,s*.746],[x,2.42,s*.73],.018,gold,'metal')}rod(body,[-2.65,2.42,s*.73],[1.06,2.42,s*.73],.023,teal,'candy')}
panel(body,-2.70,1.57,0,1.45,1.13,floral,-PI/2);panel(body,1.109,1.57,0,1.45,1.13,floral,PI/2);
band(body,1.46,1.30,0,.82,1.02,1.50,'#a9343d');band(body,1.52,1.85,0,.80,.54,1.39,teal);band(body,1.54,2.15,0,1.05,.10,1.58,gold);
const windowM=new T.MeshPhysicalMaterial({color:'#173a50',metalness:.33,roughness:.13,clearcoat:1});for(const s of [-1,1]){box(body,1.52,1.89,s*.704,.61,.37,.022,windowM);box(body,1.49,1.89,s*.723,.034,.39,.029,gold);panel(body,1.44,1.38,s*.758,.66,.45,floral,s<0?PI:0);rod(body,[1.56,1.68,s*.74],[1.41,1.68,s*.74],.016,gold,'metal');rod(body,[1.72,1.95,s*.72],[1.85,2.00,s*.92],.018,gold,'metal');box(body,1.83,1.99,s*.94,.048,.17,.12,'#b6ac9b','metal');band(body,1.49,.86,s*.77,.73,.10,.21,teal)}
box(body,1.931,1.89,0,.024,.4,1.26,windowM);for(const z of [-.61,0,.61])box(body,1.949,1.89,z,.035,.40,.037,gold);for(const s of [-1,1])rod(body,[1.96,1.73,s*.12],[1.962,1.87,s*.49],.009,'#c3afa0');
band(body,2.18,1.233,0,.64,.46,1.18,'#b74542');ball(body,2.15,1.46,0,.355,.084,.596,red,'candy');for(const s of [-1,1]){band(body,2.13,1.33,s*.601,.55,.064,.015,gold);for(let i=0;i<7;i++)box(body,1.99+i*.047,1.22,s*.61,.017,.10,.017,'#1f5863')}
band(body,2.53,1.22,0,.12,.5,1.16,teal);for(let i=0;i<12;i++)box(body,2.605,1.24,(i-5.5)*.052,.028,.35,.018,'#e2cfad','metal');
for(const s of [-1,1]){ball(body,2.48,1.15,s*.628,.127,.128,.137,teal,'candy');bulb(lamps,2.596,1.15,s*.628,'#ffe2a2',.081);band(body,2.17,.925,s*.71,.85,.10,.24,red)}
band(body,2.63,.85,0,.21,.19,1.71,blue);panel(body,2.744,.85,0,1.65,.17,floral,PI/2);
function crown(){const plate=group(body);plate.position.set(1.48,2.18,0);const shape=new T.Shape();shape.moveTo(-.91,0);shape.lineTo(-.88,.48);shape.quadraticCurveTo(-.81,.83,-.57,.56);shape.quadraticCurveTo(-.46,.88,-.30,.77);shape.quadraticCurveTo(-.12,1.16,0,1.22);shape.quadraticCurveTo(.12,1.16,.30,.77);shape.quadraticCurveTo(.46,.88,.57,.56);shape.quadraticCurveTo(.81,.83,.88,.48);shape.lineTo(.91,0);shape.closePath();const g=new T.ExtrudeGeometry(shape,{depth:.075,bevelThickness:.017,bevelSize:.018,bevelSegments:2,steps:1});const crest=mesh(plate,g,red);crest.rotation.y=PI/2;
 const pts=shape.getPoints(36).map(q=>[.089,q.y,q.x]);curve(plate,pts,.024,gold,'metal');panel(plate,.102,.26,0,1.62,.32,signArt,PI/2);
 for(let i=-5;i<=5;i++){const z=i*.12,y=.48+(.47-Math.abs(i)*.068);ball(plate,.09,y,z,.040,.136,.076,[teal,gold,blue][(i+6)%3],'candy');ball(plate,.128,y,z,.017,.071,.043,i%2?'#fdba54':'#50b3ae','shine')}
 for(let i=0;i<pts.length;i+=3){const p=pts[i];bulb(lamps,1.61,2.18+p[1],p[2],i%2?'#fbc35e':'#f87476',.025)}
 for(const s of [-1,1]){const coords=[[.55,2.19,s*.745],[.84,2.44,s*.755],[1.15,2.62,s*.77],[1.5,2.73,s*.85]];curve(body,coords,.043,gold,'metal');for(let i=0;i<9;i++)ball(body,.58+i*.103,2.23+i*.047,s*.77,.04,.061,.028,[teal,red,blue][i%3],'candy')}
}crown();
const bellGeo=new T.LatheGeometry([[.008,.043],[.026,.029],[.032,-.004],[.046,-.030],[.046,-.039],[.032,-.039],[.022,-.014]].map(p=>new T.Vector2(...p)),12);function hanging(x,y,z,len,i){const p=group(body);p.position.set(x,y,z);for(let j=0;j<3;j++){const r=tor(p,0,-len*(j+.48)/3,0,.017,.005,'#d8ba72','metal',12);r.scale.y=len/.147;r.rotation.y=(j%2)*PI/2}mesh(p,bellGeo,gold,0,-len-.025,0,'metal');ball(p,0,-len-.071,0,.012,.016,.012,gold);bells.push({p,i})}
for(const s of [-1,1])for(let i=0;i<22;i++){const x=-2.62+i*.175;let length=.14+.07*(1+Math.cos(i*.8));hanging(x,.927,s*.83,length,i)}for(let i=0;i<16;i++)hanging(2.665,.76,(i-7.5)*.099,.13+.08*(i%3)/2,i+10);
for(const side of [-1,1]){const z=side*.847;for(const [cx,r,c] of [[1.70,.465,red],[-1.71,.454,teal],[-.90,.454,teal]]){const arc=mesh(body,new T.TorusGeometry(r,.042,8,34,Math.PI),c,cx,.445,z,'candy');const trim=mesh(body,new T.TorusGeometry(r+.033,.011,6,32,Math.PI),gold,cx,.445,z+side*.020,'metal')}
for(const x of [1.16,1.91])band(body,x,1.40,side*.76,.022,.48,.017,gold);for(const [a,b] of [[.52,.42],[.76,.32]])rod(body,[1.21,a,side*b],[1.21,a,side*.86],.027,'#8e9a9f','metal');band(body,1.25,.51,side*.80,.53,.045,.16,'#a98b60')}
for(let i=0;i<14;i++){const x=-2.58+i*.258;for(const side of [-1,1]){const m=ball(body,x,2.29,side*.737,.10,.069,.020,[red,blue,teal][i%3],'candy');ball(body,x,2.29,side*.757,.036,.028,.008,gold,'metal')}}
for(const s of [-1,1]){const beam=contact(lamps,3.39,.016,s*.62,2.18,.49,.27,'#ffcc80');beam.renderOrder=3}
const pavement=mesh(scene,new T.PlaneGeometry(95,90),new T.MeshStandardMaterial({color:'#263345',roughness:.35,metalness:.18}));pavement.rotation.x=-PI/2;contact(scene,0,.013,.03,6.9,2.85,.8,'#0c1322');
const mirror=new T.WebGLRenderTarget(600,350,{type:T.HalfFloatType}),refcam=new T.PerspectiveCamera(),mirrorMatrix=new T.Matrix4(),roadMaterial=new T.ShaderMaterial({uniforms:{mir:{value:mirror.texture},refl:{value:mirrorMatrix},tt:{value:0}},vertexShader:'uniform mat4 refl;varying vec4 mpos;varying vec3 wp;void main(){wp=(modelMatrix*vec4(position,1.)).xyz;mpos=refl*vec4(wp,1.);gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}',fragmentShader:'uniform sampler2D mir;uniform float tt;varying vec4 mpos;varying vec3 wp;void main(){vec2 uv=mpos.xy/mpos.w*.5+.5;float grit=fract(sin(dot(floor((wp.xz+vec2(tt*.88,0.))*125.),vec2(81.7,54.8)))*38123.);float ripple=sin(wp.z*92.+wp.x*9.)*sin(wp.z*36.-tt);vec3 reflection=texture2D(mir,clamp(uv+vec2(.0025*ripple,.004*ripple),.001,.999)).rgb;float puddle=.35+.23*sin(wp.z*2.2+sin((wp.x+tt*.86)*1.32));gl_FragColor=vec4(vec3(.019,.025,.043)*(.84+.25*grit)+reflection*puddle*.61,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'});pavement.material=roadMaterial;
const markings=[];for(let i=0;i<18;i++){const b=box(scene,(i-9)*2.33,.014,1.75,1.12,.012,.068,'#baad8d');markings.push(b)}
const brick='#9f634f',pale='#d2bca8',sandstone='#a07564';function onion(p,x,y,z,r,c){const prof=[[0,0],[.73,.0],[.92,.16],[1,.37],[.94,.60],[.72,.83],[.44,1.02],[.14,1.22],[0,1.38]].map(([a,b])=>new T.Vector2(a*r,b*r));mesh(p,new T.LatheGeometry(prof,40),c,x,y,z);cyl(p,x,y+1.47*r,z,.013*r,.036*r,.25*r,gold,10);ball(p,x,y+1.65*r,z,.037*r,.051*r,.037*r,gold)}
function arch(p,x,y,z,w,h,c){const shape=new T.Shape();shape.moveTo(-w/2,0);shape.lineTo(-w/2,h*.55);shape.bezierCurveTo(-w*.50,h*.73,-w*.10,h*.86,0,h);shape.bezierCurveTo(w*.12,h*.86,w*.50,h*.73,w*.5,h*.55);shape.lineTo(w*.5,0);shape.closePath();return mesh(p,new T.ShapeGeometry(shape,12),c,x,y,z)}
const mosque=group(scene);mosque.position.set(-7.4,.01,-6.9);mosque.rotation.y=.05;box(mosque,0,.36,0,7.9,.72,2.85,brick);box(mosque,0,1.08,-.17,6.83,1.02,1.93,brick);for(const x of [-1.95,0,1.95]){const r=x?.82:1.04;cyl(mosque,x,1.77,-.29,r*.86,r*.91,.38,pale,40);onion(mosque,x,1.95,-.29,r,'#ddc8bd')}
for(let j=-5;j<=5;j++){const x=j*.55,w=j===0?.65:.43,h=j===0?1.1:.73;arch(mosque,x,.65,.807,w+.095,h+.09,pale);arch(mosque,x,.65,.816,w,h,'#583e41')}
for(const x of [-3.63,3.63])for(const z of [-1.21,1.20]){const h=z>0?3.8:3.35;for(let j=0;j<3;j++){const rad=.25-j*.038;cyl(mosque,x,.64+h*(j+.5)/3,z,rad*.87,rad,h/3,brick,8);cyl(mosque,x,.64+h*(j+1)/3,z,rad*1.20,rad*1.03,.09,pale,8)}for(let j=0;j<6;j++){const a=j*TAU/6;cyl(mosque,x+.14*Math.cos(a),.80+h,z+.14*Math.sin(a),.026,.026,.31,brick,8)}onion(mosque,x,.95+h,z,.20,pale)}
const tower=group(scene);tower.position.set(.38,0,-8.5);tower.scale.setScalar(.82);for(let i=0;i<4;i++)cyl(tower,0,.12+i*.18,0,1.15-i*.15,1.22-i*.15,.21,'#a7a6a4',16);for(let i=0;i<8;i++){const a=i*TAU/8;curve(tower,[[Math.cos(a)*.82,.55,Math.sin(a)*.82],[Math.cos(a)*.46,1.24,Math.sin(a)*.46],[Math.cos(a)*.21,2.05,Math.sin(a)*.21]],.066,'#c5bbb0')}
cyl(tower,0,2.91,0,.145,.275,4.04,'#c3c0b7',16);for(const [y,r] of [[1.86,.39],[2.03,.32],[4.68,.27],[4.89,.35],[5.06,.30],[5.23,.25]])cyl(tower,0,y,0,r*.91,r,.085,'#cfb997',24);cyl(tower,0,5.35,0,.12,.20,.5,'#c5bea9',20);cyl(tower,0,5.85,0,.012,.087,.67,'#ddc495',12);
const shops=[];for(let i=-7;i<=7;i++){const x=i*3.7;if(x>-10&&x<5)continue;const p=group(street);p.position.set(x,0,-4.7-rand()*.8);const h=1.21+rand()*.96;box(p,0,h/2,0,3.5,h,1.5,i%2?'#745355':'#646071');for(let j=-2;j<=2;j++){const c=i%3?'#e6a358':'#79b3ad';box(p,j*.57,.65,.76,.42,.72,.018,c,'shine');box(p,j*.57,h-.21,.76,.27,.23,.018,'#b07b68')}shops.push(p)}
const posts=[];for(let i=0;i<8;i++){const p=group(street);p.position.set(i*4.9-17.2,0,-2.78);cyl(p,0,1.1,0,.027,.055,2.2,'#52616b',9);curve(p,[[0,2.20,0],[.15,2.48,0],[.40,2.45,0]],.029,'#52616b');bulb(p,.42,2.38,0,'#ffd496',.075);glow(p,.42,2.38,0,.83,.83,'#ffb874',.30);posts.push(p)}
let rolling=true,close=0,closeTarget=0,lightsOn=true,run=0,ringAge=5;angle=.63;pitch=.105;
button('drive','暂停行驶',()=>{rolling=!rolling;active('drive',!rolling);nameButton('drive',rolling?'暂停行驶':'继续行驶')});
button('paint','细看彩绘',()=>{closeTarget=1-closeTarget;active('paint',closeTarget);nameButton('paint',closeTarget?'返回街景':'细看彩绘')});function ringBells(){ringAge=0;tone(1026,.76);setTimeout(()=>tone(1470,.57),85);document.body.dataset.bells=String(+(document.body.dataset.bells||0)+1)}
button('bells','摇响铜铃',ringBells);button('lights','车身灯饰',()=>{lightsOn=!lightsOn;lamps.visible=lightsOn;active('lights',lightsOn)});active('lights',true);customTap=e=>{if(hit(e,[body]))ringBells()};
frame=dt=>{if(rolling)run+=dt;ringAge+=dt;close=lerp(close,closeTarget,1-Math.exp(-dt*2.7));body.position.y=.014*Math.sin(run*8.5);body.rotation.z=.004*Math.sin(run*5.5);rims.forEach(r=>r.rotation.y=-run*2.85);bells.forEach(({p,i})=>{p.rotation.z=.075*Math.sin(run*5+i*.42)+.38*Math.exp(-ringAge*2.5)*Math.sin(ringAge*15+i*.18)});posts.forEach((p,i)=>{p.position.x=((i*4.9-run*.91+400)%39.2)-19.6});markings.forEach((b,i)=>b.position.x=((i*2.33-run*1.24+420)%41.94)-20.97);
 tower.position.x=innerWidth<640?-2.3:.38;tower.position.z=innerWidth<640?-6.8:-8.5;mosque.position.x=innerWidth<640?-5.7:-7.4;scene.fog.near=innerWidth<640?23:10;scene.fog.far=scene.fog.near+37;const look=v(lerp(.04,-.69,close),lerp(1.62,1.59,close),lerp(0,.40,close));orbit(look,lerp(innerWidth<640?10.35:9.16,4.86,close),angle*(1-.74*close),pitch+.055*close);roadMaterial.uniforms.tt.value=run;
 refcam.copy(camera);refcam.position.y=-camera.position.y;const at=look.clone();at.y=-at.y;refcam.up.set(0,-1,0);refcam.lookAt(at);refcam.updateMatrixWorld();mirrorMatrix.multiplyMatrices(refcam.projectionMatrix,refcam.matrixWorldInverse);mirror.setSize(Math.min(830,innerWidth),Math.round(Math.min(830,innerWidth)/camera.aspect));pavement.visible=false;renderer.setRenderTarget(mirror);renderer.render(scene,refcam);renderer.setRenderTarget(null);pavement.visible=true;};init();
