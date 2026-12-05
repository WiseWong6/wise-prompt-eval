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

const cv=$('#world'),render=new T.WebGLRenderer({canvas:cv,antialias:true,powerPreference:'high-performance'});render.setPixelRatio(Math.min(devicePixelRatio,1.45));render.shadowMap.enabled=true;render.shadowMap.type=T.PCFSoftShadowMap;render.shadowMap.autoUpdate=false;const camera=new T.PerspectiveCamera(51,1,.07,310);scene.fog=new T.FogExp2('#c3d6ca',.0082);const sun=lit('#e6f0e7','#a5aa87',1.83,'#fff0ce',2.38,v(-16,25,12));sun.castShadow=true;Object.assign(sun.shadow.camera,{left:-34,right:34,top:34,bottom:-34,near:.1,far:98});sun.shadow.camera.updateProjectionMatrix();sun.shadow.mapSize.set(1536,1536);sun.shadow.normalBias=.035;sun.shadow.bias=-.0002;scene.add(sun.target);
const SIZE=32,radius=2;let salt;const seedParam=new URLSearchParams(location.search).get('seed');
try{salt=seedParam||localStorage.getItem('endless-game:seed')||String(crypto.getRandomValues(new Uint32Array(1))[0]);if(!seedParam)localStorage.setItem('endless-game:seed',salt)}catch{salt=seedParam||'autumn'}
function stringHash(s){let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return h>>>0}
const worldSeed=stringHash(salt);function hash(x,z,n=0){let a=worldSeed^Math.imul(x,374761393)^Math.imul(z,668265263)^Math.imul(n,2246822519);a=Math.imul(a^(a>>>13),1274126177);return ((a^(a>>>16))>>>0)/4294967296}
function noise(x,z,n=0){const a=Math.floor(x),b=Math.floor(z);let u=x-a,w=z-b;u=u*u*(3-2*u);w=w*w*(3-2*w);return T.MathUtils.lerp(T.MathUtils.lerp(hash(a,b,n),hash(a+1,b,n),u),T.MathUtils.lerp(hash(a,b+1,n),hash(a+1,b+1,n),u),w)}
const seedPhase=hash(0,0)*6,mod=(v,n)=>((v%n)+n)%n;
const pathX=(col,z)=>SIZE*col+16+3.6*Math.sin(z*.084+seedPhase+col*.67)+1.25*Math.sin(z*.18+col*1.2);
const pathZ=(row,x)=>SIZE*row+11+3.1*Math.sin(x*.076+seedPhase+row*.57);
function trail(x,z){const c=Math.floor(x/SIZE),r=Math.floor(z/SIZE);return Math.min(Math.abs(x-pathX(c,z)),Math.abs(z-pathZ(r,x))*1.2)}
function riverMid(x,row){return -19+96*row+3.4*Math.sin(x*.061+seedPhase)+1.7*Math.sin(x*.12)}
function riverDist(x,z){const row=Math.round((z+19)/96);return Math.abs(z-riverMid(x,row))}
function height(x,z){let h=(noise(x*.029,z*.029,1)-.47)*5.4+(noise(x*.073,z*.073,3)-.5)*1.7+.34*Math.sin(z*.15+x*.08);
const r=riverDist(x,z);return T.MathUtils.lerp(-1.54,h,T.MathUtils.smoothstep(r,1.3,5.9))}
const origin=V(0,0);function V(x,z){return{x,z}}
const coords=(x,z)=>[Math.floor(x/SIZE),Math.floor(z/SIZE)];
const types=['山邮驿','风车磨坊','观星台','牧羊营地','林间风铃','狐狸的花园','候鸟湿地','蜂蜜果园'];
const verbs=['盖一枚山邮戳','请磨坊主开风车','转动望远镜','帮牧人召回羊群','轻敲风铃','跟小狐狸去看花','撒一把谷粒','向园丁尝一勺蜜'];
const responses=['山邮员给你盖下了今天的邮戳。','磨坊主松开轮闸，风帆加快了。','镜筒转过山脊，对准了远方。','牧人吹响口哨，羊群向营地靠近。','铜铃依次鸣响，树梢也跟着晃动。','狐狸领你走向了新开的野花。','候鸟落在浅滩，围拢过来啄食。','园丁打开蜂箱，递来一小勺花蜜。'];
const namesA=['雾青','白桦','小鹿','晴川','松影','矢车','风栖','青黛','石楠','月桂','金穗','银杉'],namesB=['岭','坡','谷','原','坳','湾','溪','坪'];
function site(c,r){const type=c===0&&r===0?0:c===1&&r===0?1+Math.floor(hash(c,r,17)*7):mod(c+3*r+Math.floor(hash(Math.floor(c/3),Math.floor(r/3),17)*8),8);let z=r*SIZE+(c===0&&r===0?6.3:rangeHash(c,r,5,5.8,23));if(riverDist(c*SIZE+17,z)<6)z+=9;const side=(c+r)%2===0?1:-1;let x=pathX(c,z)+side*4.05;if(riverDist(x,z)<4.8)z-=10;
return {id:c+','+r,c,r,x,z,type,ground:height(x,z),name:(c===0&&r===0?'晴川':pickHash(c,r,namesA,3)+pickHash(c,r,namesB,4))+' · '+types[type]}}
function pickHash(c,r,a,k){return a[Math.floor(hash(c,r,k)*a.length)]}function rangeHash(c,r,k,a,b){return a+hash(c,r,k)*(b-a)}
const spawn=site(0,0),player={x:spawn.x-2.3,z:spawn.z+4.1},localPos=(x,y,z)=>v(x-origin.x,y,z-origin.z);
const themes=[['#80a468','#a5bb77','#568349','#d0c177'],['#849f66','#adb879','#567f57','#bfac67'],['#83a172','#9fbb78','#709468','#c6bc72'],['#8fa768','#b4b875','#60835d','#cfbd68']];
function theme(c,r){return themes[Math.min(3,Math.floor(noise(c*.46,r*.46,8)*4))]}
function groundColor(x,z,c,r){const d=trail(x,z),rd=riverDist(x,z),mix=noise(x*.18,z*.18,11),t=theme(c,r),grass=new T.Color(t[0]).lerp(new T.Color(t[1]),mix);if(rd<3.8)grass.lerp(new T.Color('#adac81'),1-T.MathUtils.smoothstep(rd,2.3,4.3));const amt=1-T.MathUtils.smoothstep(d,.67,1.58);return grass.lerp(new T.Color('#d2bd91'),amt*.92).multiplyScalar(.93+.11*noise(x*.56,z*.56,9))}
const chunks=new Map(),grassUniform={value:0},materials=new Set();
function cube(...a){stamp('box',...a)}
function tree(x,z,h,species,palette){const y=height(x,z);if(species===0){stick(v(x,y,z),v(x+.13,y+h*.92,z),h*.036,'#796b53');
 for(let j=0;j<4;j++){let f=j/4;stamp('cone',x+.1*f,y+h*(.37+f*.62),z,h*(.257-f*.17),h*(.58-f*.27),h*(.239-f*.14),['#486d57','#547b5c','#648660','#719365'][j],0,range(0,6))}}
 else if(species===1){stick(v(x,y,z),v(x+h*.018,y+h*.8,z+.07),h*.031,'#c5b99c');for(let j=0;j<7;j++){let a=j*2.39,r=h*range(.05,.18),px=x+Math.cos(a)*r,pz=z+Math.sin(a)*r,py=y+h*(.45+j*.064);stick(v(x,y+h*.3,z),v(px,py,pz),h*.015,'#a99c82');stamp('round',px,py,pz,h*.163,h*.245,h*.159,pick(palette),0,a)}}
 else{stick(v(x,y,z),v(x+.09,y+h*.68,z),h*.049,'#7d6951');for(let j=0;j<6;j++){let a=j*2.45,r=h*range(.11,.27),px=x+Math.cos(a)*r,pz=z+Math.sin(a)*r,py=y+h*range(.58,.88);stick(v(x,y+h*.38,z),v(px,py,pz),h*.027,'#897259');stamp('round',px,py,pz,h*range(.19,.27),h*range(.17,.27),h*range(.17,.25),pick(palette),0,a)}}}
