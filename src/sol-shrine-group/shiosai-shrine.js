import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { T, stage, modelLibrary, rng } from './common.js';
import { createTide, coastHeight, roundSquare } from './shiosai-water.js';

const TAU=2*Math.PI, pr=rng(1138), lerp=T.MathUtils.lerp;
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const touch=matchMedia('(pointer: coarse)').matches;
const { scene, renderer, camera, controls, start }=stage({
  label:'Interactive diorama of an island shrine, a torii gate, and tidal water. Drag to orbit; tap water for ripples.',
  background:'#eee8da',cameraPosition:[9.1,7.4,14.04],target:[0,.88,0],size:14.25,alpha:true,
  maxPolarAngle:Math.PI*.467,
  framing:aspect=>aspect<.95 ? [0,1.52] : [-Math.min(3.80,aspect*2.23),.12],
});
controls.minZoom=.53;controls.maxZoom=2.03;
controls.saveState();
renderer.toneMapping=T.ACESFilmicToneMapping;
renderer.toneMappingExposure=1.15;
renderer.shadowMap.autoUpdate=false;
renderer.shadowMap.needsUpdate=true;
const { mesh, group, box, cylinder, branch, pebble, tube, mat }=modelLibrary();
const island=group(scene);
const hemi=new T.HemisphereLight('#eef4dc','#a59180',2.15);
const sun=new T.DirectionalLight('#ffe6c3',2.65);
sun.position.set(-6,9,8);
sun.castShadow=true;
Object.assign(sun.shadow.camera,{left:-8,right:8,top:8,bottom:-8,near:.40,far:26});
sun.shadow.mapSize.set(touch?1024:2048,touch?1024:2048);
sun.shadow.normalBias=.026;
sun.shadow.radius=2.8;
scene.add(hemi,sun);
const shadow=mesh(scene,new T.PlaneGeometry(55,55),new T.ShadowMaterial({color:'#48382b',opacity:.34}),0,-1.249,0,false);
shadow.rotation.x=-Math.PI/2;
shadow.material.onBeforeCompile=s=>{
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 shadeXY;').replace('#include <begin_vertex>','#include <begin_vertex>\nshadeXY=position.xy;');
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 shadeXY;')
    .replace('#include <tonemapping_fragment>','gl_FragColor.a*=1.-smoothstep(5.5,9.3,length(shadeXY));\n#include <tonemapping_fragment>');
};

