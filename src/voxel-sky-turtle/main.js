import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
const stage=document.querySelector('#stage'), renderer=new T.WebGLRenderer({antialias:true,alpha:true});
stage.append(renderer.domElement);renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
const scene=new T.Scene(),camera=new T.PerspectiveCamera(32,1,.1,230),controls=new OrbitControls(camera,renderer.domElement);
scene.fog=new T.FogExp2(0xf1d4bb,.0095);controls.enablePan=false;controls.minDistance=8;controls.maxDistance=52;
controls.maxPolarAngle=1.64;controls.autoRotateSpeed=.17;
scene.add(new T.HemisphereLight(0xfff2ce,0xd1ada1,2.05));
const key=new T.DirectionalLight(0xffdfa7,2.55);key.position.set(-7,17,9);scene.add(key);key.castShadow=true;key.shadow.mapSize.set(1024,1024);Object.assign(key.shadow.camera,{left:-11,right:11,top:12,bottom:-11});key.shadow.normalBias=.035;
let seed=6333;const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
const pick=a=>a[Math.floor(rand()*a.length)],group=(parent=scene)=>{const g=new T.Group();parent.add(g);return g};
const unit=new T.BoxGeometry(),mat=new T.MeshStandardMaterial({roughness:.95}),batches=new Map(),o=new T.Object3D();
function block(g,x,y,z,w,h,d,c,rz=0,ry=0,rx=0){
 if(!batches.has(g))batches.set(g,[]);o.position.set(x,y,z);o.scale.set(w,h,d);o.rotation.set(rx,ry,rz);o.updateMatrix();batches.get(g).push([o.matrix.clone(),c]);
}
function finish(){for(const [g,a] of batches){const m=new T.InstancedMesh(unit,mat,a.length);a.forEach(([mx,c],i)=>{m.setMatrixAt(i,mx);m.setColorAt(i,new T.Color(c))});m.castShadow=m.receiveShadow=g.userData.cloud!==true;g.add(m)}}
const turtle=group(),finGroups=[],island=turtle;
const skin=['#637f63','#768e6e','#547962','#8f9a6a'],plates=['#855337','#965f3e','#b1774a','#aa7149','#714a35'];
// A continuous stepped ellipsoid, with a lighter plastron and dark seams between shell plates.
for(let ix=-14;ix<=14;ix++)for(let iz=-10;iz<=10;iz++){
 const x=ix*.36,z=iz*.36,r=x*x/25+z*z/12;if(r>=1)continue;
 const q=Math.sqrt(1-r),top=.55+q*1.9,bottom=.35-q*1.32,band=Math.floor((Math.atan2(z,x)+3.15)*3.5+(r<.63?.5:0));
 block(turtle,x,(top+bottom)/2,z,.363,top-bottom,.363,plates[(band+Math.floor(r*4))%5]);
 block(turtle,x,bottom+.10,z,.365,.23,.365,r>.8?'#bb9966':'#d3b579');
 if(r<.79){let mound=Math.max(0,1-((x+1.7)**2/6+(z+.85)**2/4))*1.05;
 const h=Math.round((top+mound)*4)/4+.12;
 block(island,x,(h+top)/2,z,.369,h-top+.19,.369,pick(['#96a05d','#a9a75b','#959951','#b1ac67','#879551']));}
}
function ell(g,cx,cy,cz,rx,ry,rz,step,pal,under){
 for(let i=-Math.floor(rx/step);i<=rx/step;i++)for(let k=-Math.floor(rz/step);k<=rz/step;k++){
 const x=i*step,z=k*step,q=1-(x/rx)**2-(z/rz)**2;if(q<=0)continue;const y=Math.max(.1,Math.round(Math.sqrt(q)*ry/step)*step);
 block(g,cx+x,cy+y*.22,cz+z,step*1.01,y*1.56,step*1.01,pick(pal));block(g,cx+x,cy-y*.73,cz+z,step*1.01,y*.55,step*1.01,under||pal[0]);}}
