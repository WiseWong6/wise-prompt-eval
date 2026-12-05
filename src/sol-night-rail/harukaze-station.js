import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { OutlineEffect } from 'three/addons/effects/OutlineEffect.js';
import {T,stage,shapes,batch,label,plane,glow,pool,rng,clamp,mix,TAU} from './kit.js';

const {scene,cam,renderer,canvas}=stage({fov:39,far:280,shadows:true,exposure:1.01});
const effect=new OutlineEffect(renderer,{defaultThickness:.00155,defaultColor:[.12,.18,.17],defaultAlpha:.62});
const {box,ball,rock,cyl,mesh,beam,line,group}=shapes();
const rand=rng(701910), terrain=group(scene), staticSet=group(scene), decor=group(scene), lit=group(scene);
const green='#8abe66', ink='#415648', rail='#56656c', steel='#a7b0a2', ivory='#f4ecce';
const softKey=new T.DirectionalLight('#fff0c7',2.18);softKey.position.set(-11,21,13);
softKey.castShadow=true;softKey.shadow.mapSize.set(1536,1536);
Object.assign(softKey.shadow.camera,{left:-23,right:23,top:19,bottom:-19,near:.5,far:63});
softKey.shadow.bias=-.00043;softKey.shadow.normalBias=.032;scene.add(softKey);
const fill=new T.HemisphereLight('#d8f0ff','#d3bc86',2.05);scene.add(fill);
const bounced=new T.DirectionalLight('#b2d9e3',.57);bounced.position.set(13,8,-8);scene.add(bounced);

const shadeT=new T.DataTexture(new Uint8Array([82,171,255]),3,1,T.RedFormat);
shadeT.minFilter=T.NearestFilter;shadeT.magFilter=T.NearestFilter;shadeT.needsUpdate=true;
const toonMaterials=new Map(), noOutline={visible:false};
function toon(color){
  if(typeof color!=='string'||color.startsWith('!'))return color;
  if(!toonMaterials.has(color))toonMaterials.set(color,new T.MeshToonMaterial({color,gradientMap:shadeT}));
  return toonMaterials.get(color);
}
const b=(r,c,...args)=>box(r,toon(c),...args);
const rb=(r,c,...args)=>rock(r,toon(c),...args);
const cb=(r,c,...args)=>cyl(r,toon(c),...args);
const bb=(r,c,...args)=>ball(r,toon(c),...args);
const eb=(r,c,...args)=>beam(r,toon(c),...args);
const m=(r,g,c,...args)=>mesh(g,toon(c),...args,r);
const wire=(r,c,...args)=>line(r,toon(c),...args);

