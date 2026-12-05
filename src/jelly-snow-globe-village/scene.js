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


lights();const globe=group(),village=group(globe),shell=group(globe);
const base=group(),R=2.36,cy=2.92,land=1.42;
const wood=new T.MeshStandardMaterial({color:0x341c11,roughness:.38});
wood.onBeforeCompile=s=>{s.vertexShader='varying vec3 raw;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nraw=position;');s.fragmentShader='varying vec3 raw;\n'+s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\nfloat grain=sin(raw.y*175.+sin(atan(raw.z,raw.x)*6.)*1.4+raw.x*.8);diffuseColor.rgb*=.89+.11*grain;')};
const profile=[[0,.04],[1.76,.04],[1.90,.12],[1.91,.19],[1.83,.24],[1.78,.28],[1.74,.34],[1.71,.43],[1.73,.54],[1.82,.62],[1.85,.68],[1.78,.73],[1.65,.76],[0,.76]];
mesh(base,new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),112),wood);
for(const y of [.2,.59,.665]){const r=tor(base,0,y,0,y<.3?1.87:1.82,.024,'#b88843','metal',112);r.rotation.x=Math.PI/2}
cyl(base,0,.91,0,1.68,1.66,.36,'#76502d',96);cyl(base,0,1.1,0,1.66,1.71,.055,'#c7984d',96,'metal');
const floor=box(scene,0,-.15,0,55,.3,55,'#625348');floor.material=floor.material.clone();floor.material.color.set('#422e26');floor.material.onBeforeCompile=s=>{s.vertexShader='varying vec3 loc;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nloc=position;');s.fragmentShader='varying vec3 loc;\n'+s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\nfloat line=sin(loc.z*880.+sin(loc.x*24.+loc.z*15.)*4.+3.*sin(loc.z*81.));diffuseColor.rgb*=.96+.04*line;')};
contact(scene,0,.006,.06,6.2,4.9,.91);const pool=contact(scene,0,.014,0,7,6,0,'#ffb250');
const bg=new T.Color('#334252'),nightBG=new T.Color('#08142b');scene.background=bg.clone();scene.fog=new T.Fog(bg,13,31);
for(let i=0;i<32;i++){let x=(rand()-.5)*34,y=rand()*6,z=-7-rand()*11;glow(scene,x,y,z,.22+rand()*.55,.38+rand()*.4,i%4?'#efb579':'#91c5cc',.2+rand()*.32)}
const glass=ball(shell,0,cy,0,R,R,R,glassMaterial('#a9d7eb',.96));glass.geometry=new T.SphereGeometry(1,96,64);glass.renderOrder=7;
const refractTarget=new T.WebGLRenderTarget(640,400,{type:T.HalfFloatType});
const lens=glass.material;lens.uniforms.sceneMap={value:refractTarget.texture};lens.uniforms.viewport={value:new T.Vector2()};lens.fragmentShader='uniform sampler2D sceneMap;uniform vec2 viewport;'+lens.fragmentShader.replace('gl_FragColor=vec4(mix(ink,vec3(1.),min(1.,a+f)),alpha*(.015+f*.87+a));','vec2 uv=gl_FragCoord.xy/viewport;vec3 viewed=texture2D(sceneMap,clamp(uv-n.xy*.012*(1.-f),.002,.998)).rgb;gl_FragColor=vec4(mix(viewed,mix(ink,vec3(1.),min(1.,a+f)),clamp(alpha*(.011+f*.91+a),0.,1.)),1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n');
const air=ball(shell,.06,cy+R-.13,-.12,.093,.066,.093,glassMaterial('#f1fcff',1));
ball(village,0,land-.18,0,1.82,.29,1.82,'#f4f8ff');const sugar='#fbf4e5',gold='#ba8740',warm='#ffcc64';
const colors=['#d95169','#ff9952','#efa835','#70ccb0','#5d90ba','#9779bf','#53a4a1','#d87584','#bd5765'];
const buildings=[],windows=[],roofs=[];
function gable(p,w,h,d,c,y){const shape=new T.Shape();shape.moveTo(-w/2,0);shape.lineTo(0,h);shape.lineTo(w/2,0);shape.closePath();const geo=new T.ExtrudeGeometry(shape,{depth:d,bevelEnabled:true,bevelSegments:2,bevelSize:.032,bevelThickness:.028,steps:1});return mesh(p,geo,c,0,y,-d/2,'candy')}
function windowDisk(p,x,y,z,r){const ring=tor(p,x,y,z,r,.017,gold,'metal',32);windows.push(ball(p,x,y,z-.006,r*.91,r*.91,.021,'#ffc257','shine'));return ring}
function cottage(x,z,i,s){const p=group(village);p.position.set(x,land,z);p.rotation.y=Math.atan2(x,z)*.25+(rand()-.5)*.4;p.scale.setScalar(s);
 const c=colors[i];box(p,0,.22,0,.43,.44,.36,c,'candy');gable(p,.55,.32,.48,c,.43);
 for(const sign of [-1,1]){const slope=box(p,sign*.137,.61,0,.431,.049,.53,sugar);slope.rotation.z=-sign*.854}
 cyl(p,.156,.69,-.09,.042,.049,.24,c,12,'candy');ball(p,.156,.817,-.09,.058,.022,.062,sugar);
 windowDisk(p,0,.48,.242,.06);box(p,0,.119,.191,.099,.231,.032,'#875533');for(const sign of [-1,1])windowDisk(p,sign*.141,.25,.19,.055);
 for(let j=0;j<4;j++)ball(p,(rand()-.5)*.36,.12+rand()*.27,.187,.014,.019,.006,'#ffc9be','candy');
 buildings.push({p,x,z,s,height:.7,phase:rand()*TAU});roofs.push([x,z,.27*s,land+.68*s]);return p}