ell(turtle,4.65,.14,0,1.6,.78,.94,.22,skin,'#c9b184');ell(turtle,6.05,.39,0,1.58,1.03,1.13,.22,skin,'#dabf8c');
for(const s of [-1,1]){block(turtle,6.54,.67,s*1.01,.41,.39,.14,'#cfb06c');block(turtle,6.6,.70,s*1.095,.23,.25,.07,'#242e29');block(turtle,6.65,.758,s*1.139,.072,.072,.02,'#ffefc4');block(turtle,7.29,.65,s*.38,.1,.09,.12,'#465d4b')}
for(const s of [-1,1])for(const fore of [true,false]){
 const f=group(turtle);f.position.set(fore?2.65:-3.05,-.03,s*(fore?2.35:1.78));finGroups.push([f,s,fore]);const len=fore?3.5:2.05;
 for(let j=0;j<Math.ceil(len/.23);j++){const u=j*.23/len,w=(.6+1.35*Math.sin(Math.PI*(.13+u*.84)))*(1-u*.35);
 block(f,-u*(fore?2.05:1.4),-.24-u*.55,s*j*.23,w,.32*(1-u*.5),.25,pick(skin));if(j%2===0)block(f,-u*1.8+.12,-.03-u*.55,s*j*.23,w*.46,.08,.19,'#9da16d')}}
for(let i=0;i<9;i++)block(turtle,-4.2-i*.21,.03+i*.035,0,.25,.45-i*.036,.8-i*.075,skin[1]);
function ground(x,z){const r=x*x/25+z*z/12;return Math.round((.55+Math.sqrt(Math.max(0,1-r))*1.9+Math.max(0,1-((x+1.7)**2/6+(z+.85)**2/4))*1.05)*4)/4+.25}
const tx=-1.7,tz=-.87,base=ground(tx,tz);
for(let j=0;j<15;j++){const w=1.1-j*.032;for(let k=-2;k<=2;k++){const width=Math.abs(k)==2?.64:1;block(island,tx,base+j*.23+.115,tz+k*w/5,w*width,.23,w/5+.005,j<2?'#646965':Math.floor((j-2)/3)%2===0?'#f2dfb9':'#ad493c')}}
const lampY=base+3.6;
block(island,tx,lampY-.1,tz,1.25,.15,1.25,'#425154');block(island,tx,lampY+.2,tz,.64,.54,.64,'#ffbf52');
for(const x of [-.42,.42])for(const z of [-.42,.42])block(island,tx+x,lampY+.2,tz+z,.07,.63,.07,'#414d4b');
for(let i=0;i<4;i++)block(island,tx,lampY+.56+i*.11,tz,1.14-i*.24,.13,1.14-i*.24,'#855043');block(island,tx,lampY+1.03,tz,.08,.38,.08,'#454b45');
const beam=group(turtle);beam.position.set(tx,lampY+.21,tz);const bm=new T.Mesh(new T.ConeGeometry(.63,4.9,24,1,true),new T.MeshBasicMaterial({color:0xffd798,transparent:true,opacity:.1,depthWrite:false,side:T.DoubleSide}));bm.rotation.z=Math.PI/2;bm.position.x=2.45;beam.add(bm);
const hx=.37,hz=.25,hy=ground(hx,hz);
block(island,hx,hy+.46,hz,1.47,.91,1.06,'#efe0b5');for(let i=0;i<5;i++)block(island,hx,hy+.94+i*.11,hz,1.68,.13,1.35-i*.26,'#94513a');
block(island,hx-.42,hy+1.42,hz,.22,.62,.21,'#705748');block(island,hx+.38,hy+.3,hz+.54,.28,.61,.04,'#615640');
for(const x of [-.49,-.08]){block(island,hx+x,hy+.49,hz+.55,.25,.28,.04,'#51656a');block(island,hx+x,hy+.49,hz+.58,.16,.18,.03,'#f6c46b')}
const smoke=[];for(let i=0;i<8;i++){const g=group(turtle);block(g,0,0,0,.17+i*.021,.16+i*.017,.18+i*.022,'#d7c8aa');smoke.push(g)}
function tree(x,z,h,pine){const y=ground(x,z);block(island,x,y+h*.32,z,.14,h*.64,.14,'#70543b');if(pine){for(let j=0;j<5;j++){const w=h*(.54-j*.087);block(island,x,y+h*.38+j*h*.136,z,w,h*.21,w,pick(['#395f53','#446756','#52765c']))}}else{const p=pick([['#c76a35','#e89542','#e4a348'],['#bb5032','#cd6a39','#d98542'],['#e2ad45','#ebc665','#c9983a']]);for(let j=0;j<11;j++)block(island,x+(rand()-.5)*h*.54,y+h*(.58+rand()*.34),z+(rand()-.5)*h*.45,h*(.32+rand()*.19),h*.29,h*.35,pick(p))}}
for(const [x,z,h,p] of [[-3,1,1.7],[-2.4,1.48,1.4],[-3.25,-.48,1.48,1],[-2.5,-1.83,1.4,1],[-.1,-1.72,1.4,1],[1.45,-1.57,1.95],[2.25,-1.45,1.45],[3.02,-.72,1.3,1],[3.5,-.24,.97,1],[-1.77,1.69,.85],[.79,-1.51,.92]])tree(x,z,h,p);
for(let j=0;j<19;j++){let z=j*.18-.06,x=1.65+.43*Math.sin(j*.31),y=ground(x,z)+.08;block(island,x,y,z,j<7?1.25:.52,.11,.26,pick(['#559d99','#65aaa4','#84bcb1']));block(island,x-.12,y+.07,z,.16,.015,.10,'#cce0c9')}
const drops=[];for(let i=0;i<27;i++){const g=group(turtle);block(g,0,0,0,.09+rand()*.09,.35+rand()*.58,.10,pick(['#99cfbf','#cce3d4','#9bc8be']));drops.push(g)}
block(island,1.7,ground(1.7,.35)+.23,.35,.65,.15,.27,'#814b33');block(island,1.7,ground(1.7,.35)+.31,.35,.41,.06,.14,'#c89861');
for(let j=0;j<16;j++){const x=-2.4+j*.28,z=.83+.24*Math.sin(j*.42),y=ground(x,z);block(island,x,y+.05,z,.29,.09,.3,'#c4af79');
 if(j%4===0){block(island,x,y+.26,z+.25,.055,.56,.055,'#554d3c');block(island,x,y+.56,z+.25,.15,.16,.15,'#f6cf75')}
 if(j%2===0){block(island,x+.10,y+.1,z-.29,.16,.16,.14,j%4?'#cb753a':'#9d9481');block(island,x-.13,y+.12,z+.39,.075,.1,.075,'#efe3a1')}}