function contour(points){
  const s=new T.Shape();points.forEach(([x,z],i)=>i?s.lineTo(x,z):s.moveTo(x,z));s.closePath();return s;
}
const block=[[-17.95,-11.25],[14.65,-11.25],[18.85,-8.15],[18.85,8.85],[16.23,11.55],[-16.52,11.55],[-19,9.24],[-19,-8.85]];
const blockShape=contour(block.map(([x,z])=>[x,-z]));
function layer(top,depth,color,scale=1){
  const geo=new T.ExtrudeGeometry(blockShape,{depth,bevelEnabled:false});geo.rotateX(-Math.PI/2);
  const o=m(terrain,geo,color,0,top-depth,0,scale,1,scale);o.receiveShadow=true;return o;
}
layer(-1.96,.31,'#9b8c7e',.956);
layer(-1.17,1.00,'#b29b84',.978);
layer(-.46,.71,'#ceb291',.991);
layer(.00,.51,'#a5bf78');
const topTexture=(()=>{
  const c=document.createElement('canvas');c.width=1024;c.height=640;const x=c.getContext('2d');
  x.fillStyle='#a2c971';x.fillRect(0,0,c.width,c.height);
  for(let i=0;i<4900;i++){
    x.fillStyle=['#b3d67d','#a4ce79','#92bc65','#b4d58a','#98bd6d'][i%5];
    const xx=rand()*c.width,yy=rand()*c.height;x.fillRect(xx,yy,1+rand()*9,1+rand()*4);
  }
  for(const [cx,cy] of [[19,23],[9,74],[71,27],[87,64],[51,76]]){
    for(let j=0;j<200;j++){
      x.fillStyle=['#eab1b1','#f3c9bb','#f6d4bc','#ebc3ae'][j%4];
      const a=rand()*TAU,d=rand()**.60*93;
      x.save();x.translate(cx*c.width/100+Math.cos(a)*d,cy*c.height/100+Math.sin(a)*d*.64);
      x.rotate(rand()*TAU);x.fillRect(-2,-1.1,3.7,2);x.restore();
    }
  }
  const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8;return tex;
})();
const topGeo=new T.ShapeGeometry(blockShape);
const uv=topGeo.attributes.uv;
for(let i=0;i<uv.count;i++)uv.setXY(i,(uv.getX(i)+19)/37.85,(uv.getY(i)+11.55)/22.8);
topGeo.rotateX(-Math.PI/2);
const topSurf=new T.MeshToonMaterial({map:topTexture,gradientMap:shadeT});topSurf.userData.outlineParameters=noOutline;
const topMesh=m(terrain,topGeo,topSurf,0,.025,0,1,1,1);topMesh.receiveShadow=true;
for(let i=0;i<88;i++){
  const xx=-16.55+rand()*32.9, xedge=rand()<.5;
  const x=xedge?(rand()<.5?-18.94:18.8):xx,z=xedge?(rand()-.5)*15.9:11.52;
  const o=rb(terrain,['#b7a591','#c5b49e','#c7aa8e','#9c9385'][i%4],x,-.3-rand()*1.54,z,.14+rand()*.32,.085+rand()*.12,.12+rand()*.18);
  o.rotation.y=rand()*6.3;
}
for(let i=0;i<53;i++){
  const x=(rand()-.5)*35,z=(rand()-.5)*21;
  if(Math.abs(z-.43)<2.28 || (x>-7.2&&x<9&&z<2))continue;
  const o=rb(staticSet,['#7ab76e','#93c67c','#b4ce82','#81af62'][i%4],x,.12,z,.22+rand()*.34,.07+rand()*.15,.14+rand()*.22);
  o.rotation.y=rand()*6.3;
}
function board(parent,text,x,y,z,w,h,opts={},turn=0){
  const item=mesh(plane,label(text,opts),x,y,z,w,h,1,parent);item.rotation.y=turn;return item;
}
function roof(parent,c,span,depth,rise,y){
  const s=contour([[-span/2,0],[0,rise],[span/2,0],[span/2,-.15],[0,rise-.16],[-span/2,-.15]]);
  const g=new T.ExtrudeGeometry(s,{depth,bevelEnabled:false});g.translate(0,0,-depth/2);
  const o=m(parent,g,c,0,y,0,1,1,1);o.castShadow=true;
  for(const side of [-1,1]){
    for(let z=-depth/2+.09;z<depth/2;z+=.25)
      eb(parent,side<0?'#73a5a0':'#427b7b',[0,y+rise+.036,z],[side*span/2,y+.036,z],.036,.04);
    eb(parent,'#32595d',[side*span/2,y-.06,-depth/2],[side*span/2,y-.06,depth/2],.086);
  }
  eb(parent,'#609c91',[0,y+rise+.035,-depth/2-.04],[0,y+rise+.035,depth/2+.04],.115,.103);
  return o;
}
function fence(x,z,length,{axis='x'}={}){
  const r=group(staticSet,x,.12,z);if(axis==='z')r.rotation.y=Math.PI/2;
  for(let p=-length/2;p<=length/2+.1;p+=.85){
    b(r,'#566f57',p,.37,0,.076,.76,.083);
    b(r,'#b5c5a6',p,.745,0,.102,.065,.11);
  }
  for(const y of [.24,.53])b(r,'#7f9d7a',0,y,0,length,.073,.074);
}
function windowPanel(r,x,y,z,w=.68,h=.68){
  b(r,'#655f55',x,y,z,w+.12,h+.13,.087);
  const pane=new T.MeshBasicMaterial({color:'#92b5ab'});
  pane.userData.outlineParameters=noOutline;
  b(r,pane,x,y,z+.052,w,h,.045);
  b(r,ivory,x,y,z+.081,.055,h,.031);
  b(r,ivory,x,y,z+.081,w,.054,.034);
  b(r,'#a3b0a2',x,y-h/2-.04,z+.084,w+.17,.075,.19);
  return pane;
}
const warmPanes=[];
const station=group(staticSet,-1.2,.16,-5.52);station.rotation.y=-.018;
const platform=b(staticSet,'#d9cdb4',-1.46,.20,-1.91,19.1,.37,3.62);platform.receiveShadow=true;
b(staticSet,'#aead94',-1.46,.12,-.114,19.13,.235,.12);
for(let i=0;i<38;i++){
  const x=-10.72+i*.496;
  b(staticSet,i%5===0?'#e4b950':'#e4bd57',x,.403,-.471,.484,.055,.34);
  for(let j=0;j<4;j++)for(const q of [-.10,.10]) cb(staticSet,'#f6ce68',x-.174+j*.108,.443,-.471+q,.029,.023);
}
for(let i=0;i<19;i++)b(staticSet,'#b3ad9c',-10.5+i*1.015,.295,-.08,.028,.16,.018);
b(station,'#ebe0be',0,1.37,0,5.43,2.33,2.72).castShadow=true;
b(station,'#8aa495',0,.25,0,5.68,.29,2.92);
for(const x of [-2.48,-1.01,1.03,2.48])b(station,'#9c8f6e',x,1.39,1.39,.098,2.32,.098);
for(const x of [-1.75,1.72])warmPanes.push(windowPanel(station,x,1.39,1.402,.93,.75));
b(station,'#4c6f6a',0,1.07,1.41,1.13,1.82,.09);
b(station,'#b5c0ad',0,1.09,1.47,.91,1.62,.052);
const door=new T.MeshBasicMaterial({color:'#728c84'});warmPanes.push(door);
b(station,door,0,1.4,1.51,.74,.74,.035);
b(station,'#626f67',0,1.31,1.535,.041,.51,.026);
for(let s=0;s<3;s++)b(station,'#bcb8a3',0,.06+s*.08,1.72-s*.13,1.46,.13,.87-s*.21);
b(station,'#709d8a',0,2.08,1.50,5.64,.103,.28);
const rot=group(station);rot.rotation.y=Math.PI/2;
roof(rot,'#518f8a',3.29,5.94,1.12,2.54);
board(station,'春 風 駅',0,2.27,1.542,2.46,.346,{bg:'#466f61',fg:'#fff0be',border:'#d4d3b5',font:'bold 78px serif'});
for(let i=0;i<5;i++)b(station,'#72a093',-2.15+i*1.08,2.55,-.49,.085,.52,.076);
const shelter=group(staticSet,-1.1,.4,-1.92);
for(const x of [-4.2,-1.4,1.4,4.2])for(const z of [-.48,.52]){
  b(shelter,'#4b665b',x,1.173,z,.094,2.37,.094).castShadow=true;
  eb(shelter,'#5d7461',[x,1.88,z],[x+.28,2.16,z],.05);
}
for(let i=0;i<45;i++){
  const xx=-4.52+i*.205;const o=b(shelter,i%3===0?'#93a693':'#6f8f83',xx,2.35,0,.205,.086,1.38);o.rotation.x=-.136;o.castShadow=true;
}
for(const x of [-3.06,.45,2.4]){
  for(const dx of [-.48,.48])b(shelter,'#567363',x+dx,.23,-.32,.086,.46,.38);
  for(let j=0;j<3;j++)b(shelter,'#a67f57',x,.47,-.49+j*.13,1.35,.078,.115);
  for(let j=0;j<2;j++)b(shelter,'#b98c62',x,.68+j*.133,-.53,1.35,.092,.074);
}
const clock=group(shelter,1.47,1.96,.70);
const clockBase=cb(clock,'#567266',0,0,0,.224,.082);clockBase.rotation.x=Math.PI/2;
const clockFace=cb(clock,'!#f5ebce',0,0,.053,.191,.028);clockFace.rotation.x=Math.PI/2;
for(let j=0;j<12;j++){
  const a=TAU*j/12;
  const g=b(clock,'#56616a',.151*Math.sin(a),.151*Math.cos(a),.078,.017,.042,.014);g.rotation.z=-a;
}
eb(clock,'#334851',[0,.001,.079],[.089,.059,.079],.028);
eb(clock,'#334851',[0,.001,.082],[-.014,.137,.082],.018);
for(const [x,isTea] of [[3.55,0],[4.34,1]]){
  const r=group(station,x,0,1.28);
  b(r,isTea?'#74a496':'#aa7e7c',0,.72,0,.63,1.41,.48);
  b(r,'!#c4e2c4',0,.919,.254,.49,.61,.039);
  for(let i=0;i<4;i++)for(let j=0;j<3;j++)
    b(r,['#cc9b8e','#d7ad75','#8aafa3'][(i+j)%3],-.174+i*.116,.675+j*.192,.279,.079,.14,.035);
  b(r,'#52665c',0,.399,.251,.38,.15,.044);
}
for(const x of [4.91,5.24]){
  b(station,'#839384',x,.37,1.45,.254,.73,.36);
  b(station,'#667865',x,.645,1.65,.152,.076,.051);
}
const nameboard=group(staticSet,-7.62,.40,-1.48);
for(const x of [-1.26,1.26])b(nameboard,'#466c59',x,.75,0,.094,1.5,.094);
b(nameboard,'#f0e9ce',0,1.32,.002,2.65,.94,.089);
board(nameboard,'はるかぜ  /  Harukaze',0,1.49,.053,2.52,.48,{bg:'#edf1d5',fg:'#3a6657',border:'#8fb69a',font:'bold 56px sans-serif'});
board(nameboard,'←  Kogane                        Hoshino  →',0,1.11,.054,2.52,.31,{bg:'#7daa95',fg:'#fff9dd',border:'',font:'bold 42px sans-serif'});
fence(-8.5,-4.45,5.5);fence(5.74,-3.64,4.7);fence(-8.3,6.05,5.8);fence(13.03,8.52,3.7);

