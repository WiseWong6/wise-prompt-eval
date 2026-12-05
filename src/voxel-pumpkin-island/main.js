import * as T from 'three';
let seed=71843;
function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
const range=(a,b)=>a+(b-a)*rand(),pick=arr=>arr[Math.floor(rand()*arr.length)],TAU=Math.PI*2;
const v=(x,y,z)=>new T.Vector3(x,y,z);
const scene=new T.Scene(), groups=new Map(), dummy=new T.Object3D(), up=v(0,1,0);
const unit={box:new T.BoxGeometry(),ball:new T.IcosahedronGeometry(1,0),round:new T.IcosahedronGeometry(1,1),trunk:new T.CylinderGeometry(.65,1,1,7),rod:new T.CylinderGeometry(1,1,1,8),cone:new T.ConeGeometry(1,1,8)};
function stamp(type,x,y,z,sx,sy,sz,color,rx=0,ry=0,rz=0){
 dummy.position.set(x,y,z);dummy.rotation.set(rx,ry,rz);dummy.scale.set(sx,sy,sz);dummy.updateMatrix();record(type,color);
}
function record(type,color){if(!groups.has(type))groups.set(type,[]);groups.get(type).push([dummy.matrix.clone(),new T.Color(color)]);}
function stick(a,b,r,col,type='trunk'){const d=b.clone().sub(a);dummy.position.copy(a).lerp(b,.5);dummy.quaternion.setFromUnitVectors(up,d.clone().normalize());dummy.scale.set(r,d.length(),r);dummy.updateMatrix();record(type,col);}
function flush(parent=scene){for(const [key,items] of groups){
 const material=new T.MeshStandardMaterial({roughness:.9,flatShading:true});const batch=new T.InstancedMesh(unit[key],material,items.length);
 items.forEach(([m,c],i)=>{batch.setMatrixAt(i,m);batch.setColorAt(i,c)});parent.add(batch);
 }groups.clear();}
function mesh(geo,color,x=0,y=0,z=0,parent=scene,unlit=false){
 const mat=unlit?new T.MeshBasicMaterial({color}):new T.MeshStandardMaterial({color,roughness:.83,flatShading:true});
 const obj=new T.Mesh(geo,mat);obj.position.set(x,y,z);parent.add(obj);return obj;
}
function box(x,y,z,w,h,d,col,parent=scene,unlit=false){return mesh(new T.BoxGeometry(w,h,d),col,x,y,z,parent,unlit)}
function resizePerspective(renderer,camera){renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()}
function lit(sky,ground,power,sun,sunpower,dir){scene.add(new T.HemisphereLight(sky,ground,power));const l=new T.DirectionalLight(sun,sunpower);l.position.copy(dir);scene.add(l);return l}
const $=s=>document.querySelector(s);

