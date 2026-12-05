import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { T, canvasTexture, modelLibrary, rng, stage } from './common.js';

const { scene, camera, start } = stage({
  label: '微缩神社，从红色鸟居到后方正殿，庭院里的像素巫女正在扫地。可拖拽旋转，滚轮或双指缩放。',
  background: '#f6e4ce', cameraPosition: [11.4, 9.2, 15.5], target: [0, 1.05, 0], size: 13.8,
});
const { mesh, box, pebble, group, mat, branch, cylinder, tube } = modelLibrary();
const random = rng(73);
const red = '#a83d32', redLight = '#be5240', vermilion = '#c05a45', oak = '#644037';
const ivory = '#f8e4c9', earth = '#a49b78', stone = '#9a9483', charcoal = '#37414a';
const model = group(scene);
const flutter = [];
const canopies = [];

scene.add(new T.HemisphereLight('#ffeed6', '#857884', 2.05));
const sun = new T.DirectionalLight('#fff5e8', 2.15);
sun.position.set(-4, 14, 5);
sun.castShadow = true;
Object.assign(sun.shadow.camera, {left: -9, right: 9, top: 9, bottom: -9, far: 36});
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.normalBias = 0.028;
scene.add(sun);

const floor = mesh(scene, new T.PlaneGeometry(200, 200), new T.ShadowMaterial({ color: '#735a48', opacity: .30 }), 0, -1.22, 0, false);
floor.rotation.x = -Math.PI / 2;
for (const [w,h,y,r,color] of [
  [10.55,.23,-1.04,.10,'#513d38'],
  [10.72,.29,-.82,.12,'#a56a4a'],
  [10.56,.62,-.42,.09,'#76776d'],
  [10.57,.18,-.08,.08,'#a49b78'],
]) mesh(model, new RoundedBoxGeometry(w,h,w,3,r), color, 0,y,0);

for (const s of [-1,1]) {
  for (let row=0; row<3; row++) {
    for (let i=0; i<(row%2 ? 12 : 13); i++) {
      const x = (i - 6 + (row%2)*.5) * .787;
      const y = -.63 + row*.168;
      const color = ['#929081','#858577','#a39b89','#797e76','#968878'][(i*11+row*3+(s+1))%5];
      const width = .73 + random()*.035;
      box(model, width,.144,.05, x,y,s*5.267,color,false);
      box(model, .05,.144,width, s*5.267,y,x,color,false);
    }
  }
  for(const y of [-.93,-.75]) {
    box(model,10.37,.025,.025,0,y,s*5.35,'#d09360',false);
    box(model,.025,.025,10.37,s*5.35,y,0,'#d09360',false);
  }
}
const grain = canvasTexture(512,512,ctx=>{
  ctx.fillStyle='#b4a882';
  ctx.fillRect(0,0,512,512);
  for(let i=0;i<25000;i++){
    ctx.fillStyle = i%3 ? 'rgba(80,68,39,.085)' : 'rgba(255,243,187,.21)';
    ctx.fillRect(random()*512,random()*512,1,1);
  }
  for(let i=0;i<180;i++){
    const x=random()*512,y=random()*512,r=2+random()*15;
    const g=ctx.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,i%2 ? '#777e3d26':'#f6dca727');g.addColorStop(1,'#b4a88200');
    ctx.fillStyle=g;ctx.fillRect(x-r,y-r,2*r,2*r);
  }
});
const ground = mesh(model,new T.PlaneGeometry(10.38,10.38),new T.MeshStandardMaterial({map:grain,roughness:1}),0,.012,0,false);
ground.rotation.x=-Math.PI/2;
const slabGeo = new RoundedBoxGeometry(1,1,1,2,.12);
function slab(w,h,d,x,y,z,color){
  const o=mesh(model,slabGeo,color,x,y,z);
  o.scale.set(w,h,d);
  return o;
}
slab(7.3,.3,4.1,-.12,.095,-2.62,'#8f8676');
slab(7.24,.13,4.05,-.12,.26,-2.62,'#a39378');
for(let i=0;i<5;i++){
  const y=.031+i*.026;
  slab(2.75,.064,.195,-.1,y,.45-i*.195, i%2 ? '#b4ad94' : '#bab29d');
}
for(let i=0;i<10;i++){
  const z=.71+i*.467;
  for(let col=0;col<2;col++){
    const p=slab(.74+random()*.11,.075,.42,-.53+col*.85+random()*.055,.027,z,['#b4ab95','#a29d8b','#c2b59c','#b9ad92'][(i+col*3)%4]);
    p.rotation.y=(random()-.5)*.15;
  }
}
for(let i=0;i<10;i++){
  const p=slab(.33,.05,.30,2.82+i*.106,.034,1.1+i*.357,i%2?'#ab9e83':'#b0a58b');
  p.rotation.y=random()*.5;
}

