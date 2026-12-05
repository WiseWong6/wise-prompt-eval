import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { T, stage, modelLibrary, canvasTexture, rng } from './common.js';

const { scene, camera, start } = stage({
  label: '春天的富士山、樱花与环湖公路微缩模型。可拖拽旋转，滚轮或双指缩放。',
  background: '#b5dbea', cameraPosition: [7.0, 12.9, 17.0], target: [0, 1.30, 0], size: 16.3,
});
const { mesh, mat, box, group, pebble, cylinder, branch, tube } = modelLibrary();
const root=group(scene), random=rng(522), TAU=2*Math.PI;
const leaves=[], clouds=[], birds=[];
const sky=canvasTexture(4,512,c=>{
  const g=c.createLinearGradient(0,0,0,512);
  g.addColorStop(0,'#8ec4e8');g.addColorStop(.58,'#c3e6ee');g.addColorStop(1,'#e0f3e9');
  c.fillStyle=g;c.fillRect(0,0,4,512);
});
scene.background=sky;

scene.add(new T.HemisphereLight('#f6faff','#859192',2.1));
const sun=new T.DirectionalLight('#fff9ed',1.9);
sun.position.set(-5,11,8);
sun.castShadow=true;
Object.assign(sun.shadow.camera,{left:-9,right:9,top:9,bottom:-9,far:34});
sun.shadow.mapSize.set(2048,2048);
sun.shadow.normalBias=.036;
scene.add(sun);

function layer(w,h,y,c){
  mesh(root,new RoundedBoxGeometry(w,h,w,2,.066),c,0,y,0);
}
layer(12.82,.16,-.91,'#56695e');
layer(12.72,.51,-.59,'#86765f');
layer(12.76,.26,-.222,'#a99270');
layer(12.78,.115,-.053,'#82975a');
for(const s of [-1,1]) {
  for(let i=0;i<76;i++){
    const x=(random()-.5)*12.54, y=-.27-random()*.53;
    const c=i%3===0?'#7e715f':i%3===1?'#a89777':'#938262';
    const w=.11+random()*.48,h=.021+random()*.028;
    box(root,w,h,.013,x,y,s*6.378,c,false);
    box(root,.013,h,w,s*6.378,y,x,c,false);
  }
}