const fieldMat=new T.MeshStandardMaterial({vertexColors:true,roughness:.99,flatShading:true});const riverMat=new T.MeshStandardMaterial({color:'#72aeac',roughness:.48,metalness:.05});
const explorerUniform={value:v(0,1,0)};
function softenObstruction(mat){mat.onBeforeCompile=sh=>{sh.uniforms.explorer=explorerUniform;sh.vertexShader='varying vec3 forestPosition;\n'+sh.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n forestPosition=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;');
sh.fragmentShader='varying vec3 forestPosition;uniform vec3 explorer;\n'+sh.fragmentShader.replace('#include <alphatest_fragment>','#include <alphatest_fragment>\n vec3 ray=explorer-cameraPosition;float f=dot(forestPosition-cameraPosition,ray)/dot(ray,ray);if(f>0.&&f<1.05){float d=distance(forestPosition,cameraPosition+f*ray);float stipple=fract(sin(dot(floor(gl_FragCoord.xy),vec2(24.31,67.17)))*4375.74);if(stipple>smoothstep(.28,1.05,d))discard;}');}}
const groundShape=22;
function terrain(c,r,g){const n=groundShape,p=[],co=[],ix=[];for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){let x=c*SIZE+i*SIZE/n,z=r*SIZE+j*SIZE/n,pig=groundColor(x,z,Math.floor(x/SIZE),Math.floor(z/SIZE));p.push(x-c*SIZE,height(x,z),z-r*SIZE);co.push(pig.r,pig.g,pig.b);if(i<n&&j<n){let k=j*(n+1)+i;ix.push(k,k+n+1,k+1,k+1,k+n+1,k+n+2)}}
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setAttribute('color',new T.Float32BufferAttribute(co,3));geo.setIndex(ix);geo.computeVertexNormals();const m=new T.Mesh(geo,fieldMat);m.receiveShadow=true;g.add(m)}
function makeWater(c,r,g){const chunkZ=r*SIZE,chunkX=c*SIZE,nearRow=Math.round((chunkZ+16+19)/96);if(Math.abs(riverMid(chunkX+16,nearRow)-(chunkZ+16))>23)return;const pts=[],ix=[];for(let i=0;i<=26;i++){let x=chunkX+i*SIZE/26,mid=riverMid(x,nearRow);for(const side of [-1,1])pts.push(x-chunkX,-.94,T.MathUtils.clamp(mid+side*3.6,chunkZ,chunkZ+SIZE)-chunkZ);if(i<26){let j=i*2;ix.push(j,j+1,j+2,j+2,j+1,j+3)}}const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pts,3));geo.setIndex(ix);geo.computeVertexNormals();g.add(new T.Mesh(geo,riverMat));
 for(let j=0;j<46;j++){let x=range(chunkX,chunkX+SIZE),z=riverMid(x,nearRow)+range(-1.7,1.7);if(z<chunkZ||z>=chunkZ+SIZE)continue;stamp('ball',x,-.925,z,range(.09,.74),.009,range(.018,.055),pick(['#c3dacf','#95c7bf','#b3d7cd']))}
 const bridgeX=pathX(c,riverMid(chunkX+16,nearRow)),bridgeZ=riverMid(bridgeX,nearRow);if(bridgeZ<chunkZ||bridgeZ>=chunkZ+SIZE)return;
 for(let i=0;i<29;i++){let zz=bridgeZ-4.62+i*.33,yy=bridgeY(bridgeX,zz,bridgeZ);cube(bridgeX,yy,zz,1.86,.15,.32,pick(['#ac8d65','#aa8c64','#b5996a']));if(i%7===0)for(const side of [-1,1]){cube(bridgeX+side*.91,yy+.39,zz,.11,.96,.11,'#8e7656');if(i<25)stick(v(bridgeX+side*.91,yy+.75,zz),v(bridgeX+side*.91,bridgeY(bridgeX,zz+2.31,bridgeZ)+.75,zz+2.31),.055,'#9a805c','rod')}}}
function bridgeY(x,z,mid){let a=T.MathUtils.clamp((z-mid+4.62)/9.24,0,1);return T.MathUtils.lerp(height(x,mid-4.62),height(x,mid+4.62),a)+Math.sin(a*Math.PI)*.31+.11}
function walkingHeight(x,z){const c=Math.floor(x/SIZE),rr=Math.round((z+19)/96),xx=pathX(c,riverMid(c*SIZE+16,rr)),mid=riverMid(xx,rr);return Math.abs(x-xx)<1.03&&Math.abs(z-mid)<4.74?Math.max(height(x,z),bridgeY(xx,z,mid)+.10):height(x,z)}