// Roof profiles have curved slopes, cap ridges, and individual tile ribs.
function roof(parent, w, d, height, ox, oy, oz, color = charcoal) {
  const g=group(parent,ox,oy,oz);
  const sample=(s,side)=>[height*(1-s)**1.63+.075*s**9,side*s*d*.5];
  for(const side of [-1,1]){
    const points=[], tris=[];
    for(let i=0;i<=12;i++){
      const s=i/12,[y,z]=sample(s,side), e=w/2+.15*s**5;
      points.push(-e,y,z,e,y,z);
      if(i) {
        const k=i*2;
        tris.push(k-2,k-1,k,k,k-1,k+1);
      }
    }
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(points,3));
    geometry.setIndex(tris);
    geometry.computeVertexNormals();
    const roofMaterial=mat(color);
    roofMaterial.side=T.DoubleSide;
    mesh(g,geometry,roofMaterial,0,0,0);
    for(let i=0;i<=Math.round(w*9);i++){
      const x=(i/Math.round(w*9)-.5)*w;
      tube(g,Array.from({length:8},(_,q)=>{
        const s=q/7,[y,z]=sample(s,side);
        return [x*(1+.035*s**3),y+.012,z];
      }),i%5===0?.017:.011,i%5===0?'#596368':'#47545b');
    }
    tube(g,Array.from({length:13},(_,i)=>{
      const x=(i/12-.5)*(w+.28),[y,z]=sample(1,side);
      return [x,y+.055*Math.abs(i/6-1)**5,z];
    }),.045,'#303b44');
    for(const s of [.20,.41,.63,.83]){
      const [y,z]=sample(s,side);
      box(g,w,.014,.017,0,y+.011,z,'#57616a',false);
    }
  }
  tube(g,[[-w*.52,height+.09,0],[-w*.4,height+.04,0],[0,height+.045,0],[w*.4,height+.04,0],[w*.52,height+.09,0]],.061,'#303940');
  for(const s of [-1,1]){
    const xy=Array.from({length:17},(_,i)=>{
      const k=(i-8)/8;
      return sample(Math.abs(k),Math.sign(k));
    });
    const shape = new T.Shape();
    shape.moveTo(xy[0][1],.005);
    for(const [y,z] of xy) shape.lineTo(z,y-.025);
    shape.lineTo(xy.at(-1)[1],.005);
    const face=mesh(g,new T.ShapeGeometry(shape),new T.MeshStandardMaterial({color:oak,side:T.DoubleSide}),s*w*.46,0,0);
    face.rotation.y=-Math.PI/2;
  }
  return g;
}

const hall=group(model,-.43,.31,-2.55);
box(hall,4.6,.21,3.11,0,.08,.1,'#7b5140');
for(let i=0;i<34;i++)
  box(hall,.13,.047,3.16,-2.21+i*.134,.207,.1,i%3?'#b98661':'#ad7753');
box(hall,3.87,1.69,2.44,0,1.08,-.19,ivory);
box(hall,4.06,.13,2.70,0,1.95,-.19,oak);
for(const x of [-1.99,-1.25,-.75,.75,1.25,1.99])
  box(hall,.135,1.76,.15,x,1.10,1.057,red);
