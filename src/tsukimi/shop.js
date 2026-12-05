import * as THREE from 'three';
import { shopArtwork } from './shop-art.js';

const v = (x,y,z)=>new THREE.Vector3(x,y,z);
const up = v(0,1,0);
const ink = '#233c44', teal = '#306960', darkTeal = '#24554f', sage = '#87aea5';
const wall = '#c5c9b4', wood = '#b17756', pale = '#fff1c9', amber = '#ddae6e';

// Use the lamps' real rows and the furniture footprints so that labels, objects
// and the floor share the same warm light and contact shade.
function lightInterior(material, printed=false){
  material.onBeforeCompile=shader=>{
    const world=printed?'modelMatrix * vec4(transformed,1.)':'modelMatrix * instanceMatrix * vec4(transformed,1.)';
    const direction=printed?'vec3(0.,0.,1.)':'normalize(mat3(modelMatrix * instanceMatrix)*normal)';
    shader.vertexShader='varying vec3 storePoint, storeNormal;\n'+shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      storePoint=(${world}).xyz;
      storeNormal=${direction};
    `);
    shader.fragmentShader=`
      varying vec3 storePoint,storeNormal;
      float footprint(vec2 p,vec2 center,vec2 halfSize,float softness){
        return 1.-smoothstep(0.,softness,length(max(abs(p-center)-halfSize,vec2(0.))));
      }
    `+shader.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      vec3 pos=storePoint, n=normalize(storeNormal);
      float dx=min(abs(pos.x+3.05),abs(pos.x-.42));
      float dz=min(min(abs(pos.z+.48),abs(pos.z+2.14)),abs(pos.z+3.55));
      float beam=exp(-1.65*(dx*dx*.74+dz*dz*1.18));
      float front=smoothstep(-1.4,.5,pos.z);
      float corners=(1.-smoothstep(-4.82,-3.17,pos.x))*(1.-smoothstep(-4.08,-2.98,pos.z));
      vec3 factor=vec3(.61,.60,.58)+(.18*n.y+.083*n.z-.022*n.x);
      factor+=vec3(.48,.38,.25)*(.25+.75*beam)*(.84+.16*clamp(pos.y/2.5,0.,1.));
      factor+=vec3(.15,.10,.062)*front;
      factor-=vec3(.16,.14,.10)*corners;
      float gondola=footprint(pos.xz,vec2(.30,-1.12),vec2(1.25,.33),.32);
      float bento=footprint(pos.xz,vec2(-2.72,-2.40),vec2(.97,.31),.30);
      float till=footprint(pos.xz,vec2(-4.06,-.30),vec2(.65,.67),.28);
      float floorAO=(1.-smoothstep(.22,.40,pos.y))*max(max(gondola,bento),till);
      float recessed=step(.42,pos.y)*(1.-smoothstep(1.10,1.40,pos.y))*gondola;
      float underLedge=smoothstep(.46,.96,fract((pos.y-.405)/.375))*recessed;
      factor*=1.-.28*floorAO-.16*underLedge;
      float fridge=footprint(pos.xz,vec2(-.12,-3.68),vec2(1.8,.27),.24);
      factor+=fridge*vec3(.035,.085,.10);
      float counterGlow=exp(-4.*dot(pos.xz-vec2(-3.97,.12),pos.xz-vec2(-3.97,.12)));
      factor+=counterGlow*vec3(.21,.106,.015)*(.8+.2*n.y);
      diffuseColor.rgb *= mix(vec3(1.),factor,${printed?'.78':'1.'});
    `);
  };
  material.customProgramCacheKey=()=>printed?'store-print-v2':'store-body-v2';
}

function geometryBatches(group) {
  const material = {
    outer:new THREE.MeshLambertMaterial({color:0xffffff,flatShading:true}),
    inner:new THREE.MeshBasicMaterial({color:0xffffff}),
    trim:new THREE.MeshBasicMaterial({color:0xffffff})
  };
  lightInterior(material.inner);
  const riceShape=new THREE.Shape();
  riceShape.moveTo(-.355,-.46);
  riceShape.quadraticCurveTo(-.56,-.46,-.46,-.235);
  riceShape.lineTo(-.134,.395);
  riceShape.quadraticCurveTo(0,.635,.134,.395);
  riceShape.lineTo(.46,-.235);
  riceShape.quadraticCurveTo(.56,-.46,.355,-.46);
  riceShape.closePath();
  const riceBall=new THREE.ExtrudeGeometry(riceShape,{depth:1,bevelEnabled:false,curveSegments:5});
  riceBall.translate(0,0,-.5);
  const geometries = {riceBall,box:new THREE.BoxGeometry(), tube:new THREE.CylinderGeometry(1,1,1,12),disc:new THREE.CylinderGeometry(1,1,1,40), ball:new THREE.SphereGeometry(1,8,6)};
  const batches = new Map();
  const identity = new THREE.Quaternion();
  function put(shape,x,y,z,w,h,d,color,kind='outer',q=identity){
    const k=shape+kind;
    if(!batches.has(k))batches.set(k,{geometry:geometries[shape],mat:material[kind],transforms:[],colors:[],kind});
    const b=batches.get(k);
    b.transforms.push(new THREE.Matrix4().compose(v(x,y,z),q,v(w,h,d)));
    b.colors.push(new THREE.Color(color));
  }
  function rod(a,b,r,c,kind='outer'){
    const end=v(...b),start=v(...a), delta=end.sub(start);
    const length=delta.length();
    const q=new THREE.Quaternion().setFromUnitVectors(up,delta.normalize());
    put('tube',(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,r,length,r,c,kind,q);
  }
  function finish(){
    for(const data of batches.values()){
      const mesh=new THREE.InstancedMesh(data.geometry,data.mat,data.transforms.length);
      data.transforms.forEach((m,i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,data.colors[i]);});
      mesh.castShadow=data.kind==='outer';mesh.receiveShadow=data.kind==='outer';
      group.add(mesh);
    }
  }
  return {put,rod,finish};
}