function batchWorld(g,c,r){for(const items of groups.values())for(const [m] of items){m.elements[12]-=c*SIZE;m.elements[14]-=r*SIZE}flush(g)}
const signMats=new Map();function placard(parent,label,x,y,z,w,h,rx=0){let mat=signMats.get(label);if(!mat){const c=document.createElement('canvas');c.width=512;c.height=160;const p=c.getContext('2d');p.fillStyle='#eae1c4';p.fillRect(0,0,512,160);p.strokeStyle='#598172';p.lineWidth=7;p.strokeRect(9,9,494,142);p.fillStyle='#35584b';p.textAlign='center';p.textBaseline='middle';p.font='bold 65px "Songti SC",serif';p.fillText(label,256,85,462);mat=new T.MeshStandardMaterial({map:new T.CanvasTexture(c),roughness:1});signMats.set(label,mat)}let s=new T.Mesh(new T.PlaneGeometry(w,h),mat);s.position.set(x,y,z);s.rotation.y=rx;parent.add(s)}
function roof(x,y,z,w,d,col){for(const side of [-1,1])cube(x,y+.33,z+side*d*.252,w,.19,d*.61,col,side*.48);for(let j=0;j<8;j++)cube(x+(j/7-.5)*(w-.14),y+.33,z+d*.253,.036,.21,d*.605,'#708984',.48);cube(x,y+.80,z,w+.08,.13,.16,'#69766d')}
function building(color,roofCol,postal){cube(.25,1.18,-.38,2.93,2.37,2.61,color);cube(.25,.27,-.38,3.02,.55,2.72,'#a09579');for(const x of [-1.14,1.64])cube(x,1.38,.975,.13,2.04,.13,'#856c4f');roof(.25,2.45,-.38,3.57,3.15,roofCol);
 for(const x of [-.76,.08]){cube(x,1.47,.945,.64,.75,.08,'#786953');cube(x,1.48,1,.48,.59,.05,'#b5c7b5');cube(x,1.47,1.04,.044,.6,.04,'#f0dfb4');cube(x,1.47,1.05,.5,.046,.04,'#f0dfb4');cube(x,1.02,1.05,.73,.12,.2,'#987c57')}
 cube(1.07,1.09,.969,.67,1.68,.10,'#6f8d82');cube(1.25,1.06,1.047,.05,.07,.04,'#dfc17d');cube(.25,2.27,1.52,3.04,.12,1.50,'#91a499',.15);for(const x of [-1.15,1.65])cube(x,1.12,2.14,.095,2.16,.10,'#9b8061');cube(.25,.12,1.53,3.23,.26,1.65,'#b29a76');cube(.3,.13,2.53,1.05,.18,.46,'#b8a281');
 cube(1.28,3.27,-.95,.46,1.34,.43,'#a18871');cube(1.28,3.91,-.95,.57,.15,.55,'#9a7e65');
 if(postal){for(let j=0;j<9;j++){const x=-1.07+j*.33;cube(x,2.077,2.258,.33,.22,.07,j%2?'#e4d8ad':'#7f998b')}
 for(let k=0;k<6;k++)cube(1.735,.68+k*.245,-.36,.026,.031,2.42,'#b2a17d');
 cube(-1.82,1.295,2.121,.28,.17,.021,'#eadcb3');for(const side of [-1,1])cube(-1.82+side*.064,1.315,2.14,.16,.019,.015,'#a98055',0,0,side*.45);
 for(let j=0;j<6;j++){cube(-1.03+j*.26,.72,1.08,.25,.19,.22,'#a3805a');for(let k=0;k<4;k++)stamp('ball',-1.03+j*.26+range(-.08,.08),.91+range(0,.12),1.1+range(-.07,.07),.074,.07,.068,pick(['#e1ae68','#cc8b72','#f1d68a']))}
 for(let j=0;j<3;j++){cube(-.72+j*.34,.6,1.66,.29,.32,.39,'#c6aa77');cube(-.72+j*.34,.604,1.66,.045,.34,.40,'#9b8861')}
 cube(-1.82,.64,1.74,.19,1.24,.18,'#957653');cube(-1.82,1.34,1.74,.66,.6,.73,'#c16746');stamp('rod',-1.82,1.63,1.74,.33,.72,.33,'#cc7250',Math.PI/2);cube(-1.82,1.52,2.119,.36,.064,.028,'#674e40')}}
function friend(x,z,coat,parent){const g=new T.Group();g.position.set(x,0,z);parent.add(g);for(const j of [-1,1]){cube(j*.11,.34,0,.15,.55,.15,'#526459');cube(j*.11,.091,.07,.18,.16,.32,'#705741')}
 stamp('trunk',0,.88,0,.27,.65,.21,coat);stamp('round',0,1.37,.01,.21,.24,.20,'#cba383');stamp('rod',0,1.57,0,.26,.105,.24,'#d2b479');stamp('trunk',0,1.68,-.019,.19,.19,.18,'#ba985e');for(const j of [-1,1])stamp('ball',j*.078,1.39,.18,.019,.026,.014,'#544b3b');stamp('ball',.035,1.33,.21,.064,.046,.042,'#b58d6b');
 for(const j of [-1,1])stick(v(j*.2,1.10,0),v(j*.265,.74,.08),.079,coat,'rod');flush(g);return g}