const lakeZ=1.69;
function shore(a){
  return 1+.058*Math.sin(a*3-.7)+.025*Math.cos(a*5+1.2)+.018*Math.sin(a*8);
}
function waterline(a,scale=1){
  const r=shore(a)*scale;
  return [Math.cos(a)*3.66*r,lakeZ+Math.sin(a)*2.62*r];
}
const segs=144;
function flatGeometry(outline,holes=[]){
  const path=new T.Shape(outline.map(([x,z])=>new T.Vector2(x,-z)));
  path.holes=holes.map(hole=>new T.Path(hole.map(([x,z])=>new T.Vector2(x,-z))));
  return new T.ShapeGeometry(path);
}
function loop(callback){
  return Array.from({length:segs},(_,i)=>callback(TAU*i/segs));
}
function flat(g,geometry,material,y){
  const o=mesh(g,geometry,material,0,y,0,false);
  o.rotation.x=-Math.PI/2;
  return o;
}
const land=flatGeometry([[-6.38,-6.38],[6.38,-6.38],[6.38,6.38],[-6.38,6.38]],[loop(a=>waterline(a,1.095))]);
const grassTexture=canvasTexture(512,512,c=>{
  c.fillStyle='#9db970';c.fillRect(0,0,512,512);
  for(let i=0;i<290;i++){
    const x=random()*512,y=random()*512,r=5+random()*40;
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,i%2?'#c7cc6f35':'#577d5438');g.addColorStop(1,'#96ac6d00');
    c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);
  }
  for(let i=0;i<14000;i++){
    c.fillStyle=i%2?'#b6d29830':'#576d3d20';
    c.fillRect(random()*512,random()*512,1,1);
  }
});
grassTexture.repeat.set(1/12.76,1/12.76);
grassTexture.offset.set(.5,.5);
flat(root,land,new T.MeshStandardMaterial({map:grassTexture,roughness:1}),.055);
for(const [outer,inner,y,c] of [
  [1.098,1.051,.054,'#aab47c'],[1.054,1.020,.049,'#c5c399'],
  [1.023,.998,.043,'#d2cba0'],[1.001,.966,.041,'#9bd1b8'],
]){
  flat(root,flatGeometry(loop(a=>waterline(a,outer)),[loop(a=>waterline(a,inner))]),c,y);
}
const reflectShader={
  name:'SpringLake',
  uniforms:{tDiffuse:{value:null},textureMatrix:{value:new T.Matrix4()},time:{value:0}},
  vertexShader:`
    uniform mat4 textureMatrix;
    varying vec4 mirrorUV;
    varying vec2 lakeUV;
    void main(){
      lakeUV=vec2(position.x,-position.y-1.69);
      mirrorUV=textureMatrix*vec4(position,1.0);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
    }`,
  fragmentShader:`
    uniform sampler2D tDiffuse;
    uniform float time;
    varying vec4 mirrorUV;
    varying vec2 lakeUV;
    void main(){
      vec2 q=lakeUV;
      float a=atan(q.y/2.62,q.x/3.66);
      float r=length(q/vec2(3.66,2.62))/(1.+.058*sin(a*3.-.7)+.025*cos(a*5.+1.2)+.018*sin(a*8.));
      vec2 uv=mirrorUV.xy/mirrorUV.w;
      float flow=sin(q.y*19.+q.x*4.-time*1.8)+.55*sin(q.y*29.-q.x*6.+time*1.3);
      uv+=vec2(.0035,.0019)*flow;
      vec3 mirror=.50*texture2D(tDiffuse,uv).rgb+
        .25*(texture2D(tDiffuse,uv+vec2(.006,0.)).rgb+texture2D(tDiffuse,uv-vec2(.006,0.)).rgb);
      vec3 skyWater=vec3(.048,.47,.62);
      vec3 shallows=vec3(.28,.72,.61);
      vec3 water=mix(skyWater,shallows,smoothstep(.58,.99,r));
      water=mix(water,mirror*vec3(.58,.85,.95),.59*(1.-.5*smoothstep(.70,.99,r)));
      float grain=sin(q.y*24.+sin(q.x*3.8+time*.6)*1.5-time*2.6);
      float glare=smoothstep(.955,.998,grain)*smoothstep(.13,.91,sin(q.x*7.1+q.y*9.1+time*.85));
      float edge=exp(-pow((r-.971)/.006,2.));
      water=mix(water,vec3(.81,.96,.91),glare*.24+edge*.33);
      gl_FragColor=vec4(water,1.0);
      #include <colorspace_fragment>
    }`,
};
const waterY=.044;
const renderTarget=new T.WebGLRenderTarget(620,420,{type:T.HalfFloatType});
const mirrorCamera=camera.clone();
const mirrorMaterial=new T.ShaderMaterial(reflectShader);
mirrorMaterial.uniforms.tDiffuse.value=renderTarget.texture;
const mirrorPlane=[new T.Plane(new T.Vector3(0,1,0),-waterY-.002)];
const bias=new T.Matrix4().set(.5,0,0,.5, 0,.5,0,.5, 0,0,.5,.5, 0,0,0,1);
const look=new T.Vector3();
const water=flat(root,flatGeometry(loop(a=>waterline(a,1.001))),mirrorMaterial,waterY);
water.onBeforeRender=(renderer,view,activeCamera)=>{
  if(activeCamera.position.y<=waterY)return;
  mirrorCamera.position.copy(activeCamera.position);
  mirrorCamera.position.y=2*waterY-activeCamera.position.y;
  activeCamera.getWorldDirection(look);
  look.y=-look.y;
  mirrorCamera.up.setFromMatrixColumn(activeCamera.matrixWorld,1);
  mirrorCamera.up.y=-mirrorCamera.up.y;
  mirrorCamera.lookAt(look.add(mirrorCamera.position));
  mirrorCamera.updateMatrixWorld();
  mirrorCamera.projectionMatrix.copy(activeCamera.projectionMatrix);
  mirrorMaterial.uniforms.textureMatrix.value.copy(bias)
    .multiply(mirrorCamera.projectionMatrix).multiply(mirrorCamera.matrixWorldInverse)
    .multiply(water.matrixWorld);
  const previousTarget=renderer.getRenderTarget();
  const previousClippingPlanes=renderer.clippingPlanes;
  const updateShadows=renderer.shadowMap.autoUpdate;
  water.visible=false;
  renderer.clippingPlanes=mirrorPlane;
  renderer.shadowMap.autoUpdate=false;
  renderer.setRenderTarget(renderTarget);
  renderer.render(view,mirrorCamera);
  renderer.setRenderTarget(previousTarget);
  renderer.shadowMap.autoUpdate=updateShadows;
  renderer.clippingPlanes=previousClippingPlanes;
  water.visible=true;
};