const zRail=.57;
b(staticSet,'#8e9689',0,.083,zRail,35.91,.117,2.43);
for(let i=0;i<245;i++){
  const x=-17.2+rand()*34.4,z=zRail+(rand()-.5)*2.43;
  rb(staticSet,['#9fa6a1','#b0a79d','#778980','#a9aa9e'][i%4],x,.14,z,.105+rand()*.11,.044,.061+rand()*.11);
}
for(let x=-17.64;x<=17.7;x+=.37)b(staticSet,'#8c7967',x,.173,zRail,.191,.098,1.98);
for(const z of [zRail-.67,zRail+.67]){
  b(staticSet,'#6d7675',0,.235,z,35.86,.165,.12);
  b(staticSet,steel,0,.318,z,35.93,.051,.126);
}
const roadway=group(staticSet,8.67,.046,0);
b(roadway,'#85958c',0,.026,.02,3.25,.105,22.32).receiveShadow=true;
for(const x of [-1.61,1.61])b(roadway,'#bcc9b1',x,.087,.02,.122,.036,22.32);
for(let z=-10.7;z<11;z+=1.01){
  if(Math.abs(z-zRail)<1.6)continue;
  b(roadway,'#e1dbc7',0,.085,z,.055,.023,.41);
}
for(const z of [-1.12,2.34]){
  b(roadway,'#e8e6ce',0,.11,z,2.64,.033,.095);
  const lbl=board(roadway,'止まれ',0,.13,z+(z>0?.64:-.65),1.47,.57,{bg:'#85958c',fg:'#e6e1cc',border:'',font:'bold 88px sans-serif'});
  lbl.rotation.set(-Math.PI/2,0,z>0?0:Math.PI);
}
for(let i=0;i<3;i++)b(roadway,'#929a8d',0,.254,.195+i*.374,3.14,.09,.283);
for(const z of [zRail-.95,zRail+.95])b(roadway,'#a7a696',0,.235,z,3.12,.055,.27);