for(const z of [-1.37,-.54,.30,1.06]){
  for(const s of [-1,1]) box(hall,.14,1.76,.128,s*1.96,1.08,z,red);
}
for(const y of [.31,.58,1.76,1.94]){
  box(hall,4.02,.095,.1,0,y,1.067,red);
  for(const s of [-1,1]) box(hall,.10,.095,2.47,1.977*s,y,-.17,red);
}
for(const s of [-1,1]){
  const x=s*.365;
  box(hall,.72,1.26,.1,x,.98,1.09,'#6a493c');
  box(hall,.57,.49,.018,x,1.30,1.155,'#d6ac78');
  box(hall,.56,.40,.018,x,.704,1.155,'#88584a');
  for(let j=0;j<7;j++) box(hall,.021,.51,.022,x-.25+j*.084,1.3,1.169,'#704736');
  for(let j=0;j<4;j++) box(hall,.57,.021,.022,x,1.11+j*.129,1.17,'#704736');
  box(hall,.033,.13,.039,s*.078,1.0,1.182,'#e4b55b');
  box(hall,.59,.58,.036,s*1.55,1.20,1.055,'#bd925c');
  for(let j=0;j<6;j++) box(hall,.022,.59,.03,s*1.55-.25+j*.10,1.20,1.073,oak);
  for(let j=0;j<4;j++) box(hall,.59,.022,.03,s*1.55,1+j*.134,1.075,oak);
  for(const z of [-.96,-.12,.68]){
    box(hall,.025,.55,.56,s*1.974,1.21,z,'#ddbc89');
    for(let j=0;j<7;j++) box(hall,.03,.55,.018,s*1.994,1.21,z-.25+j*.083,oak);
    for(let j=0;j<4;j++) box(hall,.03,.018,.56,s*1.994,1.0+j*.139,z,oak);
  }
}
for (const s of [-1,1]) {
  box(hall,1.14,.052,.085,s*1.54,.56,1.70,oak);
  for(let j=0;j<5;j++) box(hall,.069,.42,.083,s*(1.0+j*.267),.41,1.70,red);
  box(hall,.092,.052,2.96,s*2.23,.56,.2,oak);
  for(let j=0;j<9;j++) box(hall,.06,.38,.061,s*2.23,.41,-1.23+j*.355,red);
  box(hall,.135,1.77,.144,s*1.38,1.11,1.61,red);
  box(hall,.20,.102,.2,s*1.38,.29,1.61,'#665549');
}
for(let i=0;i<5;i++) box(hall,1.77,.073+i*.041,.135,0,(.073+i*.041)*.5,2.23-i*.132,i%2?'#9c6b50':'#b1815b');
box(hall,2.91,.12,.16,0,1.92,1.65,redLight);
for(let j=0;j<20;j++) box(hall,.092,.105,.43,-2.23+j*.236,1.931,1.12,'#936446');
roof(hall,4.93,3.3,1.03,0,1.99,-.21);
roof(hall,1.54,3.27,.62,0,2.025,1.08).rotation.y=Math.PI/2;
for(const s of [-1,1]){
  branch(hall,[s*1.65,1.91,1.72],[0,2.63,1.9],.044,redLight,1);
  branch(hall,[s*1.65,1.983,1.72],[0,2.705,1.9],.027,ivory,1);
}
function sign(words, bg, fg) {
  return new T.MeshBasicMaterial({map:canvasTexture(256,128,c=>{
    c.fillStyle=bg; c.fillRect(0,0,256,128);
    c.strokeStyle=fg;c.lineWidth=3;c.strokeRect(10,10,236,108);
    c.font='bold 48px serif';c.textAlign='center';c.textBaseline='middle';
    c.fillStyle=fg;c.fillText(words,128,67);
  })});
}
mesh(hall,new T.PlaneGeometry(.71,.24),sign('博麗神社','#402d2b','#ecc582'),0,2.246,1.92,false);
const offering=group(hall,0,.23,1.61);
box(offering,.73,.275,.40,0,.138,0,'#9b684b');
box(offering,.81,.079,.47,0,.28,0,oak);
for(let j=0;j<9;j++) box(offering,.048,.033,.42,-.335+j*.083,.336,0,'#d6a575');
const rope=group(hall,0,1.81,1.765);
tube(rope,[[-1.38,.1,0],[-.87,-.02,.055],[0,-.14,.10],[.87,-.02,.055],[1.38,.1,0]],.037,'#c49a59');
for(let i=0;i<7;i++){
  const x=-.99+i*.33, y=-.14+.10*(x/.99)**2;
  const p=group(rope,x,y,.093);
  for(let j=0;j<3;j++) box(p,.064,.075,.011,-j*.028,-.043-j*.048,0,ivory).rotation.z=.44;
  flutter.push(p);
}
const bell=group(hall,0,1.64,1.82);
pebble(bell,.119,.096,.105,0,0,0,'#b07f40');
box(bell,.116,.018,.017,0,-.024,.092,'#5b4439',false);
tube(bell,[[0,-.055,0],[.014,-.36,.02],[-.008,-.69,.08],[.029,-.93,.11]],.023,'#dec59a');
for(let j=0;j<4;j++) branch(bell,[0,-.91,.11],[(j-1.5)*.023,-1.015,.1],.009,'#ab5540');
for(const s of [-1,1]){
  const l=group(hall,s*1.20,1.825,1.81);
  cylinder(l,.022,.022,.12,0,-.04,0,oak);
  const paper=pebble(l,.11,.16,.11,0,-.219,0,'#f6c18d');
  paper.material=mat('#f6c18d').clone();
  paper.material.emissive.set('#c45b28');
  for(const y of [-.08,-.35]) cylinder(l,.082,.082,.037,0,y,0,oak);
  flutter.push(l);
}