function windowMaterial(){
  return new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,side:THREE.DoubleSide,forceSinglePass:true,
    uniforms:{uTime:{value:0}},
    vertexShader:`
      varying vec3 vWorld;
      varying vec3 vNormalW;
      void main(){
        vec4 p=modelMatrix*vec4(position,1.);
        vWorld=p.xyz;
        vNormalW=normalize(mat3(modelMatrix)*normal);
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader:`
      uniform float uTime;
      varying vec3 vWorld;varying vec3 vNormalW;
      float hash(float p){return fract(sin(p*91.3458)*47453.5453);}
      void main(){
        float s=vWorld.x+vWorld.z;
        float row=floor(s*20.);
        float phase=hash(row);
        float edge=abs(fract(s*20.+.5)-.5);
        float streak=(1.-smoothstep(.02,.082,edge))*
          smoothstep(.65,.98,fract(vWorld.y*.57+uTime*(.18+.05*phase)+phase*29.))*step(.33,phase);
        float grazing=pow(1.-abs(dot(normalize(cameraPosition-vWorld),normalize(vNormalW))),3.);
        float softBand=1.-smoothstep(.01,.13,abs(fract(s*.43-vWorld.y*.33)-.5));
        gl_FragColor=vec4(vec3(.42,.71,.79),.019+.11*grazing+.028*softBand+.24*streak);
        #include <colorspace_fragment>
      }`
  });
}

export function createShop(scene) {
  const group=new THREE.Group();
  group.name='月見マート';
  scene.add(group);
  const B=geometryBatches(group);
  const art=shopArtwork();
  const glass=windowMaterial();
  const boxes=(x,y,z,w,h,d,c,kind='outer',q)=>B.put('box',x,y,z,w,h,d,c,kind,q);
  const interior=(x,y,z,w,h,d,c)=>boxes(x,y,z,w,h,d,c,'inner');
  const trim=(x,y,z,w,h,d,c)=>boxes(x,y,z,w,h,d,c,'trim');
  const cyl=(x,y,z,r,h,c,kind='outer')=>B.put('tube',x,y,z,r,h,r,c,kind);
  const texMats=new Map();
  const artFaces=new Map();
  const temp = new THREE.Object3D();
  // Planar artwork is packed by texture. Each packet remains a separate spatial object in the shelves.
  function face(tex,x,y,z,w,h,ry=0,rx=0,crop,owner=group) {
    if(!texMats.has(tex)){
      const masked=tex===art.round||tex===art.fan;
      const material=new THREE.MeshBasicMaterial({map:tex,side:THREE.FrontSide,alphaTest:masked?.1:0});
      if(tex===art.packs || tex===art.oden)lightInterior(material,true);
      texMats.set(tex,material);
    }
    if(owner!==group){
      const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),texMats.get(tex));m.position.set(x,y,z);m.rotation.set(rx,ry,0,'YXZ');owner.add(m);return m;
    }
    if(!artFaces.has(tex))artFaces.set(tex,{positions:[],uv:[],indices:[]});
    const dest=artFaces.get(tex),offset=dest.positions.length/3;
    temp.position.set(x,y,z);temp.rotation.set(rx,ry,0,'YXZ');temp.scale.set(w,h,1);temp.updateMatrix();
    const uv=crop||[0,0,1,1];
    for(const [xx,yy,u,vv] of [[-.5,-.5,uv[0],uv[1]],[.5,-.5,uv[2],uv[1]],[.5,.5,uv[2],uv[3]],[-.5,.5,uv[0],uv[3]]]){
      const p=v(xx,yy,0).applyMatrix4(temp.matrix);dest.positions.push(p.x,p.y,p.z);dest.uv.push(u,vv);
    }
    dest.indices.push(offset,offset+1,offset+2,offset,offset+2,offset+3);
  }
  function pane(x,y,z,w,h,ry=0,parent=group){
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w,h),glass);
    m.rotation.y=ry;m.position.set(x,y,z);m.renderOrder=4;parent.add(m);
  }
  function bakedArtwork(){
    for(const [tex,d] of artFaces){
      const geom=new THREE.BufferGeometry();
      geom.setAttribute('position',new THREE.Float32BufferAttribute(d.positions,3));
      geom.setAttribute('uv',new THREE.Float32BufferAttribute(d.uv,2));
      geom.setIndex(d.indices);
      group.add(new THREE.Mesh(geom,texMats.get(tex)));
    }
  }
  const midX=-1.45,midZ=-1.80;
  // Terrazzo floor and the warmer, shadowed edges of the two solid interior walls.
  interior(midX,.165,midZ,7.05,.072,4.83,'#c0a57d');
  const tile=[ '#e7d2a5','#efdbb1','#edd7af','#e8cfa1','#f1ddaf' ];
  for(let ix=0;ix<12;ix++)for(let iz=0;iz<8;iz++){
    interior(-4.95+(ix+.5)*7/12,.204,-4.20+(iz+.5)*.6,7/12-.012,.009,.586,tile[(ix*5+iz*9+ix*iz)%5]);
  }
  interior(-.67,.215,-.16,2.7,.006,.035,'#a7a77e');
  interior(-2.02,.215,-.51,.035,.006,.70,'#a7a77e');
  boxes(midX,1.57,-4.155,7.00,2.83,.10,wall);
  boxes(-4.905,1.57,midZ,.10,2.83,4.80,wall);
  interior(midX,1.46,-4.095,6.88,2.49,.018,'#f0d19a');
  interior(-4.848,1.46,midZ,.018,2.49,4.64,'#e4bd84');
  for(const y of [.37,2.16]){
    interior(midX,y,-4.075,6.85,.05,.02,'#be9366');
    interior(-4.825,y,midZ,.02,.05,4.65,'#c09b6e');
  }
  interior(midX,2.65,midZ,6.89,.09,4.69,'#e7c992');
  // The curb below the display windows is tiled like an old neighborhood shop.
  for(const [xa,xb] of [[-4.95,-3.14],[-1.62,2.05]]){
    boxes((xa+xb)/2,.282,.57,xb-xa,.31,.15,teal);
    boxes((xa+xb)/2,.418,.61,xb-xa,.055,.16,sage);
    for(let x=xa+.22;x<xb;x+=.32)boxes(x,.275,.652,.012,.205,.012,darkTeal);
  }
  boxes(2.02,.28,midZ,.14,.30,4.80,teal);
  boxes(2.057,.415,midZ,.16,.055,4.8,sage);
  for(let z=-4.02;z<.57;z+=.32)boxes(2.098,.28,z,.012,.2,.012,darkTeal);
  for(const x of [-4.90,-3.15,-1.61,.25,2.01]){
    boxes(x,1.55,.579,.080,2.22,.112,ink);
    boxes(x+.01,1.55,.641,.023,2.22,.012,sage);
  }
  for(const z of [-4.13,-2.54,-1.05]){
    boxes(2.02,1.55,z,.108,2.22,.078,ink);
    boxes(2.077,1.55,z,.012,2.22,.021,sage);
  }
  for(const [xa,xb] of [[-4.86,-3.18],[-1.57,.21],[.29,1.97]])pane((xa+xb)/2,1.456,.594,xb-xa,2.02);
  for(const [za,zb] of [[-4.10,-2.58],[-2.50,-1.09],[-1.01,.53]])pane(2.05,1.456,(za+zb)/2,zb-za,2.02,Math.PI/2);
  boxes(midX,2.43,.604,7.00,.055,.095,ink);
  boxes(2.055,2.43,midZ,.095,.055,4.8,ink);
  for(const [a,b] of [[-4.86,-3.18],[-1.57,1.97]]){
    trim((a+b)/2,.888,.608,b-a,.028,.008,'#b3d0af');
    trim((a+b)/2,.848,.608,b-a,.018,.008,'#eaae80');
  }
  trim(2.064,.888,midZ,.008,.028,4.66,'#b3d0af');
  trim(2.064,.848,midZ,.008,.018,4.66,'#eaae80');
  // Automatic doors. Each leaf has a frame, guide, glass, warning strip and push mark.
  const doorMats=new Map();
  function doorPart(node,x,y,z,w,h,d,c) {
    if(!doorMats.has(c))doorMats.set(c,new THREE.MeshLambertMaterial({color:c}));
    const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),doorMats.get(c));m.position.set(x,y,z);node.add(m);
  }
  const leaves=[];
  for(const sign of [-1,1]){
    const door=new THREE.Group();door.userData.dynamic=true;group.add(door);
    door.position.set(-2.38+sign*.37,0,.578+(sign<0?.01:-.01));
    doorPart(door,0,2.384,0,.74,.08,.066,ink);doorPart(door,0,.27,0,.74,.13,.066,teal);
    for(const x of [-.352,.352])doorPart(door,x,1.31,0,.038,2.15,.066,ink);
    doorPart(door,0,.885,.037,.70,.034,.008,sage);
    doorPart(door,-sign*.22,1.22,.038,.095,.25,.009,'#ede0bb');
    pane(0,1.335,0,.68,2.01,0,door);
    leaves.push({door,sign,closed:door.position.x});
  }
  boxes(-2.38,2.467,.641,1.58,.117,.136,teal);boxes(-2.38,2.474,.72,.25,.065,.046,ink);
  trim(-2.32,2.482,.747,.022,.018,.003,'#c6e5ac');
  boxes(-2.38,.185,.64,1.6,.052,.24,ink);
  boxes(-2.38,.153,.908,1.36,.036,.49,'#604e46');
  for(let j=0;j<11;j++)boxes(-2.38,.174,.712+j*.038,1.29,.009,.012,'#988879');
  // A stripe of amber under the canopy links the two frontages.
  boxes(-1.355,2.556,.766,7.48,.092,.58,teal);
  boxes(2.201,2.556,-1.61,.376,.092,5.23,teal);
  boxes(-1.355,2.594,1.023,7.50,.066,.055,ink);
  boxes(2.367,2.594,-1.624,.055,.066,5.31,ink);
  trim(-1.355,2.515,.994,7.40,.031,.025,'#ffe5a9');
  trim(2.357,2.515,-1.62,.026,.031,5.13,'#ffe8ac');
  for(let x=-4.64;x<2.08;x+=.55)boxes(x,2.615,.796,.014,.014,.421,sage);
  for(const x of [-4.65,-1.32,1.73])B.rod([x,2.60,.97],[x,2.90,.60],.015,sage);
  // Printed light boxes with real edge thickness and continuous stripes around the corner.
  boxes(midX,2.918,.609,7.18,.72,.21,ink);
  boxes(2.078,2.918,midZ,.214,.72,4.88,ink);
  face(art.front,midX,2.922,.722,7.09,.615);
  face(art.side,2.193,2.922,midZ,4.82,.615,Math.PI/2);
  boxes(midX,3.25,.641,7.22,.074,.245,sage);
  boxes(2.118,3.25,midZ,.25,.074,4.95,sage);
  // Blade sign: weatherproof circular enamel case, two brackets and printed discs.
  for(const y of [2.76,3.18])B.rod([2.10,y,-.64],[2.63,y,-.64],.035,ink);
  const roundAxis=new THREE.Quaternion().setFromAxisAngle(v(1,0,0),Math.PI/2);
  B.put('disc',2.60,2.95,-.58,.396,.135,.396,darkTeal,'outer',roundAxis);
  face(art.round,2.60,2.95,-.509,.742,.742);
  face(art.round,2.60,2.95,-.651,.742,.742,Math.PI);
  // Exposed exterior at the rear and maintenance access.
  for(const y of [.32,2.70]){
    boxes(midX,y,-4.216,7.02,.08,.044,teal);boxes(-4.965,y,midZ,.045,.08,4.8,teal);
  }
  for(let i=0;i<16;i++)boxes(-4.84+i*.43,1.48,-4.214,.012,2.15,.012,'#9ca99e');
  boxes(-3.55,1.22,-4.235,.91,2.02,.07,ink);boxes(-3.55,1.21,-4.28,.806,1.91,.031,'#748983');
  boxes(-3.55,1.92,-4.305,.50,.28,.016,ink);boxes(-3.55,1.92,-4.321,.42,.22,.012,'#bdb68c');
  B.rod([-3.28,.99,-4.34],[-3.48,.99,-4.34],.019,sage);
  boxes(-3.55,2.40,-4.31,.50,.12,.16,ink);trim(-3.55,2.389,-4.393,.43,.062,.012,pale);
  for(const x of [1.67,1.86]){
    B.rod([x,.30,-4.25],[x,3.30,-4.25],.039,'#98a7a0');
    for(const y of [.50,1.42,2.48])boxes(x,y,-4.255,.13,.046,.09,ink);
  }
  boxes(-4.974,1.89,-2.75,.13,.55,.75,'#879c99');
  for(let i=0;i<9;i++)boxes(-5.046,1.71+i*.044,-2.75,.022,.015,.60,'#435c60');
  // Roof seams, parapet caps, footings and a twin fan condenser placed to the right of the upper room.
  boxes(midX,3.21,midZ,7.03,.14,4.85,'#657b82');
  for(let z=-4.05;z<.52;z+=.47)boxes(midX,3.287,z,6.96,.012,.017,'#58707a');
  for(const z of [.58,-4.20]){
    boxes(midX,3.345,z,7.07,.174,.105,sage);boxes(midX,3.434,z,7.12,.039,.145,'#78928f');
  }
  for(const x of [-4.95,2.05]){
    boxes(x,3.345,midZ,.107,.175,4.83,sage);boxes(x,3.434,midZ,.145,.039,4.88,'#78928f');
  }
  const hvacX=.72,hvacZ=-2.90;
  for(const z of [hvacZ-.36,hvacZ+.36])boxes(hvacX,3.34,z,1.93,.12,.19,'#475b62');
  boxes(hvacX,3.671,hvacZ,1.73,.58,.88,'#8a9d9b');
  boxes(hvacX,3.962,hvacZ,1.79,.058,.93,'#a3b0a5');
  face(art.grill,hvacX,3.68,hvacZ+.446,1.52,.39);
  face(art.grill,hvacX+.871,3.68,hvacZ,.73,.36,Math.PI/2);
  for(const x of [hvacX-.405,hvacX+.405]){
    B.put('disc',x,4.007,hvacZ,.359,.040,.359,'#687d80');
    face(art.fan,x,4.034,hvacZ,.672,.672,0,-Math.PI/2);
  }
  const pipe='#9aa7a2';
  for(let j=0;j<2;j++){
    const x=1.62+j*.12;
    B.rod([hvacX+.68,3.46,-2.54+j*.16],[x,3.46,-2.54+j*.16],.043,pipe);
    B.rod([x,3.46,-2.54+j*.16],[x,3.46,-.26+j*.13],.043,pipe);
    B.rod([x,3.46,-.26+j*.13],[.64,3.46,-.26+j*.13],.043,pipe);
    for(const z of [-1.9,-1.1,-.48])boxes(x,3.39,z,.12,.07,.07,ink);
    for(const [xx,zz] of [[x,-2.54+j*.16],[x,-.26+j*.13]])B.put('ball',xx,3.46,zz,.051,.051,.051,pipe);
  }
  for(const [x,z,h] of [[.13,-3.79,.36],[.42,-3.79,.49]]){
    cyl(x,3.3+h*.5,z,.093,h,pipe);cyl(x,3.3+h,z,.145,.055,ink);
    cyl(x,3.302,z,.15,.03,'#51676d');
  }
  for(const z of [-.85,-.21])for(const x of [-3.75,-2.95,-2.15])boxes(x,3.297,z,.70,.028,.42,'#73888a');
  // Interior: the upper labels remain visible above the double-sided gondola.
  const packColors=['#c8664e','#d6b76f','#78a58f','#dcbd93','#71a2a7','#a77d94','#b77755','#78965c',
    '#688c79','#ce816a','#9090ac','#d2a258','#729aab','#ae9575','#dcbbbe','#ad8663'];
  function pack(x,bottom,z,w,h,d,index,shape='box',back=false) {
    const y=bottom+h/2, c=packColors[index], kind='inner';
    if(shape==='bottle'){
      B.put('tube',x,bottom+h*.42,z,w*.46,h*.82,w*.46,c,kind);
      B.put('tube',x,bottom+h*.84,z,w*.30,h*.12,w*.30,'#dfca9b',kind);
      B.put('tube',x,bottom+h*.94,z,w*.31,h*.10,w*.31,index%2?'#709084':'#ede2bc',kind);
    }else{
      interior(x,y,z,w,h,d,c);
      interior(x,bottom+h-.009,z,w+.007,.015,d+.005,'#e9cdb0');
    }
    const ix=index%8,iy=Math.floor(index/8);
    face(art.packs,x,bottom+h*(shape==='bottle'?.44:.51),z+(back?-1:1)*(shape==='bottle'?w*.466:d*.505),
      w*(shape==='bottle'?.81:.97),h*(shape==='bottle'?.65:.95),back?Math.PI:0,0,[(ix+.008)/8,(1-iy+.004)/2,(ix+.992)/8,(2-iy-.004)/2]);
  }
  function priceStrip(x,y,z,w,count,back=false){
    interior(x,y,z,w,.047,.027,'#f1e2b6');
    const sign=back?-1:1;
    for(let i=0;i<count;i++){
      const px=x-w*.46+i*w*.92/Math.max(1,count-1);
      interior(px,y,z+sign*.018,.114,.032,.007,i%4===0?'#e8a654':'#f9efd6');
      interior(px+.009,y,z+sign*.024,.061,.008,.004,'#715d49');
    }
  }
  const drinkX=-.12,drinkZ=-3.805,drinkW=3.64;
  interior(drinkX,1.22,drinkZ,drinkW,1.99,.50,'#607a71');
  interior(drinkX,1.23,drinkZ+.252,drinkW-.11,1.77,.013,'#bfd9ba');
  for(let i=0;i<4;i++){
    const divider=drinkX-drinkW*.5+i*drinkW/3;
    interior(divider,1.26,drinkZ+.30,.044,1.90,.16,'#74877b');
    interior(divider+.020,1.26,drinkZ+.39,.019,1.78,.019,'#eff3d2');
    if(i<3)interior(divider+.065,1.22,drinkZ+.405,.023,.38,.020,'#526a64');
  }
  interior(drinkX,2.246,drinkZ+.10,drinkW+.05,.17,.59,'#a4bab0');
  face(art.chilled,drinkX,2.26,drinkZ+.404,1.28,.20);
  trim(drinkX,2.144,drinkZ+.384,drinkW-.10,.032,.023,'#fff3b9');
  for(let level=0;level<4;level++){
    const y=.36+level*.438;
    interior(drinkX,y,drinkZ+.22,drinkW-.10,.048,.40,'#decca5');
    priceStrip(drinkX,y,drinkZ+.429,drinkW-.09,15);
    for(let bay=0;bay<3;bay++)for(let i=0;i<7;i++){
      const x=drinkX-drinkW*.5+bay*drinkW/3+.139+i*.155;
      const index=(8+((level*2+bay+Math.floor(i/3))%8));
      pack(x,y+.025,drinkZ+.337,.106,.26+.045*((level+bay)%3),.112,index,'bottle');
    }
  }
  // Glass on the chillers is almost clear, leaving the rows of labels visible inside.
  for(let i=0;i<3;i++)pane(drinkX-drinkW*.5+(i+.5)*drinkW/3,1.22,drinkZ+.422,drinkW/3-.075,1.78);
  // Staff door, shop posters and suspended warm fluorescent fixtures.
  interior(-4.12,1.23,-4.062,.96,2.03,.051,'#9c866a');
  interior(-4.12,1.205,-4.031,.87,1.94,.033,'#d2b48e');
  face(art.staff,-4.12,1.78,-4.007,.46,.12);
  interior(-3.80,1.19,-3.998,.12,.025,.03,'#7c7261');
  face(art.coffee,-4.806,1.66,-1.04,.66,.93,Math.PI/2);
  face(art.rice,-4.806,1.66,-2.12,.60,.85,Math.PI/2);
  face(art.paper,-2.86,1.68,-4.06,.62,.85);
  for(const z of [-.48,-2.14,-3.55])for(const x of [-3.05,.42]){
    interior(x,2.562,z,1.75,.10,.225,'#cda975');
    trim(x,2.499,z-.055,1.62,.04,.042,'#fff2ca');trim(x,2.499,z+.055,1.62,.04,.042,'#fff5ce');
  }
  // Island shelving. Products face the street and the store aisle.
  const sx=.30,sz=-1.12,sw=2.50;
  interior(sx,.28,sz,sw+.10,.14,.66,'#967c5e');
  interior(sx,.80,sz,sw,.91,.064,'#e0c28d');
  for(const x of [sx-sw/2,sx+sw/2])interior(x,.85,sz,.048,1.21,.57,'#ae936e');
  for(let level=0;level<3;level++){
    const y=.386+level*.375;
    interior(sx,y,sz,sw,.042,.665,'#d9bb87');
    for(const sign of [1,-1]){
      priceStrip(sx,y,sz+sign*.339,sw,9,sign<0);
      for(let i=0;i<11;i++){
        const index=((level*3+Math.floor(i/3)+(sign<0?5:0))%8);
        pack(sx-sw/2+.135+i*.223,y+.022,sz+sign*.212,.177-.009*(i%3),.21+.022*((i+level)%4),.107,index,'box',sign<0);
      }
    }
  }
  interior(sx,1.58,sz,sw,.045,.155,'#b08b62');
  face(art.bags,sx+.48,1.567,sz+.085,.56,.13);
  // Endcap magazine pockets and covers, facing the right-hand display window.
  const endX=sx+sw/2+.035;
  interior(endX,.91,sz,.047,1.17,.60,'#c8b38c');
  for(let r=0;r<2;r++){
    for(let k=0;k<2;k++){
      const zz=sz-.14+k*.28,cc=[art.paper,art.coffee,art.rice][(r+k)%3];
      face(cc,endX+.058,.66+r*.39,zz,.248,.342,Math.PI/2);
    }
    interior(endX+.06,.49+r*.39,sz,.085,.052,.60,'#a98b69');
  }
  face(art.magazine,endX+.037,1.474,sz,.49,.108,Math.PI/2);
  // Open bento case along the back-left side, with transparent lids and labeled wrapped rice balls.
  const bentoX=-2.72,bentoZ=-2.40;
  interior(bentoX,.43,bentoZ,1.96,.46,.64,'#9b8e74');
  interior(bentoX,.91,bentoZ-.288,1.96,1.20,.067,'#dab588');
  face(art.bento,bentoX,1.553,bentoZ-.246,.86,.19);
  for(const x of [-3.68,-1.76])interior(x,.97,bentoZ,.049,1.11,.65,'#c4ad85');
  for(let row=0;row<3;row++){
    const y=.56+row*.335;
    interior(bentoX,y,bentoZ,1.90,.046,.62,'#efd9ac');
    priceStrip(bentoX,y,bentoZ+.325,1.91,8);
    for(let i=0;i<7;i++){
      const x=bentoX-.79+i*.263;
      if(row===2){
        B.put('riceBall',x,y+.125,bentoZ+.13,.196,.204,.091,'#f3e5c7','inner');
        interior(x,y+.067,bentoZ+.178,.070,.068,.008,'#536253');
      }else{
        interior(x,y+.046,bentoZ+.12,.220,.052,.201,'#635545');
        interior(x,y+.078,bentoZ+.12,.198,.026,.177,'#e4cf9d');
        interior(x-.046,y+.095,bentoZ+.095,.078,.025,.113,'#fff0bd');
        interior(x+.052,y+.096,bentoZ+.114,.075,.034,.084,i%2?'#c68c60':'#b86b4d');
        interior(x+.035,y+.097,bentoZ+.169,.088,.029,.029,'#85a068');
      }
    }
  }
  // Register, hot food and coffee station near the door. A low counter preserves the view from outside.
  const counterX=-4.09,counterZ=-.510;
  interior(counterX,.598,counterZ,1.26,.78,.67,'#af805c');
  for(let i=0;i<12;i++)interior(counterX-.57+i*.105,.61,counterZ+.340,.016,.67,.012,'#c3966b');
  interior(counterX,1.013,counterZ,1.34,.079,.743,'#f2d5a3');
  interior(counterX,1.058,counterZ,1.33,.018,.74,'#f9dfb1');
  face(art.cash,counterX,.75,counterZ+.357,.61,.15);
  interior(-3.79,1.13,counterZ,.331,.122,.27,'#596a61');
  interior(-3.79,1.265,counterZ-.044,.080,.20,.079,'#66706a');
  interior(-3.79,1.37,counterZ-.019,.335,.24,.068,'#3e514f');
  interior(-3.79,1.372,counterZ+.019,.294,.18,.01,'#a2c6af');
  for(let i=0;i<3;i++)interior(-3.8,1.407-i*.031,counterZ+.026,.183-i*.028,.01,.004,'#617e74');
  interior(-3.68,1.09,counterZ+.22,.152,.047,.116,'#6c7466');
  interior(-4.42,1.24,counterZ,.394,.33,.31,'#706658');
  interior(-4.42,1.42,counterZ,.414,.049,.323,'#cf9661');
  interior(-4.42,1.26,counterZ+.159,.326,.18,.010,'#f3c37f');
  for(let i=0;i<3;i++)B.put('ball',-4.55+i*.111,1.24,counterZ+.170,.051,.039,.018,'#cb8c56','inner');
  // Six-pan oden warmer on the short return of the till. The ladle sits across
  // the back-right well; small brush lettering is printed on split linen below.
  const potX=-3.97,potZ=.105;
  const food=(x,y,z,w,h,d,c)=>interior(potX+x,y,potZ+z,w,h,d,c);
  const piece=(kind,x,y,z,w,h,d,c,q)=>B.put(kind,potX+x,y,potZ+z,w,h,d,c,'inner',q);
  food(0,.60,0,1.00,.79,.50,'#997054');
  food(0,1.012,0,1.05,.066,.53,'#ddba85');
  food(0,1.071,0,.95,.10,.47,'#755044');
  food(0,1.15,0,.93,.12,.46,'#bb744d');
  food(0,1.218,0,.94,.035,.47,'#e6ac6c');
  food(0,1.242,0,.88,.016,.416,'#875538');
  for(let i=0;i<3;i++)for(let j=0;j<2;j++){
    const dx=(i-1)*.292,dz=(j-.5)*.205;
    food(dx,1.253,dz,.269,.011,.186,['#a76c38','#b17b44','#a87544'][(i+j)%3]);
  }
  for(const x of [-.438,-.146,.146,.438])food(x,1.267,0,.014,.024,.426,'#efc17d');
  for(const z of [-.208,0,.208])food(0,1.266,z,.891,.024,.014,'#f2c58a');
  // Daikon rounds, threaded fish balls and pale triangles in the back wells.
  for(const x of [-.352,-.232]){
    piece('tube',x,1.286,-.103,.047,.044,.047,'#f7df9f');
    piece('tube',x,1.309,-.103,.018,.002,.018,'#e6bf7c');
  }
  B.rod([potX-.116,1.289,potZ-.124],[potX+.133,1.305,potZ-.073],.006,'#9f7045','inner');
  for(let i=0;i<3;i++)piece('ball',-.081+i*.074,1.299,-.119+i*.015,.036,.043,.037,'#d8a46b');
  for(const x of [.240,.337])piece('riceBall',x,1.297,-.105,.106,.070,.057,'#a98d74');
  // Chikuwa with a toasted skin and hollow centre, eggs and pink-swirled fish cakes.
  for(const x of [-.345,-.232]){
    piece('tube',x,1.29,.102,.044,.061,.044,'#d29255');
    piece('tube',x,1.323,.102,.040,.006,.040,'#f3d597');
    piece('tube',x,1.327,.102,.019,.005,.019,'#a7764a');
  }
  for(const x of [-.057,.055])piece('ball',x,1.289,.103,.048,.060,.058,'#efd8a3');
  for(const x of [.234,.349]){
    piece('tube',x,1.291,.103,.046,.047,.046,'#f5dcb5');
    piece('tube',x,1.316,.103,.027,.004,.027,'#d79481');
    piece('tube',x-.005,1.319,.103,.013,.003,.013,'#f8dcb2');
  }
  piece('ball',.32,1.318,-.108,.057,.021,.046,'#cba16e');
  B.rod([potX+.345,1.326,potZ-.121],[potX+.483,1.478,potZ-.23],.009,'#ba986f','inner');
  B.rod([potX+.439,1.430,potZ-.197],[potX+.523,1.523,potZ-.262],.019,'#9b5839','inner');
  for(const x of [-.42,.42]){
    food(x,.96,.276,.039,.083,.040,'#8d6048');
    food(x,.98,.283,.014,.040,.012,'#d5ac76');
  }
  B.rod([potX-.47,.967,potZ+.30],[potX+.47,.967,potZ+.30],.015,'#896747','inner');
  for(let i=0;i<3;i++){
    const x=potX+(i-1)*.283;
    face(art.oden,x,.811+(i===1?-.010:.0),potZ+.305,.276,.284,0,0,[i/3,0,(i+1)/3,1]);
  }
  const steam=new THREE.Mesh(new THREE.PlaneGeometry(.74,.46),new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,side:THREE.DoubleSide,forceSinglePass:true,
    uniforms:{uTime:{value:0}},
    vertexShader:'varying vec2 loc;void main(){loc=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`
      varying vec2 loc; uniform float uTime;
      void main(){
        float k=loc.y;
        float a=.0;
        for(int j=0;j<3;j++){
          float f=float(j);
          float center=.16+.32*f+.049*k*sin(k*7.+uTime*.85+f*1.76)+.037*k*cos(k*14.-uTime+f);
          float width=.010+.032*k;
          a+=exp(-pow((loc.x-center)/width,2.))*(.4+.6*pow(sin(k*6.-uTime*.76+f),2.));
        }
        gl_FragColor=vec4(vec3(.99,.83,.60),a*.19*sin(k*3.1415926));
        #include <colorspace_fragment>
      }`
  }));
  steam.position.set(potX,1.57,potZ+.02);steam.renderOrder=3;group.add(steam);
  // Hot coffee machine and paper cups beside the back of the till.
  interior(-4.45,.62,-1.59,.61,.79,.75,'#c2a27e');
  interior(-4.45,1.05,-1.59,.65,.068,.78,'#f6dcac');
  interior(-4.46,1.34,-1.67,.348,.51,.32,'#5c5e53');
  interior(-4.46,1.47,-1.496,.264,.113,.02,'#897c66');
  interior(-4.46,1.47,-1.482,.160,.064,.011,'#e2d198');
  interior(-4.46,1.285,-1.477,.201,.164,.015,'#494a42');
  B.put('tube',-4.46,1.186,-1.416,.057,.119,.057,'#fbdfaa','inner');
  for(let i=0;i<4;i++)B.put('tube',-4.25,1.11+i*.025,-1.36,.054,.055,.054,'#f8dbb0','inner');
  // A compact island ice-cream freezer and the window-end promotional poster.
  interior(.11,.526,-2.566,1.25,.62,.62,'#d6d4ac');
  interior(.11,.65,-2.243,1.18,.042,.018,'#d39b78');
  interior(.11,.849,-2.566,1.28,.043,.65,'#688d85');
  for(const x of [-.185,.410])interior(x,.879,-2.566,.506,.018,.48,'#bcd8bd');
  face(art.rice,1.72,1.48,.607,.376,.518);
  face(art.coffee,2.063,1.53,-3.85,.415,.572,Math.PI/2);
  // Warm reflected stripes inside the glass, belonging to the window rails.
  for(const x of [-4.81,-3.20,-1.55,.32,1.93])interior(x,.50,.531,.029,.16,.026,'#dad1a2');
  B.finish();bakedArtwork();
  const blinkMaterial=texMats.get(art.front);
  return {
    update(t) {
      const cycle=(t+2.7)%21;
      const smooth=a=>a*a*(3-2*a);
      let open=0;
      if(cycle>=10&&cycle<10.95)open=smooth((cycle-10)/.95);
      else if(cycle>=10.95&&cycle<13.60)open=1;
      else if(cycle>=13.60&&cycle<14.68)open=1-smooth((cycle-13.60)/1.08);
      for(const leaf of leaves)leaf.door.position.x=leaf.closed+leaf.sign*.684*open;
      const phase=t%13.71;
      const flicker=phase>5.14&&phase<5.47?Math.pow(Math.sin((phase-5.14)*35),6)*.085:0;
      blinkMaterial.color.setScalar(.992+.008*Math.cos(t*.77)-flicker);
      glass.uniforms.uTime.value=t;
      steam.material.uniforms.uTime.value=t;
    }
  };
}