function foxModel(root){const g=new T.Group();root.add(g);stamp('round',0,.43,0,.19,.22,.39,'#c77842');stamp('ball',0,.68,.29,.22,.22,.22,'#d58c50');stamp('ball',0,.59,.44,.14,.12,.18,'#ede0bc');stamp('ball',0,.60,.59,.06,.05,.045,'#564a3a');for(const j of [-1,1]){stamp('cone',j*.12,.88,.27,.108,.26,.1,'#a86640');stamp('ball',j*.11,.71,.44,.025,.036,.024,'#463f32');for(const k of [-1,1])cube(j*.11,.2,k*.22,.082,.36,.092,'#865b40')}stamp('round',0,.52,-.48,.14,.18,.38,'#c5864e',-.48);stamp('ball',0,.66,-.74,.095,.10,.18,'#f0debd',-.48);flush(g);return g}
function landmark(data,chunk){const g=new T.Group();chunk.add(g);g.position.set(data.x-data.c*SIZE,data.ground,data.z-data.r*SIZE);let moving=[],person=null;
 function post(x,z,h=1.6){cube(x,h*.5,z,.095,h,.10,'#947d5d')}
 if(data.type===0){g.rotation.y=-.25;building('#e6d4b4','#60888c',true);cube(1.94,1.12,.71,.12,2.17,.13,'#967b55');cube(1.94,2.16,.71,.62,.10,.21,'#a48d68');for(let j=0;j<4;j++)cube(-.95+j*.35,.65,2.14,.29,.21,.044,'#ddc9a8');
 flush(g);placard(g,'山 邮 局',.23,2.01,2.31,1.71,.45);let flag=box(-1.40,1.55,1.78,.09,.57,.065,'#ad683e',g);box(.11,.21,0,.25,.16,.064,'#e4b360',flag);moving.push(flag);person=friend(-1.08,2.78,'#7b9477',g)}
 if(data.type===1){stamp('trunk',0,1.76,0,1.21,3.52,1.17,'#d6c29d');stamp('cone',0,3.95,0,1.35,1.30,1.33,'#859285');cube(0,.65,1,.49,1.17,.12,'#856e51');cube(0,2.18,1.04,.41,.52,.12,'#6b8382');flush(g);let rotor=new T.Group();rotor.position.set(0,3.21,1.17);g.add(rotor);for(let k=0;k<4;k++){let arm=new T.Group();arm.rotation.z=k*Math.PI/2;rotor.add(arm);box(0,.96,0,.082,1.98,.09,'#937452',arm);box(.22,1.19,.02,.39,1.26,.033,'#ecdfb9',arm);for(let y=.65;y<1.86;y+=.24)box(.22,y,.046,.42,.036,.02,'#b7a982',arm)}moving.push(rotor);person=friend(-1.45,1.08,'#9ca06d',g)}
 if(data.type===2){for(let i=0;i<13;i++){let a=TAU*i/13;stamp('ball',Math.cos(a)*1.37,.22,Math.sin(a)*1.37,.41,.29,.44,'#929489')}for(let k=0;k<3;k++){let a=k*TAU/3;stick(v(Math.cos(a)*.57,.14,Math.sin(a)*.57),v(0,1.23,0),.066,'#9c8057','rod')}flush(g);let scope=new T.Group();scope.position.y=1.38;g.add(scope);let tube=mesh(new T.CylinderGeometry(.18,.10,1.62,12),'#b19b67',0,0,0,scope);tube.rotation.x=1.04;let lens=mesh(new T.CylinderGeometry(.19,.19,.05,12),'#536e76',0,.42,.70,scope);lens.rotation.x=1.04;moving.push(scope);person=friend(1.43,.36,'#8b8398',g)}
 if(data.type===3){for(const s of [-1,1])cube(s*.56,.66,-.28,1.68,.08,2.76,s>0?'#c98657':'#c6a068',0,0,-s*.84);for(const z of [-1.72,1.14])stick(v(0,0,z),v(0,1.61,z),.052,'#876d48','rod');for(let i=0;i<7;i++)stamp('ball',Math.cos(i)*.49,.13,1.64+Math.sin(i)*.49,.20,.12,.19,'#958c75');stamp('round',0,.17,1.66,.22,.20,.23,'#c8955b');flush(g);for(let i=0;i<4;i++){let sh=new T.Group();g.add(sh);stamp('round',0,.55,0,.32,.32,.48,'#e9e1c7');stamp('ball',0,.66,.40,.17,.16,.18,'#746f5b');for(const f of [-1,1])for(const b of [-1,1])cube(f*.15,.2,b*.24,.075,.36,.07,'#776c55');flush(sh);moving.push(sh)}person=friend(-1.43,.83,'#939b6b',g)}
 if(data.type===4){for(const x of [-1.24,1.24])post(x,0,2.9);cube(0,2.9,0,2.75,.179,.19,'#907955');for(let i=0;i<6;i++){let x=-.91+i*.36,l=.33+i*.11;stick(v(x,2.87,0),v(x,2.87-l,0),.015,'#a6a284','rod')}flush(g);for(let i=0;i<6;i++){let q=mesh(new T.CylinderGeometry(.091,.115,.5,9),'#ba9c63',-.91+i*.36,2.31-i*.11,0,g);moving.push(q)}}
 if(data.type===5){for(let i=0;i<55;i++){let x=range(.8,2.5),z=range(-1.7,.9),h=range(.17,.48);stick(v(x,0,z),v(x,h,z),.017,'#81905d','rod');stamp('ball',x,h,z,.091,.055,.08,pick(['#d6aa4f','#cd8a69','#e7cb83']))}flush(g);moving.push(foxModel(g))}
 if(data.type===6){for(let i=0;i<25;i++){let x=range(-1.7,1.9),z=range(-1.55,.83);stamp('cone',x,.32,z,.06,.68,.07,'#8a975f',range(-.3,.3),0,.11)}flush(g);for(let i=0;i<6;i++){let b=new T.Group();g.add(b);stamp('round',0,0,0,.12,.095,.2,'#c6c6a8');stamp('ball',0,.09,.12,.085,.083,.09,'#6b7f76');stamp('cone',0,.086,.237,.029,.12,.037,'#c2a059',Math.PI/2);flush(b);moving.push(b)}}
 if(data.type===7){for(let i=0;i<3;i++){let x=-1.2+i*1.13;for(let k=0;k<3;k++)cube(x,.37+k*.27,0,.67,.245,.64,pick(['#caa76b','#d0b480','#a6b392']));cube(x,1.10,0,.76,.11,.76,'#839680');cube(x,.27,.34,.26,.055,.054,'#6d604a')}flush(g);for(let i=0;i<7;i++){let bee=mesh(unit.ball,'#d7b65c',0,1,0,g);bee.scale.set(.037,.029,.050);moving.push(bee)}person=friend(-1,1.25,'#b59268',g)}
 if(groups.size)flush(g);return{...data,g,moving,person,action:-100,spin:0}}


