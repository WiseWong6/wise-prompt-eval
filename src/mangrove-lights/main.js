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

import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
const cfg={time:78,fireflies:100,'pull to sync':68,mist:42,'water color':48,tide:76,waves:46,ripples:75,clarity:69,'light azimuth':35,'tilt-shift':24},defaults={...cfg};
for(const [k,val] of Object.entries(cfg)){const label=document.createElement('label'),span=document.createElement('span'),input=document.createElement('input'),out=document.createElement('output');span.textContent=k;input.type='range';input.min=0;input.max=100;input.value=val;input.setAttribute('aria-label',k);out.textContent=val;input.oninput=()=>{cfg[k]=+input.value;out.textContent=input.value};label.append(span,input,out);$('#panel').append(label)}
function refresh(){for(const n of document.querySelectorAll('.panel input')){n.value=cfg[n.getAttribute('aria-label')];n.nextSibling.textContent=n.value}}
$('#tune').onclick=()=>$('#tune').setAttribute('aria-expanded',String($('#panel').classList.toggle('open')));$('#full').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{$('#full').textContent='Unavailable'}};document.onfullscreenchange=()=>$('#full').textContent=document.fullscreenElement?'Exit full':'Fullscreen';
const cv=$('#world'),gl=cv.getContext('webgl2',{alpha:true,antialias:true,premultipliedAlpha:true});
if(!gl){const c=document.createElement('canvas');cv.replaceWith(c);let ctx=c.getContext('2d');function sketch(){c.width=innerWidth;c.height=innerHeight;ctx.clearRect(0,0,c.width,c.height);const s=Math.min(c.width*.78,c.height*.76),x=c.width*(innerWidth<720?.5:.62),y=c.height*.59;ctx.save();ctx.translate(x,y);ctx.scale(s/11,s/17);ctx.rotate(-.18);ctx.fillStyle='#557875';ctx.fillRect(-5,-3.5,10,7);seed=235;for(let i=0;i<180;i++){let a=range(-4.8,4.8),b=range(-3.4,3.4);if(Math.abs(a-b*.5)<1)continue;ctx.fillStyle=pick(['#274e3d','#395c42','#486c49']);ctx.beginPath();ctx.arc(a,b,.35,0,TAU);ctx.fill()}ctx.restore()}sketch();addEventListener('resize',sketch);$('nav').hidden=true;$('nav').style.display='none';$('footer').textContent='WebGL2 unavailable · Estuary field sketch';$('#sync').textContent='Field sketch';document.documentElement.dataset.ready='true';
}else buildWorld();
function buildWorld(){
const render=new T.WebGLRenderer({canvas:cv,context:gl,alpha:true,antialias:true});render.toneMapping=T.ACESFilmicToneMapping;render.toneMappingExposure=1.08;
const mobile=matchMedia('(pointer:coarse)').matches,reduced=matchMedia('(prefers-reduced-motion:reduce)').matches;
const camera=new T.OrthographicCamera(-10,10,8,-8,.1,65);camera.position.set(12,9.6,15);const controls=new OrbitControls(camera,cv);controls.target.set(0,.15,0);controls.enablePan=false;controls.enableDamping=!reduced;controls.minZoom=.63;controls.maxZoom=2.3;controls.minPolarAngle=.27;controls.maxPolarAngle=Math.PI*.47;controls.update();controls.saveState();
const lamp=lit('#a8c8c1','#676353',1.25,'#c7d9fc',2.5,v(-9,13,6));const hemisphere=scene.children.find(n=>n.isHemisphereLight);
const margin=(z)=>{let u=Math.max(0,Math.abs(z)-4.45);return 4.45+Math.sqrt(Math.max(0,.55*.55-u*u))};
const middle=z=>.55+.32*z+.66*Math.sin(z*.78);
function bed(x,z){const river=Math.abs(x-middle(z));const channel=Math.exp(-river*river/(1.04+.17*z)**2);const inlet=Math.max(0,(z+.6)/5.6)*Math.max(0,(x+2.5)/7.5);return Math.max(-1.46,.31+.11*Math.sin(x*2.6+z*1.5)+.08*Math.cos(z*2.8-x*.52)-1.29*channel-2.84*inlet-.09*z)}
function grid(n,fn){const p=[],co=[],ix=[];for(let j=0;j<=n;j++){const z=j/n*10-5,r=margin(z);for(let i=0;i<=n;i++){const x=(i/n*2-1)*r,[h,color]=fn(x,z);p.push(x,h,z);co.push(color.r,color.g,color.b);if(j<n&&i<n){let k=j*(n+1)+i;ix.push(k,k+n+1,k+1,k+1,k+n+1,k+n+2)}}}const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setAttribute('color',new T.Float32BufferAttribute(co,3));geo.setIndex(ix);geo.computeVertexNormals();return geo}
const soil=new T.Mesh(grid(100,(x,z)=>{const y=bed(x,z),c=new T.Color(y>.16?'#475438':y>-.32?'#504133':'#514735');return [y,c.multiplyScalar(.86+.13*Math.sin(x*6+z*8)+range(0,.12))]}),new T.MeshStandardMaterial({vertexColors:true,roughness:.42}));scene.add(soil);
function rimPoints(){let ring=[];for(let j=0;j<4;j++){let cx=[4.45,-4.45,-4.45,4.45][j],cz=[4.45,4.45,-4.45,-4.45][j];for(let k=0;k<=7;k++){const a=j*Math.PI/2+k/7*Math.PI/2;ring.push([cx+Math.cos(a)*.55,cz+Math.sin(a)*.55])}}let smooth=[];ring.forEach((p,i)=>{let q=ring[(i+1)%ring.length],n=Math.ceil(Math.hypot(q[0]-p[0],q[1]-p[1])/.17);for(let j=0;j<n;j++)smooth.push([p[0]+(q[0]-p[0])*j/n,p[1]+(q[1]-p[1])*j/n])});return smooth}
const edge=rimPoints();
function sides(bottom,top,mat){const p=[],indices=[];edge.forEach(([x,z],i)=>{p.push(x,bottom(x,z),z,x,top(x,z),z);const j=i*2,k=(j+2)%(edge.length*2);indices.push(j,j+1,k,k,j+1,k+1)});const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(indices);g.computeVertexNormals();const m=new T.Mesh(g,mat);scene.add(m);return m}
for(let i=0;i<5;i++){const f=i/5,top=(i+1)/5;const height=(x,z,a)=>T.MathUtils.lerp(-1.81,bed(x,z),a)+Math.sin(x*3+z*3.8)*.025*Math.sin(a*Math.PI);sides((x,z)=>height(x,z,f),(x,z)=>height(x,z,top),new T.MeshStandardMaterial({color:['#463d37','#715948','#53463a','#775f47','#514c3b'][i],side:T.DoubleSide,roughness:.6}))}
const glass=sides(()=>-1.82,()=>0,new T.MeshPhysicalMaterial({color:'#83c5c3',metalness:.12,roughness:.16,transparent:true,opacity:.24,depthWrite:false,side:T.DoubleSide}));
const shape=new T.Shape();edge.forEach(([x,z],i)=>i?shape.lineTo(x,-z):shape.moveTo(x,-z));shape.closePath();let base=mesh(new T.ExtrudeGeometry(shape,{depth:.25,bevelEnabled:true,bevelSize:.105,bevelThickness:.08,bevelSegments:3}),'#e8e1c5',0,-2.1,0);base.rotation.x=-Math.PI/2;base.scale.set(1.023,1.023,1);
const shadowCanvas=document.createElement('canvas');shadowCanvas.width=shadowCanvas.height=128;let cx=shadowCanvas.getContext('2d'),g=cx.createRadialGradient(64,64,10,64,64,63);g.addColorStop(0,'rgba(10,19,14,.69)');g.addColorStop(.62,'rgba(10,19,14,.42)');g.addColorStop(1,'rgba(10,19,14,0)');cx.fillStyle=g;cx.fillRect(0,0,128,128);
const shadow=new T.Mesh(new T.PlaneGeometry(16,15),new T.MeshBasicMaterial({map:new T.CanvasTexture(shadowCanvas),transparent:true,depthWrite:false}));shadow.rotation.x=-Math.PI/2;shadow.position.y=-2.23;scene.add(shadow);
const roots={p:[],c:[],i:[]};
function tube(points,radius,color,segments=6){const curve=new T.CatmullRomCurve3(points),path=curve.getPoints(segments),base=roots.p.length/3,n=mobile?3:4;
for(let j=0;j<=segments;j++){const pos=path[j],t=curve.getTangent(j/segments),right=t.clone().cross(v(.01,1,0)).normalize(),side=t.clone().cross(right).normalize();const r=radius*(1-j/segments*.63);for(let k=0;k<n;k++){let a=k/n*TAU;const offset=pos.clone().addScaledVector(right,r*Math.cos(a)).addScaledVector(side,r*Math.sin(a));roots.p.push(offset.x,offset.y,offset.z);const c=new T.Color(pos.y<.07?'#525a3e':color).multiplyScalar(.7+.3*j/segments+.08*Math.cos(a));roots.c.push(c.r,c.g,c.b);if(j<segments){let l=base+j*n+k,m=base+j*n+(k+1)%n;roots.i.push(l,m,l+n,m,m+n,l+n)}}}}
const crowns=[],trees=[];for(let i=0;i<140;i++){let x,z,h;for(let t=0;t<600;t++){x=range(-4.72,4.72);z=range(-4.72,4.72);h=bed(x,z);if(h>-.69 && (i<110?h>-.17:h<.18) && !(x<-1.2&&x>-3.4&&z>1.15&&z<3.8))break}
 const s=range(.72,1.26),start=h+.72*s,top=start+range(.61,1.01)*s;trees.push([x,top,z]);stick(v(x,h+.11,z),v(x+.065,top,z-.06),.085*s,'#745943');
 for(let j=0,n=8+Math.floor(rand()*4);j<n;j++){const a=(j+rand()*.48)/n*TAU,r=range(.39,.73)*s,dx=Math.cos(a)*r,dz=Math.sin(a)*r,xx=T.MathUtils.clamp(x+dx,-margin(z)+.03,margin(z)-.03),zz=T.MathUtils.clamp(z+dz,-4.94,4.94);tube([v(x,start,z),v(x+dx*.43,start-.11,z+dz*.43),v(x+dx*.84,h+.21,z+dz*.84),v(xx,Math.min(start-.34,bed(xx,zz)-.08),zz)],.045*s,'#866a50',mobile?4:7)}
 if(h<.12){for(let j=0;j<7;j++){let a=range(0,TAU);stamp('ball',x+Math.cos(a)*.061,range(h+.13,.28),z+Math.sin(a)*.061,.024,.02,.022,pick(['#b6b295','#96977c','#778068']))}}
 for(let j=0;j<5;j++){let a=j*TAU/5+range(-.45,.45),r=range(.22,.46)*s,xx=x+Math.cos(a)*r,zz=z+Math.sin(a)*r,yy=top+range(0,.21);stick(v(x,top-.36,z),v(xx,yy,zz),.044,'#7d674b');crowns.push([xx,yy,zz,range(.34,.57)*s]);stamp('rod',xx,yy-.31,zz,.014,.57,.015,'#625b43');}
}
for(let i=0;i<5;i++){let geo=new T.IcosahedronGeometry(1,1),p=geo.attributes.position;for(let j=0;j<p.count;j++){let x=p.getX(j),y=p.getY(j),z=p.getZ(j),k=1+.12*Math.sin(7*x+3*z+i)*Math.sin(6*y+z+i);p.setXYZ(j,x*k,y*k,z*k)}geo.computeVertexNormals();unit['crown'+i]=geo}
for(const [x,y,z,r] of crowns){stamp('crown'+Math.floor(rand()*5),x,y,z,r,r*.79,r*.99,pick(['#28523a','#305c39','#426d45','#345f40','#526e3f']),0,range(0,TAU));for(let i=0;i<(mobile?2:5);i++)stamp('ball',x+range(-r*.75,r*.75),y+range(.05,r*.45),z+range(-r*.75,r*.75),.14,.078,.12,pick(['#678445','#527442','#3d6c42']),0,rand()*6)}
for(let i=0;i<1300;i++){let x=range(-4.85,4.85),z=range(-4.85,4.85),h=bed(x,z);if(h>-.58&&h<.25)stamp('cone',x,h+.1,z,.027,range(.17,.45),.027,'#67593c',range(-.09,.09),0,0)}
edge.forEach(([x,z],i)=>{if(i%2)return;const h=bed(x,z);let x1=x*1.002,z1=z*1.002;stick(v(x1,h-.03,z1),v(x1+.048,h-range(.15,.49),z1+.035),.011,'#a58b61','rod')});
const rootGeo=new T.BufferGeometry();rootGeo.setAttribute('position',new T.Float32BufferAttribute(roots.p,3));rootGeo.setAttribute('color',new T.Float32BufferAttribute(roots.c,3));rootGeo.setIndex(roots.i);rootGeo.computeVertexNormals();scene.add(new T.Mesh(rootGeo,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.65})));flush();
const hut=new T.Group();hut.position.set(-2.25,0,2.15);scene.add(hut);
for(const x of [-.55,.55])for(const z of [-.43,.43])box(x,.12,z,.085,1.18,.085,'#685646',hut);
box(0,.65,0,1.43,.08,1.07,'#927657',hut);for(let i=0;i<13;i++)box(-.55+i*.091,1.08,-.04,.088,.82,.86,pick(['#9d7959','#ac8865','#8b6d53']),hut);
for(const x of [-.32,.31]){box(x,1.13,.404,.31,.32,.027,'#ffe8a4',hut,true);box(x,1.13,.422,.026,.32,.02,'#745e41',hut)}
for(const x of [-1,1]){const slope=box(x*.35,1.68,-.04,.88,.09,1.22,'#817666',hut);slope.rotation.z=-x*.44}
for(let i=0;i<22;i++){let z=2.72+i*.087;box(-2.25,.59,z,.53,.06,.081,pick(['#a0805c','#b28d67','#8b7457']));if(!(i%6))for(const side of [-1,1])box(-2.25+side*.2,0,z,.062,1.34,.068,'#64513d')}
box(-1.65,1.07,2.63,.12,.17,.11,'#ffe896',scene,true);const warm=new T.PointLight('#ffd588',6,4,2);warm.position.set(-1.75,1.1,2.75);scene.add(warm);
const canoe=new T.Group();scene.add(canoe);for(let i=0;i<15;i++){const f=i/14,w=.19*Math.sin(f*Math.PI)+.025;box(0,.03+.09*Math.abs(2*f-1)**2,(f-.5)*1.45,w*2,.10,.111,'#a16c40',canoe);for(const sign of [-1,1])box(sign*w,.105+.1*Math.abs(2*f-1)**2,(f-.5)*1.45,.048,.13,.11,'#bc8d57',canoe)}canoe.rotation.y=.45;
function egret(scale){let b=new T.Group();stamp('round',0,0,0,.13,.11,.24,'#eeeede');stick(v(0,.02,-.14),v(0,.26,-.25),.055,'#e5e7d7','rod');stamp('ball',0,.28,-.27,.07,.057,.09,'#f4f1db');stick(v(0,.27,-.31),v(0,.26,-.48),.029,'#c4a24b');for(let j of [-1,1])stick(v(j*.038,-.01,0),v(j*.06,-.32,.025),.013,'#705f44','rod');flush(b);scene.add(b);b.scale.setScalar(scale);return b}let shoreBird=egret(1.4);shoreBird.position.set(.38,bed(.38,3.7)+.39,3.7);let flyer=egret(1.35);for(const side of [-1,1]){let wing=mesh(unit.ball,'#edecdb',side*.21,.04,0,flyer);wing.scale.set(.29,.035,.15)}
const fish=[];for(let i=0;i<35;i++){let f=mesh(unit.ball,'#bed5c3');f.scale.set(.048,.042,.13);fish.push(f)}