const treeColors=[
  ['#697e50','#55794c','#a9984b','#947b6b'],
  ['#dda9af','#83a265','#c58455','#a1877c'],
  ['#879157','#709151','#bb5738','#8d776d'],
  ['#446957','#487858','#526e53','#45665a'],
];
const foliageSeason={value:0};
const terrainTide={value:0};
const color = c=>new T.Color(c);
const shadeColor = uniformArray => uniformArray.map(row=>row.map(color));
const drySand = color('#c8b38d'), wetSand=color('#a69273'), clay=color('#796f59');
const grassA=color('#8b9a62'), grassB=color('#53694a'), stoneA=color('#9a9387'), stoneB=color('#776e67');
makeTerrain();
function makeTerrain(){
  const n=touch?158:230, positions=[], colors=[], indices=[], shade=[];
  const h=(x,z)=>coastHeight(x,z);
  for(let i=0;i<=n;i++)for(let j=0;j<=n;j++){
    const x=(j/n-.5)*10,z=(i/n-.5)*10,y=h(x,z);
    positions.push(x,y,z);
    const slope=Math.hypot(h(x+.045,z)-h(x-.045,z),h(x,z+.045)-h(x,z-.045))/.09;
    const moss=T.MathUtils.smoothstep(y,.14,.64);
    const texture=.55+.22*Math.sin(x*2.3+z)*Math.cos(z*4.0-x*.4);
    const c=wetSand.clone().lerp(drySand,T.MathUtils.smoothstep(y,-.08,.19))
      .lerp(clay,1-T.MathUtils.smoothstep(y,-.77,-.16))
      .lerp(grassA.clone().lerp(grassB,texture),moss*.92)
      .lerp(stoneA.clone().lerp(stoneB,texture),T.MathUtils.smoothstep(slope,.54,1.28)*.66);
    const occlusion=.82+.18*T.MathUtils.smoothstep(z,-2,.9);
    c.multiplyScalar(occlusion);
    colors.push(c.r,c.g,c.b);
    shade.push(y<.10?.1+(1-Math.min(1,slope))*.39 : Math.min(1,.93-slope*.26));
    if(i>0&&j>0){
      const k=i*(n+1)+j,a=k-n-1;
      indices.push(a-1,k-1,a,a,k-1,k);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setIndex(indices);
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geo.setAttribute('snowMask',new T.Float32BufferAttribute(shade,1));
  geo.computeVertexNormals();
  const m=new T.MeshStandardMaterial({vertexColors:true,roughness:.98});
  m.onBeforeCompile=s=>{
    Object.assign(s.uniforms,{season:foliageSeason,tide:terrainTide});
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute float snowMask; varying vec3 landPos; varying float snowCover;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nlandPos=position; snowCover=snowMask;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 landPos; varying float snowCover; uniform float season,tide;')
      .replace('#include <color_fragment>',`#include <color_fragment>
        vec2 xz=landPos.xz;
        vec2 pq=max(abs(xz)-vec2(4.39),0.0);
        if (length(pq)>.61) discard;
        float fleck=fract(sin(dot(floor(xz*127.),vec2(127.1,311.7)))*43758.5453);
        diffuseColor.rgb*=.88+fleck*.22;
        float wet=(1.-smoothstep(.031,.18,landPos.y-tide))*(1.-smoothstep(.02,.33,landPos.y));
        diffuseColor.rgb*=1.-wet*.27;
        float winter=smoothstep(2.15,3.,season) * smoothstep(tide+.025,tide+.20,landPos.y);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.83,.87,.86),snowCover*winter*.92);
      `);
  };
  return mesh(island,geo,m,0,0,0,false);
}
const skirt=roundSquare(5,.61,28).map(([x,z])=>[x,coastHeight(x,z),z]);
const sidePositions=[], sideColors=[], sideIdx=[];
for(const [i,[x,y,z]] of skirt.entries()){
  const c=wetSand.clone().lerp(stoneB,.36+(Math.sin(x*8+z*7)*.5+.5)*.4);
  sidePositions.push(x,y,z,x,-1.205,z);
  for(let k=0;k<2;k++)sideColors.push(c.r,c.g,c.b);
  const a=i*2,b=(i+1)%skirt.length*2;
  sideIdx.push(a,b,a+1,b,b+1,a+1);
}
const sideGeo=new T.BufferGeometry();
sideGeo.setIndex(sideIdx);
sideGeo.setAttribute('position',new T.Float32BufferAttribute(sidePositions,3));
sideGeo.setAttribute('color',new T.Float32BufferAttribute(sideColors,3));
sideGeo.computeVertexNormals();
mesh(island,sideGeo,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:1}),0,0,0,false);
for(const [w,r,y,h,c] of [[4.99,.61,-1.24,.12,'#827260'],[5.04,.62,-1.17,.115,'#bcab90']]){
  const shape=new T.Shape(roundSquare(w,r,18).map(([x,z])=>new T.Vector2(x,-z)));
  const base=new T.ExtrudeGeometry(shape,{depth:h,bevelEnabled:false});
  mesh(island,base,c,0,y,0).rotation.x=-Math.PI/2;
}