const render=new T.WebGLRenderer({canvas:$('#view'),alpha:true,antialias:true});render.setPixelRatio(Math.min(devicePixelRatio,1.6));render.shadowMap.enabled=true;render.shadowMap.type=T.PCFSoftShadowMap;
const camera=new T.OrthographicCamera();camera.near=.1;camera.far=220;
const sun=lit('#ffdaa5','#8a5e9c',2.05,'#ffe2ad',2.85,v(-14,29,21));sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-13,right:13,top:19,bottom:-15,near:1,far:70});sun.shadow.normalBias=.035;
const rim=new T.DirectionalLight('#c297ff',2.1);rim.position.set(8,15,-15);scene.add(rim);
const cube=(x,y,z,a,b,c,col,rx=0,ry=0,rz=0)=>stamp('box',x,y,z,a,b,c,col,rx,ry,rz);
const glow=[];const pitch=.39;
function face(x,y){let ax=Math.abs(x),eye=y>.3&&y<2.18&&ax>.75&&ax<3.95&&y<2.22-Math.abs(ax-2.63)*1.42;
let nose=y>-.92&&y<.24&&ax<(.24-y)*.69;
let line=-2.35+.065*x*x,mouth=ax<4.65&&y>line-.52&&y<line+.68&&!(ax>2.1&&ax<2.75&&y>line+.04)&&!(ax<.53&&y<line+.11);
return eye||nose||mouth}
for(let iy=-13;iy<=12;iy++)for(let ix=-19;ix<=19;ix++)for(let iz=-17;iz<=17;iz++){
 const x=ix*pitch,y=iy*pitch,z=iz*pitch,ang=Math.atan2(z,x),ridge=.96+.07*Math.cos(10*ang);
 const f=(x*x/(7.3*7.3)+z*z/(6.15*6.15))/(ridge*ridge)+Math.pow(Math.abs(y)/5.35,2.8);
 if(f>1||f<.78||y>3.75)continue;
 if(z>2&&face(x,y)){if(f<.88)glow.push([x,y,z]);continue}
 const shade=.82+.19*Math.cos(10*ang)+.10*(y+4)/9+range(-.06,.065);
 const col=new T.Color(pick(['#dd651e','#dc6c20','#e57b21','#cb5a1b'])).multiplyScalar(shade);
 cube(x,y,z,pitch*1.015,pitch,pitch*1.015,col);
}
for(let ix=-17;ix<=17;ix++)for(let iz=-13;iz<=13;iz++){
 const x=ix*pitch,z=iz*pitch;if((x/6.42)**2+(z/5.2)**2>1)continue;
 cube(x,3.76+range(-.045,.045),z,.4,.32,.4,pick(['#615536','#6b613a','#77673d','#585237']));
}
const lanternMat=new T.MeshBasicMaterial({color:'#ffbb42'});const lanterns=new T.InstancedMesh(unit.box,lanternMat,glow.length);glow.forEach(([x,y,z],i)=>{dummy.rotation.set(0,0,0);dummy.position.set(x,y,z-.17);dummy.scale.setScalar(.43);dummy.updateMatrix();lanterns.setMatrixAt(i,dummy.matrix)});scene.add(lanterns);
const gable=['#30263f','#403146','#56394b','#493043'],siding=['#aa7652','#c38a5e','#ba855d','#927558'];
function cottage(x,y,z,s,lean,rot,witch=false){const h=new T.Group();h.position.set(x,y,z);h.rotation.set(0,rot,lean);h.scale.setScalar(s);scene.add(h);
 const w=2.1,d=1.65,hh=2.05;
 for(let i=0;i<8;i++)cube(0,(i+.5)*hh/8,0,w+range(-.035,.035),hh/8,d,pick(siding));
 for(const xx of [-.94,.93])cube(xx,1,.86,.16,2.02,.13,'#503844');cube(0,1.74,.91,2.16,.15,.12,'#533a3e');
 for(let row=0;row<10;row++){const width=2.55-row*.235;cube(.026*row,2.12+row*.168,0,width,.19,2,pick(gable));for(const side of [-1,1])cube(.026*row+side*(width/2-.055),2.22+row*.168,0,.14,.065,2.14,pick(['#795365','#63465e']))}
 for(const xx of [-.57,.58]){cube(xx,1.18,.895,.57,.79,.09,'#4e3540');cube(xx,1.21,.96,.41,.6,.07,'#ffd363');cube(xx,1.21,1.005,.055,.62,.04,'#745036');cube(xx,1.21,1.006,.43,.055,.04,'#745036')}
 cube(0,.55,.93,.45,1.08,.13,'#4b3942');cube(.035,.73,1.005,.2,.34,.05,'#ffb545');
 for(const xx of [-1.065,1.065]){cube(xx,1.14,0,.07,.74,.65,'#563944');cube(xx*1.04,1.14,0,.065,.56,.46,'#ffc561')}
 cube(-.68,3.12,-.29,.32,1.06,.36,'#79524e');cube(-.68,3.68,-.29,.45,.16,.46,'#533b49');
 if(witch){cube(0,-.12,.42,2.96,.2,2.49,'#76503f');for(let i=-3;i<=3;i++)cube(i*.41,.23,1.55,.07,.62,.07,'#654a41');cube(0,.55,1.55,2.9,.07,.09,'#735943')}
 flush(h);return h;}