const stone=['#9ca796','#919c93','#bdc1a3','#8f9d88'];
for(let i=0;i<145;i++){
  const a=TAU*i/145, scale=1.007+random()*.121;
  const [x,z]=waterline(a,scale);
  const size=.032+random()**3*.116;
  pebble(root,size*1.40,size*.6,size,x,.05+size*.25,z,stone[i%4],i%3===0).rotation.y=random()*TAU;
  if(i%7===0){
    for(let k=0;k<4;k++) {
      const dx=(random()-.5)*.20,dz=(random()-.5)*.15;
      branch(root,[x,.04,z],[x+dx,.12+random()*.16,z+dz],.012,'#658d61',.16);
    }
  }
}

function roadAt(a,offset=0){
  const bump=.103*Math.sin(a*3-.5)+.037*Math.cos(a*5);
  return [Math.cos(a)*(4.54+bump+offset),lakeZ+Math.sin(a)*(3.39+bump+offset)];
}
function annulus(center,halfWidth){
  return flatGeometry(loop(a=>roadAt(a,center+halfWidth)),[loop(a=>roadAt(a,center-halfWidth))]);
}
flat(root,annulus(0,.465),'#a8ad86',.067);
const roadDust = canvasTexture(256,256,c=>{
  c.fillStyle='#818c91';c.fillRect(0,0,256,256);
  for(let i=0;i<5600;i++){
    c.fillStyle=i%2?'#d7dce53d':'#525d672a';
    c.fillRect(random()*256,random()*256,1.3,1);
  }
});
roadDust.repeat.set(.3,.3);
roadDust.wrapS=roadDust.wrapT=T.RepeatWrapping;
flat(root,annulus(0,.38),new T.MeshStandardMaterial({map:roadDust,roughness:1}),.081);
for(const offset of [-.335,.335]) flat(root,annulus(offset,.011),'#edf3e9',.086);
for(let i=0;i<76;i++){
  const a=(i+.5)*TAU/76;
  const [x,z]=roadAt(a);
  const [x1,z1]=roadAt(a+.01);
  const line=box(root,.157,.005,.027,x,.089,z,'#fff9dd',false);
  line.rotation.y=-Math.atan2(z1-z,x1-x);
}
for(const [a0,a1] of [[-.21,.79],[1.02,2.24],[2.42,3.20]]){
  tube(root,Array.from({length:21},(_,i)=>{
    const [x,z]=roadAt(T.MathUtils.lerp(a0,a1,i/20),-.49);
    return [x,.28,z];
  }),.023,'#b8c2bc');
  for(let a=a0;a<=a1+.001;a+=.08){
    const [x,z]=roadAt(a,-.49);
    cylinder(root,.021,.024,.22,x,.17,z,'#858f8b',6);
  }
}
for(let i=0;i<22;i++){
  const [x,z]=roadAt(i*TAU/22,.476);
  box(root,.059,.20,.060,x,.164,z,'#e4ddbf',false);
  box(root,.064,.043,.065,x,.24,z,'#db9170',false);
}
for(const a of [.92,2.4,4.3,5.9]){
  const [x,z]=roadAt(a,.5);
  branch(root,[x,.09,z],[x,.75,z],.028,'#617f79',.65);
  branch(root,[x,.72,z],[x*.97,.79,z*.94],.021,'#607b77',.9);
  box(root,.15,.057,.089,x*.97,.775,z*.94,'#627c78');
  box(root,.118,.011,.070,x*.97,.744,z*.94,'#fff2cf',false);
}