const crossing=[];
for(const side of [-1,1]){
  const x=8.67+side*1.59,z=zRail+side*1.60;
  b(staticSet,'#767d6f',x,.153,z,.47,.23,.36);
  for(let j=0;j<12;j++)b(staticSet,j%2?'#675d4b':'#dfb853',x,.26+j*.181,z,.11,.192,.109);
  for(const s of [-1,1]){
    const plank=group(staticSet,x,2.40,z);
    plank.rotation.z=s*.65;
    b(plank,'#e7bc5c',0,0,0,.67,.076,.113);
    b(plank,'#534e44',s*.135,0,.065,.22,.079,.03);
  }
  const signals=[];
  for(const d of [-1,1]){
    const lc=new T.MeshBasicMaterial({color:'#654247'});lc.userData.outlineParameters=noOutline;
    const casing=cb(staticSet,'#424e46',x+d*.174,1.78,z+side*.048,.116,.12);casing.rotation.x=Math.PI/2;
    const lamp=cb(lit,lc,x+d*.174,1.78,z+side*.125,.075,.044);lamp.rotation.x=Math.PI/2;
    signals.push({lc,glow:glow(lit,x+d*.174,1.78,z+side*.169,'#ef5859',.44,.48)});
  }
  const gate=group(decor,x,.92,z);
  gate.rotation.y=side<0?0:Math.PI;
  for(let i=0;i<14;i++)b(gate,i%2?'#5a544c':'#e4b957',.13+i*.213,0,0,.219,.071,.074);
  b(gate,'#ffe3a1',3.15,0,0,.055,.08,.078);
  crossing.push({gate,signals});
}
for(const x of [-12.03,-3.92,4.02,11.88]){
  const z=.57;
  cb(staticSet,'#7a897d',x,2.12,z-2.31,.066,4.17);
  eb(staticSet,'#758778',[x,3.51,z-2.29],[x,4.09,z+.18],.041);
  eb(staticSet,'#788a7d',[x,4.06,z-2.29],[x,4.06,z+.69],.057);
  for(const zz of [z-.32,z+.30])cb(staticSet,'#b9baa8',x,4.07,zz,.056,.142);
}
wire(staticSet,'#536f66',[[-14.2,3.92,zRail],[-11.9,4.06,zRail],[-8,3.82,zRail],[-3.92,4.06,zRail],[0,3.82,zRail],[4.05,4.06,zRail],[8,3.82,zRail],[11.91,4.06,zRail],[14.0,3.91,zRail]],.018);
for(const x of [-11.9,-5.6,1.5,6.3,11.8]){
  cb(staticSet,'#8d8a70',x,2,-8.39,.077,4);
  b(staticSet,'#837c66',x,3.65,-8.39,.96,.07,.092);
  for(const s of [-1,1])cb(staticSet,'#cfcaab',x+s*.37,3.73,-8.39,.065,.12);
}
for(const z of [-8.32,-8.46])wire(staticSet,'#788274',[[-11.9,3.78,z],[-8.8,3.38,z],[-5.6,3.78,z],[-2,3.4,z],[1.5,3.78,z],[4,3.49,z],[6.3,3.78,z],[9.2,3.49,z],[11.8,3.78,z]],.016);

function tunnel(side){
  const x=side*13.94,r=group(staticSet,x,.04,zRail);r.rotation.y=-side*Math.PI/2;
  const outline=[[-2.42,0],[-1.29,0]];
  for(let i=0;i<=20;i++){
    const a=Math.PI*(1-i/20);
    outline.push([Math.cos(a)*1.29,1.48+Math.sin(a)*1.29]);
  }
  outline.push([1.29,0],[2.42,0],[2.42,1.4],[2.21,2.57],[1.64,3.32],[.78,3.65],[-.78,3.65],[-1.64,3.32],[-2.2,2.58],[-2.42,1.4]);
  const rimShape=contour(outline);
  const face=new T.ExtrudeGeometry(rimShape,{depth:.27,bevelEnabled:false,curveSegments:16});face.translate(0,0,-.28);
  m(r,face,'#b3b6a1',0,0,0,1,1,1);
  const inside=contour([[-1.31,0],[1.31,0],[1.31,1.47],[1.2,2.07],[.86,2.49],[.42,2.69],[-.42,2.69],[-.86,2.49],[-1.2,2.07],[-1.31,1.47]]);
  m(r,new T.ShapeGeometry(inside),'#405348',0,.022,-.58,1,1,1);
  for(let j=0;j<13;j++){
    const a=Math.PI*j/12;
    const trim=b(r,'#d0cdaf',1.46*Math.cos(a),1.48+1.46*Math.sin(a),.027,.28,.238,.11);
    trim.rotation.z=a-Math.PI/2;
  }
  for(const s of [-1,1])for(let j=0;j<5;j++) b(r,'#c6c2aa',s*1.46,.15+j*.27,.032,.24,.245,.11);
  b(r,'#799066',0,3.23,.07,.87,.19,.075);
  const hill=group(staticSet,x+side*2.4,.28,zRail);
  for(const [dx,y,dz,qx,qy,qz] of [[-.64,1.14,-3.48,2.95,1.46,2.84],[.10,1.29,3.02,3.12,1.62,2.7],[.97,2.24,0,2.44,1.72,3.62],[.46,3.16,0,1.92,1.25,2.37]]) {
    rb(hill,dx<0?'#83af65':'#79a86b',dx*side,y,dz,qx,qy,qz).castShadow=true;
  }
  for(let i=0;i<20;i++){
    const dz=(rand()<.5?-1:1)*(2.25+rand()*1.97);
    rb(hill,['#8db773','#98bd75','#79ad6b','#a5bb7b'][i%4],(rand()-.5)*3,.38+rand()*.81,dz,.64+rand()*.40,.20+rand()*.44,.49+rand()*.48);
  }
}
tunnel(-1);tunnel(1);