flush();cottage(-3.8,3.92,-.1,.88,.095,.24);cottage(3.7,3.96,.05,.96,-.075,-.3);cottage(-2.75,3.9,-2.73,.75,-.075,.55);cottage(2.68,3.91,-2.68,.65,.06,-.4);
for(let i=0;i<24;i++){let f=i/23,r=1.2-f*.65;cube(Math.sin(f*4.8)*.76,3.86+f*4.65,-.6+Math.cos(f*3.3)*.32,r*1.7,.47,r*1.5,pick(['#685037','#715738','#806541','#66563a']),0,f*1.2);}
flush();
const high=cottage(-.67,8.52,-.87,1.04,-.091,-.19,true);
for(let i=0;i<85;i++){let z=range(-4.2,4.8),x=Math.sin(z*.65)*.98+range(-.62,.6);cube(x,3.999,z,range(.18,.43),.09,range(.15,.35),pick(['#9c8b7a','#a49683','#80786e']),0,range(-.22,.22))}
function fence(a,b,n){for(let i=0;i<=n;i++){const p=a.clone().lerp(b,i/n);cube(p.x,4.34,p.z,.12,.9,.13,'#53403a')}for(const h of [.18,.54])stick(a.clone().add(v(0,h,0)),b.clone().add(v(0,h,0)),.058,'#67483b','box')}
fence(v(2.1,3.99,2.5),v(4.5,3.99,2.16),6);fence(v(2.1,3.99,2.5),v(1.8,3.99,3.4),3);
for(let i=0;i<9;i++){let x=range(2.1,4.15),z=range(1.43,3.35);cube(x,4.34,z,.39,.64,.17,pick(['#93908b','#7d8086']),0,range(-.3,.3),range(-.14,.14));cube(x,4.67,z,.27,.12,.16,'#a39b94');cube(x,4.47,z+.092,.16,.045,.02,'#666772')}
function gourd(x,z,s){cube(x,4+s*.43,z,s,s*.77,s*.85,'#ed7924');cube(x,4+s*.46,z,s*.72,s*.94,s*.95,'#ee9131');cube(x,4+s,z,.1,.19,.11,'#685b37');for(const side of [-1,1])cube(x+side*s*.17,4+s*.56,z+s*.49,s*.13,s*.15,.04,'#ffdf62');cube(x,4+s*.32,z+s*.49,s*.32,s*.09,.04,'#fdda5a')}
for(let i=0;i<20;i++)gourd(range(-4.5,-1.7),range(1.3,3.2),range(.29,.6));
function lamp(x,y,z,s){cube(x,y,z,.39*s,.52*s,.4*s,'#ffd077');for(const sign of [-1,1]){cube(x,y+sign*.31*s,z,.52*s,.11*s,.5*s,'#584147');cube(x+sign*.2*s,y,z+.19*s,.045*s,.54*s,.04*s,'#634647')}}
for(let side of [-1,1]){let x=side*4.5,z=-1.25;stick(v(x,3.95,z),v(x-.16,6.55,z),.18,'#5b4038','box');for(let i=0;i<6;i++){let p=v(x-.1,5.22+i*.16,z),q=p.clone().add(v((i%2?1:-1)*range(.4,1.07),range(.5,.88),range(-.6,.6)));stick(p,q,.09,'#674a3f','box');stick(q,q.clone().add(v(.15,.47,.12)),.057,'#73533e','box');if(i===3)lamp(q.x,q.y-.32,q.z,.72)}}
for(let i=0;i<27;i++){let a=TAU*i/27,green=pick(['#4d663f','#596840','#75743e']);for(let j=0;j<9;j++){let f=j/8,rad=1+.15*Math.sin(f*Math.PI);cube(Math.cos(a+f*.12)*6.1*rad,3.8-f*range(1.8,3.7),Math.sin(a+f*.12)*5.08*rad,.2,.43,.21,green);}}
for(let i=0;i<16;i++){const a=range(0,TAU),r=range(.8,3.75),l=range(1.1,3.2),x=Math.cos(a)*r,z=Math.sin(a)*r*.78;for(let j=0;j<7;j++)cube(x+Math.sin(j*.36+i)*.3,-4.5-j*l/7,z,.36-j*.035,.55,.36-j*.035,'#694633');if(i%3===0)lamp(x+Math.sin(6*.36+i)*.3,-4.8-6*l/7,z,.75)}
flush();scene.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}});
const witch=new T.Group();scene.add(witch);cube(0,.03,0,2.1,.08,.09,'#9d7148');for(let i=0;i<8;i++)cube(-1.06+range(-.2,.2),range(-.12,.12),range(-.16,.16),.8,.08,.1,'#b78a44',0,0,range(-.16,.16));cube(0,.45,0,.55,.77,.43,'#4d375f');cube(.15,.97,0,.34,.34,.34,'#c2ad79');cube(.09,1.18,0,.7,.09,.65,'#393345');for(let j=0;j<4;j++)cube(.08-j*.047,1.23+j*.109,0,.35-j*.065,.12,.35-j*.065,'#493651');flush(witch);witch.scale.setScalar(1.35);
const sparks=[],ghosts=[],bats=[],smoke=[];
for(let i=0;i<38;i++){let s=range(.045,.14);sparks.push(box(0,0,0,s,s,s,i%3?'#b27bf0':'#a8ed91',scene,true))}
for(let i=0;i<4;i++){let g=new T.Group();scene.add(g);cube(0,.37,0,.44,.64,.4,'#e6e8cd');cube(0,.72,0,.33,.16,.31,'#e6e8cd');for(let j=0;j<3;j++)cube((j-1)*.16,.05+rand()*.09,0,.13,.19,.36,'#cedbc5');for(const j of [-1,1])cube(j*.108,.49,.21,.072,.115,.041,'#4d4d5e');flush(g);ghosts.push(g)}
for(let i=0;i<10;i++){const g=new T.Group();scene.add(g);box(0,0,0,.15,.19,.16,'#392d46',g);for(const j of [-1,1])box(j*.24,0,0,.43,.09,.2,'#45334d',g);bats.push(g)}
for(let i=0;i<13;i++)smoke.push(box(0,0,0,1,1,1,pick(['#86b478','#92c788','#71a06d'])));
const wisps=Array.from({length:12},()=>box(0,0,0,.12,.15,.12,'#b9ff9a',scene,true));
function backdrop(){const c=$('#sky');c.width=innerWidth;c.height=innerHeight;const ctx=c.getContext('2d'),w=c.width,h=c.height;let g=ctx.createLinearGradient(0,0,0,h);g.addColorStop(0,'#201632');g.addColorStop(.58,'#594064');g.addColorStop(1,'#30213d');ctx.fillStyle=g;ctx.fillRect(0,0,w,h);const saved=seed;seed=521;
for(let i=0;i<370;i++){ctx.fillStyle=pick(['#c4a6ba','#8e7f9f','#e4d4c4']);const s=rand()<.1?2:1;ctx.fillRect(rand()*w,rand()*h,s,s)}
let cx=w*(w<600?.7:.655),cy=h*(w<600?.25:.245),r=Math.min(w*.215,h*.136);ctx.save();ctx.beginPath();ctx.arc(cx,cy,r,0,TAU);ctx.clip();let mg=ctx.createLinearGradient(cx,cy-r,cx,cy+r);mg.addColorStop(0,'#fbe0ad');mg.addColorStop(1,'#d3ac94');ctx.fillStyle=mg;ctx.fillRect(cx-r,cy-r,2*r,2*r);for(let i=0;i<170;i++){ctx.fillStyle='rgba(154,103,112,.065)';ctx.fillRect(cx+range(-r,r),cy+range(-r,r),range(2,14),range(2,8))}ctx.restore();
for(let i=0;i<35;i++){let x=rand()*w,y=range(.18,.85)*h;ctx.fillStyle=i%2?'#69506d83':'#8a668066';for(let j=0;j<7;j++)ctx.fillRect(x+j*12,y+Math.floor(Math.sin(j)*2)*4,range(22,80),range(4,12))}seed=saved}
let angle=.24,el=.24,zoom=1,down,auto=true,time=0,ignition=0,last=performance.now();
function size(){backdrop();render.setSize(innerWidth,innerHeight);const ratio=innerWidth/innerHeight,half=Math.max(12.35,9.5/ratio)/zoom;Object.assign(camera,{left:-half*ratio,right:half*ratio,top:half,bottom:-half});camera.updateProjectionMatrix()}size();onresize=size;
$('#view').onpointerdown=e=>{down=[e.clientX,e.clientY];e.target.setPointerCapture(e.pointerId)};$('#view').onpointermove=e=>{if(!down)return;angle-=(e.clientX-down[0])*.009;el=T.MathUtils.clamp(el+(e.clientY-down[1])*.006,-.28,1.13);down=[e.clientX,e.clientY]};$('#view').onpointerup=$('#view').onpointercancel=()=>down=null;$('#view').onwheel=e=>{e.preventDefault();zoom=T.MathUtils.clamp(zoom*Math.exp(-e.deltaY*.001),.65,1.7);size()};
$('#pause').onclick=()=>{auto=!auto;$('#pause').textContent=auto?'暂停环绕':'继续环绕';$('#pause').setAttribute('aria-pressed',String(!auto))};$('#relight').onclick=()=>{ignition=time;$('#relight').textContent='烛火初燃'};
function frame(now){time+=Math.min(.08,(now-last)/1000);const dt=Math.min(.08,(now-last)/1000);last=now;if(auto&&!down)angle+=dt*.037;const a=time*.36+.35;
witch.position.set(Math.cos(a)*8,5.9+Math.sin(a*2)*1.1,Math.sin(a)*6.8);witch.rotation.y=-a-Math.PI/2;witch.rotation.z=.13*Math.cos(a);
sparks.forEach((s,i)=>{let lag=(i/38)*.77,aa=a-lag;s.position.set(Math.cos(aa)*8+Math.sin(i*3)*lag,5.85+Math.sin(aa*2)*1.1+Math.cos(i)*lag,Math.sin(aa)*6.8+Math.sin(i)*lag);s.rotation.z=time+i});
ghosts.forEach((g,i)=>g.position.set(2.25+(i%2)*1.23+Math.sin(time+i)*.17,4.55+Math.sin(time*1.3+i)*.28,1.3+Math.floor(i/2)*1.04));
bats.forEach((b,i)=>{let a=time*.6+i*2.16;b.position.set(Math.cos(a)*(2+i*.16),8.3+Math.sin(a*1.7+i)*1.6,Math.sin(a)*2.8);b.rotation.y=-a;b.children[1].rotation.z=Math.cos(time*9+i)*.63;b.children[2].rotation.z=-b.children[1].rotation.z});
smoke.forEach((s,i)=>{let f=(time*.21+i/13)%1;s.position.copy(high.localToWorld(v(-.68,3.72,-.29)));s.position.add(v(f*.7+Math.sin(f*7)*.14,f*2.1,-f*.3));s.scale.setScalar((.24+.23*f)*Math.sin(Math.PI*f));s.rotation.y=f*1.6});
wisps.forEach((s,i)=>s.position.set(Math.sin(i*2.7+time*.12)*7,4.1+Math.sin(time+i)*1.25,Math.cos(i*2.7+time*.12)*5.2));
let litUp=Math.min(1,(time-ignition)*1.8);lanternMat.color.set('#ffb940').multiplyScalar(.03+litUp*(.97+.12*Math.sin(time*8)+.04*Math.sin(time*21)));if(litUp===1)$('#relight').textContent='重新点烛';
camera.position.set(Math.sin(angle)*37*Math.cos(el),2.1+Math.sin(el)*37,Math.cos(angle)*37*Math.cos(el));camera.lookAt(0,2.1,0);render.render(scene,camera);document.documentElement.dataset.angle=angle.toFixed(3);if(time>.58)document.documentElement.dataset.ready='true';requestAnimationFrame(frame)}requestAnimationFrame(frame);