// Mt Fuji's profile, gullies, and snow boundary are sampled independently.
const mountain=group(root,-.67,.045,-3.87);
const counts={rings:66,sides:120};
const ridge=a=>.62*Math.sin(a*9)+.31*Math.cos(a*16+.6)+.18*Math.sin(a*24-1);
function profile(r,a){
  const truncated=4.93*Math.max(0,1-Math.max(0,r-.121)/.879)**1.96;
  const shelf=.12*Math.exp(-((r-.82)**2)/.040);
  const valley=.36*ridge(a)*Math.sin(Math.PI*r)**.95;
  return Math.max(.006,(truncated+shelf)*(1-r**16)+valley*(1-r)+.16*Math.sin(a*3+2)*Math.sin(Math.PI*r));
}
const snowline=a=>.341+.047*Math.sin(a*6+.1)+.032*Math.cos(a*11+.48)+.016*Math.cos(a*19);
const high=new T.Color('#5c7c9e'), low=new T.Color('#4b72a1');
const valleyColor=new T.Color('#305882'), apron=new T.Color('#82946d');
const snow=new T.Color('#fbf6e7'), ice=new T.Color('#abbfd5');
const vertices=[], indices=[], colors=[];
for(let i=0;i<=counts.rings;i++){
  const r=Math.max(.0005,i/counts.rings);
  for(let j=0;j<=counts.sides;j++){
    const a=j/counts.sides*TAU;
    const flare=1+.034*Math.sin(a*5)+.017*Math.cos(a*11);
    const rx=(r*3.83)*flare*Math.cos(a), rz=(r*2.40)*flare*Math.sin(a);
    const y=profile(r,a)-(1-T.MathUtils.smoothstep(r,.018,.121))*.18;
    vertices.push(rx,y,rz);
    const c=low.clone().lerp(high,1-r).lerp(valleyColor,.25+.22*ridge(a));
    c.lerp(apron,T.MathUtils.smoothstep(r,.75,.98)*.88);
    const whiten=1-T.MathUtils.smoothstep(r,snowline(a)-.017,snowline(a)+.012);
    const frozen=snow.clone().lerp(ice,(.43+.34*ridge(a))*T.MathUtils.smoothstep(r,.13,.43));
    c.lerp(frozen,whiten);
    colors.push(c.r,c.g,c.b);
    if(i>0&&j>0){
      const pos=i*(counts.sides+1)+j, prev=pos-counts.sides-1;
      indices.push(prev-1,prev,pos-1,prev,pos,pos-1);
    }
  }
}
const volcano=new T.BufferGeometry();
volcano.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
volcano.setAttribute('color',new T.Float32BufferAttribute(colors,3));
volcano.setIndex(indices);
volcano.computeVertexNormals();
const ramp=new T.DataTexture(new Uint8Array([88,142,190,230,255]),5,1,T.RedFormat);
ramp.minFilter=ramp.magFilter=T.NearestFilter;
ramp.needsUpdate=true;
const mountainInk=new T.MeshBasicMaterial({color:'#406782',side:T.BackSide});
const outline=mesh(mountain,volcano,mountainInk,0,-.022,0,false);
outline.scale.set(1.012,.997,1.012);
mesh(mountain,volcano,new T.MeshToonMaterial({vertexColors:true,gradientMap:ramp}),0,0,0);
for(let j=0;j<17;j++){
  const a=(j+.18)*TAU/17;
  const points=Array.from({length:8},(_,k)=>{
    const r=.43+k*.037,b=a+.025*Math.sin(k*.52+j);
    const f=1+.034*Math.sin(b*5)+.017*Math.cos(b*11);
    return [r*3.83*f*Math.cos(b),profile(r,b)+.012,r*2.40*f*Math.sin(b)];
  });
  tube(mountain,points,.008,'#526d88').castShadow=false;
}