// A single colored static mesh keeps the hundreds of timber and roof pieces inexpensive.
const architecture=group(island), windows=[];
const verm='#a94837', vermLit='#b75942', trim='#e4ba82', bark='#584137', paper='#eadcc0';
const plinth='#9d9682', beam='#644940', roofDark='#493d39', ridge='#383333';
const winterFinish=[];
function post(g,x,z,yTop,thickness=.088){
  const world=g.localToWorld(new T.Vector3(x,0,z));
  const base=coastHeight(world.x,world.z)-.045;
  box(g,thickness,yTop-base+.045,thickness,x,(yTop+base)*.5+.015,z,bark);
}
function roof(g,x,y,z,w,d,h){
  const root=group(g,x,y,z), verts=[], uv=[], indexes=[], sw=28,sd=18;
  for(let j=0;j<=sd;j++)for(let i=0;i<=sw;i++){
    const u=i/sw*2-1,v=j/sd*2-1;
    const k=Math.max(Math.abs(v),Math.max(0,(Math.abs(u)-.35)/.65));
    const yy=h*(1-k)**1.63+Math.abs(u*v)**6*.108;
    verts.push(u*w*.5,yy,v*d*.5);
    uv.push(u,v);
    if(i&&j){const p=j*(sw+1)+i,q=p-sw-1;indexes.push(q-1,p-1,q,q,p-1,p);}
  }
  const geom=new T.BufferGeometry();
  geom.setAttribute('position',new T.Float32BufferAttribute(verts,3));
  geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geom.setIndex(indexes);geom.computeVertexNormals();
  const tile=mesh(root,geom,roofDark,0,0,0);
  winterFinish.push(tile);
  const bottom=mesh(root,geom,new T.MeshStandardMaterial({color:'#b27b51',side:T.BackSide}),0,-.022,0);
  bottom.castShadow=false;
  for(const s of [-1,1]){
    tube(root,[[-w*.5,.105,s*d*.5],[-w*.35,.012,s*d*.5],[0,0,s*d*.5],[w*.35,.012,s*d*.5],[w*.5,.105,s*d*.5]],.025,trim);
    tube(root,[[s*w*.5,.105,-d*.5],[s*w*.5,.004,0],[s*w*.5,.105,d*.5]],.021,trim);
  }
  tube(root,[[-w*.49,.095,0],[-w*.22,h*.91,0],[0,h+.024,0],[w*.22,h*.91,0],[w*.49,.095,0]],.038,ridge);
  for(let j=0;j<Math.round(w*14);j++){
    const u=(j+.5)/Math.round(w*14)*2-1;
    if(Math.abs(u)>.84)continue;
    for(const s of [-1,1]){
      const points=[.12,.26,.46,.67,.86,1].map(t=>{
        const v=s*t, pp=Math.max(t,Math.max(0,(Math.abs(u)-.35)/.65));
        return [u*w*.50,h*(1-pp)**1.63+Math.abs(u*v)**6*.108+.016,v*d*.5];
      });
      tube(root,points,.008,j%3===0?'#776154':'#665248').castShadow=false;
    }
  }
  return root;
}
function platform(g,w,d,y,x=0,z=0){
  box(g,w,.12,d,x,y-.06,z,beam);
  for(let i=0;i<Math.ceil(w/.112);i++){
    const cell=mesh(g,new T.BoxGeometry(.104,.030,d-.020),i%5===0?'#ad805b':'#b98e67',x-w*.5+.054+i*.111,y+.008,z);
    winterFinish.push(cell);
  }
  for(let i=0;i<Math.ceil(w/.52);i++)for(let j=0;j<Math.ceil(d/.59);j++)
    post(g,x-w*.45+i*w*.9/Math.max(1,Math.ceil(w/.52)-1),z-d*.43+j*d*.86/Math.max(1,Math.ceil(d/.59)-1),y-.08);
}
function panel(g,cx,y,front,w,h){
  const luminous=new T.MeshStandardMaterial({color:'#f0ddac',roughness:.82,emissive:'#ff9c47',emissiveIntensity:.33});
  mesh(g,new T.BoxGeometry(w,h,.025),luminous,cx,y,front,false);
  windows.push(luminous);
  for(let j=0;j<7;j++)box(g,.015,h,.023,cx+(j-3)*w/6,y,front+.027,beam);
  for(let j=0;j<5;j++)box(g,w,.015,.023,cx,y+(j-2)*h/4,front+.027,beam);
}
function hall(x,z,w,d,deck,height,roofH){
  const g=group(architecture,x,0,z);
  platform(g,w+.49,d+.40,deck);
  box(g,w,height,d,0,deck+height*.5,0,paper);
  for(const xx of [-w*.5,0,w*.5]){
    for(const zz of [-d*.51,d*.51]) box(g,.093,height+.08,.093,xx,deck+height*.5,zz,verm);
  }
  for(const yy of [deck+.16,deck+height*.81,deck+height]){
    box(g,w+.21,.064,d+.081,0,yy,0,verm);
  }
  panel(g,-w*.244,deck+height*.48,d*.512,w*.42,height*.56);
  panel(g,w*.244,deck+height*.48,d*.512,w*.42,height*.56);
  for(const s of [-1,1]) for(const zz of [-d*.31,0,d*.31])
    box(g,.076,height,.079,s*w*.506,deck+height*.51,zz,vermLit);
  roof(g,0,deck+height+.038,0,w+.64,d+.65,roofH);
  return g;
}
hall(0,-1.22,2.82,1.56,.48,1.04,.57);
hall(0,-.17,1.92,1.0,.45,.72,.32);
const front=group(architecture,0,0,.74);
platform(front,2.41,1.17,.322);
for(const x of [-1.15,1.15]){
  box(front,.05,.066,1.16,x,.60,0,vermLit);
  for(let i=0;i<7;i++) box(front,.042,.29,.045,x,.469,-.5+i*.167,verm);
}
for(const s of [-1,1]) {
  box(front,.60,.057,.5,s*.86,.605,.61,vermLit).scale.z=.13;
  for(let j=0;j<5;j++) box(front,.041,.30,.045,s*(.59+j*.139),.464,.61,verm);
}
for(let i=0;i<3;i++) box(front,.83,.080+i*.065,.14,0,.115+i*.043,.89-i*.134,'#9e7b5e');
function gallery(ax,az,bx,bz){
  const dx=bx-ax,dz=bz-az,len=Math.hypot(dx,dz);
  const g=group(architecture,(ax+bx)*.5,0,(az+bz)*.5);
  g.rotation.y=-Math.atan2(dz,dx);
  platform(g,len+.08,.57,.37);
  for(let i=0;i<=Math.ceil(len/.39);i++){
    const x=(i/Math.ceil(len/.39)-.5)*len;
    for(const z of [-.24,.24])box(g,.064,.63,.076,x,.693,z,verm);
  }
  for(const z of [-.249,.249]){
    box(g,len+.06,.065,.071,0,.55,z,vermLit);
    box(g,len+.10,.068,.084,0,.986,z,verm);
  }
  roof(g,0,1.005,0,len+.17,.77,.215);
}
for(const s of [-1,1]){
  gallery(s*1.07,-.65,s*2.84,-.63);
  gallery(s*2.84,-.63,s*3.16,-1.66);
}