// The entrance gate and the working courtyard.
const gate=group(model,-.25,.015,3.45);
for(const s of [-1,1]){
  cylinder(gate,.106,.132,1.96,s*.91,.98,0,redLight).rotation.z=s*.045;
  cylinder(gate,.153,.158,.30,s*.95,.15,0,'#504544');
}
box(gate,2.40,.13,.19,0,1.57,0,red);
const lintel=[[-1.39,2.14,0],[-1.0,2.055,0],[0,2.015,0],[1.0,2.055,0],[1.39,2.14,0]];
tube(gate,lintel,.093,redLight);
tube(gate,lintel.map(([x,y,z])=>[x,y+.106,z]),.068,'#3f454c');
box(gate,.30,.40,.101,0,1.802,0,red);
mesh(gate,new T.PlaneGeometry(.22,.235),sign('博麗','#382d2c','#e1bd84'),0,1.795,.064,false);

function lantern(x,z){
  const g=group(model,x,.01,z);
  box(g,.43,.12,.39,0,.06,0,stone);
  cylinder(g,.107,.148,.36,0,.266,0,'#928c7b',8);
  box(g,.32,.105,.31,0,.48,0,'#aaa393');
  box(g,.235,.23,.225,0,.635,0,'#6d665d');
  box(g,.135,.132,.004,0,.646,.115,'#dba975',false);
  box(g,.004,.132,.135,.119,.646,0,'#c79367',false);
  const top=cylinder(g,.09,.235,.156,0,.818,0,stone,4);
  top.rotation.y=Math.PI/4;
  pebble(g,.084,.078,.084,0,.92,0,'#aaa38e');
}
for(const x of [-1.24,1.05]) for(const z of [1.12,2.82,4.37]) lantern(x,z);
function fence(x,z,w,az){
  const g=group(model,x,.025,z);g.rotation.y=az;
  for(const y of [.25,.49]) box(g,w,.069,.085,0,y,0,'#a67757');
  for(let x=-w/2+.06;x<=w/2;x+=.29){
    box(g,.067,.64,.084,x,.32,0,'#80583f');
    box(g,.078,.043,.095,x,.632,0,'#b88862');
  }
}
fence(-4.37,.78,4.4,Math.PI/2);
fence(4.76,2.86,3.45,Math.PI/2);
fence(2.88,-4.47,3.5,0);

const annex=group(model,3.29,.30,-2.42);annex.rotation.y=-.13;
box(annex,1.53,.15,1.36,0,.068,0,oak);
box(annex,1.35,1.04,1.18,0,.63,0,'#a57456');
for(let i=0;i<13;i++) box(annex,.092,1.03,.025,-.606+i*.101,.635,.60,i%3?'#ad7d59':'#b48b62');
box(annex,.60,.83,.041,0,.56,.625,'#65453b');
for(let i=0;i<7;i++)box(annex,.064,.79,.03,-.252+i*.084,.55,.655,'#895b43');
roof(annex,1.78,1.56,.44,0,1.16,0);
for(const x of [-.80,.88]){
  cylinder(annex,.127,.134,.26,x,.14,.55,'#996b49',9);
  for(const y of [.065,.225]) cylinder(annex,.144,.144,.036,x,y,.55,'#58493d',9);
}