function createChunk(c,r){seed=Math.floor(hash(c,r,932)*4294967295);const g=new T.Group(),siteInfo=site(c,r),palette=theme(c,r),cx=c*SIZE,cz=r*SIZE;g.position.set(cx-origin.x,0,cz-origin.z);scene.add(g);terrain(c,r,g);makeWater(c,r,g);
 const forest=noise(c*.45,r*.45,21),count=Math.round(11+forest*21);for(let i=0;i<count;i++){const x=range(cx+.75,cx+SIZE-.75),z=range(cz+.75,cz+SIZE-.75),rd=riverDist(x,z);if(trail(x,z)<2.4||rd<3.5||Math.hypot(x-siteInfo.x,z-siteInfo.z)<4.6||c===0&&r===0&&x>spawn.x-7&&x<spawn.x+7&&z>spawn.z&&z<spawn.z+18)continue;
 let type=rd<7?1:rand()<forest*.64?0:rand()<.45?1:2;tree(x,z,range(2.32,5.6),type,[palette[2],palette[0],palette[1],'#9eac63']);stamp('round',x,height(x,z)+.029,z,.78,.022,.82,'#819451')}
 for(let i=0;i<310;i++){let x=range(cx,cx+SIZE),z=range(cz,cz+SIZE),y=height(x,z),d=trail(x,z);if(riverDist(x,z)<2.65)continue;
 if(d<1.08){stamp('ball',x,y+.035,z,range(.045,.2),range(.023,.063),range(.05,.14),pick(['#b5aa85','#c4b48f','#acaa89']));continue}
 if(i%8===0){let s=range(.18,.71);stamp('ball',x,y+.08,z,s,s*range(.51,1.12),s*.84,pick(['#8f9483','#a7a58d','#aaad92']),range(-.4,.4),range(0,TAU));stamp('ball',x+.3*s,y+.56*s,z,s*.69,s*.18,s*.49,'#a0a675');continue}
 const wild=i%3===0;for(let j=0;j<(wild?4:2);j++){let xx=x+range(-.22,.22),zz=z+range(-.22,.22),h=range(.14,.47),y=height(xx,zz);stamp('cone',xx,y+h*.42,zz,.034,h,.055,pick(['#879855','#9ba45b','#82965a']),.12,range(0,TAU),range(-.27,.27));if(wild)stamp('ball',xx+.04,y+h*.86,zz,.093,.061,.079,pick(['#ebce7b','#ddd9af','#bdad9f','#e1ba63']))}}
 if((c+r)%3===0){let zz=cz+3.8;for(let i=0;i<8;i++){let x=cx+2+i*1.24;if(trail(x,zz)<1.9||riverDist(x,zz)<4)continue;let y=height(x,zz);cube(x,y+.47,zz,.095,.94,.10,'#a28e65');if(i<7)for(let h of [.32,.69])stick(v(x,y+h,zz),v(x+1.24,height(x+1.24,zz)+h,zz),.047,'#ac9972','rod')}}
 // Mark the path to the local encounter with a little painted fingerpost.
 const sx=pathX(c,siteInfo.z),sz=siteInfo.z+1.9,sy=height(sx,sz);cube(sx+1.49,sy+.80,sz,.13,1.59,.13,'#8e7859');cube(sx+1.55,sy+1.42,sz,.78,.23,.09,'#d9c795');cube(sx+1.81,sy+1.42,sz+.061,.13,.11,.03,'#8e6849');
 batchWorld(g,c,r);for(const m of g.children){if(m.isInstancedMesh)softenObstruction(m.material)}const poi=landmark(siteInfo,g);g.traverse(o=>{if(o.isMesh&&o.material!==fieldMat&&o.material!==riverMat){o.castShadow=true;o.receiveShadow=true}});return{g,c,r,poi}}
const sharedGeos=new Set(Object.values(unit));
function removeChunk(ch){scene.remove(ch.g);ch.g.traverse(o=>{if(!o.isMesh)return;if(!sharedGeos.has(o.geometry))o.geometry.dispose();if(o.material===fieldMat||o.material===riverMat||[...signMats.values()].includes(o.material))return;o.material.dispose();if(o.isInstancedMesh)o.dispose()})}
let lastC=Infinity,lastR=Infinity,active=null;
function stream(){const [c,r]=coords(player.x,player.z);if(c===lastC&&r===lastR)return;
 lastC=c;lastR=r;origin.x=c*SIZE;origin.z=r*SIZE;
 for(const [key,ch] of chunks){if(Math.abs(ch.c-c)>radius||Math.abs(ch.r-r)>radius){removeChunk(ch);chunks.delete(key)}else ch.g.position.set(ch.c*SIZE-origin.x,0,ch.r*SIZE-origin.z)}
 for(let i=-radius;i<=radius;i++)for(let j=-radius;j<=radius;j++){const x=c+i,z=r+j,k=x+','+z;if(!chunks.has(k))chunks.set(k,createChunk(x,z))}
 sun.target.position.set(16,0,16);sun.position.set(-8,39,37);render.shadowMap.needsUpdate=true;active=chunks.get(c+','+r).poi;$('#area').textContent=active.name;document.documentElement.dataset.chunk=active.id;document.documentElement.dataset.loaded=chunks.size}