const gate=group(architecture,0,-.26,2.20);
for(const s of [-1,1]){
  cylinder(gate,.107,.161,1.86,s*.773,.98,0,vermLit,18).rotation.z=s*.052;
  cylinder(gate,.168,.176,.37,s*.814,.207,0,'#343538',14);
  for(const z of [-.46,.46]){
    cylinder(gate,.082,.104,.83,s*.817,.41,z,verm,12);
    cylinder(gate,.119,.114,.085,s*.817,.867,z,'#373431');
    for(const y of [.37,.68]) box(gate,.112,.083,.53,s*.819,y,z*.55,vermLit);
  }
}
box(gate,2.13,.126,.171,0,1.499,0,verm);
box(gate,.255,.412,.125,0,1.693,0,vermLit);
box(gate,.164,.234,.026,0,1.702,.078,'#49352f');
for(const [w,d,y,h,c] of [[2.49,.24,1.918,.115,vermLit],[2.60,.30,2.018,.079,'#312f30']]){
  const q=new T.Shape();
  q.moveTo(-w/2,.118);q.quadraticCurveTo(0,-.116,w/2,.118);
  q.lineTo(w/2,.118+h);q.quadraticCurveTo(0,-.116+h,-w/2,.118+h);q.closePath();
  const curved=mesh(gate,new T.ExtrudeGeometry(q,{depth:d,bevelThickness:.013,bevelSize:.013,bevelSegments:2}),c,0,y,-d*.5);
  curved.castShadow=true;
}

