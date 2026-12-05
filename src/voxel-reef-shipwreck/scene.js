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
function orbit(target,dist,a=angle,b=pitch){const d=dist*zoom*Math.max(1, .94/camera.aspect);camera.position.set(target.x+Math.sin(a)*Math.cos(b)*d,target.y+Math.sin(b)*d,target.z+Math.cos(a)*Math.cos(b)*d);camera.lookAt(target)}
function hit(e,objects){const ray=new T.Raycaster();ray.setFromCamera(new T.Vector2(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2),camera);return ray.intersectObjects(objects,true)[0]}
function button(id,label,fn,key=''){const b=document.createElement('button');b.id=id;b.type='button';b.innerHTML=(key?'<kbd>'+key+'</kbd>':'')+'<span>'+label+'</span>';b.addEventListener('click',()=>{fn();b.animate([{filter:'brightness(1.5)'},{filter:'brightness(1)'}],{duration:330})});document.querySelector('nav').append(b);return b}
function active(id,on){document.getElementById(id)?.setAttribute('aria-pressed',String(!!on))}
function nameButton(id,label){document.querySelector('#'+id+' span').textContent=label}
function init(){let last=performance.now();renderer.setAnimationLoop(now=>{const dt=Math.min(.055,(now-last)/1000);last=now;clock+=dt;if(!drag)angle+=dt*autoSpin;frame(dt);renderer.render(scene,camera);document.body.dataset.ready='true'});}
function tone(hz=560,len=.25){try{const ac=tone.ac||(tone.ac=new AudioContext());if(ac.state==='suspended')ac.resume();const osc=ac.createOscillator(),g=ac.createGain();osc.type='sine';osc.frequency.setValueAtTime(hz,ac.currentTime);g.gain.setValueAtTime(.09,ac.currentTime);g.gain.exponentialRampToValueAtTime(.0001,ac.currentTime+len);osc.connect(g).connect(ac.destination);osc.start();osc.stop(ac.currentTime+len)}catch{}}


