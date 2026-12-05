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
import {Water} from 'three/addons/objects/Water.js';
const renderer=new T.WebGLRenderer({canvas:$('canvas'),antialias:true,powerPreference:'high-performance'});renderer.setPixelRatio(Math.min(devicePixelRatio,1.4));
const camera=new T.PerspectiveCamera(54,1,.1,600);
scene.fog=new T.FogExp2(0x739295,.0135);lit(0xc5cad5,0x567971,1.85,0xffd4a7,1.15,v(-22,34,-50));
const sky=new T.Mesh(new T.SphereGeometry(420,60,28),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{moon:{value:v(-.18,.165,-1).normalize()}},vertexShader:`varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:`uniform vec3 moon;varying vec3 d;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
float cloud(vec2 q){return noise(q)*.52+noise(q*2.07)*.27+noise(q*4.16)*.14+noise(q*8.36)*.07;}
void main(){vec3 n=normalize(d);float h=max(n.y,0.);vec3 c=mix(vec3(.39,.56,.57),vec3(.135,.155,.26),smoothstep(0.,.7,h));float k=cloud(n.xz/max(.08,h+.07)*vec2(1.2,3.)+vec2(3,12));c=mix(c,vec3(.67,.43,.51),smoothstep(.36,.73,k)*smoothstep(0.,.14,h));float m=length(n-moon);c+=vec3(.33,.25,.19)*exp(-13.*m);c=mix(c,vec3(1.,.95,.81),1.-smoothstep(.030,.032,m));gl_FragColor=vec4(c,1.);}`}));
scene.add(sky);
const water=new Water(new T.PlaneGeometry(1000,1000),{textureWidth:640,textureHeight:384,fog:true,waterColor:0x153939,sunColor:0xffedc2,sunDirection:v(-.18,.165,-1).normalize(),distortionScale:1.45});
water.rotation.x=-Math.PI/2;water.material.fragmentShader=water.material.fragmentShader.replace('getNoise( worldPosition.xz * size )',`vec4( .095*sin(worldPosition.x*.97+sin(worldPosition.y+worldPosition.z*.4)+time*.65)+.05*sin(worldPosition.x*3.1+worldPosition.z*2.3-time), .115*sin(worldPosition.z*3.7+sin(worldPosition.x*1.3)+time*.86)+.06*cos(worldPosition.z*9.2+worldPosition.x*.8-time),1.,1.)`).replace('float rf0 = 0.02','float rf0 = 0.39').replace('100.0, 2.0','260.0, 0.52');
scene.add(water);
const nearLeaves=['#253e37','#324c42','#40594b','#506650'],bark=['#443e35','#4b4940','#343c35'];
function tree(x,z,h,far){const p=v(x,-.25,z),r=h*.044;const a=v(x+range(-.4,.4),h*.49,z+.15),top=v(x+range(-1,1),h,z);
stick(p,a,r,bark[0]);stick(a,top,r*.72,bark[1]);stamp('trunk',x,.65,z,r*1.55,1.8,r*1.3,bark[1]);
for(let i=0;i<(far?4:8);i++){let f=range(.42,.93),angle=range(0,TAU),len=h*range(.14,.36)*(1.55-f);
const b=v(x+Math.cos(angle)*len,h*f+.5,z+Math.sin(angle)*len),c=v(b.x+Math.cos(angle)*len*.6,b.y+h*.1,b.z+Math.sin(angle)*len*.6);
stick(v(x,h*f-.8,z),b,r*.42,bark[0]);stick(b,c,r*.25,bark[1]);
for(let j=0;j<(far?2:6);j++){const px=c.x+range(-1.3,1.3),pz=c.z+range(-1.3,1.3);stamp('ball',px,c.y+range(-.3,.6),pz,range(1,2.1),range(.42,1),range(1,2.2),pick(nearLeaves),0,range(0,6));if(!far){let l=range(.65,2.5);for(let k=0;k<3;k++)stamp('cone',px+k*.13,c.y-l*.4,pz+range(-.16,.16),range(.04,.12),l*range(.65,1.4),.075,pick(['#687162','#64776c','#4e6255']),Math.PI,0,.06)}}}
for(let i=0;i<(far?2:9);i++){let a=range(0,TAU),rr=range(.65,2.6);stamp('cone',x+Math.cos(a)*rr,.35,z+Math.sin(a)*rr,range(.14,.38),range(.9,1.8),.3,pick(bark),0,a,.1)}}
const channel=z=>4*Math.sin(z*.059);
// Keep two canopy densities per depth band and let the camera choose at runtime.
for(let band=0;band<8;band++){
const low=new T.Group(),high=new T.Group(),lod=new T.LOD();const start=-125+band*18;
for(let n=0;n<16;n++){const z=start+range(0,18),x=channel(z)+(n%2?1:-1)*range(11,32),h=range(9,15);tree(x,z,h,false);flushPart(low,x,z,h)}
flush(high);lod.position.z=start+9;low.position.z=high.position.z=-lod.position.z;lod.addLevel(high,0);lod.addLevel(low,46);scene.add(lod);
}
function flushPart(parent,x,z,h){const crown=mesh(unit.ball,'#3e594b',x,h*.78,z,parent);crown.scale.set(h*.31,h*.28,h*.28);const stem=mesh(unit.trunk,'#41483f',x,h*.38,z,parent);stem.scale.set(h*.041,h*.8,h*.04)}
for(let i=0;i<45;i++){const z=range(-124,24),sign=i%2?1:-1,dist=range(9,35);tree(channel(z)+sign*dist,z,range(7,15),z< -54||dist>22)}
for(const [x,z,h] of [[-8,4,14],[12,6,15],[-11,-12,13],[9,-21,12]])tree(x,z,h,false);
unit.pad=new T.CylinderGeometry(1,1,.035,11,1,false,.18,5.8);
for(let k=0;k<250;k++){const z=range(-105,19),x=channel(z)+(k%2?1:-1)*range(6,17);for(let i=0;i<7;i++)stamp('pad',x+range(-1.6,1.6),range(.022,.038),z+range(-1.2,1.2),range(.13,.43),1,range(.13,.4),pick(['#415f51','#567262','#6a8067']),0,range(0,TAU));}
for(let i=0;i<450;i++){const z=range(-95,14),x=channel(z)+(i%2?1:-1)*range(8,14);stamp('ball',x,.012,z,range(.1,.48),.009,range(.012,.038),'#798e79')}
const hazeCanvas=document.createElement('canvas');hazeCanvas.width=hazeCanvas.height=64;const hc=hazeCanvas.getContext('2d'),hg=hc.createRadialGradient(32,32,0,32,32,32);hg.addColorStop(0,'rgba(188,211,204,.26)');hg.addColorStop(1,'rgba(188,211,204,0)');hc.fillStyle=hg;hc.fillRect(0,0,64,64);
const hazeMat=new T.SpriteMaterial({map:new T.CanvasTexture(hazeCanvas),transparent:true,opacity:.38,depthWrite:false});for(let i=0;i<32;i++){const mist=new T.Sprite(hazeMat);mist.position.set(range(-24,24),range(.4,2.8),range(-110,-22));mist.scale.set(range(10,28),range(2,4),1);scene.add(mist);}
flush();const pads=scene.children.find(o=>o.geometry===unit.pad);
const boat=new T.Group();scene.add(boat);
const hull=new T.Shape();hull.moveTo(-1.22,2.5);hull.lineTo(1.22,2.5);hull.lineTo(1.42,-1.2);hull.quadraticCurveTo(1.18,-2.65,0,-3.35);hull.quadraticCurveTo(-1.18,-2.65,-1.42,-1.2);hull.closePath();
function layer(col,y,depth,scale){let o=mesh(new T.ExtrudeGeometry(hull,{depth,bevelEnabled:true,bevelSegments:1,bevelSize:.09,bevelThickness:.07}),col,0,y,0,boat);o.rotation.x=Math.PI/2;o.scale.set(scale,scale,1);}
layer('#193547',.68,.86,1);layer('#baac8e',.73,.1,1.012);layer('#826c50',.79,.06,.97);
box(0,1.13,-.48,2.14,.66,2.46,'#ddd7bb',boat);box(0,1.85,-.48,1.99,.79,2.25,'#eabd73',boat,true);
for(const x of [-1.035,1.035])for(const z of [-1.64,-.92,-.12,.65])box(x,1.87,z,.09,.84,.10,'#d8d5bf',boat);
for(const z of [-1.65,.69])for(const x of [-.99,0,.99])box(x,1.89,z,.09,.88,.09,'#dddac6',boat);
box(0,2.37,-.48,2.32,.19,2.68,'#dedbc6',boat);box(0,2.48,-.5,2.25,.07,2.6,'#627579',boat);box(-.52,2.83,-.55,.17,.69,.17,'#413d35',boat);
for(const x of [-1.17,1.17]){for(const z of [1.1,2.28])box(x,1.04,z,.05,.55,.05,'#aaa184',boat);box(x,1.3,1.72,.05,.055,1.3,'#b7b49c',boat);}
box(0,.98,1.84,1.8,.27,.38,'#887556',boat);
const can=document.createElement('canvas');can.width=256;can.height=112;const ct=can.getContext('2d');ct.font='bold 80px Georgia';ct.textAlign='center';ct.fillStyle='#eee6ca';ct.fillText('86',128,84);const number=new T.Mesh(new T.PlaneGeometry(.83,.38),new T.MeshBasicMaterial({map:new T.CanvasTexture(can),transparent:true}));number.position.set(0,.4,2.609);boat.add(number);
const ring=mesh(new T.TorusGeometry(.27,.084,8,22),'#b9663b',1.13,1.28,.12,boat);ring.rotation.y=Math.PI/2;
for(let i=0;i<4;i++){let loop=mesh(new T.TorusGeometry(.26-i*.026,.021,5,20),'#bdab84',-.69,.84+i*.024,1.3,boat);loop.rotation.x=Math.PI/2}
box(.58,2.58,.54,.16,.13,.16,'#c66140',boat,true);box(-.58,2.58,.54,.16,.13,.16,'#80b69b',boat,true);
const birds=new T.Group();scene.add(birds);for(let i=0;i<6;i++){let a=v(i*1.6,Math.sin(i)*.7,i*.35);stick(a.clone().add(v(-.58,.15,0)),a,.05,'#454a50');stick(a,a.clone().add(v(.56,.23,.1)),.048,'#454a50')}flush(birds);
let t=0,yaw=0,pitch=0,paused=false,prev=performance.now(),last=prev,frames=0,drag;
$('canvas').onpointerdown=e=>{drag=[e.clientX,e.clientY];e.target.setPointerCapture(e.pointerId)};
$('canvas').onpointermove=e=>{if(!drag)return;yaw-=(e.clientX-drag[0])*.006;pitch=T.MathUtils.clamp(pitch+(e.clientY-drag[1])*.006,-.7,2);drag=[e.clientX,e.clientY]};$('canvas').onpointerup=$('canvas').onpointercancel=()=>drag=null;
$('#pause').onclick=()=>{paused=!paused;$('#pause').textContent=paused?'▷ 继续':'Ⅱ 暂停';$('#pause').setAttribute('aria-pressed',String(paused))};
$('#photo').onclick=()=>{$('body').classList.toggle('photo');$('#photo').textContent=$('body').classList.contains('photo')?'退出摄影':'摄影模式'};$('#info').onclick=()=>$('aside').classList.toggle('open');
function size(){resizePerspective(renderer,camera)}size();onresize=size;
function draw(now){let dt=Math.min(.08,(now-prev)/1000);prev=now;if(!paused)t+=dt;
const z=-18+20*Math.cos(t*.025);boat.position.set(channel(z),Math.sin(t*1.15)*.045,z);boat.rotation.set(.014*Math.sin(t*.9),Math.atan(.236*Math.cos(z*.059))+.18,.02*Math.sin(t*.75));
const ang=yaw+((innerWidth<600?.24:.57)*Math.exp(-t*.055)),rad=innerWidth<600?12.2:11.8;
camera.position.set(boat.position.x+Math.sin(ang)*rad,3.15+pitch+Math.cos(t*.32)*.07,z+Math.cos(ang)*rad);
camera.lookAt(boat.position.x+Math.sin(ang)*-6+1.35,2.0,z-6*Math.cos(ang));sky.position.copy(camera.position);water.material.uniforms.time.value=t;pads.position.y=Math.sin(t*.9)*.013;
birds.position.set(-16+Math.sin(t*.15)*8,10+Math.sin(t)*.32,-49);
$('#bearing').textContent=String(Math.round((314+yaw*57+3600)%360)).padStart(3,'0')+'°';$('.notice').style.opacity=t>7?'0':'1';
renderer.render(scene,camera);document.documentElement.dataset.ready='true';if(++frames&&now-last>800){$('#fps').textContent=Math.round(frames*1000/(now-last))+' fps';if(frames*1000/(now-last)<30 && renderer.getPixelRatio()>.7)renderer.setPixelRatio(Math.max(.7,renderer.getPixelRatio()-.15));last=now;frames=0}requestAnimationFrame(draw)}requestAnimationFrame(draw);
