import {T,stage,batch,glow,pool,rng,clamp,mix,TAU} from './kit.js';
import {rock,mesh,beam,group,mat,shape,jackLantern} from './carriage-assets.js';
import {makeTrain} from './carriage-train.js';
import {village} from './carriage-village.js';
import {landscape} from './carriage-landscape.js';
import {createAtmosphere} from './carriage-sound.js';

const {scene,cam,renderer,canvas}=stage({fov:36,far:215,exposure:1.12,shadows:true});
const fixed=group(scene), accents=group(scene), moving=group(scene), nearFx=group(scene);
const random=rng(908372);
const key=new T.DirectionalLight('#ffdebd',1.88);key.position.set(-8,19,13);
key.castShadow=true;key.shadow.mapSize.set(1536,1536);
Object.assign(key.shadow.camera,{left:-19,right:19,top:15,bottom:-15,near:.5,far:52});
key.shadow.bias=-.00035;key.shadow.normalBias=.025;scene.add(key);
const fill=new T.HemisphereLight('#929dc3','#7a5555',1.42);scene.add(fill);
const moon=new T.DirectionalLight('#a6b1f1',2.27);moon.position.set(13,11,-15);scene.add(moon);
const kick=new T.DirectionalLight('#e7baab',.50);kick.position.set(15,5,17);scene.add(kick);
const still=new URLSearchParams(location.search).has('still');
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;