function cherry(x,z,scale,seed){
  const g=group(root,x,.065,z);g.scale.setScalar(scale);
  const pr=rng(seed), bark='#725c5a';
  const base=[-.13,.07,.02], hinge=[.09,.73,.03], top=[-.13,1.30,-.09];
  branch(g,base,hinge,.132,bark,.65);
  branch(g,hinge,top,.087,bark,.50);
  const directions=[[-.63,1.35,.14],[.63,1.45,-.10],[.08,1.81,.13],[-.37,1.71,-.38],[.46,1.31,.33]];
  const tones=['#ce7f9b','#e395af','#efa7bc','#f6bac7','#f9d8d6','#fce2de'];
  for(const [i,tip] of directions.entries()){
    tip[0]+=(pr()-.5)*.25;tip[1]+=(pr()-.5)*.18;
    const elbow=[tip[0]*.47,.96+pr()*.18,tip[2]*.43];
    branch(g,i%2?hinge:top,elbow,.076,bark,.57);
    branch(g,elbow,tip,.043,bark,.30);
    const tuft=group(g,...tip);leaves.push(tuft);
    for(let k=0;k<16;k++){
      const a=pr()*TAU,r=Math.sqrt(pr())*.50;
      const w=.14+pr()*.13, y=pr()*.21+(1-r)*.13;
      pebble(tuft,w*1.29,w*.77,w*1.06,Math.cos(a)*r,y,Math.sin(a)*r,tones[Math.min(5,Math.floor(pr()*4+y*5))],k%4===0)
        .rotation.z=(pr()-.5)*.43;
      if(k%4===0){
        for(let l=0;l<4;l++){
          const dx=(pr()-.5)*.22,dz=(pr()-.5)*.16;
          pebble(tuft,.038,.024,.030,Math.cos(a)*r+dx,y+w*.68,Math.sin(a)*r+dz,l%2?'#fbe8dc':'#f8d4d2',false);
        }
      }
    }
  }
  if(scale>.9) for(let j=0;j<5;j++){
    const a=j*TAU/5;
    branch(g,[base[0],.15,0],[Math.cos(a)*.31,.005,Math.sin(a)*.30],.055,bark,.15);
  }
}
const cherrySpots=[
  [-4.56,3.92,1.11],[-4.77,.58,1.30],[-3.23,5.12,.94],
  [3.78,4.94,1.02],[4.81,2.87,1.17],[5.02,.01,1.21],
  [3.06,-.02,.80],[-2.95,-.66,.77],[-3.94,-2.49,.95],[-4.91,-3.54,.80],
  [2.94,-2.50,.88],[3.77,-3.76,.90],[.91,-1.60,.66],
];
cherrySpots.forEach(([x,z,s],i)=>cherry(x,z,s,27+i*127));
for(let i=0;i<44;i++){
  const side=i%3===0?-1:1;
  const x=side*(2.23+random()*3.65),z=-2.67-random()*3.14;
  if (x < -2.7 && x > -4.4 && z > -4 || x>2.8&&x<4.4&&z>-4.1) continue;
  const r=Math.hypot((x+.67)/3.83,(z+3.87)/2.40);
  const baseY=r>=1?.051:.061+profile(r,Math.atan2((z+3.87)/2.40,(x+.67)/3.83));
  const h=.28+random()*.78,w=h*.33;
  cylinder(root,.023,.041,h*.65,x,baseY+h*.325,z,'#6e664f',7);
  for(let level=0;level<3;level++)
    cylinder(root,.014,w*(1-level*.21),h*.43,x,baseY+h*(.45+level*.22),z,['#687d69','#759176','#8ca483'][level],7);
}

const pavilion=group(root,-2.22,.06,3.88);
pavilion.rotation.y=-.28;
box(pavilion,.88,.10,.76,0,.06,0,'#aa815d');
for(const x of [-.34,.34]) for(const z of [-.28,.28])
  box(pavilion,.050,.67,.055,x,.407,z,'#845f53');