const V2=(x=0,y=0)=>new T.Vector2(x,y),quad=new T.OrthographicCamera(-1,1,1,-1,0,1);
const quadVert='varying vec2 uv0;void main(){uv0=uv;gl_Position=vec4(position.xy,0.,1.);}';
function pass(material){const s=new T.Scene();s.add(new T.Mesh(new T.PlaneGeometry(2,2),material));return s}
const rts=[0,1].map(()=>new T.WebGLRenderTarget(256,256,{type:T.HalfFloatType,minFilter:T.NearestFilter,magFilter:T.NearestFilter,depthBuffer:false}));let flip=0;
const waveMat=new T.ShaderMaterial({uniforms:{prev:{value:null},hit:{value:new T.Vector3(-2,-2,0)}},vertexShader:quadVert,fragmentShader:`varying vec2 uv0;uniform sampler2D prev;uniform vec3 hit;void main(){vec2 h=texture2D(prev,uv0).rg;vec2 d=vec2(1./256.,0.);float sum=texture2D(prev,uv0+d).r+texture2D(prev,uv0-d).r+texture2D(prev,uv0+d.yx).r+texture2D(prev,uv0-d.yx).r;float next=(2.*h.x-h.y+(sum-4.*h.x)*.44)*.989;next+=hit.z*exp(-dot(uv0-hit.xy,uv0-hit.xy)*3500.);gl_FragColor=vec4(next,h.x,0,1.);}`});const sim=pass(waveMat);
const opaque=new T.WebGLRenderTarget(1,1,{depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType),type:T.HalfFloatType}),finalRT=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType});
const tint=new T.Color(),waterU={baseMap:{value:opaque.texture},depthMap:{value:opaque.depthTexture},wave:{value:null},res:{value:V2(1,1)},clock:{value:0},strength:{value:.5},clear:{value:.7},waterCol:{value:new T.Color('#3b8274')},sun:{value:v(0,1,0)},night:{value:1}};
const waterMat=new T.ShaderMaterial({uniforms:waterU,transparent:true,depthWrite:false,vertexShader:`varying vec3 world;varying vec4 clip;void main(){vec4 p=modelMatrix*vec4(position,1.);world=p.xyz;clip=projectionMatrix*viewMatrix*p;gl_Position=clip;}`,fragmentShader:`varying vec3 world;varying vec4 clip;uniform sampler2D baseMap,depthMap,wave;uniform vec2 res;uniform float clock,strength,clear,night;uniform vec3 waterCol,sun;
void main(){vec2 uv=gl_FragCoord.xy/res,uvW=world.xz*.1+.5;float d=1./256.;
vec2 rip=vec2(texture2D(wave,uvW+vec2(d,0)).r-texture2D(wave,uvW-vec2(d,0)).r,texture2D(wave,uvW+vec2(0,d)).r-texture2D(wave,uvW-vec2(0,d)).r);
vec2 wind=vec2(sin(world.x*8.+world.z*5.+clock*1.7),cos(world.z*9.-world.x*4.+clock));vec3 N=normalize(vec3(rip.x*2.4+wind.x*strength*.06,1.,rip.y*2.4+wind.y*strength*.06));vec3 V=normalize(cameraPosition-world);float thick=clamp((texture2D(depthMap,uv).r-gl_FragCoord.z)*64.9,0.,3.);
vec2 refr=clamp(uv+N.xz*.013*min(thick,1.),.001,.999);vec3 bottom=texture2D(baseMap,refr).rgb;vec3 trans=exp(-thick*vec3(1.54,.71,.58)*(1.35-.83*clear));vec3 c=bottom*trans+waterCol*(1.-trans);vec3 R=reflect(-V,N);
vec3 reflection=mix(vec3(.55,.65,.61),vec3(.13,.22,.29),night);vec3 ray=world+N*.04;
for(int i=0;i<18;i++){ray+=R*.18;vec4 q=projectionMatrix*viewMatrix*vec4(ray,1.);vec3 ss=q.xyz/q.w*.5+.5;if(any(lessThan(ss.xy,vec2(0.)))||any(greaterThan(ss.xy,vec2(1.))))break;float dep=texture2D(depthMap,ss.xy).r;if(ss.z>=dep&&ss.z-dep<.004){reflection=texture2D(baseMap,ss.xy).rgb;break;}}
float fr=.12+.78*pow(1.-clamp(dot(N,V),0.,1.),3.);c=mix(c,reflection,fr);c+=vec3(1.,.84,.47)*pow(max(dot(R,normalize(sun)),0.),96.)*.45;gl_FragColor=vec4(c,.97);}`});
waterMat.fragmentShader='uniform mat4 projectionMatrix;\n'+waterMat.fragmentShader;
const water=new T.Mesh(grid(24,()=>[0,new T.Color()]),waterMat);scene.add(water);
const cloudCanvas=document.createElement('canvas');cloudCanvas.width=cloudCanvas.height=64;const cc=cloudCanvas.getContext('2d'),cg=cc.createRadialGradient(32,32,0,32,32,32);cg.addColorStop(0,'rgba(205,218,196,.6)');cg.addColorStop(1,'rgba(205,218,196,0)');cc.fillStyle=cg;cc.fillRect(0,0,64,64);let fog=[];const cm=new T.CanvasTexture(cloudCanvas);for(let i=0;i<19;i++){const m=new T.Sprite(new T.SpriteMaterial({map:cm,transparent:true,depthWrite:false}));m.position.set(range(-4,4),.48,range(-4,4));m.scale.set(2.9,.52,1);scene.add(m);fog.push(m)}
const n=1600,home=new Float32Array(n*3),pos=new Float32Array(n*3),bright=new Float32Array(n),phase=new Float32Array(n),freq=new Float32Array(n),push=new Float32Array(n*3),cells=new Uint16Array(n),field=new Float32Array(225*3),offset=new Float32Array(n);
for(let i=0;i<n;i++){const t=trees[i%140];home[i*3]=t[0]+range(-.67,.67);home[i*3+1]=t[1]+range(-.54,.67);home[i*3+2]=t[2]+range(-.6,.6);phase[i]=range(-1.25,1.25)+.6;freq[i]=range(2.2,2.78);offset[i]=home[i*3]*.48+home[i*3+2]*.21;cells[i]=T.MathUtils.clamp(Math.floor((home[i*3]+6.5)),0,14)+15*T.MathUtils.clamp(Math.floor(home[i*3+2]+6.5),0,14)}
const fireGeo=new T.BufferGeometry();fireGeo.setAttribute('position',new T.BufferAttribute(pos,3).setUsage(T.DynamicDrawUsage));fireGeo.setAttribute('lum',new T.BufferAttribute(bright,1).setUsage(T.DynamicDrawUsage));
const swarm=new T.Scene();
function flies(mirror){const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,depthTest:false,blending:T.AdditiveBlending,uniforms:{depthMap:{value:opaque.depthTexture},res:{value:waterU.res.value},mirror:{value:mirror},tide:{value:0},scale:{value:1},dusk:{value:1}},vertexShader:`attribute float lum;varying float light;varying vec3 p;uniform float mirror,tide,scale,dusk;void main(){p=position;if(mirror>.5)p.y=2.*tide-p.y;vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;gl_PointSize=(2.+lum*7.)*scale*(1.-.28*mirror);light=lum*(1.-mirror*.65)*dusk;}`,fragmentShader:`varying float light;varying vec3 p;uniform mat4 projectionMatrix;uniform sampler2D depthMap;uniform vec2 res;uniform float mirror,tide;void main(){if(light<.008)discard;float d=texture2D(depthMap,gl_FragCoord.xy/res).r;if(mirror<.5&&gl_FragCoord.z>d+.00035)discard;
if(mirror>.5){vec3 back=vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]);vec3 at=p+back*(tide-p.y)/max(.01,back.y);vec2 xy=abs(at.xz)-vec2(4.45);if(length(max(xy,0.))>.55||max(abs(at.x),abs(at.z))>5.)discard;vec4 clip=projectionMatrix*viewMatrix*vec4(at,1.);if(clip.z/clip.w*.5+.5>d+.0001)discard;}
vec2 q=gl_PointCoord-.5;float r=dot(q,q);float glow=exp(-r*23.)+.7*exp(-r*105.);gl_FragColor=vec4(mix(vec3(.56,.95,.18),vec3(1.,1.,.63),exp(-r*57.)),glow*light);}`});
 const points=new T.Points(fireGeo,mat);points.frustumCulled=false;swarm.add(points);return mat.uniforms}const insectU=[flies(0),flies(1)];