const footprint=[[-15.47,-9.64],[-13.78,-11.93],[-10.18,-12.52],[-.23,-12.67],[10.03,-12.49],[14.5,-11.12],[16.01,-8.12],[16.22,7.8],[14.75,10.45],[11.08,11.8],[-10.64,11.8],[-14.56,10.72],[-16.2,8.2],[-16.35,-6.7]];
function baseLayer(y,thickness,c,scale){
  const face=shape(footprint.map(([x,z])=>[x,-z]));
  const g=new T.ExtrudeGeometry(face,{depth:thickness,bevelEnabled:false});g.rotateX(-Math.PI/2);
  return mesh(g,c,0,y,0,scale,1,scale,fixed);
}
baseLayer(-2.01,.23,'#3e2933',.974);
baseLayer(-1.79,.076,'#86624d',.994);
baseLayer(-1.715,.57,'#5e4249',1);
baseLayer(-1.145,.077,'#ac865d',1.007);
baseLayer(-1.069,.17,'#493a4b',1.000);
baseLayer(-.913,.30,'#675966',.981);
const creek=[[-14.36,9.34],[-12.13,10.65],[-9.47,8.79],[-7.21,5.1],[-5.91,1.3],[-5.77,-.47],[-7.11,-4.09],[-8.17,-2.05],[-8.57,1.91],[-10.16,5.6],[-12.89,7.82]];
const landShape=shape(footprint.map(([x,z])=>[x*.98,-z*.98]));
landShape.holes.push(shape(creek.map(([x,z])=>[x,-z])));
const landGeo=new T.ExtrudeGeometry(landShape,{depth:.69,bevelEnabled:false});landGeo.rotateX(-Math.PI/2);
const surfaceMap=(()=>{
  const c=document.createElement('canvas');c.width=c.height=512;const x=c.getContext('2d');
  x.fillStyle='#685761';x.fillRect(0,0,512,512);
  for(let i=0;i<4800;i++){
    x.fillStyle=['#745d64','#5b4c60','#64545b','#735a5a','#6b5a62'][i%5];
    const a=random()*512,b=random()*512,w=.3+random()*3.2;
    x.fillRect(a,b,w,w*(.6+random()));
  }
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(.16,.16);t.anisotropy=4;return t;
})();
const soil=new T.MeshStandardMaterial({map:surfaceMap,roughness:.89});
const ground=mesh(landGeo,[soil,new T.MeshStandardMaterial({color:'#675b66',roughness:.92})],0,-.68,0,1,1,1,fixed);
ground.receiveShadow=true;
const creekGeo=new T.ShapeGeometry(shape(creek.map(([x,z])=>[x,-z])));creekGeo.rotateX(-Math.PI/2);
const water=new T.MeshStandardMaterial({color:'#222b3c',roughness:.27,metalness:.52,side:T.DoubleSide});
mesh(creekGeo,water,0,-.47,0,1,1,1,fixed).receiveShadow=true;
for(let i=0;i<165;i++){
  const x=-14.5+random()*29,z=-10.5+random()*21.8;
  if(x<-5.4&&z>1.5&&z<-x+1)continue;
  rock(fixed,['#786868','#655765','#72616a','#8d7370','#7d6b6d'][i%5],x,.015,z,.22+random()*.26,.046+random()*.08,.17+random()*.30);
}
const curve=new T.CatmullRomCurve3(Array.from({length:128},(_,i)=>{
  const a=TAU*i/128;
  return new T.Vector3(12.88*Math.sin(a),0,8.67*Math.cos(a));
}),true,'centripetal');
curve.arcLengthDivisions=2600;curve.updateArcLengths();
const routeLength=curve.getLength();
const trackU=s=>((s/routeLength)%1+1)%1;
const V=(s,offset=0,y=0)=>{
  const u=trackU(s), p=curve.getPointAt(u), t=curve.getTangentAt(u);
  p.x+=-t.z*offset;p.z+=t.x*offset;p.y=y;return p;
};
const angle=s=>{
  const t=curve.getTangentAt(trackU(s));return Math.atan2(-t.z,t.x);
};
const sleeperGeo=new T.BoxGeometry(.18,.106,1.56);
const sleepers=new T.InstancedMesh(sleeperGeo,mat('#71595b'),Math.ceil(routeLength/.36));
const baseSleep=new T.Object3D();
for(let i=0;i<sleepers.count;i++){
  const s=routeLength*i/sleepers.count, q=V(s,0,.22);
  baseSleep.position.copy(q);baseSleep.rotation.y=angle(s)+(random()-.5)*.052;
  baseSleep.scale.set(.91+random()*.19,.82+random()*.18,.93+random()*.12);baseSleep.updateMatrix();
  sleepers.setMatrixAt(i,baseSleep.matrix);
  sleepers.setColorAt(i,new T.Color(['#c1a19c','#dcb49b','#c79991'][i%3]));
}
sleepers.receiveShadow=true;fixed.add(sleepers);
function trackBand(width,y,color,offset=0){
  const pos=[], n=257;
  for(let i=0;i<n-1;i++){
    const s=i/(n-1)*routeLength, e=(i+1)/(n-1)*routeLength;
    const p=[V(s,offset-width/2,y),V(s,offset+width/2,y),V(e,offset+width/2,y),V(e,offset-width/2,y)];
    for(const j of [0,1,2,0,2,3])pos.push(...p[j]);
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.computeVertexNormals();
  const m=mesh(g,new T.MeshStandardMaterial({color,side:T.DoubleSide,roughness:.77}),0,0,0,1,1,1,fixed);m.receiveShadow=true;
}
trackBand(1.83,.151,'#76646a');
for(const side of [-1,1]){
  for(const [radius,h,c] of [[.062,.300,'#655765'],[.035,.351,'#b5a3ad']]){
    const points=Array.from({length:144},(_,i)=>V(i*routeLength/144,side*.55,h));
    const g=new T.TubeGeometry(new T.CatmullRomCurve3(points,true,'centripetal'),300,radius,5,true);
    mesh(g,new T.MeshStandardMaterial({color:c,roughness:.34,metalness:.49}),0,0,0,1,1,1,fixed).receiveShadow=true;
  }
}
for(let i=0;i<390;i++){
  const s=random()*routeLength,p=V(s,(random()<.5?-1:1)*(.69+random()*.36),.16);
  rock(fixed,['#82706f','#77676f','#8d7a74','#685b6a','#8b7579'][i%5],p.x,p.y,p.z,.079+random()*.13,.035+random()*.043,.054+random()*.1).rotation.y=random()*TAU;
}
const openDistance=4.8, carSpacing=[0,2.58,4.93,7.29];
const train=makeTrain(moving,routeLength);
const heroGourds=[
  jackLantern(fixed,moving,2.04,.04,10.27,{size:.71,squash:.99,yaw:.34,expr:0,hero:true,phase:2.1}),
  jackLantern(fixed,moving,3.65,.075,10.49,{size:.87,squash:.92,yaw:.48,expr:1,hero:true,phase:4.3}),
  jackLantern(fixed,moving,5.27,.02,9.93,{size:.67,squash:1.16,yaw:.35,expr:2,hero:true,phase:1.3})
];
for(const [i,[x,z]] of [[2.04,10.27],[3.65,10.49],[5.27,9.93]].entries()){
  pool(nearFx,x,z+.12,3.94,2.9,'#e38d50',.47,.048);
  for(let j=0;j<27;j++){
    const a=random()*TAU,d=.36+random()*1.27;
    rock(fixed,['#9b7566','#83656a','#a47b67','#836871'][j%4],x+d*Math.cos(a),.038,z+d*Math.sin(a),.125+random()*.095,.043,.09+random()*.08);
  }
}
const inDistance=.325*routeLength,outDistance=.682*routeLength;
const covers=s=>s>=inDistance+1.51 && s<=outDistance-1.51;
const switchTime=(((inDistance+outDistance+carSpacing[3])*.5-openDistance)/routeLength)*12;
function setTrainPositions(time){
  const distance=openDistance+time/12*routeLength, bodyPositions=[];
  train.bodies.forEach((c,i)=>{
    const a=distance-carSpacing[i],p=V(a,0,.005),route=trackU(a)*routeLength;
    c.position.copy(p);c.rotation.y=angle(a);c.visible=!covers(route);
    bodyPositions.push({route,x:p.x,z:p.z,visible:c.visible});
  });
  return {distance,bodyPositions};
}
const hamlet=village(fixed,moving,nearFx);
const wild=landscape(fixed,moving,nearFx,{V,angle,length:routeLength,inDistance,outDistance});
for(const data of [[12.03,9.51],[-14.06,8.83],[13.83,7.09],[-13.41,7.78]]){
  const [x,z]=data;
  for(let j=0;j<21;j++){
    const px=x+(random()-.5)*1.5,pz=z+(random()-.5)*1.37,
      h=.14+random()*.23,stem='#6c5156',head=['#7b6266','#9b725f','#8b5e5e'][j%3];
    beam(fixed,stem,[px,.021,pz],[px+(random()-.5)*.12,h,pz+.045],.018,.016);
    rock(fixed,head,px+.021,h,pz+.045,.05,.085,.062).rotation.z=(random()-.5)*1.1;
  }
}
batch(fixed,{merge:true});

const allGourds=[...heroGourds,...hamlet.pumpkins,...wild.tunnelPumpkins];
const steam=Array.from({length:29},(_,i)=>({
  sprite:glow(nearFx,0,0,0,i%3===0?'#b0acc0':'#e0b4ad',1,0,'steam'),seed:random(),spread:random()
}));
const houseSmoke=Array.from({length:11},(_,i)=>({
  sprite:glow(nearFx,0,0,0,'#b49ba3',1,0,'steam'),seed:i/11
}));
const leafGeo=new T.BufferGeometry();
leafGeo.setAttribute('position',new T.Float32BufferAttribute([0,.038,.5,-.27,-.015,.08,0,.08,-.51,0,.038,.5,0,.08,-.51,.32,-.035,.12],3));leafGeo.computeVertexNormals();
const leavesGeom=new T.InstancedMesh(leafGeo,new T.MeshStandardMaterial({color:'#c1886d',side:T.DoubleSide}),96);
const leafData=Array.from({length:leavesGeom.count},(_,i)=>{
  leavesGeom.setColorAt(i,new T.Color(['#b5735c','#bca087','#a86255','#967373'][i%4]));
  return [random(),random(),random(),random()];
});
leavesGeom.frustumCulled=false;moving.add(leavesGeom);
const sparks=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshBasicMaterial({color:'#ffb267'}),24);
sparks.frustumCulled=false;moving.add(sparks);
const dummy=new T.Object3D();
const waitingMaterials=[];
hamlet.figureRoot.traverse(o=>{
  if(o.isMesh){o.material=o.material.clone();o.material.transparent=true;waitingMaterials.push(o.material);}
});