const hiker=new T.Group(),body=new T.Group();scene.add(hiker);hiker.add(body);const feet=[];
for(const j of [-1,1]){let hip=new T.Group();hip.position.set(j*.103,.72,0);hiker.add(hip);box(0,-.19,0,.148,.40,.16,'#526b68',hip);box(0,-.43,0,.131,.21,.142,'#58695b',hip);box(0,-.57,-.036,.155,.13,.24,'#725640',hip);feet.push(hip)}
stamp('trunk',0,.96,0,.254,.50,.189,'#c57a46');stamp('cone',0,.97,0,.343,.45,.31,'#c9854e',0,Math.PI/5);stamp('round',0,1.4,-.016,.191,.20,.172,'#d2a980');stamp('rod',0,1.57,-.01,.27,.067,.253,'#aa7951',-.08);stamp('trunk',0,1.66,.015,.19,.17,.17,'#bc8a59');cube(0,1.57,.008,.36,.043,.30,'#876e50');stamp('round',0,1.35,.11,.174,.11,.10,'#76563e');cube(0,1.21,-.074,.31,.10,.26,'#658d82');cube(-.123,1.11,-.155,.093,.18,.054,'#729488');
for(const j of [-1,1]){stick(v(j*.205,1.14,0),v(j*.28,.82,-.083),.072,'#bb764a','rod');stamp('ball',j*.28,.798,-.085,.069,.069,.062,'#d0a77f')}
cube(0,1.019,.218,.344,.383,.15,'#668078');cube(0,1.16,.28,.36,.126,.105,'#7e9480');cube(0,.979,.321,.063,.138,.032,'#a29666');stamp('rod',0,1.266,.233,.083,.39,.081,'#aca77d',0,0,Math.PI/2);flush(body);const contact=mesh(unit.round,'#738360');contact.scale.set(.32,.013,.21);
const sky=new T.Mesh(new T.SphereGeometry(250,60,24),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{clock:grassUniform},vertexShader:`varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:`varying vec3 d;uniform float clock;float h(vec2 p){return fract(sin(dot(p,vec2(31.15,117.3)))*14673.74);}float n(vec2 p){vec2 f=fract(p),i=floor(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}void main(){vec3 p=normalize(d);float y=max(0.,p.y);vec2 uv=p.xz/max(.07,y+.09)*1.7+clock*.002;float cloud=n(uv)*.55+n(uv*2.1)*.28+n(uv*4.3)*.17;vec3 c=mix(vec3(.82,.86,.76),vec3(.39,.63,.73),smoothstep(0.,.68,y));gl_FragColor=vec4(mix(c,vec3(.97,.93,.80),smoothstep(.47,.69,cloud)*.88),1.);}` }));scene.add(sky);
const backdrop=new T.Group();scene.add(backdrop);for(let layer=0;layer<3;layer++){let p=[],c=[],index=[],geo=new T.BufferGeometry(),n=184;for(let i=0;i<=n;i++){let a=i/n*TAU,x=Math.cos(a),z=Math.sin(a),rr=89+layer*28,peaks=noise(x*8.5+17,z*8.5+11,32+layer);
 let top=4+layer*3.7+peaks*13+2.8*Math.sin(a*9+layer);for(let row=0;row<5;row++){let f=row/4,r=rr+f*13;const y=-7+f*(top+7);p.push(x*r,y,z*r);let cc=new T.Color(['#879e84','#96ab9c','#a6b8b0'][layer]);if(layer>0&&f>.7&&top>24)cc.lerp(new T.Color('#e0e2cb'),.59);cc.multiplyScalar(.88+noise(x*18+row,z*18,15)*.19);c.push(cc.r,cc.g,cc.b)}
 if(i<n)for(let row=0;row<4;row++){let ix=i*5+row;index.push(ix,ix+1,ix+5,ix+1,ix+6,ix+5)}}
 geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setAttribute('color',new T.Float32BufferAttribute(c,3));geo.setIndex(index);geo.computeVertexNormals();backdrop.add(new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})))}
const balloon=new T.Group();backdrop.add(balloon);for(let j=0;j<12;j++){let a=j/12*TAU;stamp('round',Math.cos(a)*1.18,0,Math.sin(a)*1.18,1.02,2.4,1.02,j%2?'#ca9673':'#e3c396',0,a)}for(let j of [-1,1])for(let k of [-1,1])stick(v(j*.34,-3.55,k*.32),v(j*.72,-1.43,k*.7),.035,'#927f68','rod');cube(0,-3.63,0,.82,.58,.76,'#a08863');flush(balloon);balloon.position.set(-33,16,-62);


let journal=[];const journalKey='endless-game:journal:'+salt;try{const saved=JSON.parse(localStorage.getItem(journalKey)||'[]');if(Array.isArray(saved))journal=saved.filter(e=>e&&typeof e.id==='string'&&typeof e.name==='string')}catch{}
let nearest=null,t=0,previewUntil=0,lastNow=performance.now(),yaw=.03,elevation=.205,walkPhase=0,target=null,manual=false,dir=0,ax=0,az=0,drag=null,stickId=null,stickStart=null,holdSpeed=false,camDistance=7.3,camGround=null;
const pressed=new Set(),ray=new T.Raycaster(),coarse=matchMedia('(pointer:coarse)').matches;
if(coarse){document.body.classList.add('touch');$('.hud').textContent='左侧摇杆行走 · 拖动画面环顾 · 点地面前往'}
function journalUI(){const ol=$('ol');ol.replaceChildren();for(const e of journal.slice().reverse()){const li=document.createElement('li');li.textContent=e.name;const small=document.createElement('small');small.textContent=e.id.replace(',',' / ');li.append(small);ol.append(li)}$('#book').textContent='旅行手记　'+journal.length;$('#journalIntro').textContent=journal.length?'沿途相遇的地方都留在这里。':'到山邮驿盖下第一枚邮戳，再沿小径拜访下一位邻居。'}
function routes(){const sel=$('#route');sel.replaceChildren();const landmarks=[...chunks.values()].map(c=>c.poi).filter(p=>p.id!==active.id).sort((a,b)=>Math.hypot(a.x-player.x,a.z-player.z)-Math.hypot(b.x-player.x,b.z-player.z)).slice(0,8);for(const p of landmarks){const o=document.createElement('option');o.value=p.id;o.textContent=p.name;sel.append(o)}}$('#go').onclick=()=>{let p=chunks.get($('#route').value)?.poi;if(p)target=V(p.x,p.z+2.9);$('aside').hidden=true};
journalUI();$('#book').onclick=()=>{routes();$('aside').hidden=!$('aside').hidden};$('#close').onclick=()=>$('aside').hidden=true;
let ctx=null;function chime(notes=[392,494,587],length=.14){try{ctx??=new(window.AudioContext||window.webkitAudioContext)();if(ctx.state==='suspended')ctx.resume().catch(()=>{});notes.forEach((f,i)=>{const o=ctx.createOscillator(),g=ctx.createGain(),s=ctx.currentTime+.025+i*length;o.type='sine';o.frequency.value=f;g.gain.setValueAtTime(.0001,s);g.gain.exponentialRampToValueAtTime(.045,s+.028);g.gain.exponentialRampToValueAtTime(.0001,s+.65);o.connect(g);g.connect(ctx.destination);o.start(s);o.stop(s+.68);o.onended=()=>{o.disconnect();g.disconnect()}})}catch{}}
let welcomed=false;function welcome(){if(!welcomed){welcomed=true;chime([349,440,523],.095)}}
function interact(){if(!nearest)return;const p=nearest;p.action=t;const first=!journal.some(e=>e.id===p.id);if(first){journal.push({id:p.id,name:p.name});try{localStorage.setItem(journalKey,JSON.stringify(journal))}catch{}journalUI()}
 $('.message').textContent=responses[p.type]+(first?'　已收入手记。':'');previewUntil=t+4.1;chime([[392,494,587],[330,392,523],[440,554,659],[523,659,587],[523,698,784,1047],[349,440,523],[587,784,880],[392,466,587]][p.type]);document.documentElement.dataset.met=p.id}
$('#meet').onclick=interact;addEventListener('keydown',e=>{if(['ArrowUp','ArrowDown','ArrowRight','ArrowLeft','Space'].includes(e.code))e.preventDefault();if(!welcomed)welcome();pressed.add(e.code);if(!e.repeat){if(e.code==='KeyE')interact();if(e.code==='KeyJ')$('#book').click();if(e.code==='Escape'){$('aside').hidden=true;target=null}}});addEventListener('keyup',e=>pressed.delete(e.code));addEventListener('blur',()=>{pressed.clear();ax=az=0;stickId=null;drag=null;$('.joystick i').style.transform=''});
const joystick=$('.joystick');joystick.onpointerdown=e=>{if(stickId!==null)return;welcome();stickId=e.pointerId;stickStart=[e.clientX,e.clientY];joystick.setPointerCapture(e.pointerId);target=null};
joystick.onpointermove=e=>{if(e.pointerId!==stickId)return;const dx=e.clientX-stickStart[0],dz=e.clientY-stickStart[1],len=Math.max(24,Math.hypot(dx,dz));ax=dx/len;az=-dz/len;holdSpeed=Math.hypot(dx,dz)>43;$('.joystick i').style.transform='translate('+ax*22+'px,'+(-az*22)+'px)'};
joystick.onpointerup=joystick.onpointercancel=e=>{if(e.pointerId===stickId){stickId=null;ax=az=0;holdSpeed=false;$('.joystick i').style.transform=''}};
function tapGround(x,y){ray.setFromCamera(new T.Vector2(x/innerWidth*2-1,1-y/innerHeight*2),camera);const rayDir=ray.ray.direction,eye=ray.ray.origin;
 for(let d=.2;d<58;d+=.25){const px=eye.x+origin.x+rayDir.x*d,pz=eye.z+origin.z+rayDir.z*d;if(eye.y+rayDir.y*d<=walkingHeight(px,pz)){target=V(px,pz);return}}}
cv.onpointerdown=e=>{welcome();if(drag)return;drag={id:e.pointerId,x:e.clientX,y:e.clientY,dx:0,dy:0};cv.setPointerCapture(e.pointerId)};cv.onpointermove=e=>{if(!drag||e.pointerId!==drag.id)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.dx+=Math.abs(dx);drag.dy+=Math.abs(dy);yaw-=dx*.0063;elevation=T.MathUtils.clamp(elevation+dy*.003,.04,.94);drag.x=e.clientX;drag.y=e.clientY};cv.onpointerup=e=>{if(drag?.id===e.pointerId){if(drag.dx+drag.dy<6)tapGround(e.clientX,e.clientY);drag=null}};cv.onpointercancel=()=>drag=null;
cv.onwheel=e=>{e.preventDefault();camDistance=T.MathUtils.clamp(camDistance*Math.exp(e.deltaY*.0007),3.3,10.4)};
function move(dt){let x=(pressed.has('KeyD')||pressed.has('ArrowRight')?1:0)-(pressed.has('KeyA')||pressed.has('ArrowLeft')?1:0)+ax,f=(pressed.has('KeyW')||pressed.has('ArrowUp')?1:0)-(pressed.has('KeyS')||pressed.has('ArrowDown')?1:0)+az;
 let dx=x*Math.cos(yaw)-f*Math.sin(yaw),dz=-x*Math.sin(yaw)-f*Math.cos(yaw);if(Math.abs(x)+Math.abs(f)>.01)target=null;else if(target){dx=target.x-player.x;dz=target.z-player.z;if(Math.hypot(dx,dz)<.18){dx=dz=0;target=null}}
 let len=Math.hypot(dx,dz);manual=len>.02;if(!manual)return;let speed=pressed.has('ShiftLeft')||pressed.has('ShiftRight')||holdSpeed?9.2:4.65;const dist=Math.min(speed*dt,target?len:Infinity);dx/=Math.max(1,len);dz/=Math.max(1,len);
 let nx=player.x+dx*dist,nz=player.z+dz*dist;const ch=chunks.get(coords(nx,nz).join(',')),p=ch?.poi;if(p&&(p.type===0||p.type===1)){const rx=nx-p.x,rz=nz-p.z;if(p.type===0&&Math.abs(rx-.25)<1.76&&Math.abs(rz+.38)<1.52){if(target){nx+=Math.sign(rx-.25||1)*dist;nz=player.z}else if(Math.abs(player.x-p.x-.25)>=1.76)nx=player.x;else nz=player.z}
if(p.type===1&&Math.hypot(rx,rz)<1.25){let angle=Math.atan2(rz,rx);nx=p.x+Math.cos(angle)*1.26;nz=p.z+Math.sin(angle)*1.26}}
player.x=nx;player.z=nz;dir=Math.atan2(-dx,-dz);walkPhase+=dist*3.5}
function animateSite(p,dt){if(Math.hypot(p.x-player.x,p.z-player.z)>49)return;
 const age=t-p.action,pulse=Math.max(0,1-age/6),items=p.moving;if(p.person){p.person.rotation.y=.29*Math.sin(t*.34+p.x);p.person.rotation.z=pulse*.06*Math.sin(age*3.2)}
 if(p.type===0){items[0].rotation.z=-1.22*(1-pulse);items[0].position.y=1.55+pulse*.12}
 if(p.type===1){p.spin+=dt*(.29+pulse*2.5);items[0].rotation.z=p.spin}
 if(p.type===2)items[0].rotation.y=.6+pulse*1.8;
 if(p.type===3)items.forEach((a,i)=>{const ang=i*1.57+.3*Math.sin(t*.22+i),r=2.6-pulse*1.3;a.position.set(Math.cos(ang)*r,Math.max(-.16,height(p.x+Math.cos(ang)*r,p.z+Math.sin(ang)*r)-p.ground),Math.sin(ang)*r+.2);a.rotation.y=-ang+Math.PI/2});
 if(p.type===4)items.forEach((m,i)=>m.rotation.z=(.055+pulse*.53)*Math.sin(t*2.9-i*.68));
 if(p.type===5){let f=age<0||age>8?0:Math.sin(Math.PI*Math.min(1,age/8));items[0].position.set(f*1.56,.035*Math.abs(Math.sin(age*8))*f,.94-f*1.79);items[0].rotation.y=f*2.34}
 if(p.type===6)items.forEach((b,i)=>{const ang=timePhase(i),rad=1.45-pulse*.67;b.position.set(Math.cos(ang)*rad,.2+(1-pulse)*(.88+.22*Math.sin(t+i)),Math.sin(ang)*rad);b.rotation.y=-ang});if(p.type===7)items.forEach((b,i)=>{let a=t*(1.2+pulse)+i;b.position.set(-1+i*.35+Math.cos(a)*.49,1.24+.26*Math.sin(2*a)+pulse*.32,Math.sin(a)*.49)})
}
function timePhase(i){return t*.35+i*2.07}
const map=$('#map'),mc=map.getContext('2d');let nextMap=0;function mapDraw(){const w=200,s=2.45;mc.clearRect(0,0,w,w);mc.fillStyle='#dde2bb';mc.fillRect(0,0,w,w);const left=player.x-w/2/s,top=player.z-w/2/s;
 function line(points,col,lw){mc.strokeStyle=col;mc.lineWidth=lw;mc.beginPath();points.forEach(([x,z],i)=>{let xx=(x-left)*s,zz=(z-top)*s;i?mc.lineTo(xx,zz):mc.moveTo(xx,zz)});mc.stroke()}
 for(let i=0;i<16;i++){let yy=top+i*5.4;let ps=[];for(let j=0;j<25;j++){let xx=left+j*3.7;ps.push([xx,yy+noise(xx*.06,yy*.07,75)*3.1])}line(ps,'#c1cba4',1)}
 const [c,r]=coords(player.x,player.z);for(let k=-2;k<=2;k++){let a=[],b=[];for(let i=0;i<35;i++){let z=top+i*2.7,x=left+i*2.7;a.push([pathX(c+k,z),z]);b.push([x,pathZ(r+k,x)])}line(a,'#f7edcd',3.1);line(b,'#f7edcd',2.4)}
 let rr=Math.round((player.z+19)/96);for(let j=-1;j<=1;j++){let a=[];for(let i=0;i<37;i++){let x=left+i*2.5;a.push([x,riverMid(x,rr+j)])}line(a,'#92b5ab',5.6)}
 for(const ch of chunks.values()){const p=ch.poi,x=(p.x-left)*s,y=(p.z-top)*s;if(x<8||x>192||y<8||y>192)continue;mc.fillStyle=journal.some(e=>e.id===p.id)?'#a9744f':'#617758';mc.fillRect(x-3,y-3,6,6)}
 mc.save();mc.translate(100,100);mc.rotate(-dir);mc.beginPath();mc.moveTo(0,-9);mc.lineTo(5,5);mc.lineTo(0,2.5);mc.lineTo(-5,5);mc.closePath();mc.fillStyle='#b96c43';mc.fill();mc.restore();mc.fillStyle='#526a54';mc.font='bold 16px Georgia';mc.textAlign='center';mc.fillText('N',100,19)}
map.title='点选地图上的驿站或小径，自动朝该处步行';map.style.cursor='crosshair';map.onclick=e=>{welcome();const b=map.getBoundingClientRect(),x=player.x+((e.clientX-b.left)/b.width-.5)*200/2.45,z=player.z+((e.clientY-b.top)/b.height-.5)*200/2.45;let best=4.5,poi=null;for(const ch of chunks.values()){const d=Math.hypot(ch.poi.x-x,ch.poi.z-z);if(d<best){best=d;poi=ch.poi}}target=poi?V(poi.x,poi.z+2.9):V(x,z)};
let lastText='';function frame(now){const dt=Math.min(.077,(now-lastNow)/1000);lastNow=now;t+=dt;move(dt);stream();const ground=walkingHeight(player.x,player.z);
 hiker.position.copy(localPos(player.x,ground+.02,player.z));hiker.rotation.y+=Math.atan2(Math.sin(dir-hiker.rotation.y),Math.cos(dir-hiker.rotation.y))*(1-Math.exp(-11*dt));feet.forEach((f,i)=>f.rotation.x=manual?.54*Math.sin(walkPhase+i*Math.PI):0);body.position.y=manual?Math.abs(Math.sin(walkPhase))*.043:Math.sin(t*1.4)*.011;
 explorerUniform.value.copy(hiker.position);explorerUniform.value.y+=.95;contact.position.copy(hiker.position);contact.position.y+=.019;grassUniform.value=t;
 const dist=innerWidth<600?camDistance*1.12:camDistance,dx=Math.sin(yaw),dz=Math.cos(yaw),camX=player.x+dist*dx*Math.cos(elevation),camZ=player.z+dist*dz*Math.cos(elevation);if(camGround===null)camGround=ground;camGround+=(ground-camGround)*(1-Math.exp(-dt*8));
 camera.position.copy(localPos(camX,Math.max(camGround+1.49+Math.sin(elevation)*dist,walkingHeight(camX,camZ)+.84),camZ));camera.lookAt(hiker.position.x-dx*2.25,camGround+1.81,hiker.position.z-dz*2.25);sky.position.copy(camera.position);backdrop.position.set(hiker.position.x,0,hiker.position.z);balloon.position.y=17.2+Math.sin(t*.14)*.47;balloon.position.x=-32+Math.sin(t*.035)*5;
 nearest=null;let best=5.65;for(const ch of chunks.values()){animateSite(ch.poi,dt);let d=Math.hypot(ch.poi.x-player.x,ch.poi.z-player.z);if(d<best){best=d;nearest=ch.poi}}
 $('#meet').hidden=!nearest;if(nearest&&lastText!==verbs[nearest.type]){lastText=verbs[nearest.type];$('#meet span').textContent=lastText}if(t>previewUntil&&$('.message').textContent)$('.message').textContent='';
 if(t>nextMap){mapDraw();nextMap=t+.13}render.render(scene,camera);Object.assign(document.documentElement.dataset,{ready:'true',x:player.x.toFixed(3),z:player.z.toFixed(3),yaw:yaw.toFixed(3),near:nearest?.id||'',kind:nearest?String(nearest.type):'',seed:salt});requestAnimationFrame(frame)}
function resize(){resizePerspective(render,camera)}resize();onresize=resize;requestAnimationFrame(frame);