const places=[[-1.23,.36,.92],[-1.18,-.55,.9],[-.69,-1.08,1.07],[.05,-1.22,.83],[.78,-.96,.99],[1.25,-.42,.9],[1.30,.34,.72],[-.67,.27,.71],[.67,.18,.72]];
places.forEach(([x,z,s],i)=>cottage(x,z,i,s));
const tower=group(village);tower.position.set(-.19,land,-.39);box(tower,0,.53,0,.44,1.06,.42,'#db9264','candy');for(const y of [.13,.78,1.03])box(tower,0,y,0,.50,.053,.48,'#ffda90','candy');
for(const side of [0,1,2,3]){const face=group(tower);face.rotation.y=side*Math.PI/2;windowDisk(face,0,.87,.224,.141);ball(face,0,.87,.249,.123,.123,.013,'#f8edd0');rod(face,[0,.87,.268],[.002,.956,.268],.009,'#554636');rod(face,[0,.87,.268],[-.067,.84,.268],.01,'#554636');for(let j=0;j<12;j++){const a=j*TAU/12;ball(face,.101*Math.sin(a),.87+.101*Math.cos(a),.266,.007,.009,.006,'#835d32')}}
cyl(tower,0,1.31,0,.016,.42,.56,'#519789',4,'candy').rotation.y=Math.PI/4;cyl(tower,0,1.48,0,0,.21,.32,sugar,4).rotation.y=Math.PI/4;ball(tower,0,1.69,0,.052,.065,.052,gold,'metal');buildings.push({p:tower,x:-.19,z:-.39,s:1,height:1.65,phase:1});
for(let i=0;i<26;i++){const a=(i+.4)*TAU/26;if(Math.cos(a)>.36&&i%3)continue;const r=1.48+rand()*.15,x=Math.sin(a)*r,z=Math.cos(a)*r,s=.61+rand()*.48;const p=group(village);p.position.set(x,land-.05,z);cyl(p,0,.14*s,0,.04,.052,.28*s,'#75412b',8);for(let j=0;j<3;j++){const r=(.21-j*.046)*s,y=(.25+j*.17)*s;cyl(p,0,y,0,.012,r,.41*s,'#26765b',10,'candy');cyl(p,0,y+.10*s,0,0,r*.63,.23*s,sugar,10)}}
const pond=ball(village,.03,land+.074,.67,.69,.053,.38,'#76b8cc','candy');curve(village,[[.44,land+.072,.72],[.82,land+.067,.61],[.98,land+.061,.51],[1.43,land+.02,.66]],.075,'#96d4dd','candy');
for(let i=0;i<9;i++){const z=.37+i*.046;box(village,.9,land+.15+.065*Math.sin(i*Math.PI/8),z,.32,.041,.049,'#bc8653')}
for(const x of [.74,1.06])curve(village,[[x,land+.24,.36],[x,land+.35,.55],[x,land+.24,.75]],.015,gold);
const skaters=[];for(let i=0;i<3;i++){const p=group(village);ball(p,0,.06,0,.037,.073,.033,colors[i],'candy');ball(p,0,.153,0,.033,.034,.034,'#f4c19c');rod(p,[-.065,.11,0],[.063,.09,.012],.013,colors[i]);skaters.push(p)}
for(const [y,r] of [[.082,.098],[.209,.071],[.302,.055]])ball(village,-.82,land+y,.83,r,r,r,sugar);cyl(village,-.82,land+.369,.83,.042,.052,.06,'#44566a',12);
const track=group(village);for(const r of [1.59,1.69])tor(track,0,land+.005,0,r,.016,'#765d4c','metal').rotation.x=Math.PI/2;
const cars=[];for(let i=0;i<4;i++){const p=group(globe);box(p,0,.11,0,.165,.10,.285,'#553740');box(p,0,.195,-.035,.18,.145,.19,colors[i],'candy');box(p,0,.286,-.035,.21,.038,.22,sugar);for(const side of [-1,1]){box(p,side*.094,.204,-.037,.012,.058,.118,warm,'shine');for(const z of [-.075,.089])ball(p,side*.083,.065,z,.035,.051,.05,'#34383c')}if(!i){cyl(p,0,.20,.092,.035,.028,.16,'#973c44');ball(p,0,.139,.15,.049,.038,.026,warm,'shine')}cars.push(p)}
const snowCount=6000,glitter=340,N=snowCount+glitter,positions=new Float32Array(N*3),rest=new Float32Array(N),speeds=new Float32Array(N),col=new Float32Array(N*3);
function snowfall(reset=true){for(let i=0;i<N;i++){const j=i*3,a=rand()*TAU,r=Math.sqrt(rand())*1.78,x=Math.cos(a)*r,z=Math.sin(a)*r;rest[i]=land+.11*(1-r*r/3.4);for(const [xx,zz,ww,yy] of roofs)if(Math.abs(xx-x)<ww&&Math.abs(zz-z)<ww)rest[i]=yy-.8*Math.abs(x-xx);positions[j]=x;positions[j+2]=z;positions[j+1]=rest[i]+(reset&&i%85===0?rand()*2.7:rand()*.024);speeds[i]=.15+rand()*.18;new T.Color(i>=snowCount?'#ffd46c':'#fffdf7').toArray(col,j)}}
snowfall();const flakeGeo=new T.BufferGeometry();flakeGeo.setAttribute('position',new T.BufferAttribute(positions,3));flakeGeo.setAttribute('color',new T.BufferAttribute(col,3));
const flakes=new T.Points(flakeGeo,new T.PointsMaterial({size:.017,map:glowMap,transparent:true,opacity:.86,depthWrite:false,vertexColors:true}));globe.add(flakes);
const shards=group(scene),shardList=[];shards.visible=false;for(let i=0;i<62;i++){const geo=new T.SphereGeometry(R,4,3,rand()*TAU,.065+rand()*.22,.25+rand()*2.45,.06+rand()*.18);geo.computeBoundingBox();const ctr=geo.boundingBox.getCenter(v());geo.translate(-ctr.x,-ctr.y,-ctr.z);const p=mesh(shards,geo,new T.MeshPhysicalMaterial({color:'#bddeea',metalness:.26,roughness:.14,transparent:true,opacity:.42,side:T.DoubleSide}),ctr.x,ctr.y+cy,ctr.z);shardList.push({p,origin:p.position.clone(),vel:v()})}
const paw=group(scene);ball(paw,0,.38,0,.65,1.2,.54,'#777a80');for(let i=0;i<4;i++)ball(paw,(i-1.5)*.27,-.58,.12,.21,.35,.26,'#929499');ball(paw,0,-.26,.49,.39,.30,.09,'#c898a4');paw.visible=false;
let force=0,shakeAge=30,night=false,n=0,inside=false,yaw=0,look=0,walk=v(),drop=-1,broken=false,pawT=5,demo=-1,demoIdx=0,sim=0,cameraBlend=1,entry=v(),film=false;
const drops=[];for(let i=0;i<12;i++){const g=glow(scene,0,0,0,.1,.24,'#cbf1ff',.38);g.visible=false;drops.push(g)}
function shake(power=1){if(broken)return;shakeAge=0;force=Math.min(1.7,Math.max(force,power));for(let i=0;i<N;i++){if(rand()>power*.86)continue;const j=i*3,hmax=cy+Math.sqrt(Math.max(.01,R*R-positions[j]**2-positions[j+2]**2));positions[j+1]=Math.min(hmax-.07,rest[i]+rand()*2.9*power)}if(inside)pawT=0;document.body.dataset.shaken='true'}
function enter(){if(broken)return;entry.copy(camera.position);cameraBlend=0;inside=!inside;yaw=0;look=.13;walk.set(0,land+.31,.51);active('inside',inside);nameButton('inside',inside?'离开内部':'进入内部');document.querySelector('#drop').disabled=inside;document.body.dataset.inside=inside}
function shatter(){broken=true;shell.visible=false;shards.visible=true;for(const a of shardList){a.p.position.copy(a.origin);a.vel.set(a.origin.x*(.9+rand()),1+rand()*1.4,a.origin.z*(.9+rand()))}tone(783,.95);document.body.dataset.broken='true'}
function reset(){night=false;inside=false;broken=false;drop=-1;force=0;pawT=6;shakeAge=30;sim=0;n=0;cameraBlend=1;angle=.14;pitch=.24;zoom=1;seed=63226;snowfall();shell.visible=true;shards.visible=false;for(const a of shardList)a.p.rotation.set(0,0,0);active('night',false);active('inside',false);nameButton('inside','进入内部');document.querySelector('#drop').disabled=false;document.body.dataset.inside='false';document.body.dataset.broken='false';document.body.dataset.shaken='false'}
function toggleNight(){active('night',night=!night)}
function fall(){if(!inside&&!broken&&drop<0)drop=0}
const commands=[['shake','摇晃',()=>shake()],['night','夜间',toggleNight],['inside','进入内部',enter],['drop','掉落',fall],['reset','重置',reset]];
commands.forEach(([id,label,f],i)=>button(id,label,()=>{demo=-1;active('demo',false);f()},String(i+1)));
function play(){if(demo>=0){demo=-1;active('demo',false);return}reset();demo=0;demoIdx=0;active('demo',true)}
button('demo','演示',play,'D');keyAction=(k)=>{if(+k>=1&&+k<=5)document.getElementById(commands[+k-1][0]).click();if(k==='d'&&(!inside||demo>=0))play()};
customDown=e=>inside?'look':hit(e,[glass])&&!broken?'shake':'orbit';
customDrag=(dx,dy,e,mode)=>{if(mode==='look'){yaw-=dx*.006;look=clamp(look+dy*.006,-1,1.42);return true}if(mode==='shake'){if(Math.hypot(dx,dy)>2)shake(Math.min(1.3,.12+Math.hypot(dx,dy)*.022));return true}return false};
const events=[[5,()=>shake()],[12,toggleNight],[18,enter],[29,()=>shake()],[36,enter],[40,fall]];
reset();autoSpin=.031;
frame=dt=>{if(demo>=0){demo+=dt;while(demoIdx<events.length&&demo>=events[demoIdx][0])events[demoIdx++][1]();if(demo>52){demo=-1;active('demo',false)}if(demo>=26&&demo<29)look=lerp(look,1.3,.025);if(demo>=44)zoom=Math.max(.75,zoom-dt*.021)}
 sim+=dt;shakeAge+=dt;force*=Math.exp(-dt*2.7);pawT+=dt;n=lerp(n,night?1:0,1-Math.exp(-dt*2.3));scene.background.copy(bg).lerp(nightBG,n);scene.fog.color.copy(scene.background);scene.environmentIntensity=1-.64*n;renderer.toneMappingExposure=.92-.35*n;windows[0].material.emissiveIntensity=.5+n*2.8;pool.material.opacity=n*.64;
 globe.rotation.z=Math.sin(shakeAge*16)*force*.15;globe.rotation.x=Math.sin(shakeAge*12)*force*.085;air.position.x=.08+Math.sin(globe.rotation.z)*2.25;
 if(drop>=0){drop+=dt;if(drop<.85)globe.position.y=4.5*drop-5.3*drop*drop;else {globe.position.y=0;if(!broken)shatter()}}
 if(broken){for(const a of shardList){a.vel.y-=dt*5.9;a.p.position.addScaledVector(a.vel,dt);if(a.p.position.y<.09){a.p.position.y=.09;a.vel.y=Math.abs(a.vel.y)*.24;a.vel.x*=.91;a.vel.z*=.91}a.p.rotation.x+=a.vel.length()*dt*.75}}
 for(const b of buildings){const k=broken?1-Math.exp(-(drop-.85)*2):0;b.p.position.set(b.x*(1+k*.96),land*(1-k)+.13*k+Math.abs(Math.sin(k*9))*Math.sin(k*Math.PI)*.66,b.z*(1+k));const wob=Math.sin(shakeAge*12+b.phase)*force*b.height*.13;b.p.rotation.z=wob;b.p.scale.set(b.s*(1+.18*Math.abs(wob)),b.s*(1-.27*Math.abs(wob)),b.s)}
 cars.forEach((p,i)=>{const a=sim*.47-i*.202+.40,r=broken?2.51:1.643;p.position.set(Math.sin(a)*r,broken?.06:land+.036,Math.cos(a)*r);p.rotation.y=a+Math.PI/2});
 skaters.forEach((p,i)=>{const a=sim*.43+i*2.09;p.position.set(.04+Math.sin(a)*.45,land+.13,.68+Math.cos(a)*.21);p.rotation.y=a});
 if(shakeAge<21||broken){for(let i=0;i<N;i++){const j=i*3,floorY=broken?.04:rest[i];if(positions[j+1]<=floorY+.005)continue;positions[j+1]=Math.max(floorY,positions[j+1]-speeds[i]*dt*(broken?2.6:1));const a=dt*(broken?.055:Math.exp(-shakeAge*.26)*.91),x=positions[j],z=positions[j+2];positions[j]=x*Math.cos(a)-z*Math.sin(a);positions[j+2]=x*Math.sin(a)+z*Math.cos(a);if(broken){positions[j]*=1+dt*.15;positions[j+2]*=1+dt*.15}}}flakeGeo.attributes.position.needsUpdate=true;
 inside?globe.rotation.y=0:null;paw.visible=inside&&pawT<2.5;if(paw.visible)paw.position.set(.12,cy+.74,-2.6-Math.abs(pawT-.55)*1.1);
 if(inside){let f=(keys.has('w')?1:0)-(keys.has('s')?1:0),side=(keys.has('d')?1:0)-(keys.has('a')?1:0);walk.x=clamp(walk.x+(-Math.sin(yaw)*f+Math.cos(yaw)*side)*dt*.85,-1.3,1.3);walk.z=clamp(walk.z+(-Math.cos(yaw)*f-Math.sin(yaw)*side)*dt*.85,-1.3,1.3);camera.position.copy(walk);if(demo>=18&&demo<26)yaw=Math.sin((demo-18)*.31)*.57;camera.lookAt(walk.clone().add(v(-Math.sin(yaw)*Math.cos(look),Math.sin(look),-Math.cos(yaw)*Math.cos(look))))}else orbit(v(0,2.57,0),11.95);
 if(cameraBlend<1){cameraBlend=Math.min(1,cameraBlend+dt*1.3);camera.position.lerp(entry,(1-cameraBlend)**2)}
 drops.forEach((g,i)=>{g.visible=broken&&drop<12;if(g.visible){const u=(i*.618%1)*1.6-.8,vv=.7-(i*.311%1)-Math.max(0,drop-1)*.044;g.position.set(u,vv,.5).unproject(camera);g.scale.setScalar(.0018);g.scale.y*=2.1}});
 scene.fog.near=inside?4:camera.position.length()+.7;scene.fog.far=scene.fog.near+13;
 if(!broken){renderer.getDrawingBufferSize(lens.uniforms.viewport.value);const width=Math.min(1000,Math.floor(innerWidth*renderer.getPixelRatio()));refractTarget.setSize(width,Math.round(width/camera.aspect));lens.side=inside?T.BackSide:T.FrontSide;glass.visible=false;renderer.setRenderTarget(refractTarget);renderer.render(scene,camera);renderer.setRenderTarget(null);glass.visible=true}
};init();