function villageHouse(x,z,turn,color,roofColor){
  const r=group(staticSet,x,.08,z);r.rotation.y=turn;
  b(r,'#9da795',0,.14,0,3.62,.28,2.33);
  b(r,color,0,1.03,0,3.34,1.8,2.16).castShadow=true;
  for(const s of [-1,1]){
    b(r,'#8a775e',s*1.64,1.05,1.101,.079,1.82,.051);
    warmPanes.push(windowPanel(r,s*.83,1.14,1.105,.57,.57));
  }
  b(r,'#806f59',0,.78,1.128,.54,1.27,.097);
  b(r,'#ad9776',0,.92,1.186,.40,.89,.028);
  b(r,'#a58f73',0,1.87,1.12,3.45,.11,.08);
  const g=group(r);g.rotation.y=Math.PI/2;
  roof(g,roofColor,2.60,3.78,.88,1.94);
  return r;
}
villageHouse(-10.0,-6.71,.09,'#ead7b2','#758d9a');
villageHouse(5.0,-7.55,-.09,'#d7c3a4','#858b79');
villageHouse(12.29,-8.3,.17,'#e2cca9','#6c8994');
for(const [cx,cz] of [[-5.9,6.8],[12.28,6.02]]){
  b(staticSet,'#af946d',cx,.092,cz,5.32,.13,3.2);
  for(let j=0;j<5;j++){
    b(staticSet,'#9e815f',cx,.181,cz-1.26+j*.62,5.13,.15,.38);
    for(let i=0;i<13;i++){
      const x=cx-2.28+i*.38,z=cz-1.26+j*.62;
      const hue=['#618657','#7ea665','#98b475','#689776'][j%4];
      rb(staticSet,hue,x,.295+rand()*.06,z,.13+rand()*.09,.11+rand()*.075,.145);
      rb(staticSet,'#abae70',x+.052,.36,z-.065,.11,.052,.081);
    }
  }
  for(const s of [-1,1]){
    b(staticSet,'#b9a580',cx+s*2.73,.16,cz,.131,.195,3.35);
    b(staticSet,'#b9a580',cx,.16,cz+s*1.64,5.46,.195,.15);
  }
}
const pinks=['#e7a9b4','#e7b7bc','#efc0c2','#e6a4b1','#f0cac8','#dc9eb0'];
function cherry(x,z,q,shade=0){
  const r=group(staticSet,x,.05,z);r.scale.setScalar(q);
  const trunk='#826960',branch='#9c776b';
  const core=[.12,2.24,.03];
  eb(r,trunk,[0,0,0],[-.08,1.5,.03],.235,.227,true).castShadow=true;
  eb(r,branch,[-.08,1.17,.03],core,.167,.15,true).castShadow=true;
  for(let j=0;j<6;j++){
    const a=j*TAU/6+rand()*.53, le=.78+rand()*.72, y=2.22+rand()*.95;
    const endpoint=[Math.cos(a)*le,y,Math.sin(a)*le],middle=[Math.cos(a)*le*.45,1.75+(j%3)*.16,Math.sin(a)*le*.45];
    eb(r,trunk,core,middle,.101,.105,true).castShadow=true;
    eb(r,branch,middle,endpoint,.077,.083,true).castShadow=true;
    const c=rb(r,pinks[(j+shade)%pinks.length],endpoint[0],endpoint[1]+.32,endpoint[2],.81+rand()*.34,.55+rand()*.24,.71+rand()*.33);
    c.rotation.y=rand()*6.3;c.castShadow=true;
    for(let k=0;k<3;k++){
      rb(r,pinks[(j+k+shade+2)%pinks.length],endpoint[0]+(rand()-.5)*1.1,endpoint[1]+.15+rand()*.81,endpoint[2]+(rand()-.5)*.99,.35+rand()*.36,.33+rand()*.33,.39+rand()*.29).castShadow=true;
    }
  }
  rb(r,pinks[(shade+2)%6],0,3.39,-.12,.91,.63,.82).castShadow=true;
}
cherry(-12.36,6.27,1.29,2);
cherry(-14.74,8.98,.94,0);
cherry(-14.12,-5.42,1.07,3);
cherry(-6.48,-7.12,.92,1);
cherry(1.8,-8.61,1.17,1);
cherry(13.98,8.44,1.19,4);
cherry(15.89,-5.45,.88,5);
cherry(5.05,5.93,.75,0);
for(const [x,z] of [[-14.5,-8.4],[-4.8,8.1],[-1.1,7.8],[3.9,-9.8],[11.1,8.9],[16.1,-6.5],[-16.9,-5.1],[-10.1,9.7],[15.7,5.4]]){
  for(let j=0;j<5;j++){
    rb(staticSet,['#78a673','#86ad74','#9db778'][j%3],x+(rand()-.5)*1.6,.19+rand()*.24,z+(rand()-.5)*1.27,.28+rand()*.32,.25+rand()*.21,.29+rand()*.21);
  }
}
for(const [x,z] of [[-1.58,5.53],[1.27,5.72],[-10.1,3.8],[12.69,7.66],[-4.03,-4.35]]){
  for(let i=0;i<9;i++){
    const dx=(rand()-.5)*1.55,dz=(rand()-.5)*1.1;
    cb(staticSet,'#70905c',x+dx,.16,z+dz,.02,.26);
    bb(staticSet,['#f1d190','#ecd2a7','#df9ea8'][i%3],x+dx,.29,z+dz,.063,.041,.071);
  }
}
const stationLights=[];
for(const [x,z] of [[-9.87,-2.90],[4.65,-2.82],[7.22,1.88],[-.42,-3.17]]){
  cb(staticSet,'#536f61',x,1.35,z,.052,2.58);
  wire(staticSet,'#576f5f',[[x,2.49,z],[x,2.66,z-.03],[x,2.75,z-.22],[x,2.67,z-.37]],.045);
  b(staticSet,'#576d5f',x,2.60,z-.37,.30,.093,.23);
  const lampMat=new T.MeshBasicMaterial({color:'#d4d6aa'});
  lampMat.userData.outlineParameters=noOutline;
  b(lit,lampMat,x,2.53,z-.37,.23,.084,.155);
  const light=new T.PointLight('#ffbb7d',0,6.0,2);light.position.set(x,2.38,z-.37);lit.add(light);
  const g=glow(lit,x,2.54,z-.36,'#ffcc81',1.16,0);
  const smear=pool(lit,x,z-.3,3.1,2.65,'#ffb76a',0,.398);
  stationLights.push({lampMat,light,g,smear});
}