const whale=group();ell(whale,0,0,0,2.65,.78,.83,.21,['#506e78','#587985','#638391'],'#bdc7ba');for(let i=0;i<8;i++)block(whale,-2-i*.16,.04+i*.07,0,.24,.46-i*.037,.53-i*.032,'#5a7781');
for(const s of [-1,1]){for(let i=0;i<7;i++){block(whale,-3.14-i*.073,.55+i*.03,s*(i*.17),.67-i*.065,.15,.21,'#526e79');block(whale,.43-i*.12,-.39-i*.035,s*(.64+i*.16),.50-i*.038,.16,.24,'#b1beb5')}
block(whale,1.73,.10,s*.65,.13,.13,.12,'#283f45')}block(whale,-.49,.75,0,.48,.48,.16,'#526e79',.3);
const sparks=[];for(let i=0;i<25;i++){const g=group();block(g,0,0,0,.075,.075,.075,'#fff0bc');sparks.push(g)}
const clouds=[];for(let i=0;i<62;i++){const g=group();g.userData.cloud=true;let a=rand()*6.28,r=18+rand()*45;
 g.position.set(Math.cos(a)*r,-4.5-rand()*4,Math.sin(a)*r);clouds.push(g);for(let j=0;j<11;j++)block(g,(rand()-.5)*6,rand()*.85,(rand()-.5)*2.9,1.9+rand()*3,.6+rand()*.8,1.1+rand()*1.9,pick(['#f3deca','#efdbcc','#e9d7cb','#f2e4d6']))}