const turnEase=(lo,hi,t)=>{
  const v=clamp((t-lo)/(hi-lo));return v*v*(3-2*v);
};
const pulse=(t,center,width)=>Math.exp(-(((t-center)/width)**2));
const look=new T.Vector3(),desiredTarget=new T.Vector3(),desiredEye=new T.Vector3();
const defaultView=[.46,.46], mobileView=[.43,.48], trainCenter=new T.Vector3();
const presetNames=['DIORAMA','FOLLOW','STATION'];
let preset=0, playing=!still&&!reduced, elapsed=0, time=0, manual=false, hudHidden=false;
let inputYaw=0,inputPitch=0, targetZoom=1, smoothZoom=1, lampOff=false, lampMix=0;
let cameraFirst=true,sound=false,previousFrame=0;
let qualityCounter=0,fastTicks=0,cursorFocus=false;
const soundscape=createAtmosphere();
const clickSensor=new T.Raycaster(), ptr=new T.Vector2();
const playButton=document.querySelector('#play'), camButton=document.querySelector('#preset');
const soundButton=document.querySelector('#sound');
const surface=document.querySelector('#view'), hint=document.querySelector('#hint');
canvas.tabIndex=0;canvas.setAttribute('aria-describedby','controls-help');
canvas.setAttribute('aria-label','列车场景，可旋转与缩放');
function dismiss(){hint.classList.add('dismissed');}
function changePreset(to){
  preset=to;inputYaw=0;inputPitch=0;targetZoom=1;manual=false;
  camButton.textContent=presetNames[to];camButton.setAttribute('aria-label','切换视角，当前 '+presetNames[to]);
  dismiss();
}
function reset(){changePreset(0);}
function setPlay(on){
  playing=on;playButton.textContent=on?'暂停':'播放';
}
setPlay(playing);
function setHud(hidden,returnFocus=false){
  hudHidden=hidden;
  document.querySelector('#title').hidden=hidden;document.querySelector('#tools').hidden=hidden;
  const restore=document.querySelector('#restore');restore.hidden=!hidden;
  if(returnFocus)(hidden?restore:canvas).focus({preventScroll:true});
}
async function setSound(){
  if(sound){sound=false;updateSound();}
  else{
    sound=await soundscape.enable();
    if(!sound){soundButton.title='浏览器音频不可用';return;}
  }
  soundButton.setAttribute('aria-pressed',String(sound));
  soundButton.title=sound?'关闭声音':'开启声音';
}
camButton.onclick=()=>changePreset((preset+1)%presetNames.length);
document.querySelector('#reset').onclick=reset;
document.querySelector('#restart').onclick=()=>{time=0;elapsed=0;dismiss();};
document.querySelector('#hide').onclick=()=>setHud(true,true);
document.querySelector('#restore').onclick=()=>setHud(false,true);
playButton.onclick=()=>setPlay(!playing);soundButton.onclick=setSound;
if(new URLSearchParams(location.search).has('clean'))setHud(true);