const train=group(scene,-18,0,zRail);
const cuts=[new T.Plane(new T.Vector3(1,0,0),13.94),new T.Plane(new T.Vector3(-1,0,0),13.94)];
renderer.localClippingEnabled=true;
const trainColors=new Map();
function tm(c){
  if(!trainColors.has(c)){
    const material=(c.startsWith('!')?new T.MeshBasicMaterial({color:c.slice(1)}):toon(c).clone());
    material.clippingPlanes=cuts;material.clipShadows=true;trainColors.set(c,material);
  }
  return trainColors.get(c);
}
const carWheels=[], trainWindows=[], headlamps=[];
function car(offset,leading){
  const r=group(train,offset,0,0);
  const white='#efecd6',pink='#d88092',skirt='#678083',glass='#5c8180';
  const bcar=(c,...args)=>box(r,tm(c),...args);
  const ccar=(c,...args)=>cyl(r,tm(c),...args);
  bcar(skirt,0,.82,0,4.02,.33,1.72).castShadow=true;
  bcar(white,0,1.54,0,4.06,1.35,1.78).castShadow=true;
  const curve=contour([[-.94,0],[-.86,.11],[-.64,.23],[.64,.23],[.86,.11],[.94,0]]);
  const cap=new T.ExtrudeGeometry(curve,{depth:4.09,bevelEnabled:false});
  cap.rotateY(Math.PI/2);cap.translate(-2.045,2.20,0);
  m(r,cap,tm('#899895'),0,0,0,1,1,1).castShadow=true;
  bcar(pink,0,1.20,0,4.08,.203,1.81);
  bcar('#f0c1bd',0,1.31,0,4.09,.061,1.825);
  bcar('#88949a',0,1.12,0,4.09,.041,1.823);
  for(const s of [-1,1]){
    for(const x of [-1.58,-.79,0,.81,1.59]){
      const wid=Math.abs(x)>1.4?.53:.60;
      const pane=new T.MeshBasicMaterial({color:glass,clippingPlanes:cuts});
      pane.userData.outlineParameters=noOutline;trainWindows.push(pane);
      bcar('#535e68',x,1.721,s*.895,wid+.087,.517,.031);
      box(r,pane,x,1.73,s*.916,wid,.414,.027);
      bcar('#adb2a7',x+.055,1.72,s*.937,.038,.414,.022);
      if(Math.abs(x)>.5&&Math.abs(x)<1){bcar('#a9aba0',x-.35,1.58,s*.921,.022,1.13,.018);bcar('#a9aba0',x+.35,1.58,s*.921,.022,1.13,.018);}
    }
    for(const x of [-1.49,1.45]){
      const spin=group(r,x,.515,s*.59);
      const tire=cyl(spin,tm('#515a5a'),0,0,0,.262,.155);tire.rotation.x=Math.PI/2;
      const hub=cyl(spin,tm('#9d9f90'),0,0,s*.088,.144,.042);hub.rotation.x=Math.PI/2;
      const axle=box(spin,tm('#6b7773'),0,0,s*.12,.073,.20,.037);
      carWheels.push(spin);
    }
  }
  for(const x of [-2.035,2.035]){
    const s=Math.sign(x);
    bcar('#506866',x,1.783,0,.064,.61,1.37);
    bcar('!#7c9f9d',x+s*.036,1.805,0,.035,.445,1.21);
    bcar('#b9bbb0',x+s*.060,1.81,.026,.026,.438,.049);
    bcar(pink,x+s*.04,1.209,0,.087,.206,1.80);
  }
  if(leading){
    for(const z of [-.54,.54]){
      const lens=new T.MeshBasicMaterial({color:'#eed8a1',clippingPlanes:cuts});
      box(r,lens,2.131,1.196,z,.045,.103,.21);
      const g=glow(r,2.14,1.208,z,'#ffe9a1',.67,0);headlamps.push({lens,g});
    }
    const edge=group(r,2.12,2.10,0);edge.rotation.y=Math.PI/2;
    board(edge,'LOCAL',0,0,0,.47,.111,{bg:'#465652',fg:'#dce6ad',border:'',font:'bold 80px monospace'}).material.clippingPlanes=cuts;
  }else{
    bcar('#849590',.13,2.43,0,1.7,.20,.82);
    for(let i=0;i<4;i++)bcar('#73817d',-.34+i*.28,2.538,0,.15,.03,.65);
    for(const z of [-.29,.29]){
      beam(r,tm('#566c66'),[.98,2.40,z],[.51,2.77,z],.038);
      beam(r,tm('#566c66'),[.51,2.77,z],[.89,2.94,z],.037);
      beam(r,tm('#6d7e70'),[.14,2.40,z],[.51,2.77,z],.037);
    }
    bcar('#738478',.89,2.949,0,.077,.042,.86);
  }
  return r;
}
car(2.13,true);car(-2.13,false);
box(train,tm('#686f67'),0,.81,0,.54,.16,.26);
const nightHead=new T.PointLight('#ffe3a0',0,7.2,2);nightHead.position.set(4.25,1.33,0);train.add(nightHead);

