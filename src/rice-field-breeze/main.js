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

const renderer=new T.WebGLRenderer({canvas:$('canvas'),antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,1.4));const camera=new T.PerspectiveCamera(53,1,.055,450);
const ground=(x,z)=>.19*Math.sin(x*.085+z*.052)+.19*Math.cos(z*.105-x*.041)+.58*Math.sin(z*.044+x*.028);
const lights=[
 ['#81959b','#d3d6c1','#bdcbb7','#d6d28f',-.78,.44],
 ['#829ead','#d7ddc8','#c4cfb5','#e0cf92',.61,.82],
 ['#8a91a2','#efc792','#d9bd90','#ffc47c',-.64,.18]
];
const col=x=>new T.Color(x);const uniforms={uTime:{value:0},uStrength:{value:.28},uTop:{value:col(lights[0][0])},uHorizon:{value:col(lights[0][1])},uFog:{value:col(lights[0][2])},uSun:{value:col(lights[0][3])},uDir:{value:v(-.78,.44,-.6).normalize()}};
scene.fog=new T.FogExp2(lights[0][2],.0082);
const daylight=lit('#e6e8d4','#5e713f',1.72,'#ffe1ab',1.24,v(-15,10,-11));
const sky=new T.Mesh(new T.SphereGeometry(380,48,20),new T.ShaderMaterial({side:T.BackSide,uniforms,depthWrite:false,vertexShader:`varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:`varying vec3 d;uniform vec3 uTop,uHorizon,uDir,uSun;float hash(vec2 p){return fract(sin(dot(p,vec2(37.1,41.3)))*4373.1);}float n(vec2 p){vec2 f=fract(p),i=floor(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}void main(){vec3 q=normalize(d);float h=max(q.y,0.);vec2 uv=q.xz/max(.05,h+.08);float cl=n(uv*.56)*.57+n(uv*1.25)*.27+n(uv*3.8)*.16;
vec3 c=mix(uHorizon,uTop,smoothstep(0.,.53,h));c=mix(c,vec3(.93,.91,.82),smoothstep(.39,.8,cl)*.35);c+=uSun*.13*pow(max(dot(q,uDir),0.),10.);gl_FragColor=vec4(c,1.);
#include <colorspace_fragment>
}` }));scene.add(sky);
for(let j=0;j<5;j++){let geom=new T.PlaneGeometry(410,1,135,1),pos=geom.attributes.position;for(let i=0;i<pos.count;i++){let x=pos.getX(i),top=pos.getY(i)>0;const h=4.2+j*2.1+4.1*Math.sin(x*.031+j*1.6)+2.5*Math.sin(x*.092+j)+1.4*Math.cos(x*.173+.4*j);pos.setXYZ(i,x,top?h:-5,-80-j*16)}geom.computeVertexNormals();let m=mesh(geom,['#596e58','#708275','#81918a','#89978f','#9aa59b'][j]);m.material.side=T.DoubleSide}
for(let i=0;i<545;i++){let x=range(-115,115),z=range(-79,-57)+3.8*Math.sin(x*.064);let h=range(1.7,4.4)*(1+.23*Math.sin(x*.12));stamp('round',x,ground(x,z)+h*.49,z,range(.9,2.5),h*.61,range(.8,2.1),pick(['#455d44','#566b4b','#67764e','#526948']),0,range(0,6));}
flush();
let terrain=new T.PlaneGeometry(200,120,80,54);terrain.rotateX(-Math.PI/2);terrain.translate(0,0,-38);let tp=terrain.attributes.position;const terrainColors=[];for(let i=0;i<tp.count;i++){let x=tp.getX(i),z=tp.getZ(i);tp.setY(i,ground(x,z));let c=col('#68773d').multiplyScalar(.8+.19*Math.sin(x*.42-z*.21)+range(0,.14));terrainColors.push(c.r,c.g,c.b)}terrain.setAttribute('color',new T.Float32BufferAttribute(terrainColors,3));terrain.computeVertexNormals();scene.add(new T.Mesh(terrain,new T.MeshStandardMaterial({vertexColors:true})));
function plant(detail,variant){
 const positions=[],colors=[],indices=[];function point(x,y,z,c){positions.push(x,y,z);colors.push(c.r,c.g,c.b);return positions.length/3-1}
 const leaves=detail===2?9:detail===1?6:4,segments=detail===2?5:3;
 for(let i=0;i<leaves;i++){let a=i*2.39+range(-.4,.4),dx=Math.cos(a),dz=Math.sin(a),h=range(.62,1.22),arc=range(.32,.78),width=range(.014,.031)*(detail===0?1.8:1),off=range(.016,.10);let base=positions.length/3;
 let color=col(pick(['#617b3a','#82944a','#3f673d','#a2ae5b','#5c8245']));
 for(let j=0;j<=segments;j++){let f=j/segments,spread=off+arc*Math.pow(f,1.72),y=h*f-.46*arc*f**3,w=width*(.13+Math.sin(Math.PI*(.18+.81*f)));if(j===segments)w=.001;const c=color.clone().multiplyScalar(.30+.83*f);point(dx*spread-dz*w,y,dz*spread+dx*w,c);point(dx*spread+dz*w,y,dz*spread-dx*w,c.clone().multiplyScalar(.74));if(j){const k=base+2*j;indices.push(k-2,k-1,k,k,k-1,k+1)}}
 }
 if(detail===2&&variant===0){const a=range(0,TAU),dx=Math.cos(a),dz=Math.sin(a),base=positions.length/3,c=col('#b9a665');for(let j=0;j<=9;j++){let f=j/9,x=dx*.48*f**2,z=dz*.48*f**2,y=1.63*f-.69*f**3;point(x-.009,y,z,c);point(x+.009,y,z,c);if(j){let k=base+2*j;indices.push(k-2,k-1,k,k,k-1,k+1)}}
 for(let j=0;j<24;j++){let f=range(.73,1),off=range(-.056,.056),x=dx*.48*f**2+off,z=dz*.48*f**2+range(-.05,.05),y=1.63*f-.69*f**3-range(0,.095),s=range(.013,.024),k=positions.length/3;point(x,y+.034,z,c);point(x-s,y,z+s,c);point(x+s,y,z-s,c);point(x+.01,y-.052,z,c.clone().multiplyScalar(.71));indices.push(k,k+1,k+2,k+1,k+3,k+2)}
 }const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setIndex(indices);return g;
}
const riceMat=new T.ShaderMaterial({side:T.DoubleSide,vertexColors:true,uniforms,vertexShader:`varying vec3 shade;varying float dist;uniform float uTime,uStrength;uniform vec3 uSun,uDir;
void main(){vec4 p=instanceMatrix*vec4(position,1.);vec3 root=instanceMatrix[3].xyz;float id=fract(sin(dot(root.xz,vec2(12.39,63.15)))*14532.3);
float field=sin(root.x*.56+root.z*.22-uTime*1.32+.81*sin(root.z*.22-uTime*.27))*.63+.37*sin(root.x*.17-root.z*.27-uTime*.82);
float gust=field*(.72+uStrength*1.9)+.16*sin(root.x*2.+root.z*.87+uTime*2.7+id*1.2);float flex=pow(max(0.,p.y-root.y),1.65);p.x+=flex*(.09+gust*(.05+uStrength*.32));p.z+=flex*(.018+.067*uStrength*sin(root.z*.7+uTime));p.y-=flex*.07*abs(gust)*uStrength;
vec4 mv=viewMatrix*p;dist=-mv.z;gl_Position=projectionMatrix*mv;
shade=color*(.79+id*.28+field*.13)*mix(vec3(1.),uSun*1.24+.35,.38)*(.90+.11*dot(normalize(vec3(p.x-root.x,.7,p.z-root.z)),uDir));}`,fragmentShader:`varying vec3 shade;varying float dist;uniform vec3 uFog;void main(){gl_FragColor=vec4(mix(shade,uFog,1.-exp(-dist*dist*.000072)),1.);
#include <colorspace_fragment>
}`});
function field(detail,n,zmin,zmax,half){for(let v=0;v<5;v++){let b=new T.InstancedMesh(plant(detail,v),riceMat,Math.floor(n/5));for(let i=0;i<b.count;i++){const z=range(zmin,zmax),x=range(-half,half);dummy.position.set(x,ground(x,z),z);dummy.rotation.set(0,range(0,TAU),0);let h=range(.72,1.23);dummy.scale.set(range(.76,1.27),h,range(.8,1.27));dummy.updateMatrix();b.setMatrixAt(i,dummy.matrix)}scene.add(b)}}
field(2,3400,-9,6,13);field(1,11800,-32,-9,28);field(0,21000,-78,-32,62);
let mode=0,view=0,paused=false,elapsed=0,panX=0,panY=0,blend=0,last=performance.now();const blendColor=(u,k,t)=>u.value.lerp(col(lights[mode][k]),t);
function select(selector,attr,action){document.querySelectorAll(selector).forEach(b=>b.onclick=()=>{for(const n of document.querySelectorAll(selector))n.setAttribute('aria-pressed',String(n===b));action(Number(b.dataset[attr]))})}
select('[data-l]','l',x=>mode=x);select('[data-v]','v',x=>view=x);$('#wind').oninput=()=>$('output').textContent=$('#wind').value+'%';
$('#pause').onclick=()=>{paused=!paused;$('#pause').textContent=paused?'▷　继续':'Ⅱ　暂停';$('#pause').setAttribute('aria-pressed',String(paused))};onpointermove=e=>{panX=(e.clientX/innerWidth-.5)*.14;panY=(e.clientY/innerHeight-.5)*.075};
function resize(){resizePerspective(renderer,camera)}resize();onresize=resize;
function frame(now){let dt=Math.min(.09,(now-last)/1000);last=now;let a=1-Math.exp(-dt*2.8);uniforms.uStrength.value+=(Number($('#wind').value)/100-uniforms.uStrength.value)*a;
if(!paused)elapsed+=dt*(.52+uniforms.uStrength.value*1.85);uniforms.uTime.value=elapsed;
blendColor(uniforms.uTop,0,a);blendColor(uniforms.uHorizon,1,a);blendColor(uniforms.uFog,2,a);blendColor(uniforms.uSun,3,a);uniforms.uDir.value.lerp(v(lights[mode][4],lights[mode][5],-.6).normalize(),a);scene.fog.color.copy(uniforms.uFog.value);daylight.color.copy(uniforms.uSun.value);daylight.position.copy(uniforms.uDir.value).multiplyScalar(30);
blend+=(view-blend)*a;camera.position.lerp(v(-.5+blend*1.38+panX,2.12-blend*.92+panY,3.9-blend*2.9),.2);camera.lookAt(.6+panX,(-.86+blend*.99)+panY,-17.6);sky.position.copy(camera.position);renderer.render(scene,camera);
Object.assign(document.documentElement.dataset,{ready:'true',wind:uniforms.uStrength.value.toFixed(3),view:blend.toFixed(3),light:mode,clock:elapsed.toFixed(3)});requestAnimationFrame(frame)}camera.position.set(-.5,2.12,3.9);requestAnimationFrame(frame);