const PI=Math.PI;
// Small coloured cubes are batched once per moving assembly.
const coralRoot=group(),wreck=group(),reef=group();let batch=new Map();
function voxel(p,x,y,z,w,h,d,c,rx=0,ry=0,rz=0){if(!batch.has(p))batch.set(p,[]);batch.get(p).push([x,y,z,w,h,d,c,rx,ry,rz])}
const blockMat=new T.MeshStandardMaterial({roughness:.78,metalness:.04});
blockMat.onBeforeCompile=s=>{s.uniforms.reefTime={value:0};blockMat.userData.shader=s;s.vertexShader='varying vec3 reefP;\n'+s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nvec4 reefLocal=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nreefLocal=instanceMatrix*reefLocal;\n#endif\nreefP=(modelMatrix*reefLocal).xyz;');s.fragmentShader='varying vec3 reefP;uniform float reefTime;\n'+s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\nfloat c=abs(sin(reefP.x*3.3+sin(reefP.z*4.8+reefTime*.45))+.87*sin(reefP.z*4.1+reefP.x*2.7-reefTime*.52));float k=pow(max(0.,1.-c),9.);diffuseColor.rgb*=.91+.23*k;')}
function flush(){const tmp=new T.Object3D();for(const [p,ls] of batch){const m=new T.InstancedMesh(geometry('box',()=>new T.BoxGeometry(1,1,1)),blockMat,ls.length);ls.forEach(([x,y,z,w,h,d,c,rx,ry,rz],i)=>{tmp.position.set(x,y,z);tmp.scale.set(w,h,d);tmp.rotation.set(rx,ry,rz);tmp.updateMatrix();m.setMatrixAt(i,tmp.matrix);m.setColorAt(i,new T.Color(c))});m.computeBoundingSphere();p.add(m)}batch.clear()}
scene.background=new T.Color('#165565');scene.fog=new T.FogExp2('#277080',.063);lights('#c4f5df','#2e91a6',2);scene.environmentIntensity=.36;renderer.toneMappingExposure=1.0;
const sands=['#91b6a1','#9dbba4','#adc6a9','#729b91','#81a698'],stone=['#4b7e7a','#61928a','#527f7e','#5c8e87'];
const height=(x,z)=>-.94+.16*Math.sin(x*.78+z*.42)+.22*Math.cos(z*.94-x*.36)+.35*Math.exp(-((x-3)**2+(z+2)**2)*.16);
for(let i=-33;i<=33;i++)for(let j=-34;j<=22;j++){const s=.43,x=i*s,z=j*s,y=Math.round(height(x,z)*9)/9;voxel(reef,x,y-.20,z,s+.001,.4,s+.001,sands[Math.floor(rand()*sands.length)]);if(rand()<.035)voxel(reef,x+.1,y+.024,z-.12,.065,.038,.052,'#e2d4a7')}
function rock(x,z,r,h){const base=height(x,z);for(let j=0;j<5;j++){let s=1-j*.145;voxel(reef,x+Math.sin(j*2)*.1,base+h*(j+.48)/5,z+Math.cos(j)*.15,r*s,h/5+.04,r*s*(.8+rand()*.22),stone[j%4],0,(j%2)*.13)}}
for(let i=0;i<60;i++){const x=(rand()-.5)*20,z=(rand()-.64)*10;if(Math.abs(x)<3.9&&Math.abs(z)<1.7)continue;rock(x,z,.4+rand()*1.4,.22+rand()*1.6)}
// Splintered clinker hull. Each strake is individually stepped along the narrowing bow.
wreck.position.set(.04,-.62,-.25);wreck.rotation.set(.025,-.29,-.13);
const plank=['#7d5033','#95633d','#654638','#855b3e','#a97e4b'];const P=()=>plank[Math.floor(rand()*plank.length)];
for(let j=0;j<22;j++){const x=(j-10.5)*.244,t=j/21,width=.90*Math.pow(Math.sin(t*PI),.45)+.055,raised=.37*Math.abs(t-.5)*2;
 voxel(wreck,x,.11+raised,0,.27,.18,width*1.1,P());for(const s of [-1,1]){let rim=5;if(s===1&&j>7&&j<14)rim=1+(j%3);if(j===15||j===8)rim=3;
 for(let l=0;l<rim;l++){const z=s*width*(.39+l*.145);voxel(wreck,x,.21+raised+l*.164,z,.25,.145,.13,P(),s*.11,0,0);if(l===3&&j%4===1)voxel(wreck,x,.22+raised+l*.164,z+s*.072,.094,.096,.02,'#2a4141')}
 if(j%2===0){const h=1.13+raised+rand()*.17;voxel(wreck,x,h*.52,s*width*.72,.095,h,.095,'#654b3b',s*.27,0,0)}
 }
 if(j<7||j>15){voxel(wreck,x,.91+raised,0,.241,.09,width*1.8,P());for(const s of [-1,1]){voxel(wreck,x,1.27+raised,s*width*.91,.25,.064,.081,'#926b4b');if(j%2===0)voxel(wreck,x,1.12+raised,s*width*.91,.064,.35,.065,'#70523c')}}
}
for(let i=0;i<8;i++)voxel(wreck,-2.06,.98+i*.056,.15,.88-i*.052,.075,.7-i*.04,P());
function spar(a,b,r,c){const A=v(...a),B=v(...b),tmp=new T.Object3D();tmp.quaternion.setFromUnitVectors(v(0,1,0),B.clone().sub(A).normalize());const mid=A.clone().lerp(B,.5);voxel(wreck,mid.x,mid.y,mid.z,r,A.distanceTo(B),r,c,tmp.rotation.x,tmp.rotation.y,tmp.rotation.z)}
spar([-.91,.3,-.12],[-1.35,3.48,-.22],.145,'#795337');spar([-2.27,2.51,-.19],[-.33,2.68,-.17],.101,'#785338');spar([.87,.21,0],[1.23,2.42,.14],.134,'#7c593a');spar([.24,2.02,.14],[1.92,1.77,.14],.10,'#8f6849');spar([2.32,.65,0],[3.26,1.29,-.12],.14,'#785432');
for(let i=0;i<15;i++){const h=1.03*(.35+.65*(1-i/15))*(i%4===2?.48:1),x=-2.11+i*.115;voxel(wreck,x,2.49-h*.5,-.185+.065*Math.sin(i*.47),.12,h,.027,i%4?'#92a294':'#a3ac9a',-.06,0,.015)}
for(const s of [-1,1]){curve(wreck,[[-2.38,1.23,s*.45],[-1.69,2.16,s*.28],[-1.33,3.31,-.20]],.012,'#596753');curve(wreck,[[2.66,.99,s*.12],[1.72,1.62,s*.15],[1.2,2.39,.14]],.012,'#56675a')}
const coralColors=[['#ff7657','#ff9b71'],['#cc609a','#fe87ad'],['#bd87d1','#db99d3'],['#df9d48','#ffd973'],['#44ada5','#75c9bc']];
function finger(p,x,y,z,dx,dy,dz,size,c){const steps=Math.ceil(Math.max(Math.abs(dx),dy,Math.abs(dz))/size);for(let i=0;i<=steps;i++){const t=i/Math.max(1,steps);voxel(p,x+dx*t,y+dy*t,z+dz*t,size*(1-.26*t),size*(1-.18*t),size*(1-.26*t),c)}}
function coral(x,z,s,kind){const y=height(x,z)+.035,colors=coralColors[kind%5],turn=rand()*TAU;
 if(kind%4===0){for(let i=0;i<6;i++){const a=i*2.399,r=Math.sqrt(i)*s*.102,xx=x+Math.cos(a)*r,zz=z+Math.sin(a)*r,h=s*(.25+rand()*.44);voxel(coralRoot,xx,y+h/2,zz,s*.13,h,s*.13,colors[0]);voxel(coralRoot,xx,y+h+.002,zz,s*.10,.012,s*.10,'#745a79');voxel(coralRoot,xx+s*.055,y+h+.015,zz,s*.02,.035,s*.14,colors[1])}}
 else if(kind%4===1){const base=s*.095;finger(coralRoot,x,y,z,0,s*.66,0,base,colors[0]);for(let j=0;j<8;j++){const a=j*2.399+turn,dx=Math.sin(a)*s*.31,dz=Math.cos(a)*s*.18,start=y+s*(.08+j*.045);finger(coralRoot,x,start,z,dx,s*.2,dz,base*.75,colors[0]);finger(coralRoot,x+dx,start+s*.2,z+dz,dx*.25,s*.20,dz*.21,base*.66,colors[1]);if(j%2===0)finger(coralRoot,x+dx*.6,start+s*.12,z+dz*.6,-dx*.13,s*.19,0,base*.59,colors[1])}}
 else if(kind%4===2){for(let i=0;i<8;i++){const a=i*2.4,r=s*(.15+rand()*.12),xx=x+Math.cos(a)*r,zz=z+Math.sin(a)*r,h=s*(.12+rand()*.39);voxel(coralRoot,xx,y+h/2,zz,.054,h,.054,colors[0]);for(let j=0;j<3;j++)voxel(coralRoot,xx,y+h+j*.025,zz,r*(1.8-.3*j),.042,r*(1.4-.25*j),j===2?colors[1]:colors[0])}}
 else {for(let i=0;i<10;i++){const a=i*2.4,r=rand()*s*.27,h=s*(.22+rand()*.44);finger(coralRoot,x+Math.sin(a)*r,y,z+Math.cos(a)*r,Math.sin(a)*s*.13,h,Math.cos(a)*s*.16,s*.061,colors[i%2])}}
}
for(let i=0;i<231;i++){const x=(rand()-.5)*18,z=(rand()-.45)*11;if(Math.abs(x)<3.0&&Math.abs(z+.45)<1.14)continue;coral(x,z,.42+rand()*1.09,i%20)}
for(const [x,z,s,k] of [[-2.8,1.25,2.0,1],[2.66,1.12,1.7,2],[-1.9,1.9,1.18,0],[1.0,1.91,.96,1]])coral(x,z,s,k);
const schools=[],fishColors=[['#e9c466','#dcb04f'],['#83cddd','#4aa1bb'],['#f18c74','#da705b']];for(let s=0;s<3;s++){const fish=[];for(let i=0;i<[40,33,19][s];i++){const g=group(),scale=.66+rand()*.47;g.scale.setScalar(scale);const [c,tail]=fishColors[s];voxel(g,0,0,0,.23,.108,.069,c);voxel(g,.119,.011,0,.052,.064,.06,c);voxel(g,-.138,0,0,.057,.060,.041,tail);voxel(g,-.178,0,0,.051,.13,.034,tail);voxel(g,.012,.058,0,.07,.036,.042,tail);for(const k of [-1,1])voxel(g,.089,.022,k*.037,.018,.022,.009,'#233e43');fish.push({g,u:rand()*TAU,phase:rand()*TAU,off:[(rand()-.5)*1.78,(rand()-.5)*.61,(rand()-.5)*.83]})}schools.push(fish)}
flush();
const sunbeams=[];const beamGeo=new T.PlaneGeometry(1,1);for(let i=0;i<19;i++){const m=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,uniforms:{t:{value:0},a:{value:.052+rand()*.07}},vertexShader:'varying vec2 UV;void main(){UV=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec2 UV;uniform float t,a;void main(){float band=pow(max(0.,sin(UV.x*3.14159)),2.)*(.82+.18*sin(UV.x*21.+t*.13));gl_FragColor=vec4(.52,.89,.76,band*smoothstep(0.,.42,UV.y)*a);}'});const b=mesh(scene,beamGeo,m,(rand()-.52)*22,3.8+rand()*1.2,-7+rand()*7);b.rotation.z=-.25-rand()*.14;b.scale.set(.22+rand()*.97,11,1);sunbeams.push(b)}
const dust=new Float32Array(580*3);for(let i=0;i<dust.length;i+=3){dust[i]=(rand()-.5)*21;dust[i+1]=rand()*6;dust[i+2]=(rand()-.5)*18}
const dg=new T.BufferGeometry();dg.setAttribute('position',new T.BufferAttribute(dust,3));scene.add(new T.Points(dg,new T.PointsMaterial({size:.023,map:glowMap,color:'#c0e1be',transparent:true,opacity:.61,depthWrite:false})));
let dive=0,targetDive=0,schoolTime=0,gather=0,showLight=true,sim=0;angle=.20;pitch=.19;autoSpin=.006;
button('dive','靠近残骸',()=>{targetDive=1-targetDive;active('dive',targetDive);nameButton('dive',targetDive?'返回全景':'靠近残骸')});
function callFish(){gather=1;document.body.dataset.gather=String(Number(document.body.dataset.gather||0)+1)}
button('fish','呼唤鱼群',callFish);button('light','水面光束',()=>{showLight=!showLight;active('light',showLight);sunbeams.forEach(o=>o.visible=showLight)});active('light',true);
customTap=callFish;keyAction=k=>{if(k==='f')callFish();if(k==='v')document.getElementById('dive').click()};
frame=dt=>{sim+=dt;dive=lerp(dive,targetDive,1-Math.exp(-dt*2.4));gather=Math.max(0,gather-dt*.11);schoolTime+=dt*(1+gather*.8);if(blockMat.userData.shader)blockMat.userData.shader.uniforms.reefTime.value=sim;sunbeams.forEach(o=>o.material.uniforms.t.value=sim);
 schools.forEach((ls,s)=>ls.forEach((f,i)=>{const a=schoolTime*(.14+s*.025)+s*2.2+i*.023,cx=Math.sin(a)*(4.15-gather*1.65),cz=Math.cos(a)*1.5-.34+s*.09,cy=[1.55,2.85,.46][s];f.g.position.set(cx+f.off[0],cy+f.off[1]+.16*Math.sin(a*2.4+f.phase),cz+f.off[2]);const vx=Math.cos(a)*(4.15-gather*1.65),vz=-Math.sin(a)*1.5;f.g.rotation.y=Math.atan2(-vz,vx)+.09*Math.sin(sim*6+f.phase);f.g.rotation.z=.057*Math.sin(sim*2+f.phase)}));
 const narrow=innerWidth<650;orbit(v(0,lerp(.83,1.12,dive),-.18),lerp(narrow?9.25:11.2,6.8,dive));};init();