const petalCount=460;
const petalGeo=new T.Shape();
petalGeo.moveTo(0,-.53);petalGeo.bezierCurveTo(-.6,-.19,-.57,.53,-.17,.60);
petalGeo.quadraticCurveTo(-.06,.52,0,.39);petalGeo.quadraticCurveTo(.13,.65,.25,.59);
petalGeo.bezierCurveTo(.63,.38,.51,-.21,0,-.53);
const petals=new T.InstancedMesh(new T.ShapeGeometry(petalGeo,5),new T.MeshBasicMaterial({color:'#fff3f5',side:T.DoubleSide}),petalCount);
petals.material.userData.outlineParameters=noOutline;
petals.frustumCulled=false;scene.add(petals);
const petalSeeds=Array.from({length:petalCount},(_,i)=>{
  petals.setColorAt(i,new T.Color(pinks[i%6]));return [rand(),rand(),rand(),rand(),rand()];
});
const starGeo=new T.BufferGeometry(), starPositions=[];
for(let i=0;i<185;i++){
  const a=rand()*TAU,y=14+rand()*51,d=45+rand()*25;
  starPositions.push(Math.sin(a)*d,y,Math.cos(a)*d);
}
starGeo.setAttribute('position',new T.Float32BufferAttribute(starPositions,3));
const starMat=new T.PointsMaterial({color:'#f8f3d8',size:.10,transparent:true,opacity:0,depthWrite:false});
const stars=new T.Points(starGeo,starMat);scene.add(stars);
for(const m of toonMaterials.values()) if(m.color.getHSL({}).l<.37)m.userData.outlineParameters={thickness:.00095};
batch(terrain,{merge:true});batch(staticSet,{merge:true});

