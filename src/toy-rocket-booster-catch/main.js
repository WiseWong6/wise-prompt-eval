import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
const R=new T.WebGLRenderer({antialias:true});document.querySelector('#stage').append(R.domElement);R.setPixelRatio(Math.min(1.6,devicePixelRatio));R.shadowMap.enabled=true;R.shadowMap.type=T.PCFSoftShadowMap;R.outputColorSpace=T.SRGBColorSpace;
const S=new T.Scene();S.background=new T.Color('#24383d');S.fog=new T.FogExp2('#2c3e40',.034);
const cam=new T.PerspectiveCamera(34,1,.1,100),ctrl=new OrbitControls(cam,R.domElement);ctrl.enablePan=false;ctrl.minDistance=7;ctrl.maxDistance=28;ctrl.minPolarAngle=.54;ctrl.maxPolarAngle=1.43;ctrl.minAzimuthAngle=-.7;ctrl.maxAzimuthAngle=1.22;ctrl.target.set(0,2.75,0);
S.add(new T.HemisphereLight(0xffe9c3,0xb5a18c,1.8));
const key=new T.SpotLight(0xffe3a3,295,26,.83,.63,1.3);key.position.set(2.6,7.75,-.42);key.target.position.set(-.25,0,0);S.add(key,key.target);key.castShadow=true;key.shadow.mapSize.set(2048,2048);key.shadow.bias=-.00022;key.shadow.normalBias=.014;
const fill=new T.DirectionalLight(0xfff0c7,1.9);fill.position.set(-6,9,6);S.add(fill);
const group=(p=S)=>{const g=new T.Group();p.add(g);return g},materials=new Map(),mat=(color,metal=.05)=>{const k=color+metal;if(!materials.has(k))materials.set(k,new T.MeshStandardMaterial({color,metalness:metal,roughness:.55}));return materials.get(k)};
function shape(g,geo,c,x,y,z,m=0){const a=new T.Mesh(geo,typeof c==='object'?c:mat(c,m));a.position.set(x,y,z);a.receiveShadow=a.castShadow=true;g.add(a);return a}
const box=(g,x,y,z,w,h,d,c,m=0)=>shape(g,new T.BoxGeometry(w,h,d),c,x,y,z,m),cyl=(g,x,y,z,rt,rb,h,c,m=0,n=32)=>shape(g,new T.CylinderGeometry(rt,rb,h,n),c,x,y,z,m),ball=(g,x,y,z,w,h,d,c,m=0)=>{let a=shape(g,new T.SphereGeometry(1,20,13),c,x,y,z,m);a.scale.set(w,h,d);return a};
function rod(g,a,b,r,c){const A=new T.Vector3(...a),B=new T.Vector3(...b),D=B.clone().sub(A);let m=cyl(g,0,0,0,r,r,D.length(),c,.24,12);m.position.copy(A.add(B).multiplyScalar(.5));m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),D.normalize());return m}
function decal(g,txt,x,y,z,w,h,bg,ink){const c=document.createElement('canvas');c.width=768;c.height=180;const k=c.getContext('2d');k.fillStyle=bg;k.fillRect(0,0,c.width,c.height);k.fillStyle=ink;k.font='bold 98px monospace';k.textAlign='center';k.textBaseline='middle';k.fillText(txt,384,96,720);const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshStandardMaterial({map,roughness:.83}));m.position.set(x,y,z);g.add(m);return m}
const wood=document.createElement('canvas');wood.width=1024;wood.height=512;const wc=wood.getContext('2d');wc.fillStyle='#a87954';wc.fillRect(0,0,1024,512);let seed=642;const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
for(let i=0;i<1500;i++){const y=rand()*512,a=rand()*7,b=rand()*3+1;wc.beginPath();wc.strokeStyle=i%4?'rgba(99,61,40,.12)':'rgba(231,186,123,.26)';wc.lineWidth=rand()*1.2+.3;for(let x=0;x<=1024;x+=12){const v=y+Math.sin(x*.013+a)*b+Math.sin(x*.033+a)*.65;if(!x)wc.moveTo(x,v);else wc.lineTo(x,v)}wc.stroke()}
const map=new T.CanvasTexture(wood);map.colorSpace=T.SRGBColorSpace;map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(3,3);const table=box(S,0,-.28,0,46,.5,26,new T.MeshStandardMaterial({map,roughness:.67}));
const teal='#3e8584',deep='#285557',cream='#f4ddb0',red='#bc4938',metal='#676e63',yellow='#e5ad45';
box(S,0,4.8,-7.5,43,12,.35,'#334c50');
for(let j=0;j<14;j++)box(S,-14+j*2.1,4.5,-7.28,.036,10,.04,'#40585a');
const model=group();box(model,0,.12,0,6.0,.28,3.95,'#b8804e');box(model,0,.29,0,5.89,.10,3.87,'#dcc79d');box(model,0,.355,0,5.65,.055,3.64,'#5e8277');
for(const x of [-2.65,2.65])for(const z of [-1.62,1.62]){cyl(model,x,.4,z,.105,.11,.06,'#bfab79',.4);box(model,x,.439,z,.12,.008,.019,'#725d48')}
decal(model,'CATCH WORKS',0,.176,1.986,2.4,.18,'#294e4d','#f4dfaa');
const X=-1.48;box(model,X,.46,0,1.12,.16,1.26,deep);
for(const x of [-.43,.43])for(const z of [-.46,.46])box(model,X+x,2.95,z,.11,5,.11,teal,.22);
for(let i=0;i<6;i++){const y=.50+i*.79;for(const z of [-.46,.46]){box(model,X,y,z,.94,.09,.10,deep);rod(model,[X-.42,y,z],[X+.42,y+.79,z],.042,teal);rod(model,[X+.42,y,z],[X-.42,y+.79,z],.035,teal)}for(const x of [-.43,.43])rod(model,[X+x,y,-.46],[X+x,y+.79,.46],.04,teal)}
for(let i=0;i<23;i++)box(model,X-.52,.61+i*.216,.16,.17,.04,.25,cream);
box(model,X,5.41,0,1.25,.13,1.30,deep);for(const z of [-.55,.55]){rod(model,[X-.54,5.71,z],[X+.54,5.71,z],.028,yellow);for(const x of [-.52,0,.52])rod(model,[X+x,5.47,z],[X+x,5.70,z],.024,yellow)}
cyl(model,X,5.64,0,.12,.16,.39,red);ball(model,X,5.84,0,.11,.12,.11,'#ffc67b');decal(model,'07',X,4.53,.524,.46,.31,'#d9ac59','#2c5753');
const rx=.43;const deck=cyl(model,rx,.51,0,.96,1.05,.25,'#c7aa79');cyl(model,rx,.66,0,.72,.85,.1,deep);
const booster=group(),upper=group();const bottom=.75;
function hoop(g,y,r,c,h=.07){cyl(g,0,y,0,r,r,h,c,.22)}
cyl(booster,0,1.28,0,.49,.55,2.50,cream,.15);hoop(booster,.36,.552,red,.19);hoop(booster,2.26,.503,red,.16);hoop(booster,.14,.56,deep,.18);hoop(booster,2.52,.50,metal,.10);hoop(booster,1.73,.529,'#c7ad85',.035);
for(const a of [0,Math.PI/2,Math.PI,Math.PI*1.5]){const g=group(booster);g.rotation.y=a;const sh=new T.Shape();sh.moveTo(.44,.23);sh.lineTo(.90,.03);sh.lineTo(.84,.43);sh.lineTo(.50,1.06);sh.closePath();const f=shape(g,new T.ExtrudeGeometry(sh,{depth:.09,bevelEnabled:true,bevelSegments:2,steps:1,bevelSize:.04,bevelThickness:.03}),red,0,0,-.045)}
decal(booster,'07',0,1.17,.534,.56,.32,'#e5cfa3','#305b58');
for(let i=0;i<16;i++){const a=i*Math.PI/8;ball(booster,Math.sin(a)*.53,.68,Math.cos(a)*.53,.027,.027,.027,'#ab9473',.38)}
cyl(upper,0,.54,0,.456,.485,1.0,cream,.15);hoop(upper,.09,.497,teal,.14);hoop(upper,.79,.473,red,.13);shape(upper,new T.LatheGeometry([[.46,.98],[.44,1.15],[.38,1.39],[.27,1.61],[.13,1.81],[.018,1.99]].map(v=>new T.Vector2(...v)),36),red,0,0,0,.26);
for(const a of [-.70,.40,1.48]){let g=group(upper);g.rotation.y=a;let ring=cyl(g,0,.53,.454,.161,.17,.064,'#b39560',.6);ring.rotation.x=Math.PI/2;let glass=ball(g,0,.53,.493,.130,.13,.039,'#2a555f',.42);ball(g,-.039,.58,.525,.037,.031,.008,'#dfe6cb')}
const carrier=group(model);carrier.position.set(X,2.34,0);box(carrier,0,0,0,1.12,.40,1.17,deep);const arms=[];
for(const s of [-1,1]){const pivot=group(carrier);pivot.position.set(.36,.02,s*.46);box(pivot,.71,0,0,1.42,.16,.16,yellow,.25);box(pivot,1.42,.015,-s*.07,.34,.18,.28,deep,.18);cyl(pivot,.05,.13,0,.12,.12,.05,cream,.25);arms.push([pivot,s])}
const lamp=group();lamp.position.set(3.62,0,-1.6);lamp.scale.setScalar(.88);cyl(lamp,0,.15,0,.83,.96,.27,deep,.32);cyl(lamp,0,.31,0,.45,.57,.08,teal);for(const s of [-1,1]){rod(lamp,[s*.085,.34,0],[.55+s*.085,3.46,-.19],.075,teal);rod(lamp,[.55+s*.085,3.46,-.19],[-.85+s*.085,6.31,-.07],.068,teal)}
for(const [x,y,z] of [[0,.39,0],[.55,3.46,-.19],[-.85,6.31,-.07]])ball(lamp,x,y,z,.20,.20,.21,'#a88253',.55);
const shade=group(lamp);shade.position.set(-1.00,6.17,-.08);shade.rotation.z=-.56;
const shell=shape(shade,new T.LatheGeometry([[.14,.60],[.24,.54],[.36,.36],[.53,.12],[.80,-.17],[.86,-.24],[.84,-.30],[.77,-.23],[.50,.07],[.19,.48]].map(p=>new T.Vector2(...p)),48),teal,0,0,0,.28);cyl(shade,0,-.235,0,.81,.81,.028,'#e8c783');ball(shade,0,-.28,0,.24,.16,.24,new T.MeshBasicMaterial({color:0xffe9a3}));key.position.set(2.70,5.21,-1.67);key.intensity=115;
const cordPoints=[[3.9,.065,-1.7],[4.3,.04,-2.55],[3.24,.04,-3.13],[1.7,.04,-3.58],[1.1,.04,-5.0],[2.2,.04,-7.1]].map(v=>new T.Vector3(...v));shape(S,new T.TubeGeometry(new T.CatmullRomCurve3(cordPoints),50,.044,8,false),'#394b44',0,0,0);
const book=group();book.position.set(-3.83,0,-2.62);book.rotation.y=-.3;for(const [j,c] of ['#6c796e','#b16a50'].entries()){box(book,0,.16+j*.29,0,2.23,.24,1.62,'#e6cfaa');for(const dh of [-.135,.135])box(book,0,.16+j*.29+dh,0,2.30,.045,1.68,c);box(book,-1.10,.16+j*.29,0,.09,.30,1.67,c)}
const pencil=group();pencil.position.set(-2.95,.10,2.45);pencil.rotation.y=-.38;rod(pencil,[-1,0,0],[1.07,0,0],.071,yellow);rod(pencil,[.97,0,0],[1.15,0,0],.078,'#a19e8b');rod(pencil,[1.15,0,0],[1.32,0,0],.074,'#bf816f');let pt=cyl(pencil,-1.14,0,0,0,.071,.31,'#d6b086');pt.rotation.z=Math.PI/2;
const launchPad=group(model);launchPad.position.set(2.12,.43,1.09);box(launchPad,0,0,0,.92,.14,.67,deep);const redButton=cyl(launchPad,0,.13,0,.25,.27,.16,red,.15);const plumes=Array.from({length:24},(_,i)=>{const b=ball(S,0,0,0,.14,.14,.14,i%3?'#e1d8ba':'#d5c9ac');return b});
let start=null,phase=0;const output=document.querySelector('output'),btn=document.querySelector('#launch');function phaseTo(i){phase=i;document.body.dataset.phase=i;output.textContent=['就位 · 等待发射','升空 · 玩具离架','分离 · 上级飞离','返场 · 助推器下降','捕获 · 机械臂合拢','完成 · 已接住'][i];document.querySelectorAll('.dots b').forEach((b,k)=>b.classList.toggle('on',k<i));btn.disabled=i>0&&i<5;btn.textContent=i===5?'再来一次 ↻':'LAUNCH ↑'}
function reset(){start=null;phaseTo(0);booster.position.set(rx,bottom,0);upper.position.set(rx,bottom+2.59,0);upper.rotation.z=booster.rotation.z=0;upper.visible=true;carrier.position.y=2.34;arms.forEach(([g,s])=>g.rotation.y=-s*.50);plumes.forEach(b=>b.visible=false);redButton.position.y=.13}
function launch(){if(start!==null)return;reset();start=performance.now();phaseTo(1)}btn.onclick=launch;document.querySelector('#reset').onclick=reset;
const ray=new T.Raycaster();let down=null;R.domElement.onpointerdown=e=>down=[e.clientX,e.clientY];R.domElement.onpointerup=e=>{if(!down||Math.hypot(e.clientX-down[0],e.clientY-down[1])>6)return;ray.setFromCamera(new T.Vector2(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2),cam);if(ray.intersectObject(redButton).length)launch()};
function resize(){R.setSize(innerWidth,innerHeight);cam.aspect=innerWidth/innerHeight;const n=cam.aspect<.83;cam.fov=n?63:36;cam.position.set(n?6.15:6.7,n?6.28:5.47,n?12.67:11.05);ctrl.target.set(.44,n?2.65:2.67,0);cam.updateProjectionMatrix();ctrl.update()}addEventListener('resize',resize);resize();reset();
const sat=x=>Math.max(0,Math.min(1,x)),smooth=x=>{let u=sat(x);return u*u*(3-2*u)};
function frame(now){if(start!==null){const t=(now-start)/1000,p=t<2.1?1:t<4.1?2:t<7.2?3:t<8.3?4:5;if(p!==phase)phaseTo(p);const rise=smooth(t/2.6);let y=bottom+rise*4.55,x=rx+rise*.38;if(t>3.1){const u=smooth((t-3.1)/4.24);y=(bottom+4.55)*(1-u)+(bottom+.51)*u;x=rx+.38*(1-u)+.91*Math.sin(u*Math.PI)}booster.position.set(x,y,0);booster.rotation.z=.09*Math.sin(sat((t-2.0)/5.2)*Math.PI*2);
upper.position.set(rx+.38*rise+smooth((t-2.1)/2.0)*5.1,bottom+2.59+rise*4.55+smooth((t-2.1)/2.6)*7.6,0);upper.rotation.z=-smooth((t-2.1)/2.4)*.84;upper.visible=t<4.9;
carrier.position.y=2.34+.51*smooth((t-4.6)/2.3);arms.forEach(([g,s])=>g.rotation.y=-s*(.50+.19*smooth(t/2)-.66*smooth((t-7.2)/1.1)));
plumes.forEach((b,i)=>{const u=t*.67-i*.036;b.visible=u>0&&u<1;if(!b.visible)return;let a=i*2.4;b.position.set(rx+Math.cos(a)*u*1.32,.73+u*.70,Math.sin(a)*u*.97);b.scale.setScalar(Math.sin(u*Math.PI)*(.12+.07*(i%4)))});
redButton.position.y=t<.4?.075:.13;if(p===5)start=null}
R.render(S,cam);document.documentElement.dataset.ready='1';requestAnimationFrame(frame)}requestAnimationFrame(frame);

