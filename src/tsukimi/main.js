import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createGround } from './ground.js';
import { createShop } from './shop.js';
import { createProps } from './props.js';
import { addLightSpill } from './light-spill.js';
import { createLoft } from './loft.js';
import { createWeather } from './weather.js';
import { createFinish } from './finish.js';
import { batchStatic } from './batch.js';

const canvas = document.querySelector('canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.shadowMap.autoUpdate = false;
renderer.shadowMap.needsUpdate = true;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.info.autoReset = false;
const scene = new THREE.Scene();

function makeBackdrop(){
  const c=document.createElement('canvas');c.width=1024;c.height=768;
  const g=c.getContext('2d');
  g.fillStyle='#101523';g.fillRect(0,0,c.width,c.height);
  function haze(x,y,r,color){
    const gradient=g.createRadialGradient(x,y,0,x,y,r);
    gradient.addColorStop(0,color);gradient.addColorStop(1,'rgba(0,0,0,0)');
    g.fillStyle=gradient;g.fillRect(0,0,c.width,c.height);
  }
  haze(420,240,720,'rgba(77,87,117,.99)');
  haze(790,170,560,'rgba(110,81,115,.47)');
  haze(235,525,460,'rgba(42,74,88,.50)');
  // Low-amplitude dither keeps the long night gradients smooth on 8-bit displays.
  const data=g.getImageData(0,0,c.width,c.height);
  let seed=21;
  for(let i=0;i<data.data.length;i+=4){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const n=(seed/4294967296-.5)*3;
    for(let k=0;k<3;k++)data.data[i+k]+=n;
  }
  g.putImageData(data,0,0);
  const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;
  scene.background=tex;
}
makeBackdrop();
// Diffuse contact shadow on an otherwise invisible stage.
const shadowMap=document.createElement('canvas');shadowMap.width=shadowMap.height=256;
const s=shadowMap.getContext('2d');
s.filter='blur(16px)';s.fillStyle='rgba(0,0,0,.94)';s.fillRect(46,46,166,166);
const shadow=new THREE.Mesh(new THREE.PlaneGeometry(20,20),new THREE.MeshBasicMaterial({
  map:new THREE.CanvasTexture(shadowMap),transparent:true,opacity:.69,depthWrite:false
}));
shadow.rotation.x=-Math.PI/2;shadow.position.set(.16,-.835,.17);shadow.renderOrder=-4;scene.add(shadow);

const camera=new THREE.PerspectiveCamera(27,1,.17,115);
const controls=new OrbitControls(camera,canvas);
controls.enableDamping=true;controls.dampingFactor=.13;
controls.rotateSpeed=.66;controls.panSpeed=.74;controls.zoomSpeed=.92;
controls.minDistance=2.1;controls.maxDistance=88;
controls.minPolarAngle=.17; controls.maxPolarAngle=Math.PI/2-.035;
controls.minTargetRadius=0;controls.maxTargetRadius=8.6;
controls.cursor.set(0,1.45,0);
canvas.addEventListener('contextmenu',e=>e.preventDefault());

const ambient=new THREE.HemisphereLight(0xb7c9ed,0x716578,1.02);scene.add(ambient);
const moon=new THREE.DirectionalLight(0xc5d9ff,1.34);
moon.position.set(-6,13,8);moon.castShadow=true;
moon.shadow.mapSize.set(2048,2048);
Object.assign(moon.shadow.camera,{left:-10,right:10,top:10,bottom:-10,near:.5,far:40});
moon.shadow.normalBias=.014;moon.shadow.bias=-.00018;
scene.add(moon);
const rim=new THREE.DirectionalLight(0xe0b0be,.63);rim.position.set(8,6,-9);scene.add(rim);
function lamp(x,y,z,color,power,reach) {
  const p=new THREE.PointLight(color,power,reach,2);
  p.position.set(x,y,z);scene.add(p);return p;
}
lamp(-3.2,2.18,-1.35,0xffc77c,8.0,7);
lamp(.42,2.13,-2.54,0xffda98,6.8,7);
const porch=new THREE.SpotLight(0xffc780,4.2,6.8,1.05,.78,2);
porch.position.set(-1.7,2.45,.91);
porch.target.position.set(-1.7,.13,1.95);
scene.add(porch,porch.target);
lamp(-4.72,1.33,1.59,0xffe5a8,2.8,4.5);
lamp(-5.79,3.88,2.64,0xffbe7c,7.5,9);

const ground=createGround(scene,renderer),shop=createShop(scene),props=createProps(scene);
createLoft(scene);
addLightSpill(scene);
batchStatic(scene);
const weather=createWeather(scene);
const finish=createFinish(renderer,camera);

const bounds=[];
for(const x of [-6.75,6.75])for(const z of [-6.75,6.75]){
  bounds.push(new THREE.Vector3(x,-.8,z),new THREE.Vector3(x,.13,z));
}
for (const p of [[-4.9,5.75,-4.25],[-3.95,6.38,-3.4],[-.65,5.65,-3.03],[3.17,6.5,-5.95],[-5.85,4.25,2.45]])bounds.push(new THREE.Vector3(...p));
let interacted=false;
controls.addEventListener('start',()=>{interacted=true;canvas.classList.add('dragging');});
controls.addEventListener('end',()=>canvas.classList.remove('dragging'));
function fit(){
  const direction=new THREE.Vector3(.58,.53,1).normalize();
  controls.target.set(0,1.48,-.14);
  const screen=new THREE.Vector3();
  function edges(dist){
    camera.position.copy(controls.target).addScaledVector(direction,dist);
    camera.lookAt(controls.target);camera.updateMatrixWorld();
    let xmin=Infinity,xmax=-Infinity,ymin=Infinity,ymax=-Infinity;
    for(const p of bounds){
      screen.copy(p).project(camera);
      xmin=Math.min(xmin,screen.x);xmax=Math.max(xmax,screen.x);
      ymin=Math.min(ymin,screen.y);ymax=Math.max(ymax,screen.y);
    }
    return {xmin,xmax,ymin,ymax};
  }
  // Fit the complete slab and tall silhouettes, then centre their projected bounds.
  let distance=14, ext;
  for(;distance<92;distance+=.2){
    ext=edges(distance);
    if(ext.xmax-ext.xmin<1.84 && ext.ymax-ext.ymin<1.77)break;
  }
  const halfY=distance*Math.tan(THREE.MathUtils.degToRad(camera.fov/2));
  const shift=new THREE.Vector3(1,0,0).applyQuaternion(camera.quaternion).multiplyScalar((ext.xmin+ext.xmax)*.5*halfY*camera.aspect);
  shift.addScaledVector(new THREE.Vector3(0,1,0).applyQuaternion(camera.quaternion),(ext.ymin+ext.ymax)*.5*halfY);
  controls.target.add(shift);camera.position.add(shift);controls.update();
}
function resize(){
  const w=window.innerWidth,h=window.innerHeight;
  const dpr=Math.min(devicePixelRatio||1,1.8,2200/Math.max(w,h));
  renderer.setPixelRatio(dpr);renderer.setSize(w,h,false);finish.resize(w,h,dpr);
  camera.aspect=w/h;camera.fov=camera.aspect<.8?36:27;
  camera.updateProjectionMatrix();
  if(!interacted)fit();
}
resize();
window.addEventListener('resize',resize);
canvas.addEventListener('dblclick',()=>{controls.reset();interacted=false;fit();});
let elapsed=0,previous=performance.now(),lastT=0;
function renderAt(t){
  lastT=t;
  ground.update(t);shop.update(t);props.update(t);weather.update(t);
  porch.intensity=4.2+Math.sin(t*.66)*.045;
  controls.update();
  renderer.info.reset();finish.render(scene);
}

const inspect=new URLSearchParams(location.search).has('inspect');
if(inspect){
  // A local inspection mode lets the screenshot script sample the same instants.
  window.tsukimi={camera,controls,renderer,scene,fit,renderAt,
    get time(){return lastT;},paused:false};
}
function frame(now){
  const delta=Math.max(0,(now-previous)/1000);previous=now;
  if(!document.hidden && (!inspect || !window.tsukimi.paused)){
    elapsed+=delta;renderAt(elapsed);
  }
  requestAnimationFrame(frame);
}
renderAt(0);
document.body.dataset.ready='true';
document.addEventListener('visibilitychange',()=>{previous=performance.now();});
requestAnimationFrame(frame);