const pointers=new Map();let firstPointer=null, pinched=false, lastGap=0;
function tuneZoom(value){
  targetZoom=clamp(value,.65,1.85);manual=true;dismiss();
}
function tuneAngle(dx,dy){
  const base=preset===0?(cam.aspect<1?mobileView[1]:defaultView[1]):preset===1?.34:.334;
  inputYaw+=dx;
  inputPitch=clamp(base+inputPitch+dy,Math.PI*12/180,Math.PI*65/180)-base;
  manual=true;dismiss();
}
function lampHit(x,y){
  const rect=canvas.getBoundingClientRect();
  ptr.set((x-rect.left)/rect.width*2-1,-(y-rect.top)/rect.height*2+1);
  clickSensor.setFromCamera(ptr,cam);
  const hit=clickSensor.intersectObject(hamlet.clickLamp,false)[0];
  return !!hit;
}
canvas.addEventListener('pointerdown',e=>{
  if(e.button>0)return;
  canvas.focus({preventScroll:true});
  canvas.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId,[e.clientX,e.clientY]);
  if(pointers.size===1){firstPointer=[e.clientX,e.clientY];pinched=false;}
  else{pinched=true;lastGap=0;}
});
canvas.addEventListener('pointermove',e=>{
  const a=pointers.get(e.pointerId);
  if(!a){
    if(e.pointerType==='mouse'){
      const on=lampHit(e.clientX,e.clientY);if(on!==cursorFocus)canvas.style.cursor=on?'pointer':'';
      cursorFocus=on;
    }
    return;
  }
  pointers.set(e.pointerId,[e.clientX,e.clientY]);
  if(pointers.size===2){
    const [[x,y],[tx,ty]]=pointers.values(),gap=Math.hypot(tx-x,ty-y);
    if(lastGap)tuneZoom(targetZoom*gap/lastGap);
    lastGap=gap;return;
  }
  if(!pinched && firstPointer && Math.hypot(e.clientX-firstPointer[0],e.clientY-firstPointer[1])>4){
    tuneAngle((a[0]-e.clientX)*.008,(e.clientY-a[1])*.0052);
  }
});
let lastTap=0;
function release(e){
  if(!pointers.has(e.pointerId))return;
  if(e.type==='pointerup'&&!pinched&&firstPointer&&Math.hypot(e.clientX-firstPointer[0],e.clientY-firstPointer[1])<5){
    if(lampHit(e.clientX,e.clientY)){lampOff=!lampOff;dismiss();lastTap=0;}
    else if(e.pointerType==='touch'){
      const now=performance.now();if(now-lastTap<340&&lastTap!==0){reset();lastTap=0;}else lastTap=now;
    }
  }
  pointers.delete(e.pointerId);
  if(pointers.size===0){lastGap=0;firstPointer=null;}
}
canvas.addEventListener('pointerup',release);
canvas.addEventListener('pointercancel',release);
canvas.addEventListener('lostpointercapture',release);
canvas.addEventListener('dblclick',e=>{if(!e.sourceCapabilities?.firesTouchEvents&&!lampHit(e.clientX,e.clientY))reset();});
canvas.addEventListener('wheel',e=>{
  if(e.ctrlKey||e.metaKey||e.altKey)return;
  e.preventDefault();
  const delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?surface.clientHeight:1);
  tuneZoom(targetZoom*Math.exp(-delta*.00096));
},{passive:false});
addEventListener('keydown',e=>{
  if(e.altKey||e.ctrlKey||e.metaKey)return;
  const k=e.key.toLowerCase(), focused=document.activeElement===canvas, neutral=focused||document.activeElement===document.body;
  const directions={arrowleft:[-.14,0],arrowright:[.14,0],arrowup:[0,.10],arrowdown:[0,-.10]};
  if(k==='c'&&!e.repeat)changePreset((preset+1)%presetNames.length);
  else if(k==='s'&&!e.repeat)setSound();
  else if(k==='r'&&!e.repeat){time=0;elapsed=0;}
  else if(k==='0'&&!e.repeat)reset();
  else if((k==='h'||k==='escape'&&hudHidden)&&!e.repeat)setHud(k==='h'?!hudHidden:false,true);
  else if(k===' '&&neutral&&!e.repeat){e.preventDefault();setPlay(!playing);}
  else if(focused&&directions[k]){e.preventDefault();tuneAngle(...directions[k]);}
  else if(focused&&(k==='+'||k==='='||k==='-'||k==='−')){e.preventDefault();tuneZoom(targetZoom*(k==='-'||k==='−'?1/1.14:1.14));}
});
document.addEventListener('visibilitychange',()=>{previousFrame=0;updateSound();});
window.solSeek=t=>{elapsed=time=((t%36)+36)%36;setPlay(false);};

