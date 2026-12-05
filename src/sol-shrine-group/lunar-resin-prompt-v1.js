import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { T, stage, modelLibrary, rng } from './common.js';

const H=5.45, TAU=2*Math.PI, bottom=-2.73;
const mix=T.MathUtils.lerp, smooth=T.MathUtils.smoothstep;
const random=rng(7981);
const { scene, camera, renderer, start }=stage({
  label:'月面湖泊地质标本。拖转可环绕，滚轮或双指缩放，轻点湖面可激起涟漪。',
  background:'#303d47',cameraPosition:[9.8,8.88,15.5],target:[0,-.50,0],size:13.75,
  alpha:true,maxPolarAngle:Math.PI*.495,
});
const { mesh, group, pebble, branch, box, cylinder, tube }=modelLibrary();
const specimen=group(scene);
const hemisphere=new T.HemisphereLight('#e7edea','#7d8292',2.03);
scene.add(hemisphere);
const key=new T.DirectionalLight('#fff1da',2.34);
key.position.set(-6,10,8);
key.castShadow=true;
Object.assign(key.shadow.camera,{left:-9,right:9,top:9,bottom:-9,far:32});
key.shadow.mapSize.set(2048,2048);
key.shadow.normalBias=.033;
scene.add(key);
const edgeLight=new T.DirectionalLight('#a7d2f0',.83);
edgeLight.position.set(4,5,-8);scene.add(edgeLight);
renderer.shadowMap.autoUpdate=false;
renderer.shadowMap.needsUpdate=true;
const groundShadow=mesh(scene,new T.PlaneGeometry(54,54),new T.ShadowMaterial({color:'#080f1a',opacity:.44}),0,bottom-.073,0,false);
groundShadow.rotation.x=-Math.PI/2;
groundShadow.material.onBeforeCompile=s=>{
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 p;').replace('#include <begin_vertex>','#include <begin_vertex>\np=position.xy;');
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 p;')
    .replace('#include <tonemapping_fragment>','gl_FragColor.a*=1.-smoothstep(6.3,9.6,length(p));\n#include <tonemapping_fragment>');
};