const lamps=[-1,1].map(x=>{let p=new T.PointLight('#dbed6e',1.7,5,2);p.position.set(x*2,1.55,-1);scene.add(p);return p});
const postMat=new T.ShaderMaterial({uniforms:{frame:{value:finalRT.texture},amount:{value:.24},res:{value:waterU.res.value}},vertexShader:quadVert,fragmentShader:`varying vec2 uv0;uniform sampler2D frame;uniform float amount;uniform vec2 res;void main(){vec2 d=vec2(1.)/res*smoothstep(.13,.48,abs(uv0.y-.49))*amount*4.;vec4 c=texture2D(frame,uv0)*.5;c+=(texture2D(frame,uv0+d)+texture2D(frame,uv0-d))*.25;gl_FragColor=c;
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`});const postScene=pass(postMat);
let ratio=Math.min(devicePixelRatio,mobile?1:1.45);function resize(){render.setPixelRatio(ratio);render.setSize(innerWidth,innerHeight);const w=innerWidth,h=innerHeight,a=w/h,half=w<720?Math.max(6.65,8.05/a):Math.max(6.35,11.3/a);Object.assign(camera,{left:-half*a,right:half*a,top:half,bottom:-half});camera.setViewOffset(w,h,w<720?0:-w*.116,w<720?-h*.04:0,w,h);camera.updateProjectionMatrix();render.getDrawingBufferSize(waterU.res.value);opaque.setSize(waterU.res.value.x,waterU.res.value.y);finalRT.setSize(waterU.res.value.x,waterU.res.value.y)}resize();onresize=resize;
const ray=new T.Raycaster(),surface=new T.Plane(v(0,1,0),0),cursor=v(100,0,100);let scatter=0,interaction=0,previousPointer=V2(-100,-100);
function disturb(e,click){ray.setFromCamera(V2(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2),camera);surface.constant=-water.position.y;const target=ray.ray.intersectPlane(surface,v(0,0,0));if(!target||Math.max(Math.abs(target.x),Math.abs(target.z))>5.1)return;
cursor.copy(target);waveMat.uniforms.hit.value.set(target.x*.1+.5,target.z*.1+.5,(click?.39:.11)*cfg.ripples/100);scatter=click?1:.52;interaction++;document.documentElement.dataset.interactions=interaction;
for(let i=0;i<n;i++){let k=i*3,dx=home[k]-cursor.x,dz=home[k+2]-cursor.z,d=Math.hypot(dx,dz),radius=click?2.6:1.45;if(d<radius){let f=(1-d/radius)*(click?1.1:.38);phase[i]+=range(-2.6,2.6)*f;push[k]+=dx/(d+.05)*f;push[k+2]+=dz/(d+.05)*f;push[k+1]+=.33*f}}
}
cv.addEventListener('pointermove',e=>{if(Math.hypot(previousPointer.x-e.clientX,previousPointer.y-e.clientY)>4){disturb(e,false);previousPointer.set(e.clientX,e.clientY)}});cv.addEventListener('pointerdown',e=>disturb(e,true));cv.addEventListener('pointerleave',()=>scatter=0);
$('#reset').onclick=()=>{Object.assign(cfg,defaults);refresh();controls.reset();cursor.set(100,0,100);push.fill(0);phase.forEach((_,i)=>phase[i]=rand()*TAU);$('#panel').classList.remove('open');$('#tune').setAttribute('aria-expanded','false')};
$('#tide').onclick=()=>{cfg.tide=cfg.tide>50?17:82;refresh()};$('#night').onclick=()=>{cfg.time=cfg.time>65||cfg.time<24?48:81;refresh()};
let time=0,last=0,sample=0,frametime=0;
function oscillate(dt){field.fill(0);let gx=0,gy=0;for(let i=0;i<n;i++){let h=cells[i]*3,s=Math.sin(phase[i]),c=Math.cos(phase[i]);gx+=c;gy+=s;field[h]+=c;field[h+1]+=s;field[h+2]++}
 let mean=0,decay=Math.exp(-dt*1.32);for(let i=0;i<n;i++){let c=cells[i],sx=0,sy=0,nc=0;for(const j of [c,c-1,c+1,c-15,c+15]){if(j>=0&&j<225){let k=j*3;sx+=field[k];sy+=field[k+1];nc+=field[k+2]}}
 const a=phase[i],gain=cfg['pull to sync']*.059;phase[i]+=dt*(freq[i]+gain*((sy*Math.cos(a)-sx*Math.sin(a))/(nc||1)+.34*(gy*Math.cos(a)-gx*Math.sin(a))/n));
 let f=((phase[i]+offset[i])/TAU)%1;if(f<0)f+=1;const b=.035+.965*(f<.14?Math.pow(f/.14,1.9):Math.exp(-(f-.14)*7.2));bright[i]=b;mean+=b;
 let k=i*3;for(let j=0;j<3;j++)push[k+j]*=decay;pos[k]=home[k]+.075*Math.sin(time*.58+i)+push[k];pos[k+1]=home[k+1]+.083*Math.sin(time*.75+i*.37)+push[k+1];pos[k+2]=home[k+2]+.068*Math.cos(time*.54+i)+push[k+2]}
 fireGeo.attributes.position.needsUpdate=fireGeo.attributes.lum.needsUpdate=true;fireGeo.setDrawRange(0,Math.round(n*cfg.fireflies/100));$('#sync').textContent=Math.round(Math.hypot(gx,gy)/n*100)+'% sync';lamps.forEach(p=>p.intensity=mean/n*14*cfg.fireflies/100);
}
function frame(now){const raw=last?(now-last)/1000:.016,dt=Math.min(raw,.075)*(reduced?.35:1);last=now;time+=dt;frametime+=Math.min(raw,.3);if(++sample>40){if(frametime/sample>.06&&ratio>.75){ratio=Math.max(.75,ratio-.15);resize()}sample=0;frametime=0}controls.update();
const night=cfg.time>65||cfg.time<24;document.body.classList.toggle('day',!night);$('#night').textContent=night?'Day':'Night';$('#tide').textContent=cfg.tide>50?'Low tide':'High tide';const minutes=(Math.round(cfg.time*14.4)+Math.floor(time*.55))%1440;$('time').textContent=String(Math.floor(minutes/60)).padStart(2,'0')+':'+String(minutes%60).padStart(2,'0');
const az=cfg['light azimuth']*.0628;lamp.position.set(9*Math.cos(az),night?10:16,9*Math.sin(az));lamp.color.set(night?'#bfd7f0':'#ffe4ac');lamp.intensity=night?1.48:2.45;hemisphere.intensity=night?.94:1.86;
const tide=-.45+cfg.tide*.0075+.022*Math.sin(time*.15);water.position.y=tide;glass.scale.set(1.002,(1.82+tide)/1.82,1.002);glass.position.y=tide;canoe.position.set(-1.08,tide+.095+.026*Math.sin(time),3.55);canoe.rotation.z=.04*Math.sin(time*.7);
shoreBird.position.y=Math.max(bed(.38,3.7)+.39,tide+.25);flyer.visible=!night;flyer.position.set(3.8*Math.sin(time*.15),3+.26*Math.sin(time*.41),2.6*Math.cos(time*.15));flyer.rotation.y=-time*.15;flyer.children.slice(-2).forEach((s,i)=>s.rotation.z=(i?1:-1)*Math.sin(time*4)*.58);
fish.forEach((f,i)=>{let a=time*.26+i*.14,z=2.2+1.53*Math.sin(a)+.31*Math.sin(i*14.21),x=middle(z)+.33*Math.cos(a+i*.3);const dx=x-cursor.x,dz=z-cursor.z,d=Math.hypot(dx,dz),nudge=scatter*Math.max(0,1-d/1.6);f.position.set(x+dx*nudge,tide-.25-i%4*.04,z+dz*nudge);f.rotation.y=Math.cos(a)*.72});
fog.forEach((m,i)=>{let d=Math.hypot(m.position.x-cursor.x,m.position.z-cursor.z);m.material.opacity=cfg.mist*.0025*(1-scatter*Math.exp(-d*d/4));m.position.y=tide+.34+.045*Math.sin(time*.3+i)});scatter*=Math.exp(-dt*.42);
oscillate(dt);for(const u of insectU){u.tide.value=tide;u.scale.value=ratio*(mobile?.92:1.38);u.dusk.value=night?1.38:.12}
waveMat.uniforms.prev.value=rts[flip].texture;render.setRenderTarget(rts[1-flip]);render.render(sim,quad);flip=1-flip;waveMat.uniforms.hit.value.z=0;waterU.wave.value=rts[flip].texture;waterU.clock.value=time;waterU.strength.value=cfg.waves/100;waterU.clear.value=cfg.clarity/100;
waterU.sun.value.copy(lamp.position).normalize();waterU.night.value=night?1:0;waterU.waterCol.value.copy(tint.set('#28594c')).lerp(new T.Color('#428d9b'),cfg['water color']/100);postMat.uniforms.amount.value=cfg['tilt-shift']/100;
water.visible=false;glass.visible=false;render.setRenderTarget(opaque);render.render(scene,camera);water.visible=true;glass.visible=true;render.setRenderTarget(finalRT);render.render(scene,camera);render.autoClear=false;render.render(swarm,camera);render.autoClear=true;render.setRenderTarget(null);render.render(postScene,quad);document.documentElement.dataset.ready='true';requestAnimationFrame(frame)}requestAnimationFrame(frame);
}