const pagoda=group(architecture,1.65,1.31,-2.78);
box(pagoda,1.01,.155,.90,0,.07,0,plinth);
for(let i=0;i<5;i++){
  const w=.86-i*.11,y=.13+i*.42;
  box(pagoda,w,.36,w,0,y+.18,0,paper);
  for(const t of [-1,1]) for(const s of [-1,1])
    box(pagoda,.062,.35,.059,t*w*.452,y+.186,s*w*.453,vermLit);
  for(const h of [.061,.312,.36]) box(pagoda,w+.065,.053,w+.065,0,y+h,0,verm);
  for(const s of [-1,1]){
    box(pagoda,.15,.155,.035,0,y+.178,w*.51*s,beam);
    box(pagoda,.159,.025,.048,0,y+.248,w*.51*s,trim);
  }
  for(const x of [-.32,0,.32]) for(const z of [-.32,.32])
    box(pagoda,.085,.084,.084,x*w/.86,y+.344,z*w/.86,'#8a5441');
  roof(pagoda,0,y+.36,0,w+.35,w+.35,.176);
}
const bronze='#777e68';
cylinder(pagoda,.019,.051,.49,0,2.52,0,bronze,12);
for(let i=0;i<7;i++)cylinder(pagoda,.065-i*.004,.068-i*.004,.021,0,2.39+i*.046,0,bronze,12);
pebble(pagoda,.044,.056,.044,0,2.768,0,'#9a936e');

function lantern(x,z,y){
  const g=group(architecture,x,y,z);
  for(const [r1,r2,h,j] of [[.120,.147,.074,.038],[.056,.073,.23,.184],[.115,.101,.075,.327],[.115,.118,.083,.476],[.028,.15,.112,.542]])
    cylinder(g,r1,r2,h,0,j,0,plinth,6);
  const lamp=new T.MeshStandardMaterial({color:'#ffd391',emissive:'#ff9f38',emissiveIntensity:.36});
  cylinder(g,.073,.073,.115,0,.403,0,lamp,6);
  windows.push(lamp);
  for(let i=0;i<6;i++){
    const a=i*TAU/6;
    box(g,.022,.13,.019,.072*Math.cos(a),.398,.072*Math.sin(a),'#726a5d');
  }
  pebble(g,.036,.047,.036,0,.613,0,'#9e9987');
}
for(const s of [-1,1]){
  lantern(s*1.04,.96,.32); lantern(s*1.47,-1.63,Math.max(.41,coastHeight(s*1.47,-1.63)));
  lantern(s*2.89,-1.58,coastHeight(s*2.89,-1.58));
}

architecture.updateMatrixWorld(true);
const staticParts=[];
const finishes=new Set(winterFinish);
architecture.traverse(o=>{
  if(!o.isMesh)return;
  if(windows.includes(o.material))return;
  const geo=(o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone());
  geo.applyMatrix4(o.matrixWorld);
  for(const key of Object.keys(geo.attributes)) if(!['position','normal'].includes(key))geo.deleteAttribute(key);
  const tint=o.material.color;
  if(!tint)return;
  const n=geo.attributes.position.count;
  const rgb=new Float32Array(n*3);
  const coverage=new Float32Array(n).fill(finishes.has(o)?1:0);
  for(let i=0;i<n;i++){rgb[i*3]=tint.r;rgb[i*3+1]=tint.g;rgb[i*3+2]=tint.b;}
  geo.setAttribute('color',new T.BufferAttribute(rgb,3));
  geo.setAttribute('snowMask',new T.BufferAttribute(coverage,1));
  staticParts.push(geo);
  o.visible=false;
});
const built=mergeGeometries(staticParts);
for(const part of staticParts)part.dispose();
const buildMat=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.85});
buildMat.onBeforeCompile=s=>{
  s.uniforms.season=foliageSeason;
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute float snowMask; varying float builtSnow;')
    .replace('#include <begin_vertex>','#include <begin_vertex>\nbuiltSnow=snowMask*smoothstep(.40,.94,normal.y);');
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying float builtSnow; uniform float season;')
    .replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.rgb=mix(diffuseColor.rgb,vec3(.84,.87,.87),builtSnow*.93*smoothstep(2.15,3.,season));');
};
mesh(island,built,buildMat,0,0,0);
const rocks=[];
for(let i=0;i<128;i++){
  const s=i%2===0?-1:1;
  const x=s*(2.59+pr()*1.78),z=.03+pr()*2.82;
  const y=coastHeight(x,z);
  const width=.065+pr()**4*.50;
  const r=pebble(island,width,width*.54,width*.77,x,y+width*.12,z,['#898379','#a7a18c','#b6ab95','#776e65'][i%4],i%3!==0);
  r.rotation.set(.17*pr(),pr()*TAU,(pr()-.5)*.7);
  if(i%3!==2)rocks.push(r);
}
for(const s of [-1,1]){
  for(let i=0;i<13;i++){
    const x=s*(3.07+pr()*1.22),z=1.02+pr()*.99;
    const q=.17+pr()*.33,y=coastHeight(x,z);
    const rock=pebble(island,q,q*.64,q*.73,x,y+.01,z,i%2?'#9c9682':'#77736a',true);
    rock.rotation.set(-.3,pr()*TAU,.18);
    rocks.push(rock);
  }
}