function shore(z){
  const base=1.33-.605*z+.28*Math.sin(z*1.08-.62)+.18*Math.sin(z*2.31+1.7);
  const headland=1.13*Math.exp(-((z-2.25)**2)/.71);
  const seal=6.6*(1-smooth(z,-3.70,-1.08));
  return base+headland+seal;
}
const craters=[
  [-3.62,-2.15,1.24,.44],[-1.37,-2.38,.62,.225],[-3.99,2.37,1.07,.41],[-2.81,.60,.47,.158],
  [-2.46,3.92,.36,.135],[.88,-4.40,.59,.20],[.28,-2.35,.32,.085],[-4.51,-4.67,.52,.15],
  [-1.77,2.03,.23,.09],[.49,-.62,.41,.117],[-4.52,.27,.61,.14],[-.69,5.03,.23,.07],
];
for(let i=0;i<93;i++){
  const x=-H+.16+random()*10.42,z=-H+.16+random()*10.42,r=.035+random()**2*.20;
  if(x<shore(z)-.48 && !(x>1.5&&z<-2.0))craters.push([x,z,r,.023+random()*.034]);
}
function altitude(x,z){
  const s=shore(z)-x;
  if(s<=0){
    const depth=1.58*(1-Math.exp(s*1.04));
    const roll=(.12*Math.sin(x*1.72+z*.73)+.074*Math.sin(z*2.18-x*.64))*smooth(-s,.18,.85);
    return -depth+roll;
  }
  const ridge=.59 + .23*Math.sin(-z*.39+.42)*Math.cos(x*.48)+.11*Math.sin(x*.96+z*.33);
  const terraces=Math.max(.025,s*.75)+.07*Math.sin(s*18)*Math.exp(-s*.76)*smooth(s,.075,.41);
  const plateau=Math.min(.96,terraces)*ridge*(1+.023*Math.sin(x*14.+z*7.+Math.cos(z*3.)*2.));
  const dust=.035*Math.cos(z*7.6+x*5.04+2.3*Math.sin(x*4.1-z*6.3))*Math.sin(x*5.7-z*5.0);
  const outcrop=.035*Math.sin(x*3.7+z*2.8)*Math.cos(z*3.4-x*2.2);
  let surface=plateau+smooth(s,.18,.62)*(dust+outcrop);
  for(const [u,v,r,h] of craters){
    if(Math.abs(x-u)>r*1.6||Math.abs(z-v)>r*1.6)continue;
    const d=Math.hypot(x-u,z-v)/r;
    const rim=.35*Math.exp(-((d-.98)**2)/.043);
    const center=(1-smooth(d,.17,.98));
    surface+=h*(rim-center)*smooth(s,.13,.50);
  }
  const shelter=smooth(z,-5.3,-4.5)*(1-smooth(z,-3.31,-2.92))*smooth(x,1.15,1.68);
  return mix(Math.max(.002,surface),.624,shelter*.93);
}
const energy={
  worldTime:{value:0},
  ripples:{value:Array.from({length:8},()=>new T.Vector4(-40,-40,-50,0))},
  settle:{value:0},
};
const shoreGLSL=`
float ramp(float a,float b,float x){return smoothstep(a,b,x);}
float shoreLine(float z){
  float head=z-2.25;
  return 1.33-.605*z+.28*sin(z*1.08-.62)+.18*sin(z*2.31+1.7)
    +1.13*exp(-head*head/.71)+6.6*(1.-ramp(-3.70,-1.08,z));
}
float pulse(vec2 p,vec4 data){
  float t=worldTime-data.z;
  if(t<0.||t>6.5)return 0.;
  float d=length(p-data.xy), r=d-t*1.63;
  return data.w*sin(r*24.)*exp(-r*r/(.060+t*.051))*exp(-t*.69)/sqrt(1.+d*2.5);
}
float waveAt(vec2 p){
  float h=.0036*sin(p.y*11.6+p.x*4.2-worldTime*1.36)+.0027*sin(p.x*17.0-p.y*5.7+worldTime*.98);
  h+=.0095*settle*sin(p.x*2.7+p.y*3.2-worldTime*5.4);
  for(int i=0;i<8;i++)h+=pulse(p,ripples[i]);
  return h;
}
float causticAt(vec2 p,float depth){
  float t=worldTime, h=waveAt(p);
  p+=vec2(h-waveAt(p+vec2(.034,0.)),h-waveAt(p+vec2(0.,.034)))*(2.4+depth*3.);
  vec2 q=p*.89;
  float a=sin(q.x*18.9+sin(q.y*7.8+t*.56)*2.1+t*.41);
  float b=sin(q.y*20.8+sin(q.x*6.1-t*.38)*2.9-t*.69);
  float c=sin((q.x+q.y)*25.+t*.94);
  return pow(1.-abs(a*.65+b*.43+c*.21)*.75,11.)*.56
    +pow(1.-abs(a*b),12.)*.27;
}`;
const terrainMaterial=new T.MeshStandardMaterial({vertexColors:true,roughness:.97});
terrainMaterial.onBeforeCompile=s=>{
  Object.assign(s.uniforms,energy);
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 lunar;')
    .replace('#include <begin_vertex>','#include <begin_vertex>\nlunar=position;');
  s.fragmentShader=s.fragmentShader.replace('#include <common>',
    '#include <common>\nvarying vec3 lunar; uniform float worldTime,settle; uniform vec4 ripples[8];\n'+shoreGLSL)
    .replace('#include <color_fragment>',`#include <color_fragment>
      float sand=fract(sin(dot(floor(lunar.xz*145.),vec2(24.21,111.32)))*46255.866);
      diffuseColor.rgb*=.86+.22*sand;
    `)
    .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
      float dep=max(0.,-lunar.y);
      float lake=smoothstep(.008,.052,lunar.x-shoreLine(lunar.z))*smoothstep(.006,.058,dep);
      totalEmissiveRadiance+=vec3(.24,.50,.57)*causticAt(lunar.xz,dep)*lake*exp(-.61*dep);
    `);
};
const n=248, positions=[], colors=[], indices=[];
const bedShade=new T.Color('#8b8a80'), sandShade=new T.Color('#a9a298'), rockShade=new T.Color('#686b6b');
const floorDark=new T.Color('#686f78'), pale=new T.Color('#dbcdba');
for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
  const x=(i/n*2-1)*H,z=(j/n*2-1)*H,y=altitude(x,z);
  const sl=Math.hypot(altitude(x+.024,z)-altitude(x-.024,z),altitude(x,z+.024)-altitude(x,z-.024))/.048;
  const gray=.48+.20*Math.sin(x*1.7-z*2.54)*Math.sin(z*1.53+x*1.03)+.096*Math.cos(x*7.2+z);
  const c=y>=0
    ? sandShade.clone().lerp(pale,smooth(y,.10,.69)*gray*.83).lerp(rockShade,smooth(sl,.41,1.23)*.58)
    : bedShade.clone().lerp(floorDark,smooth(-y,.04,1.47)*.62).lerp(sandShade,gray*.26);
  const rim=1-Math.max(0,sl-.55)*.15;
  c.multiplyScalar(Math.max(.68,rim)*(.88+.24*gray));
  positions.push(x,y,z);colors.push(c.r,c.g,c.b);
  if(i&&j){const k=j*(n+1)+i,p=k-n-1;indices.push(p-1,k-1,p,p,k-1,k);}
}
const surface=new T.BufferGeometry();
surface.setAttribute('position',new T.Float32BufferAttribute(positions,3));
surface.setAttribute('color',new T.Float32BufferAttribute(colors,3));
surface.setIndex(indices);surface.computeVertexNormals();
mesh(specimen,surface,terrainMaterial,0,0,0,false);

const strataMat=new T.MeshStandardMaterial({color:'#8c827b',roughness:.93,side:T.DoubleSide});
strataMat.onBeforeCompile=s=>{
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 wallPosition;').replace('#include <begin_vertex>','#include <begin_vertex>\nwallPosition=position;');
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 wallPosition;')
    .replace('#include <color_fragment>',`#include <color_fragment>
      vec3 p=wallPosition;
      float u=p.x*.80+p.z*.68;
      float k=sin(u*.88-p.z*.26)*.100+sin(u*2.12+.3)*.027+cos(p.x*.9)*.085+sin(u*4.6)*.014;
      float y=p.y+k*(.14+.86*smoothstep(-2.48,-.05,p.y));
      float grain=fract(sin(dot(floor(vec2(u*186.,p.y*189.)),vec2(113.2,61.9)))*47933.1);
      vec3 shale=vec3(.217,.224,.239), silt=vec3(.339,.294,.248), dust=vec3(.43,.376,.321);
      vec3 c=mix(shale,silt,smoothstep(-2.47,-1.80,y));
      c=mix(c,vec3(.222,.232,.26),(1.-smoothstep(.015,.057,abs(y+2.37)))*.86);
      c=mix(c,dust,(1.-smoothstep(.048,.108,abs(y+2.12)))*.88);
      c=mix(c,vec3(.391,.417,.436),smoothstep(-1.69,-1.55,y)*.80);
      c=mix(c,vec3(.57,.49,.408),(1.-smoothstep(.034,.073,abs(y+1.38)))*.66);
      c=mix(c,vec3(.255,.271,.293),(1.-smoothstep(.075,.121,abs(y+1.03)))*.73);
      c=mix(c,vec3(.57,.52,.44),smoothstep(-.73,-.23,y)*.65);
      c=mix(c,vec3(.478,.439,.388),smoothstep(.09,.42,y));
      float seams=pow(1.-abs(sin(y*91.+sin(u*2.)*.30)),16.);
      float shell=pow(1.-abs(sin(y*38.+.37*sin(u*.97))),14.);
      float flank=1.+.07*cos(u*6.+y*1.3);
      diffuseColor.rgb=c*(.83+.25*grain)*flank*(1.-.25*seams-.10*shell);
    `);
};
const square=[[-H,-H],[H,-H],[H,H],[-H,H]];
for(let f=0;f<4;f++){
  const [ax,az]=square[f], [bx,bz]=square[(f+1)%4];
  const p=[], ix=[];
  for(let i=0;i<=n;i++){
    const x=mix(ax,bx,i/n),z=mix(az,bz,i/n);
    p.push(x,altitude(x,z),z,x,bottom,z);
    if(i){const j=i*2;ix.push(j-2,j-1,j,j,j-1,j+1);}
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  g.setIndex(ix);g.computeVertexNormals();
  mesh(specimen,g,strataMat,0,0,0,false);
}
mesh(specimen,new RoundedBoxGeometry(H*2,.071,H*2,3,.021),'#454950',0,bottom-.015,0);
mesh(specimen,new RoundedBoxGeometry(H*2-.03,.029,H*2-.03,2,.010),'#a49586',0,bottom+.022,0,false);

const scree=['#898581','#a69b8d','#b7aa9d','#77777a','#c5b8a9'];
for(let i=0;i<365;i++){
  const x=(random()-.5)*10.70,z=(random()-.5)*10.70;
  if(x>shore(z)-.065||z < -2.44 && x > 1.2)continue;
  const y=altitude(x,z), g=.019+random()**3*.110;
  const p=pebble(specimen,g*(1.0+random()*.72),g*.58,g,x,y+g*.26,z,scree[i%5],i%5===0);
  p.rotation.set(random()*.67,random()*TAU,random()*.41);
}
for(const [x,z,r] of [[-3.23,1.31,.35],[-1.88,2.84,.23],[-4.30,-.59,.48],[-.30,-1.57,.33],[-3.57,-4.68,.30],[.64,.99,.14],[-1.08,3.94,.22]]){
  for(let j=0;j<6;j++){
    const dx=(random()-.5)*r*2,dz=(random()-.5)*r,g=r*(.20+random()*.51);
    if(x+dx>shore(z+dz)-.02)continue;
    const y=altitude(x+dx,z+dz);
    const stone=pebble(specimen,g*1.51,g*.58,g*.96,x+dx,y+g*.20,z+dz,scree[j%5]);
    stone.rotation.set(.6*random(),random()*TAU,(random()-.5)*.50);
  }
}
const contactGeo=new T.PlaneGeometry(1,1);
const trackMat=new T.MeshBasicMaterial({color:'#817a72',opacity:.52,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1});
for(let i=0;i<78;i++){
  const q=i/78;
  const x=1.9-4.15*q,z=-4.13+q*3.72+.16*Math.sin(q*7.3);
  const a=Math.atan2(3.72+.16*7.3*Math.cos(q*7.3),-4.15);
  for(const side of [-1,1]){
    const xx=x-side*.16*Math.sin(a),zz=z+side*.16*Math.cos(a);
    if(xx>shore(zz)-.054)continue;
    const p=mesh(specimen,contactGeo,trackMat,xx,altitude(xx,zz)+.006,zz,false);
    p.scale.set(.034,i%4===0?.085:.061,1);
    p.rotation.set(-Math.PI/2,0,-a);
  }
}

// Warm windows and brushed metal on a small, self-contained field station.
const station=group(specimen,2.35,.65,-3.78);
station.rotation.y=-.12;
const alu='#a6acae', chalk='#d1c9b7', dark='#404d57', trim='#748087', copper='#92755e';
const windowMat=new T.MeshStandardMaterial({color:'#eeb789',emissive:'#ffae60',emissiveIntensity:.85,roughness:.61});
for(const x of [-.76,.76]) for(const z of [-.47,.47]){
  branch(station,[x,.32,z],[x*1.16,-.01,z*1.21],.039,trim,.82);
  cylinder(station,.083,.126,.050,x*1.16,.011,z*1.21,dark,8);
}
box(station,1.80,.14,.98,0,.27,0,dark);
mesh(station,new RoundedBoxGeometry(1.68,.75,.97,3,.17),chalk,0,.683,0);
for(const x of [-.682,.682]){
  mesh(station,new RoundedBoxGeometry(.092,.771,.996,2,.043),alu,x,.677,0);
  box(station,.073,.050,.26,x,.319,.391,dark);
}
const portal=cylinder(station,.173,.173,.061,0,.676,.518,dark,18);
portal.rotation.x=Math.PI/2;
const porthole=cylinder(station,.118,.118,.043,0,.676,.555,windowMat,18);
porthole.rotation.x=Math.PI/2;
for(const x of [-.413,.426]){
  mesh(station,new RoundedBoxGeometry(.316,.203,.046,2,.022),dark,x,.73,.49);
  mesh(station,new RoundedBoxGeometry(.264,.150,.038,2,.016),windowMat,x,.741,.518);
  for(const v of [-.043,.047]) box(station,.012,.157,.025,x+v,.74,.542,dark);
  box(station,.317,.027,.045,x,.64,.511,alu);
}
for(let i=0;i<8;i++)box(station,.027,.05,.026,.314+i*.042,.461,.49,'#777c7b');
const gangway=group(station,0,.19,.66);
for(let i=0;i<5;i++)box(gangway,.28,.044*i+.039,.073,0,(i-4)*.023,.313-i*.068,'#8c9499');
for(const x of [-.16,.16]){
  branch(gangway,[x,-.11,.34],[x,.264,.01],.017,trim,1);
  for(const z of [.06,.29])branch(gangway,[x,0,z],[x,.22-z*.57,z],.014,dark,.77);
}
const solar=group(station,-.51,1.04,-.05);solar.rotation.x=.25;
box(solar,.91,.030,.53,0,.062,0,'#a1a7a5');
for(let i=0;i<8;i++)for(let j=0;j<4;j++)box(solar,.101,.019,.115,-.385+i*.110,.082,-.197+j*.131,i%3?'#365566':'#476a79');
for(const x of [-.31,.31])cylinder(solar,.037,.045,.11,x,.006,0,'#6b7a7a',8);
const warm=new T.PointLight('#ffb176',.83,1.72,2);
warm.position.set(0,.70,.69);station.add(warm);
const cableEnd=station.localToWorld(new T.Vector3(.89,.36,-.36));
const tower=group(specimen,4.17,altitude(4.17,-3.96),-3.96);
box(tower,.35,.044,.34,0,.018,0,dark);
for(const s of [-1,1]) for(const z of [-.12,.12]) branch(tower,[s*.129,.034,z],[s*.054,1.12,z*.47],.018,alu,.68);
for(let i=0;i<5;i++){
  const y=.19+i*.188,w=.225-i*.022;
  for(const s of [-1,1]){
    branch(tower,[-w/2,y,s*w/2],[w/2,y,s*w/2],.012,trim,1);
    branch(tower,[s*w/2,y,-w/2],[s*w/2,y,w/2],.012,trim,1);
    branch(tower,[-w/2,y,s*w/2],[w/2,y+.185,s*(w-.027)/2],.008,trim,1);
  }
}
const dish=group(tower,.01,1.18,0);dish.rotation.set(.42,0,-.63);
const transmitter=new T.LatheGeometry([new T.Vector2(0,0),new T.Vector2(.06,.018),new T.Vector2(.14,.052),new T.Vector2(.20,.115),new T.Vector2(.219,.151)],32);
mesh(dish,transmitter,new T.MeshStandardMaterial({color:'#c2bec0',side:T.DoubleSide,metalness:.23,roughness:.51}),0,0,0);
branch(dish,[0,0,0],[0,.281,0],.016,dark,.25);
pebble(dish,.035,.031,.035,0,.227,0,'#b6a18d',false);
cylinder(dish,.025,.025,.32,0,-.106,0,trim,8);
const cablePoints=Array.from({length:10},(_,i)=>{
  const t=i/9,x=mix(cableEnd.x,4.13,t),z=mix(cableEnd.z,-3.96,t)+Math.sin(t*Math.PI)*.30;
  return [x,mix(cableEnd.y,altitude(x,z)+.016,smooth(t,0,.32)),z];
});
tube(specimen,cablePoints,.016,'#5d5c59').castShadow=false;
const rover=group(specimen,.93,altitude(.93,-3.15),-3.15);
rover.rotation.y=-.94;
box(rover,.43,.092,.65,0,.129,0,dark);
mesh(rover,new RoundedBoxGeometry(.376,.141,.509,2,.036),alu,0,.225,.019);
mesh(rover,new RoundedBoxGeometry(.264,.119,.228,2,.038),chalk,0,.328,-.044);
box(rover,.224,.066,.024,0,.327,.079,'#587887');
for(const s of [-1,1])for(const z of [-.22,0,.23]){
  const wheel=cylinder(rover,.090,.090,.064,s*.228,.092,z,'#353f46',12);
  wheel.rotation.z=Math.PI/2;
  const hub=cylinder(rover,.042,.045,.012,s*.266,.092,z,'#9ca6aa',8);
  hub.rotation.z=Math.PI/2;
  branch(rover,[s*.221,.16,z],[s*.177,.237,z],.016,trim,.8);
}
branch(rover,[.091,.39,-.087],[.085,.68,-.085],.011,dark,.62);
pebble(rover,.031,.028,.025,.085,.68,-.085,copper,false);

// The mineralized specimen follows the flat right-hand section below the water line.
const bone='#c2b49b', boneShade='#ad997f', boneLight='#cab99a';
const fossil=group(specimen,H+.001,-2.05,1.19);
for(let i=0;i<18;i++){
  const z=-1.50+i*.158,y=.13+.08*Math.sin(i*.23)+i*.0017;
  const block=pebble(fossil,.018,.030,.045,.014,y,z,bone,false);
  block.rotation.x=.20*Math.sin(i*.5);
  if(i%2===0)pebble(fossil,.015,.028,.030,.006,y+.047,z,boneShade,false);
}
for(let i=0;i<9;i++){
  const z=-.79+i*.151, y=.19+.052*Math.sin(i*.39), s=Math.sin((i+1)/10*Math.PI);
  tube(fossil,[[.002,y,z], [.016,y-.076,z-.10*s],[.019,y-.193*s-.066,z-.076*s],
    [.011,y-.281*s-.048,z+.032],[.006,y-.31*s-.019,z+.155*s]],.011+i*.0004,i%2?bone:boneLight);
}
for(const [z,v,w] of [[-.63,-.11,.24],[.43,-.16,.27]]){
  branch(fossil,[.010,.127,z],[.012,v,z-.18],.021,boneLight,.77);
  branch(fossil,[.012,v,z-.18],[.008,v-.039,z+w],.015,bone,.66);
  for(let i=0;i<3;i++)branch(fossil,[.009,v-.038,z+w],[.005,v-.081-i*.021,z+w+.075+i*.037],.006,bone,.7);
}
pebble(fossil,.028,.081,.162,.016,.161,1.40,boneLight,false);
pebble(fossil,.022,.048,.120,.009,.111,1.53,bone,false);
pebble(fossil,.005,.026,.027,.042,.18,1.41,'#70675f',false);
tube(fossil,[[.021,.126,1.25],[.025,.073,1.31],[.025,.065,1.50],[.009,.081,1.62]],.012,boneShade);
fossil.traverse(object=>{if(object.isMesh)object.castShadow=false;});

let zMin=-4;
for(let step=.08;step>.00004;step*=.25){
  while(shore(zMin)>H)zMin+=step;
  zMin-=step;
}
zMin+=.00004;
function waterMesh(){
  const slices=150, width=100;
  const p=[], ix=[], role=[];
  for(let j=0;j<=slices;j++){
    const z=mix(zMin,H,j/slices), left=Math.min(H,shore(z));
    for(let i=0;i<=width;i++){
      const x=mix(left,H,i/width);
      p.push(x,0,z);role.push(1);
      if(i&&j){const k=j*(width+1)+i,b=k-width-1;ix.push(b-1,k-1,b,b,k-1,k);}
    }
  }
  function wall(point,flip){
    const start=p.length/3;
    for(let i=0;i<=slices;i++){
      const [x,z]=point(i/slices);
      p.push(x,0,z,x,Math.min(0,altitude(x,z)),z);
      role.push(0,0);
      if(i){
        const a=start+i*2;
        const tri=[a-2,a-1,a,a,a-1,a+1];
        ix.push(...(flip?tri.reverse():tri));
      }
    }
  }
  wall(u=>[mix(shore(H),H,u),H],false);
  wall(u=>[H,mix(zMin,H,u)],true);
  const geom=new T.BufferGeometry();
  geom.setAttribute('position',new T.Float32BufferAttribute(p,3));
  geom.setAttribute('surface',new T.Float32BufferAttribute(role,1));
  geom.setIndex(ix);geom.computeVertexNormals();
  return geom;
}
const stateUniforms={
  ...energy, opaqueColor:{value:null}, opaqueDepth:{value:null}, rangeZ:{value:camera.far-camera.near},
};
const waterMaterial=new T.ShaderMaterial({
  uniforms:stateUniforms,
  side:T.DoubleSide,transparent:true,depthWrite:false,
  vertexShader:`
    uniform float worldTime,settle; uniform vec4 ripples[8];
    attribute float surface;
    varying float topFace;
    varying vec3 waterPos;
    varying vec4 screenPoint;
    ${shoreGLSL}
    void main(){
      vec3 p=position;
      float contain=smoothstep(0.,.16,min(5.45-max(abs(p.x),abs(p.z)),p.x-shoreLine(p.z)));
      p.y+=surface*waveAt(p.xz)*contain;
      waterPos=p;topFace=surface;
      screenPoint=projectionMatrix*modelViewMatrix*vec4(p,1.);
      gl_Position=screenPoint;
    }
  `,
  fragmentShader:`
    varying float topFace;
    varying vec3 waterPos;
    varying vec4 screenPoint;
    uniform float worldTime,settle,rangeZ; uniform vec4 ripples[8];
    uniform sampler2D opaqueColor,opaqueDepth;
    ${shoreGLSL}
    void main(){
      vec2 uv=screenPoint.xy/screenPoint.w*.5+.5,p=waterPos.xz;
      float front=gl_FragCoord.z;
      float oldDepth=texture2D(opaqueDepth,uv).r;
      if(oldDepth+.00006<front)discard;
      if(topFace<.10 && !gl_FrontFacing)discard;
      float a=waveAt(p);
      vec3 n=normalize(vec3(a-waveAt(p+vec2(.065,0)),.102,a-waveAt(p+vec2(0,.065))));
      vec3 wall=normalize(vec3(pow(abs(p.x)/5.45,33.),.0,pow(abs(p.y)/5.45,33.)));
      vec3 observer=normalize(cameraPosition-waterPos);
      float fresnel=pow(1.-clamp(dot(mix(wall,n,topFace),observer),0.,1.),4.0);
      vec2 shift=n.xz*.013*topFace+vec2(.0014,.0035)*(1.-topFace)*(1.-fresnel);
      vec2 refracted=clamp(uv+shift,vec2(.002),vec2(.998));
      if(texture2D(opaqueDepth,refracted).r+.00014<front)refracted=uv;
      vec4 behind=texture2D(opaqueColor,refracted);
      float len=(texture2D(opaqueDepth,refracted).r-front)*rangeZ;
      float depthMix=clamp(max(0.,len)*.46,0.,1.);
      float sideDepth=max(0.,-waterPos.y);
      float travel=mix(.42+sideDepth*.60,min(2.6,max(0.,len))*.68,topFace);
      vec3 extinction=exp(-vec3(1.78,1.02,.56)*travel);
      vec3 blue=mix(vec3(.025,.27,.39),vec3(.013,.100,.222),max(sideDepth*.42,depthMix*.43));
      vec3 reflectedSky=mix(vec3(.22,.39,.46),vec3(.39,.58,.62),1.-fresnel);
      vec3 c=mix(blue,behind.rgb,behind.a)*extinction+blue*(1.-extinction);
      c=mix(c,reflectedSky,(.095+.29*fresnel)*topFace);
      float h=max(0.,dot(n,normalize(observer+normalize(vec3(-.48,.83,.32)))));
      float fleck=pow(max(0.,sin(p.x*46.+p.y*69.+2.5*sin(p.y*7.5+worldTime*1.4))),18.);
      c+=vec3(.89,.98,1.)*(pow(h,101.)*.42+.074*fleck)*topFace;
      float nearDry=smoothstep(.018,.045,p.x-shoreLine(p.y))*(1.-smoothstep(.07,.12,p.x-shoreLine(p.y)));
      c=mix(c,vec3(.43,.56,.56),nearDry*.17*topFace);
      float seam=(1.-topFace)*(1.-smoothstep(0.,.04,sideDepth)); // resin and rock share a single saw cut
      c=mix(c,vec3(.31,.53,.62),seam*.45);
      float brightness=0.;
      for(int i=0;i<8;i++)brightness+=max(0.,pulse(p,ripples[i]));
      c+=vec3(.28,.57,.86)*brightness*1.19*topFace;
      float opacity=mix(.75+behind.a*.19,.96,topFace);
      gl_FragColor=vec4(c,opacity);
      #include <colorspace_fragment>
    }
  `,
});
const water=new T.Mesh(waterMesh(),waterMaterial);
water.frustumCulled=false;
water.renderOrder=3;
scene.add(water);
const dpr=matchMedia('(pointer:coarse)').matches ? .82 : 1;
const backing=new T.WebGLRenderTarget(1,1,{
  type:T.HalfFloatType,
  depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType),
  minFilter:T.LinearFilter,
});
stateUniforms.opaqueColor.value=backing.texture;
stateUniforms.opaqueDepth.value=backing.depthTexture;
const screenSize=new T.Vector2();
function draw(){
  renderer.getDrawingBufferSize(screenSize);
  const w=Math.floor(screenSize.x*dpr),h=Math.floor(screenSize.y*dpr);
  if(w!==backing.width||h!==backing.height)backing.setSize(w,h);
  water.visible=false;
  renderer.setRenderTarget(backing);
  renderer.render(scene,camera);
  renderer.setRenderTarget(null);
  water.visible=true;
  renderer.render(scene,camera);
}
const reduced=matchMedia('(prefers-reduced-motion:reduce)').matches;
const canvas=renderer.domElement;
const pointers=new Set();
const ray=new T.Raycaster(), cursor=new T.Vector2(), origin=new T.Vector3();
const horizontal=new T.Plane(new T.Vector3(0,1,0),0);
let press=null,clock=0,pulseIndex=0,lastDrag=-10;
canvas.dataset.ripples='0';
canvas.dataset.dragReleases='0';
function hitWater(x,y){
  const bounds=canvas.getBoundingClientRect();
  cursor.set((x-bounds.left)*2/bounds.width-1,1-(y-bounds.top)*2/bounds.height);
  ray.setFromCamera(cursor,camera);
  if(!ray.ray.intersectPlane(horizontal,origin))return false;
  if(origin.x>H||origin.z>H||origin.z<zMin||origin.x<shore(origin.z)+.025)return false;
  // A heightfield sample along the eye ray keeps the shore from accepting clicks on dry foreground.
  const distance=ray.ray.origin.distanceTo(origin);
  const test=new T.Vector3();
  for(let i=1;i<26;i++){
    ray.ray.at(distance*i/26,test);
    if(Math.abs(test.x)<H&&Math.abs(test.z)<H&&altitude(test.x,test.z)>test.y+.01)return false;
  }
  return true;
}
canvas.addEventListener('pointerdown',event=>{
  pointers.add(event.pointerId);
  if(pointers.size===1&&event.button===0){
    press={x:event.clientX,y:event.clientY,t:performance.now(),id:event.pointerId,moved:false};
  }else press=null;
});
canvas.addEventListener('pointermove',event=>{
  if(press?.id===event.pointerId&&Math.hypot(event.clientX-press.x,event.clientY-press.y)>5)press.moved=true;
});
canvas.addEventListener('pointercancel',event=>{
  pointers.delete(event.pointerId);press=null;
});
canvas.addEventListener('lostpointercapture',event=>{
  pointers.delete(event.pointerId);
});
canvas.addEventListener('pointerup',event=>{
  pointers.delete(event.pointerId);
  if(!press||press.id!==event.pointerId)return;
  const elapsed=performance.now()-press.t;
  const drag=press.moved||Math.hypot(event.clientX-press.x,event.clientY-press.y)>5;
  press=null;
  if(drag){
    lastDrag=clock;
    canvas.dataset.dragReleases=String(+canvas.dataset.dragReleases+1);
  }else if(elapsed<375&&hitWater(event.clientX,event.clientY)){
    energy.ripples.value[pulseIndex%8].set(origin.x,origin.z,clock,reduced?.041:.077);
    pulseIndex++;
    canvas.dataset.ripples=String(pulseIndex);
  }
});
start(t=>{
  clock=t;
  energy.worldTime.value=t;
  energy.settle.value=reduced?0:Math.exp(-(t-lastDrag)*2.2);
  canvas.dataset.activeRipples=String(energy.ripples.value.filter(event=>event.w>0&&t-event.z<6.5).length);
},draw);