const ctl=new OrbitControls(cam,canvas);ctl.enableDamping=true;ctl.dampingFactor=.10;
ctl.enablePan=false;ctl.minPolarAngle=.22;ctl.maxPolarAngle=1.37;ctl.autoRotateSpeed=.38;
canvas.tabIndex=0;canvas.setAttribute('aria-label','Harukaze Station. Drag to orbit. Scroll or pinch to zoom.');
ctl.target.set(-.15,-.95,.12);
function cameraStart(){
  const radius=cam.aspect<1?70/cam.aspect*.83:54.5;
  const yaw=.53,angle=.68;
  cam.position.set(ctl.target.x+radius*Math.cos(angle)*Math.sin(yaw),ctl.target.y+radius*Math.sin(angle),ctl.target.z+radius*Math.cos(angle)*Math.cos(yaw));
  ctl.minDistance=radius*.53;ctl.maxDistance=radius*1.7;ctl.update();
}
cameraStart();addEventListener('resize',cameraStart);
const query=new URLSearchParams(location.search), reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
let orbit=!reduced, playing=!reduced&&!query.has('still'), time=query.has('still')?10:reduced?10:0, elapsed=time, darkTarget=0,dark=0,call=false,callAfterWrap=false;
if(!playing)orbit=false;
const play=document.querySelector('#play'),orbitBtn=document.querySelector('#orbit'),status=document.querySelector('#status');
function showOrbit(){orbitBtn.setAttribute('aria-pressed',String(orbit));}
showOrbit();play.hidden=!reduced;
play.onclick=()=>{playing=!playing;play.textContent=playing?'Pause':'Play';};
orbitBtn.onclick=()=>{orbit=!orbit;showOrbit();};
function setNight(value){
  darkTarget=Number(value);document.body.dataset.night=String(value);
  document.querySelector('#day').setAttribute('aria-pressed',String(!value));
  document.querySelector('#night').setAttribute('aria-pressed',String(value));
}
document.querySelector('#day').onclick=()=>setNight(false);document.querySelector('#night').onclick=()=>setNight(true);
document.querySelector('#train').onclick=()=>{
  callAfterWrap=time>=7;call=true;playing=true;if(reduced)play.textContent='Pause';
  status.textContent='Next train requested';
};
window.solSeek=t=>{time=((t%32)+32)%32;elapsed=time;playing=false;orbit=false;showOrbit();call=false;};
const toonWhite=new T.Color('#eeeece'), moon=new T.Color('#a4cce5');
const groundSun=new T.Color('#d3bc86'), groundMoon=new T.Color('#485858');
const lightDay=new T.Color('#fff0c7'), lightNight=new T.Color('#879bcc');
const signaled=new T.Color('#ffe4a5'), unlit=new T.Color('#d4d6aa');
const windowNight=new T.Color('#ffc98a'), windowDay=new T.Color('#92b5ab');
const trainNight=new T.Color('#ffd49e'), trainDay=new T.Color('#5c8180');
const silk=new T.Object3D();
const ease=t=>clamp(t)**2*(3-2*clamp(t));
let prior=0,lastPhase='',speedStep=0;
function draw(now){
  const dt=prior?Math.min(.065,(now-prior)/1000):0;prior=now;
  if(playing){
    elapsed+=dt;
    const extra=call?(time>8.5&&time<15.9?5:time>=26.8||time<7?2.7:1):1;
    const next=time+dt*extra;
    if(next>=32)callAfterWrap=false;
    time=next%32;
  }
  const center=time<7?mix(-20.0,-1.33,ease(time/7)):time<15.9?-1.33:time<26.8?mix(-1.33,20.25,ease((time-15.9)/10.9)):20.25;
  train.position.x=center;
  const phase=time<7?'Arriving':time<15.9?'At the platform':time<26.8?'Departing':'Spring on the local line';
  if(call&&!callAfterWrap&&phase==='At the platform')call=false;
  const shown=call?'Next train requested':phase;
  if(shown!==lastPhase){status.textContent=shown;lastPhase=shown;}
  const gateDown=ease((time-15.7)/2.0)*ease((26.2-time)/1.55);
  const trafficActive=time>=15.3&&time<=26.45;
  crossing.forEach(({gate,signals},i)=>{
    gate.rotation.z=(Math.PI/2-.09)*(1-gateDown);
    signals.forEach(({lc,glow},j)=>{
      const blink=trafficActive&&(Math.floor(time*2.6)+i+j)%2===0;
      lc.color.set(blink?'#ff615f':'#663c48');glow.material.opacity=blink?.74:0;
    });
  });
  const moved=train.visible && Math.abs(speedStep-center)<2?center-speedStep:0;speedStep=center;
  carWheels.forEach(w=>w.rotation.z-=moved/.262);
  dark=mix(dark,darkTarget,reduced?1:1-Math.exp(-dt*4.8));
  fill.color.copy(toonWhite).lerp(moon,dark);
  fill.groundColor.copy(groundSun).lerp(groundMoon,dark);
  fill.intensity=mix(2.05,1.15,dark);
  softKey.color.copy(lightDay).lerp(lightNight,dark);softKey.intensity=mix(2.18,.86,dark);
  bounced.intensity=mix(.57,.69,dark);
  warmPanes.forEach((p,i)=>p.color.copy(windowDay).lerp(windowNight,dark*(i%5===1?.78:1)));
  trainWindows.forEach(p=>p.color.copy(trainDay).lerp(trainNight,dark));
  stationLights.forEach(({lampMat,light,g,smear})=>{
    lampMat.color.copy(unlit).lerp(signaled,dark);light.intensity=dark*11;g.material.opacity=dark*.55;smear.material.opacity=dark*.38;
  });
  const inView=center+4.25>-13.94&&center+4.25<13.94;
  headlamps.forEach(({g,lens})=>{g.material.opacity=inView?dark*.68:0;lens.color.copy(unlit).lerp(signaled,dark);});
  nightHead.intensity=inView?dark*8.9:0;
  starMat.opacity=dark*.77;
  petalSeeds.forEach(([a,b,c,d,e],i)=>{
    const f=((elapsed*(.09+c*.060)+d)%1), x=-18.1+a*35.9,z=-10.3+b*20.8;
    silk.position.set(x+Math.sin(f*TAU+c*7.2)*.38+f*1.1,6.7*(1-f)+.075,z+Math.cos(f*4.7+d*8.2)*.39);
    silk.rotation.set(.31+e*6.3+f*3.2,f*3.7+c*4,2.2+b*4.9);
    const q=(.08+c*.105)*Math.min(1,f*17,(1-f)*12);
    silk.scale.set(q,q,1);silk.updateMatrix();petals.setMatrixAt(i,silk.matrix);
  });
  petals.instanceMatrix.needsUpdate=true;
  ctl.autoRotate=orbit;ctl.update(dt);
  effect.render(scene,cam);
  window.__sol={ready:true,time,phase,night:dark,orbit,gate:gateDown,position:center,camera:cam.position.toArray(),requested:call,playing,drawCalls:renderer.info.render.calls};
  requestAnimationFrame(draw);
}
requestAnimationFrame(draw);