const canopySpecs=[], featured=[];
function plant(x,z,y,h,kind,visibleTrunk){
  const sway=(pr()-.5)*.43*h;
  const layers=visibleTrunk?10:3+Math.floor(pr()*2);
  if(visibleTrunk){
    const b=[x,y,z], a=[x+sway*.3,y+h*.4,z-.1*h], tip=[x+sway,y+h*.95,z-.21*h];
    branch(island,b,a,h*.116,'#654e3e',.63);
    branch(island,a,tip,h*.073,'#6e5541',.50);
    for(let j=0;j<5;j++){
      const q=j*2.4, upper=y+h*(.6+j*.085), r=h*(kind===3?.53:.44);
      const end=[x+sway*.5+Math.cos(q)*r,upper,z+Math.sin(q)*r];
      branch(island,a,end,h*.042,'#6d5647',.3);
    }
  }
  for(let j=0;j<layers;j++){
    const a=j*2.399, s=visibleTrunk ? h*(.29+j%3*.07) : h*.52;
    const x1=x+sway*.70+Math.cos(a)*s*(j===0?.12:.87);
    const z1=z+Math.sin(a)*s;
    const y1=y+h*(j===0?.95:.62+pr()*.30);
    canopySpecs.push([x1,y1,z1,s*(.7+pr()*.41),s*(kind===3?.30:.79),s*.83,kind,pr(),visibleTrunk?1:.81+pr()*.17]);
  }
  if(kind===1||kind===2)featured.push([x,y+h*.9,z,kind]);
}

for(let i=0;i<3200&&canopySpecs.length<(touch?2620:4230);i++){
  const x=(pr()-.5)*8.8,z=-4.70+pr()*3.68;
  const y=coastHeight(x,z);
  if(Math.hypot((x-1.65)/.87,(z+2.78)/.71)<1.06 || y<.40 || (Math.abs(x)<1.68&&z>-2.02))continue;
  const kind=y>1.87||i%11===0?3 : z>-2.37&&i%5===0 ?1:i%7===0?2:0;
  const h=.22+pr()*.40;
  plant(x,z,y,h,kind,false);
}
[[ -2.26,-1.36,.93,1],[-3.44,-1.90,1.17,1],[-3.63,-.16,1.21,1],[2.60,-1.55,1.00,1],
 [3.65,-1.81,1.06,1],[-4.06,1.53,1.15,3],[-3.54,2.29,.72,3],[3.66,1.50,1.23,3],[4.10,2.02,.67,3],
 [-2.63,-2.77,1.22,2],[.63,-3.77,1.10,2],[3.49,-3.17,1.01,2]].forEach(([x,z,h,kind])=>plant(x,z,coastHeight(x,z),h,kind,true));