const wash=group(model,2.65,.04,.49);wash.rotation.y=-.22;
for(const x of [-.55,.55]) for(const z of [-.30,.30])
  box(wash,.072,1.37,.079,x,.68,z,oak);
roof(wash,1.42,1.02,.25,0,1.31,0,'#545656');
box(wash,1.02,.27,.59,0,.34,0,'#888c7d');
box(wash,.85,.018,.43,0,.49,0,'#5b9387',false);
for(const x of [-.485,.485]) box(wash,.063,.059,.58,x,.50,0,'#aaa596');
for(const z of [-.262,.262]) box(wash,1.03,.059,.059,0,.50,z,'#a5a398');
branch(wash,[-.32,.55,-.2],[.23,.55,.22],.02,'#e3b77a',1);
cylinder(wash,.071,.071,.053,-.33,.548,-.204,'#c38f56');
for(let i=0;i<4;i++) box(wash,.25-i*.04,.012,.012,.21,.506,-.126+i*.075,'#9fc5ad',false);

function rack(x,z,bg,words){
  const g=group(model,x,.014,z);g.rotation.y=.15;
  for(const s of [-1,1]) box(g,.078,.98,.079,s*.455,.49,0,oak);
  roof(g,1.16,.60,.175,0,.96,0,'#6a5651');
  mesh(g,new T.PlaneGeometry(.48,.15),sign(words,bg,'#67463a'),0,.89,.13,false);
  for(const y of [.37,.59]){
    box(g,.98,.029,.049,0,y,0,'#a57559');
    for(let j=0;j<7;j++){
      const p=group(g,-.37+j*.122,y,.039);
      box(p,.08,.088,.015,0,-.055,0,j%3 ? bg : '#d5ac76');
      box(p,.022,.014,.009,0,-.046,.01,'#9f6450',false);
      flutter.push(p);
    }
  }
}
rack(-2.61,.57,'#e4c49a','絵馬');
rack(-3.54,1.32,'#eee2ce','おみくじ');
const notice=group(model,1.91,.03,3.09);notice.rotation.y=-.36;
for(const x of [-.23,.23]) box(notice,.048,.57,.049,x,.28,0,oak);
box(notice,.61,.30,.047,0,.51,0,'#79523d');
mesh(notice,new T.PlaneGeometry(.50,.23),sign('境内','#dfc397','#705444'),0,.515,.027,false);
branch(hall,[-2.31,.24,1.0],[-2.18,1.08,.91],.022,'#bb9666',1);
pebble(hall,.10,.17,.07,-2.31,.32,1.0,'#aa784e');

function tree(x,z,scale,pink){
  const g=group(model,x,.023,z);g.scale.setScalar(scale);
  const bark=pink?'#745147':'#655042';
  const ends=[[-.82,1.96,.49],[-1.09,2.58,-.34],[.79,2.43,.44],[.30,3.14,-.55],[1.11,2.79,-.46],[-.19,2.59,.92]];
  branch(g,[.15,0,0],[0,.88,.07],.179,bark,.82);
  branch(g,[0,.77,.07],[-.21,1.62,.03],.149,bark,.81);
  branch(g,[-.21,1.55,.03],[.25,2.57,-.16],.128,bark);
  const colors=pink
    ? ['#be7281','#d88695','#e39ba7','#ecb2b9','#f4c4bb']
    : ['#446450','#55795a','#688866','#7c9668','#9aab77'];
  for(const [i,to] of ends.entries()){
    if(!pink) to[1]*=1.17;
    branch(g,[-.13,1.34+i*.11,.02],to,.086,bark,.35);
    const b=group(g,...to);canopies.push(b);
    for(let j=0;j<(pink?20:15);j++){
      const a=random()*Math.PI*2, r=Math.sqrt(random())*.78;
      const rx=Math.cos(a)*r,rz=Math.sin(a)*r,ry=(1-r)*(.20+random()*.35)+(random()-.5)*.25;
      const size=.19+random()*.24;
      const cloud=pebble(b,size*(1.35+random()*.37),size*(pink?.94:.65),size*1.31,rx,ry,rz,colors[Math.min(4,Math.floor(random()*4+ry))]);
      cloud.rotation.y=random()*7;
      if(pink&&j%4===0) {
        const bloom=pebble(b,.088,.019,.069,rx+.06,ry+size*.82,rz, '#f7d5cd',false);
        bloom.rotation.y=random()*5;
      }
    }
  }
  for(let j=0;j<6;j++){
    const a=j*Math.PI/3;
    branch(g,[.13,.19,0],[Math.cos(a)*(.44+random()*.16),.025,Math.sin(a)*.45],.076,bark,.22);
  }
}
tree(-3.58,-2.05,1.07,true);
tree(3.62,-3.72,1.12,false);
tree(-3.96,3.18,.62,true);
tree(4.14,1.66,.56,false);
for(let i=0;i<185;i++){
  const x=(random()-.5)*9.99,z=(random()-.5)*9.99;
  if((Math.abs(x+.17)<1.52 && z>-.67)||(Math.abs(x)<2.9&&z<-.64)||(x>2.05&&x<4.1&&z<1.11&&z>-3.15))continue;
  const y=z<-.64&&Math.abs(x)<3.65 ? .34 : .02;
  const size=.047+random()**5*.23;
  pebble(model,size*1.45,size*.55,size,x,y+size*.21,z,['#a29479','#867b6b','#a29f87','#9e8c79'][i%4],false);
  if(i%3===0) {
    const color=['#5d7452','#6d8157','#8e925e'][i%3+Math.floor(random()*3)];
    for(let k=0;k<4;k++) pebble(model,size*1.6,size*.83,size,x+(random()-.5)*size*2,y+size*.34,z+(random()-.5)*size,color,k===0);
  }
}