const glassDark=new T.Color('#392e42'), glassLit=new T.Color('#d49769');
const lampLit=new T.Color('#edb170'),lampDim=new T.Color('#916653');
function updateSound(inside=false,lead=train.lead.position){
  soundscape.update({time,enabled:sound,playing,hidden:document.hidden,tunnel:inside,leadX:lead.x,leadZ:lead.z});
}
function updateCamera(dt){
  const mobile=cam.aspect<.94;
  const base=mobile?mobileView:defaultView;
  const drift=manual||reduced||still?0:.048*Math.sin(elapsed*TAU/36);
  let yaw=base[0]+drift, pitch=base[1], radius=mobile?56/cam.aspect*.73:40.9;
  if(preset===1){
    desiredTarget.copy(trainCenter);
    yaw=Math.atan2(trainCenter.x,trainCenter.z)+.31;
    pitch=.34;radius=mobile?33:19.8;
  }else if(preset===2){
    desiredTarget.set(.20,1.22,5.88);
    yaw=.28;pitch=.334;radius=mobile?33:19.8;
  }else desiredTarget.set(.5,-.19,.53);
  yaw+=inputYaw;pitch=clamp(pitch+inputPitch,Math.PI*12/180,Math.PI*65/180);
  const axisX=Math.sin(yaw),axisZ=Math.cos(yaw);
  const dot=desiredTarget.x*axisX+desiredTarget.z*axisZ;
  const outer=19.55;
  const escape=(Math.sqrt(dot*dot+outer*outer-desiredTarget.x**2-desiredTarget.z**2)-dot)/Math.cos(pitch);
  const above=(8.8-desiredTarget.y)/Math.sin(pitch);
  radius=Math.max(radius,Math.min(escape,above)+.32);
  desiredEye.set(desiredTarget.x+radius*Math.cos(pitch)*axisX,
    desiredTarget.y+radius*Math.sin(pitch),desiredTarget.z+radius*Math.cos(pitch)*axisZ);
  const damp=cameraFirst||reduced?1:1-Math.exp(-dt*(manual?13:5.9));
  cam.position.lerp(desiredEye,damp);look.lerp(desiredTarget,damp);
  if(Math.hypot(cam.position.x,cam.position.z)<18.25)cam.position.y=Math.max(cam.position.y,8.65);
  smoothZoom=mix(smoothZoom,targetZoom,cameraFirst||reduced?1:1-Math.exp(-dt*11));
  cam.zoom=smoothZoom;cam.updateProjectionMatrix();cam.lookAt(look);cameraFirst=false;
  return pitch;
}