const roof=cylinder(pavilion,.035,.71,.34,0,.89,0,'#4f747b',4);
roof.rotation.y=Math.PI/4;
for(let i=0;i<4;i++) box(pavilion,.42,.035,.11,-.15+i*.10,.28,-.16,'#b89167');
const pier=group(root,-2.38,.068,3.48);
pier.rotation.y=-.80;
for(let i=0;i<11;i++){
  box(pier,.53,.046,.091,0,.064,-i*.093,i%3?'#a68a70':'#bf9c78');
  if(i%3===0) for(const s of [-1,1])
    cylinder(pier,.019,.021,.15,s*.25,.073,-i*.093,'#856d57',7);
}
for(let i=0;i<104;i++){
  const x=(random()-.5)*12.25,z=(random()-.5)*12.25;
  const a=Math.atan2((z-lakeZ)/2.62,x/3.66);
  if(Math.hypot(x/3.66,(z-lakeZ)/2.62)<1.11*shore(a))continue;
  const b=Math.atan2((z-lakeZ)/3.39,x/4.54),[rx,rz]=roadAt(b);
  if(Math.hypot(x-rx,z-rz)<.54 || Math.hypot((x+.67)/3.83,(z+3.87)/2.40)<1) continue;
  const r=.053+random()**2*.13;
  for(let k=0;k<3;k++) pebble(root,r*(1+k*.11),r*.53,r,x+(k-1)*r*.72,.058+r*.27,z+random()*r,['#81a367','#91a771','#a2b476'][i%3],false);
}
function car(color){
  const g=group(root);
  box(g,.29,.12,.59,0,.112,0,color);
  box(g,.264,.062,.56,0,.153,-.012,color);
  box(g,.233,.107,.31,0,.211,-.043,'#678597');
  box(g,.246,.045,.333,0,.266,-.04,color);
  for(const s of [-1,1]){
    for(const z of [-.185,.181]){
      const wheel=cylinder(g,.059,.059,.045,s*.143,.069,z,'#465261',10);
      wheel.rotation.z=Math.PI/2;
    }
    box(g,.064,.038,.01,s*.083,.129,.30,'#f5efbd');
    box(g,.053,.034,.01,s*.092,.119,-.298,'#b55b6c');
  }
  return g;
}
const cars=[car('#eb9e67'),car('#6cb4bc')];
const carTracks=[-.173,.173].map(offset=>new T.CatmullRomCurve3(
  loop(a=>{const [x,z]=roadAt(a,offset);return new T.Vector3(x,.088,z)}),true
));
const petals=Array.from({length:55},(_,i)=>[
  pebble(root,.041,.011,.030,0,0,0,i%2?'#f8bbcd':'#ffe2dc',false),
  cherrySpots[i%cherrySpots.length],random(),random()*TAU,
]);
for(let i=0;i<4;i++){
  const g=group(root);
  const y=4.22+(i===2?.55:0)+random()*1.14, x=[-4.43,-2.86,2.88,4.55][i];
  for(let j=0;j<8;j++){
    const u=(j-3.5)*.24;
    pebble(g,.53,.11+(1-Math.abs(u))*.15,.31,u,Math.sin(j*1.85)*.074,Math.cos(j*1.2)*.14,
      new T.MeshBasicMaterial({color:j%4?'#eff9f3':'#d6e9ed'}),false);
  }
  clouds.push([g,x,y,-4.92+(i%2)*1.31]);
}
for(let i=0;i<6;i++){
  const g=group(root);
  const left=group(g),right=group(g);
  branch(left,[0,0,0],[-.135,.03,-.042],.024,'#59788a',.42).castShadow=false;
  branch(left,[-.132,.03,-.041],[-.233,.064,-.007],.013,'#59788a',.16).castShadow=false;
  branch(right,[0,0,0],[.135,.03,-.042],.024,'#59788a',.42).castShadow=false;
  branch(right,[.132,.03,-.041],[.233,.064,-.007],.013,'#59788a',.16).castShadow=false;
  pebble(g,.037,.025,.074,0,0,0,'#627f8d',false);
  birds.push({g,left,right});
}
const tangent=new T.Vector3();
start(t=>{
  water.material.uniforms.time.value=t;
  for(const [i,car] of cars.entries()){
    const u=(i===0 ? (t*.037+.19)%1 : 1-(t*.034+.30)%1)%1;
    carTracks[i].getPointAt(u,car.position);
    carTracks[i].getTangentAt(u,tangent);
    if(i===1)tangent.negate();
    car.rotation.y=Math.atan2(tangent.x,tangent.z);
  }
  for(const [i,tuft] of leaves.entries()) tuft.rotation.z=.026*Math.sin(t*1.75+i*.7);
  for(const [p,[x,z,s],phase,w] of petals){
    const age=(t*.17+phase)%1;
    p.position.set(T.MathUtils.clamp(x+.71*age+Math.sin(w+age*12)*.36,-6.23,6.23),
      .07+Math.max(0,1.0-age*1.17)*s*1.81,T.MathUtils.clamp(z+age*.64+Math.cos(w+age*7)*.28,-6.23,6.23));
    p.rotation.set(age*8+w,age*18,Math.sin(age*10));
    p.scale.y=.011*Math.min(1,(1-age)*23);
  }
  for(const [i,[g,x,y,z]] of clouds.entries()){
    g.position.set(x+Math.sin(t*.093+i)*.43,y+Math.sin(t*.09+i)*.093,z);
  }
  const fly=t%23;
  for(const [i,{g,left,right}] of birds.entries()) {
    g.visible=fly<13;
    g.position.set(-5.7+fly*.77-i*.32,4.99+.29*Math.sin(fly*.3+i*.62)+i*.10,.22+i*.20+fly*.05);
    g.rotation.y=1.18;
    left.rotation.z=-.36*Math.sin(t*3.4+i*.7);
    right.rotation.z=-left.rotation.z;
  }
});