const swirls=[];
const petalColors=['#c37b75','#e4a0a0','#dbb07f','#ad8858'];
for(let i=0;i<117;i++){
  const x=i<72?(random()-.5)*5.4:(random()-.5)*9.9;
  const z=i<72?random()*3.35+1.47:random()*9.8-4.9;
  if(z<-.6 && Math.abs(x)<3.75) continue;
  const o=pebble(model,.047+random()*.029,.009,.026,x,.03,z,petalColors[i%4],false);
  o.rotation.y=random()*6.3;
  swirls.push({o,x,z,angle:o.rotation.y});
}
const flying=[];
for(let i=0;i<22;i++){
  const p=pebble(model,.051,.014,.033,0,0,0,petalColors[i%4],false);
  flying.push([p,random()*6.3,random()*7,random()*5]);
}

// The attendant is an original pixel sprite with an indigo head scarf.
function sprite(frame, jump) {
  return canvasTexture(32,38,c=>{
    const ink='#554047', hair='#4d3d40', scarf='#435475', light='#eddcc8', sleeve='#f9e7ce';
    const soft='#d39a85', red='#ab4c54', pink='#ce6871', shade='#814354', skin='#f6c6a5';
    function rect(color,x,y,w,h){c.fillStyle=color;c.fillRect(x,y,w,h)}
    const legs=jump ? [2,-1] : [0,0];
    rect(ink,10,31+legs[0],5,6);rect(ink,18,31+legs[1],5,6);
    rect(light,11,31+legs[0],3,4);rect(light,19,31+legs[1],3,4);
    rect(shade,9,35+legs[0],6,3-legs[0]);rect(red,18,35+legs[1],6,3);
    rect(ink,10,16,12,17);rect(red,11,21,10,11);rect(pink,12,21,3,10);rect(shade,18,23,3,9);
    rect(sleeve,12,16,7,6);rect(soft,12,19,8,3);rect(scarf,12,22,8,2);
    rect(ink,8,5,15,13);rect(hair,8,6,8,11);rect(hair,7,14,4,9);
    rect(hair,6,20,4,5);rect(scarf,6,22,4,2);rect(hair,5,24,4,3);
    rect(skin,12,8,10,7);rect(skin,13,15,8,2);rect(soft,19,14,4,1);
    rect(ink,13,10,2,3);rect(ink,20,10,1,3);rect('#fff1dd',13,10,1,1);
    rect(hair,11,6,11,3);rect(hair,11,8,2,3);
    rect(scarf,9,4,13,3);rect(scarf,11,2,9,3);rect('#687796',12,3,6,1);
    rect(light,9,5,13,1);rect(scarf,8,5,2,2);
    rect(scarf,5,4,4,2);rect(scarf,6,2,3,2);
    const offset=[0,2,4,3,1,-1][frame];
    rect(ink,20,17,4,8);rect(sleeve,20,17,4,7);rect(soft,21,22,4,2);
    rect(skin,23,22,2,2);
    c.strokeStyle='#805c47';c.lineWidth=1.35;
    c.beginPath();c.moveTo(22,16);c.lineTo(23+offset,33-(jump?3:0));c.stroke();
    rect('#bd8a58',21+offset,32-(jump?3:0),5,2);
    rect('#cfab70',20+offset,34-(jump?3:0),7,3);
    rect('#b08254',21+offset,35-(jump?3:0),1,2);rect('#b08254',24+offset,35-(jump?3:0),1,2);
  },true);
}
const frames=Array.from({length:6},(_,i)=>sprite(i,false));
const jumping=sprite(2,true);
const personMat=new T.MeshStandardMaterial({map:frames[0],alphaTest:.48,side:T.DoubleSide,roughness:1});
const person=mesh(model,new T.PlaneGeometry(.90,1.069),personMat,0,0,0,false);
person.receiveShadow=false;
const shadowMap=canvasTexture(96,96,c=>{
  const g=c.createRadialGradient(48,48,3,48,48,47);
  g.addColorStop(0,'#3d3029b0');g.addColorStop(.42,'#3d302960');g.addColorStop(1,'#3d302900');
  c.fillStyle=g;c.fillRect(0,0,96,96);
});
const contact=mesh(model,new T.PlaneGeometry(.91,.54),new T.MeshBasicMaterial({
  map:shadowMap,transparent:true,depthWrite:false,
}),0,.022,0,false);
contact.rotation.x=-Math.PI/2;
const spots=[[1.58,3.62],[1.80,2.13],[2.58,3.20],[1.55,4.22]];
start(t=>{
  const cycle=Math.floor(t/5), local=t%5, a=spots[cycle%4], b=spots[(cycle+1)%4];
  const hop=T.MathUtils.clamp((local-4.08)/.66,0,1);
  const glide=hop*hop*(3-2*hop);
  const height=Math.sin(hop*Math.PI)*.51;
  const x=T.MathUtils.lerp(a[0],b[0],glide), z=T.MathUtils.lerp(a[1],b[1],glide);
  const crouch=local>=3.88&&local<=4.08 ? Math.sin((local-3.88)/.20*Math.PI)*.12
    : local>4.74&&local<4.94?Math.sin((local-4.74)/.20*Math.PI)*.10:0;
  const breathing=.012*Math.sin(t*5.2);
  person.material.map=height>.045?jumping:frames[local<3.76?Math.floor(local*8)%6:0];
  person.scale.set(cycle%2===0?1:-1,1-crouch+breathing,1);
  person.position.set(x,.044+height+1.069*.5*person.scale.y,z);
  person.rotation.y=Math.atan2(camera.position.x-x,camera.position.z-z);
  person.rotation.z=.018*Math.sin(t*7);
  contact.position.x=x;contact.position.z=z;
  contact.scale.setScalar(1+height*.88);
  contact.material.opacity=.77-height*.67;
  for(const {o,x:px,z:pz,angle} of swirls){
    const dx=px-x,dz=pz-z, dist=Math.hypot(dx,dz);
    const sweeping=dist<1.05&&local<3.86;
    const force=sweeping ? (1-dist/1.05)*Math.min(1,local*.65) : 0;
    const wave=(1-Math.cos(t*10+dist*7))*.5;
    o.position.set(px+force*(dx+.17)*.65,.037+force*wave*.065,pz+force*(dz+.13)*.65);
    o.rotation.y=angle+force*wave;
  }
  for(const [p,phase,dist,z] of flying) {
    const drift=(t*.16+phase)%5;
    p.position.set(-3.9+dist*.76+Math.sin(phase+t*.8)*.32,2.87-drift*.55,z*.94-2.0+drift*.28);
    p.rotation.set(t*.66+phase,t*.71,z+t*.38);
  }
  for(const [i,p] of flutter.entries()) p.rotation.z=.055*Math.sin(t*2.3+i*.69);
  for(const [i,p] of canopies.entries()) p.rotation.z=.017*Math.sin(t*1.12+i*.67);
  bell.rotation.z=.044*Math.sin(t*1.8);
});