let shadowFrame=0;
function draw(now){
  const dt=previousFrame?Math.min(.25,(now-previousFrame)/1000):0;previousFrame=now;
  if(!document.hidden&&playing){time=(time+dt)%36;elapsed+=dt;}
  const f=time/36, rockTime=time*TAU/36;
  const {distance,bodyPositions}=setTrainPositions(time);
  const shadows=bodyPositions.every(car=>!car.visible);
  const st1=switchTime,st2=st1+12,st3=st1+24;
  const state=time>=st3||time<st1?0:time<st2?1:2;
  const cue=pulse(time,25.39,.49);
  const turn=state===2?turnEase(25.37,26.17,time):0;
  const reflection=state===2?turnEase(25.39,25.75,time)*(1-turnEase(26.75,28.33,time)):0;
  const fade=state===2?turnEase(26.19,29.24,time):0;
  train.animate(distance,state,!bodyPositions[0].visible,turn,reflection,fade);
  const shadowFade=turnEase(st2-.32,st2+.49,time)*(1-turnEase(st3-.11,st3+.67,time));
  const glassT=turnEase(st1-.21,st1+.47,time)*(1-turnEase(st3-.10,st3+.56,time));
  hamlet.watchGlass.color.copy(glassDark).lerp(glassLit,glassT);
  hamlet.figureRoot.visible=shadowFade<.989;
  waitingMaterials.forEach(m=>{m.opacity=1-shadowFade;m.depthWrite=shadowFade<.3;});
  lampMix=mix(lampMix,Number(lampOff),1-Math.exp(-dt*4.5));
  const lampDimmer=clamp(lampMix*.78+cue*.36);
  hamlet.lampMat.color.copy(lampLit).lerp(lampDim,lampDimmer);
  hamlet.lampLight.intensity=10.9*(1-lampDimmer*.79);
  hamlet.lampGlow.material.opacity=.61*(1-lampDimmer*.83);
  hamlet.warmPool.material.opacity=.38*(1-lampDimmer*.91);
  hamlet.stationLamp.intensity=9.5*(1-cue*.21);
  hamlet.tracks.forEach((m,i)=>m.opacity=.73*clamp(lampMix*1.8-i*.057)*(.89+.10*Math.sin(rockTime*11+i*.16)));
  hamlet.hanging.forEach((o,i)=>o.rotation.z=Math.sin(rockTime*(9+i%3)+i*1.3)*.13);
  allGourds.forEach(({flame,light,g,phase,hero},i)=>{
    const twitch=.91+.07*Math.sin(rockTime*26+phase)+.048*Math.cos(rockTime*41+phase*2.03);
    const leaning=hero?cue:0;
    flame.scale.set(1+twitch*.03,twitch*1.02,1);
    flame.rotation.z=.07*Math.sin(rockTime*22+phase)-leaning*.48;
    flame.rotation.x=.05*Math.cos(rockTime*27+phase)+leaning*.35;
    light.intensity=hero?(4.3+twitch*.52)*(1-leaning*.19):0;
    g.material.opacity=(.46+twitch*.19)*(1-leaning*.26);
  });
  steam.forEach(({sprite,seed,spread},i)=>{
    const a=(f*25+i/steam.length+seed*.44)%1, prev=distance+.65-a*6.8, s=trackU(prev)*routeLength;
    const pos=V(prev,(spread-.5)*a*.92,1.91+a*1.48);
    pos.x-=a*(.04+seed*.62);pos.z+=(spread-.4)*a*1.33;
    sprite.position.copy(pos);
    sprite.scale.set(.19+a*(1.83+seed*.43),.19+a*(1.07+.32*spread),1);
    sprite.material.opacity=covers(s)?0:Math.sin(Math.PI*a)*(.28+seed*.07)*(1-.58*a);
  });
  houseSmoke.forEach(({sprite,seed})=>{
    const n=(f*12+seed)%1;
    sprite.position.set(-2.26+n*.91,4.58+n*1.77,3.52+n*.15);
    sprite.scale.set(.16+n*1.51,.18+n*1.14,1);
    sprite.material.opacity=Math.sin(Math.PI*n)*.15;
  });
  wild.ribbons.forEach((m,i)=>m.material.opacity=.27+.07*Math.sin(rockTime*8+i*.69));
  wild.mist.forEach(({sprite,x,z,phase},i)=>{
    sprite.position.set(x+.32*Math.sin(rockTime*6+phase),-.24+.09*Math.cos(rockTime*4+i),z);
    sprite.material.opacity=.11+.033*Math.sin(rockTime*7+phase);
  });
  leafData.forEach(([a,b,c,d],i)=>{
    const t=(f*(8+(i%3))+d)%1;
    dummy.position.set(-14.1+a*27.6+t*1.62+(Math.sin(t*5+c*8)*.48),.12+(1-t)*(3.2+a*4.4),-9.82+b*20.1+Math.cos(t*7+d*7)*.94);
    dummy.rotation.set(rockTime*4+d*8,t*6.3+c*5,rockTime*6+a*9);
    const k=(.063+c*.145)*Math.min(1,t*14,(1-t)*16);
    dummy.scale.set(k,k,k);dummy.updateMatrix();leavesGeom.setMatrixAt(i,dummy.matrix);
  });
  for(let i=0;i<sparks.count;i++){
    const a=(f*43+i*.173)%1, pos=V(distance+.67-a*3.9,.2*Math.sin(i*2.1)*a,1.91+a*.92);
    dummy.position.copy(pos);dummy.rotation.set(0,i,0);
    const k=bodyPositions[0].visible&&i%4===1?(1-a)*.038:0;
    dummy.scale.set(k,k,k);dummy.updateMatrix();sparks.setMatrixAt(i,dummy.matrix);
  }
  leavesGeom.instanceMatrix.needsUpdate=true;sparks.instanceMatrix.needsUpdate=true;
  trainCenter.copy(V(distance-2.39,0,1.53));
  const pitch=updateCamera(dt);
  updateSound(shadows);
  if(document.hidden){requestAnimationFrame(draw);return;}
  if(!still&&playing&&dt>0){
    qualityCounter++;if(dt<.032)fastTicks++;
    if(qualityCounter===160){
      if(fastTicks<60&&renderer.getPixelRatio()>1){
        renderer.setPixelRatio(Math.max(1,renderer.getPixelRatio()*.84));
        renderer.setSize(surface.clientWidth,surface.clientHeight);
      }
      qualityCounter=0;fastTicks=0;
    }
  }
  renderer.shadowMap.autoUpdate=false;
  renderer.shadowMap.needsUpdate=shadowFrame++%2===0 || still;
  renderer.render(scene,cam);
  const lampScreen=hamlet.clickLamp.getWorldPosition(new T.Vector3()).project(cam);
  window.__sol={ready:true,time,state,quiet:shadows,changeAt:switchTime,train:bodyPositions,waiting:hamlet.figureRoot.visible,
    occupiedFinal:state===2,dim:lampMix,house:glassT,reflection,cue,fade,preset:presetNames[preset],
    zoom:smoothZoom,goalZoom:targetZoom,pitch,yaw:inputYaw,camera:cam.position.toArray(),playing,
    hudHidden,sound,audioRunning:soundscape.running, lampScreen:[(lampScreen.x+1)*canvas.clientWidth*.5,(1-lampScreen.y)*canvas.clientHeight*.5],
    drawCalls:renderer.info.render.calls};
  requestAnimationFrame(draw);
}
requestAnimationFrame(draw);