const gulls=[],leaves=[];for(let i=0;i<8;i++){const g=group();for(const s of [-1,1])block(g,0,0,s*.18,.13,.06,.39,'#fff0d8',0,0,s*.22);block(g,.04,0,0,.25,.10,.12,'#c5b99c');gulls.push(g)}
for(let i=0;i<16;i++){const g=group(turtle);block(g,0,0,0,.09,.05,.1,pick(['#d79a43','#bd6236']));leaves.push(g)}finish();
let t=0,paused=false,close=false,manual=false,last=performance.now();
function home() {
  controls.target.set(close ? -1.5 : 0, close ? 4.6 : 1.6, 0);
  const factor = close ? .57 : 1;
  camera.position.set(controls.target.x + 10 * factor, controls.target.y + 8.9 * factor, 23 * factor);
  const widthFactor = Math.max(1, 1.28 / camera.aspect);
  const verticalFov = 2 * Math.atan(Math.tan(T.MathUtils.degToRad(33 / 2)) * widthFactor);
  camera.fov = Math.min(close ? 55 : 73, T.MathUtils.radToDeg(verticalFov));
  camera.updateProjectionMatrix();
  controls.update();
  manual = false;
}
function resize(){renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;home()}addEventListener('resize',resize);resize();controls.addEventListener('start',()=>manual=true);
const motion=document.querySelector('#motion'),view=document.querySelector('#view');motion.onclick=()=>{paused=!paused;motion.textContent=paused?'继续航行':'暂停航行';motion.setAttribute('aria-pressed',paused)};view.onclick=()=>{close=!close;view.textContent=close?'远望全岛':'近看灯塔';home()};document.querySelector('#home').onclick=()=>{close=false;view.textContent='近看灯塔';home()};
function swim(u){return new T.Vector3(8.35*Math.cos(u),-.85+1.9*Math.sin(u*2+.2),6*Math.sin(u))}
function frame(now){const dt=Math.min(.075,(now-last)/1000);last=now;if(!paused)t+=dt;controls.autoRotate=!paused&&!manual&&!close;controls.update(dt);
 turtle.position.y=Math.sin(t*.83)*.14;turtle.rotation.z=Math.sin(t*.83)*.012;finGroups.forEach(([f,s,b])=>f.rotation.x=s*Math.sin(t*.83+(b?0:1.2))*.28);beam.rotation.y=t*.62;
 const u=2.77+t*.095;whale.position.copy(swim(u));whale.rotation.y=-Math.atan2(6*Math.cos(u),-8*Math.sin(u));whale.rotation.z=.22*Math.cos(2*u+.2);
 sparks.forEach((s,i)=>{s.position.copy(swim(u-(i+8)*.024));s.position.y+=Math.sin(i*2+t)*.26;s.scale.setScalar(.6+.35*Math.sin(i+t*3))});
 gulls.forEach((g,i)=>{const a=t*.21+i*.85;g.position.set(tx+Math.cos(a)*(2+i*.18),lampY+.45+Math.sin(a*2+i)*.59,tz+Math.sin(a)*2.4);g.rotation.y=-a-1.57;g.rotation.x=Math.sin(t*4+i)*.14});
 leaves.forEach((g,i)=>{let k=(t*.18+i/16)%1;g.position.set(-2.8+i%6*.85+k*.75,4.8-k*2.8,Math.sin(i*3+k*6)*1.3);g.rotation.set(k*3,i+k*4,k*5)});
 smoke.forEach((g,i)=>{let k=(t*.23+i/8)%1;g.position.set(hx-.42-k*.68,hy+1.76+k*1.25,hz+k*.18);g.scale.setScalar(.45+Math.sin(k*Math.PI)*.8)});
 drops.forEach((g,i)=>{const p=(t*.39+i/27)%1;g.position.set(1.52+Math.sin(i*12)*.18,-.1+1.28-p*4.1,3.19+Math.sin(i*17)*.12+p*.22);g.scale.setScalar(1-p*.58)});
 clouds.forEach((g,i)=>g.position.x+=paused?0:dt*(.085+i%3*.03));renderer.render(scene,camera);document.documentElement.dataset.ready='1';requestAnimationFrame(frame)}requestAnimationFrame(frame);