const crownGeometry=new T.IcosahedronGeometry(1,touch?1:2);
const crownStyle=new Float32Array(canopySpecs.length*3);
for(let i=0;i<canopySpecs.length;i++)crownStyle.set(canopySpecs[i].slice(6),i*3);
crownGeometry.setAttribute('crownStyle',new T.InstancedBufferAttribute(crownStyle,3));
const crownMat=new T.MeshStandardMaterial({color:'#fff',roughness:.96});
const treeUniforms=shadeColor(treeColors);
const breeze={value:0};
crownMat.onBeforeCompile=s=>{
  s.uniforms.season=foliageSeason;
  s.uniforms.breeze=breeze;
  treeUniforms.forEach((row,i)=>s.uniforms['palette'+i]={value:row});
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec3 crownStyle; varying vec3 treeData,leafPos; uniform float season,breeze;')
    .replace('#include <begin_vertex>',`#include <begin_vertex>
      treeData=crownStyle; leafPos=position;
      float snow=smoothstep(2.01,3.,season)*(1.-step(2.5,crownStyle.x));
      transformed*= (1.-.38*snow)*(1.+.125*sin(position.x*7.+position.y*10.)*sin(position.z*8.-position.y*6.));
      transformed.x+=sin(breeze*.94+crownStyle.y*11.)*position.y*.04;
    `);
  s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
    varying vec3 treeData,leafPos; uniform float season; uniform vec3 palette0[4],palette1[4],palette2[4],palette3[4];
    vec3 choose(int j){return treeData.x<.5?palette0[j]:treeData.x<1.5?palette1[j]:treeData.x<2.5?palette2[j]:palette3[j];}
  `).replace('#include <color_fragment>',`#include <color_fragment>
    float grind=sin(leafPos.x*37.+leafPos.z*48.)*sin(leafPos.y*37.-leafPos.z*32.);
    vec3 toon=mix(choose(int(floor(season))),choose(min(3,int(floor(season))+1)),fract(season));
    toon*=treeData.z*(.77+.22*smoothstep(-.17,.80,leafPos.y)+.14*treeData.y+.055*grind);
    diffuseColor.rgb=mix(toon,vec3(.83,.85,.83),smoothstep(2.2,3.,season)*smoothstep(.32,.87,leafPos.y));
  `);
};
const grove=new T.InstancedMesh(crownGeometry,crownMat,canopySpecs.length);
const dummy=new T.Object3D();
for(const [i,[x,y,z,sx,sy,sz,kind,seed]] of canopySpecs.entries()){
  dummy.position.set(x,y,z);dummy.scale.set(sx,sy,sz);dummy.rotation.set(0,seed*TAU,(seed-.5)*.22);
  dummy.updateMatrix();grove.setMatrixAt(i,dummy.matrix);
}
grove.castShadow=true;grove.receiveShadow=true;island.add(grove);

const rocksWinter=rocks.map(r=>[r,r.material.color.clone()]);
const umber=color('#f2f1e5');
const warmLights=[[0,1.08,-.19,4.9],[.1,.77,1.0,2.6],[0,.9,2.25,2.8]].map(([x,y,z,intensity])=>{
  const lamp=new T.PointLight('#ffb265',0,2.35,2);
  lamp.position.set(x,y,z);scene.add(lamp);
  return [lamp,intensity];
});

const state={
  season:0, seasonGoal:0, tide:0, tideGoal:0, time:405, tint:'#378f9a',
  wave:1,ripple:1.1,clarity:.72,caustic:1,azimuth:-37,tilt:.22,particles:true,sunset:.45,
};
const tideEffects=createTide({scene,renderer,camera,canvas:renderer.domElement,state,touch,reduced,featured});
const $=id=>document.getElementById(id);
const seasons=['Spring','Summer','Autumn','Winter'];
let last=0,elapsed=0,frames=0,lastReport=0,previousMeasurement=0;
function setSeason(next){state.seasonGoal=next;$('season-select').value=next;$('season').querySelector('span').textContent=seasons[next];updateReadout();}
function setTide(next){
  state.tideGoal=next;
  const low=next<-.34;
  $('tide-height').value=next;
  $('tide').setAttribute('aria-pressed',String(low));
  $('tide').querySelector('span').textContent=low?'Low tide':'High tide';
}
function updateReadout(){
  const minutes=660+state.time, time=`${Math.floor(minutes/60)}:${String(minutes%60).padStart(2,'0')}`;
  $('clock').textContent=time;
  $('status').textContent=seasons[state.seasonGoal]+' · '+time;
  document.documentElement.toggleAttribute('data-night',state.time>=474);
}
function setPanel(open){
  $('panel').hidden=!open;
  $('tune').setAttribute('aria-expanded',String(open));
  if(open)$('close-panel').focus();
  else $('tune').focus();
}
function setSun(){
  const f=state.time/490,dusk=T.MathUtils.smoothstep(f,.82,1);
  state.sunset=dusk;
  const angle=T.MathUtils.degToRad(state.azimuth), height=lerp(1.20,.31,f);
  sun.position.set(Math.sin(angle)*Math.cos(height)*12,Math.sin(height)*12,Math.cos(angle)*Math.cos(height)*12);
  sun.color.set('#fffbeb').lerp(color('#ffc799'),Math.pow(f,1.6));
  sun.intensity=lerp(2.53,1.45,dusk);
  hemi.color.set('#f1f8f2').lerp(color('#a3b7d6'),dusk*.65);
  hemi.intensity=lerp(1.95,1.22,dusk);
  for(const w of windows)w.emissiveIntensity=.13+dusk*1.75;
  for(const [lamp,max] of warmLights)lamp.intensity=dusk*max;
  renderer.shadowMap.needsUpdate=true;
  updateReadout();
}
$('season').addEventListener('click',()=>setSeason((state.seasonGoal+1)%4));
$('season-select').addEventListener('change',e=>setSeason(+e.target.value));
$('tide').addEventListener('click',()=>setTide(state.tideGoal<-.34?0:-.55));
$('tide-height').addEventListener('input',e=>setTide(+e.target.value));
$('tune').addEventListener('click',()=>setPanel($('panel').hidden));
$('close-panel').addEventListener('click',()=>setPanel(false));
addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('panel').hidden)setPanel(false);});
$('reset').addEventListener('click',()=>controls.reset());
$('fullscreen').addEventListener('click',async()=>{
  try{
    if(document.fullscreenElement)await document.exitFullscreen();
    else if(document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen();
  }catch{
    $('fullscreen').setAttribute('title','Fullscreen is unavailable in this frame');
  }
});
for(const [id,key] of [['waves','wave'],['ripples','ripple'],['clarity','clarity'],['caustics','caustic'],['tilt','tilt']])
  $(id).addEventListener('input',e=>{state[key]=+e.target.value;});
$('water-color').addEventListener('input',e=>{state.tint=e.target.value;});
$('particles').addEventListener('change',e=>{state.particles=e.target.checked;});
for(const [id,key] of [['time','time'],['sun-angle','azimuth']])
  $(id).addEventListener('input',e=>{state[key]=+e.target.value;setSun();});
setSun();
const freeze=new URLSearchParams(location.search).has('still');
const enter=!reduced&&!freeze;
if(enter){state.tide=-.62;camera.zoom=.88;camera.updateProjectionMatrix();}
start(t=>{
  const delta=Math.min(.05,Math.max(0,t-last));
  last=t;
  elapsed+=delta;
  const factor=1-Math.exp(-delta*(reduced?25:5));
  state.season=lerp(state.season,state.seasonGoal,factor);
  state.tide=lerp(state.tide,state.tideGoal,factor);
  if(enter&&elapsed<1.27) {
    camera.zoom=lerp(.88,1,T.MathUtils.smoothstep(elapsed,0,1.27));
    camera.updateProjectionMatrix();
  }
  foliageSeason.value=state.season;
  terrainTide.value=state.tide;
  breeze.value=reduced?0:t;
  const snowfall=T.MathUtils.smoothstep(state.season,2.22,3);
  for(const [rock,tone] of rocksWinter){
    if(rock.material.userData.snowframe!==t){
      rock.material.color.copy(tone).lerp(umber,snowfall*.46);
      rock.material.userData.snowframe=t;
    }
  }
  tideEffects.update(t,delta);
  renderer.domElement.dataset.tide=state.tide.toFixed(2);
  renderer.domElement.dataset.season=state.season.toFixed(2);
  frames++;
  if(t-lastReport>2){
    const fps=Math.round(frames/(t-lastReport));
    $('fps').textContent=fps+' FPS';
    if(fps<28&&previousMeasurement>0)tideEffects.reduceResolution();
    previousMeasurement=fps;
    lastReport=t;frames=0;
  }
},tideEffects.draw);
