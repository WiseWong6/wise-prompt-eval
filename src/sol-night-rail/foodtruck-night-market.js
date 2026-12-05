import {T,stage,shapes,batch,label,plane,glow,pool,rng,clamp,mix,TAU} from './kit.js';

const {scene,cam,renderer,canvas}=stage({fov:37,exposure:1.09});
const {box,ball,cyl,rock,mesh,beam,line,group,mat}=shapes();
const rand=rng(63268);
const model=group(scene), fixed=group(model), accents=group(model), threads=group(model);
const warm='#ffd172', ink='#242439', road='#4b4b54';
const sky=new T.HemisphereLight('#a6baef','#573642',2.32);scene.add(sky);
const key=new T.DirectionalLight('#ffe1b5',2.1);key.position.set(7,15,9);scene.add(key);
const rim=new T.DirectionalLight('#6899ee',1.12);rim.position.set(-9,7,-12);scene.add(rim);

box(fixed,'#191e32',0,-1.64,0,34.85,.26,34.85);
box(fixed,'#5a4053',0,-1.16,0,35.2,.26,35.2);
box(fixed,'#e8ab72',0,-1.005,0,35.39,.07,35.39);
box(fixed,'#322940',0,-.57,0,35.65,.81,35.65);
box(fixed,'#62728e',0,-.11,0,35.45,.28,35.45);
box(fixed,road,0,.027,0,15.5,.08,34.25);
for(const side of [-1,1]){
  box(fixed,'#57586a',side*12.5,.015,0,9.8,.22,34.2);
  box(fixed,'#aa8c87',side*7.7,.10,0,.26,.25,34.2);
  for(let i=0;i<42;i++)box(fixed,i%3?'#bd9b83':'#e8bd91',side*7.68,.239,-16.8+i*.82,.24,.031,.75);
  for(let k=0;k<30;k++)box(fixed,'#b2a1a5',side*17.61,-.36,-16.8+k*1.15,.08,.072,.4);
}
for(let i=0;i<650;i++){
  const x=(rand()-.5)*33.6,z=(rand()-.5)*33.8;
  if(Math.abs(x)<.5 && i%4===0)continue;
  const o=box(fixed,['#686d7d','#535765','#626273','#847982','#5e5d6d'][i%5],x,.073+(Math.abs(x)>7.85?.063:0),z,.24+rand()*.65,.014,.13+rand()*.22);o.rotation.y=rand()*.15;
}
for(let z=-15;z<=15;z+=3)box(fixed,'#a59891',0,.086,z,.091,.025,.86);
for(let x=-6;x<7;x+=1.06)for(const z of [-15.8,15.8])box(fixed,'#d9cfb5',x,.093,z,.45,.022,1.5);
for(const x of [-5.5,5.5])for(let z=-16;z<17;z+=4.5){
  box(fixed,'#303343',x,.092,z,.35,.035,.6);
  for(let j=0;j<6;j++)box(fixed,'#777182',x-.14+j*.055,.117,z,.02,.024,.55);
}
function sign(r,text,x,y,z,w,h,theme={},turn=0){
  const m=mesh(plane,label(text,theme),x,y,z,w,h,1,r);m.rotation.y=turn;return m;
}
function plants(r,x,y,z,s=1){
  cyl(r,'#b97060',x,y+.24*s,z,.3*s,.48*s);
  cyl(r,'#55413e',x,y+.49*s,z,.24*s,.038*s);
  for(let i=0;i<6;i++)rock(r,i%2?'#7eae77':'#4d9177',x+(rand()-.5)*s*.7,y+(.61+rand()*.52)*s,z+(rand()-.5)*s*.65,.2*s,.25*s,.16*s);
}
const houses=[
  [-12.7,-10.9,7.1,7.7,7.5,'#879caf'],[-11.9,-2,8,6.65,5.1,'#af8b9e'],[-12.7,5.65,7.4,6.1,5.9,'#7b998e'],
  [-12.6,12.4,5.7,5.9,3.9,'#737f9c'],[12.5,-11.4,8.1,7.2,7.35,'#7787ab'],[12.6,-2.6,7.1,6.5,4.5,'#897c9e'],
  [13.8,6.15,5.8,5.9,3.7,'#5e798f'],[0,-14.4,9.5,3.45,5.8,'#73728b']
];
const windows=[];
for(const [x,z,w,d,h,color] of houses){
  const r=group(fixed,x,.13,z), right=x<0?1:-1;
  box(r,ink,0,.09,0,w+.15,.18,d+.15);
  for(const dx of [-1,1])for(const dz of [-1,1])box(r,ink,dx*w/2,h/2,dz*d/2,.115,h,.115);
  box(r,color,0,h/2+.03,0,w,h,d);
  box(r,'#353f57',0,h+.12,0,w+.44,.31,d+.44);
  box(r,'#657186',0,h+.29,0,w+.37,.09,d+.37);
  for(const t of [-1,1]){
    box(r,'#3f4961',t*(w/2-.16),h+.44,0,.24,.27,d);
    box(r,'#505e73',0,h+.44,t*(d/2-.12),w,.27,.23);
  }
  const colors=['#ffb568','#ffcc84','#716287','#9bb8cf','#7d6781'];
  for(let floor=1;floor<h-.55;floor+=1.46){
    box(r,'#505674',0,floor-.58,0,w+.09,.13,d+.1);
    for(let u=-w/2+.63;u<w/2-.37;u+=1.36){
      const win=colors[~~(rand()*colors.length)];
      box(r,'#3e384b',u,floor,d/2,.83,.94,.081);
      box(r,'!'+win,u,floor,d/2+.05,.65,.76,.023);
      box(r,'#5a4f5e',u,floor,d/2+.069,.047,.766,.051);
      box(r,'#a29ca5',u,floor-.45,d/2+.10,.93,.085,.21);
      if(rand()>.57){box(r,'#a0a6a5',u+.47,floor-.20,d/2+.14,.37,.32,.25);box(r,'#4f5269',u+.47,floor-.19,d/2+.28,.25,.21,.035);}
      if(floor>2 && rand()>.57)windows.push(glow(accents,x+u,floor+.13,z+d/2+.15,'#ffc181',1.41,.26));
    }
    for(let u=-d/2+.70;u<d/2-.36;u+=1.37){
      box(r,'#3e384b',right*w/2,floor,u,.07,.93,.72);
      box(r,'!'+colors[~~(rand()*colors.length)],right*(w/2+.044),floor,u,.021,.73,.59);
      box(r,'#554d68',right*(w/2+.063),floor,u,.041,.046,.60);
    }
  }
  cyl(r,'#566072',-w*.20,h+.55,-d*.20,.65,1.08);
  cyl(r,'#93a0ac',-w*.20,h+1.10,-d*.20,.69,.12);
  box(r,'#9a8e91',w*.23,h+.48,d*.25,1.38,.69,1.03);
  for(let i=0;i<5;i++)box(r,'#55576a',w*.23,h+.22+i*.12,d*.25+.53,1.15,.041,.04);
  beam(r,'#343a5a',[w*.32,h,0],[w*.32,h+2.05,0],.074);
  for(let i=0;i<4;i++)beam(r,'#a3b0ca',[w*.32-.42+i*.07,h+1.38+i*.2,-.15],[w*.32+.42-i*.07,h+1.38+i*.2,.15],.046);
}
sign(fixed,'拾光里',0,3.61,-12.53,6.8,1.22,{bg:'#61323e',fg:'#ffdc9a',border:'#fbb264'});
sign(fixed,'24H',13.7,2.88,9.17,3.64,.77,{bg:'#273459',fg:'#a9f1e1',border:'#79cfca'});
glow(accents,13.7,2.87,9.2,'#8cffff',3.2,.19);
sign(fixed,'冰  饮',-12.5,2.55,15.44,3.77,.85,{bg:'#533952',fg:'#f9b8bc',border:'#ed908e'});

const lanterns=[];
function lantern(r,x,y,z,q){
  beam(r,'#88717d',[x,y+.4*q,z],[x,y+q*.97,z],.04);
  const lamp=ball(r,'!#ffb766',x,y,z,q,q*1.13,q);
  for(const d of [-1,1])cyl(r,'#a65b49',x,y+d*q*.98,z,q*.42,.13*q);
  for(let i=0;i<6;i++){
    const a=i*TAU/6;line(r,'#cc734d',[[x+q*.38*Math.cos(a),y+q*.96,z+q*.38*Math.sin(a)],[x+q*Math.cos(a),y,z+q*Math.sin(a)],[x+q*.38*Math.cos(a),y-q*.96,z+q*.38*Math.sin(a)]],.013);
  }
  const g=glow(accents,x,y,z,'#ff9b55',q*5.9,.61);
  lanterns.push(g);return lamp;
}
for(const z of [-12,-5.8,.7,7,13.3]){
  for(const side of [-1,1]){
    cyl(fixed,'#3e4157',side*8.1,2.85,z,.11,5.5);
    box(fixed,'#333242',side*8.1,.24,z,.44,.35,.45);
    beam(fixed,'#646181',[side*8.85,5.3,z],[side*7.62,5.3,z],.085);
  }
  const points=[];
  for(let i=0;i<9;i++){
    const x=-8.1+i*2.025,y=5.42-.9*(1-(x/8.1)**2);
    points.push([x,y,z]);
    if(i%2===1)lantern(fixed,x,y-.51,z,.29+(i%3)*.04);
  }
  line(fixed,ink,points,.035);
  line(fixed,'#4c4361',points.map(([x,y,v])=>[x,y+.7,v+.42]),.032);
}
for(const x of [-8.1,8.1])line(fixed,ink,[[x,5.8,-13],[x,5.2,-7],[x,5.68,0],[x,5.2,7],[x,5.9,14]],.027);

const menuData=[
 ['烤冷面','#bb6964','铁板',[['招牌烤冷面',9],['双蛋烤冷面',12],['芝士烤冷面',15]]],
 ['烤串','#cf9064','烤架',[['炭烤鸡肉串',6],['羊肉串',8],['烤玉米',9]]],
 ['冰粉','#83a597','冰柜',[['桂花冰粉',8],['山楂冰粉',9],['红糖冰粉',10]]],
 ['卤味','#af796a','称重',[['卤豆干一份',7],['卤牛肉一两',12],['卤味拼盘',22]]],
 ['柠檬茶','#c8ac59','饮料',[['手打柠檬茶',13],['茉莉柠檬茶',15],['蜂蜜柠檬茶',16]]],
 ['果切','#c98488','果切',[['蜜瓜杯',10],['西瓜杯',10],['鲜果拼盒',18]]],
 ['套圈','#7d8bac','套圈',[['五枚竹圈',5],['十枚竹圈',8],['二十枚竹圈',13]]],
 ['炸串','#bd7558','炸锅',[['炸藕夹',5],['炸里脊',8],['炸串拼盘',19]]],
 ['臭豆腐','#7e9f87','炸锅',[['小份臭豆腐',8],['酸辣臭豆腐',10],['大份臭豆腐',15]]],
 ['糖炒栗子','#ad7357','炒锅',[['小纸袋',12],['大纸袋',20],['桂花炒栗子',22]]]
];
const stalls=[], tags=[], steam=[], pools=[], targets=[];
function person(r,color,skin,hero=false){
  const p=group(r);
  const legs=[-.14,.14].map(x=>{const l=group(p,x,.48,0);box(l,ink,0,-.22,0,.18,.47,.22);box(l,'#353248',0,-.42,.065,.21,.14,.32);return l;});
  box(p,color,0,.75,0,.53,.58,.33);
  ball(p,skin,0,1.20,0,.225,.27,.22);
  ball(p,'#463749',0,1.34,-.059,.231,.16,.23);
  box(p,'#4c3946',-.09,1.20,.203,.031,.044,.02);box(p,'#4c3946',.09,1.20,.203,.031,.044,.02);
  if(hero){box(p,'#b95b4b',0,1.0,.01,.55,.13,.36);box(p,'#cc5d4f',.17,.88,.192,.12,.27,.078);}
  else box(p,'#d0a893',0,.74,.18,.41,.41,.045);
  for(const side of [-1,1])box(p,color,side*.29,.81,.025,.14,.47,.18).rotation.z=side*.13;
  return {p,legs};
}
const tor=new T.TorusGeometry(1,.095,6,20);
const wheelInner=new T.TorusGeometry(1,.15,6,16);
for(let i=0;i<10;i++){
  const [name,counter,station,items]=menuData[i], x=i%2?5.40:-5.40,z=-12.3+Math.floor(i/2)*6.12+(i%2?.56:0);
  const r=group(fixed,x,.075,z);r.rotation.y=x>0?-Math.PI/2:Math.PI/2;
  box(r,ink,0,.65,0,3.65,.16,1.55);
  box(r,counter,0,.95,0,3.52,.77,1.4);
  box(r,'#412e35',0,1.39,0,3.81,.16,1.68);
  box(r,'#d6ae84',0,1.48,0,3.78,.085,1.65);
  for(let j=0;j<13;j++)box(r,'#9c715e',-1.66+j*.28,1,.707,.021,.60,.034);
  for(const side of [-1,1]){
    const w=cyl(r,'#282536',side*1.27,.42,.57,.41,.23);w.rotation.x=Math.PI/2;
    const disk=cyl(r,'#d9a375',side*1.27,.42,.705,.27,.05);disk.rotation.x=Math.PI/2;
    mesh(wheelInner,'#544659',side*1.27,.42,.735,.25,.25,.2,r);
    for(let k=0;k<6;k++){
      const a=k*TAU/6;
      beam(r,'#594259',[side*1.27,.42,.745],[side*1.27+.235*Math.cos(a),.42+.235*Math.sin(a),.745],.036);
    }
    beam(r,'#574557',[side*1.65,1.48,-.71],[side*1.65,3.12,-.71],.075);
    beam(r,'#665063',[side*1.65,2.96,-.73],[side*1.65,2.53,.71],.069);
  }
  for(let j=0;j<12;j++){
    const ox=-1.77+j*.322;
    box(r,j%2?'#f8d5a1':counter,ox,2.86,-.74,.319,.085,.79).rotation.x=.22;
    box(r,j%2?'#f8d5a1':counter,ox,2.721,-.31,.318,.081,.116).rotation.x=.22;
  }
  sign(r,name,0,2.62,-.233,2.48,.47,{bg:counter,fg:'#fff2ca',w:384,h:96,font:'bold 62px sans-serif',border:'#ffe0a1'});
  box(r,'!#ffe0a2',0,2.38,-.23,1.85,.053,.056);
  lantern(fixed,x+(x>0?-.55:.55),1.95,z+1.88,.20);
  const sample=person(r,['#694a51','#606f7d','#93706c'][i%3],['#c98f69','#e2af84','#b98370'][i%3]);
  sample.p.position.set(.55,.03,-1.12);
  const tag=group(threads);r.updateWorldMatrix(true,false);
  tag.position.copy(r.localToWorld(new T.Vector3(-1.52,2.53,.31)));tag.rotation.y=r.rotation.y;
  sign(tag,'¥'+items[0][1],0,-.14,0,.48,.29,{font:'bold 65px monospace',fg:'#6c3f32',bg:'#f4d281',border:''});
  tags.push(tag);
  box(r,'#fbdebb',1.72,1.08,.45,.3,.41,.055).rotation.z=-.12;
  ball(r,'#c2ad94',-1.63,.88,.84,.15,.27,.12);
  for(let j=0;j<4;j++){
    cyl(r,'#ead1ae',-.16+j*.33,1.535,.40,.14,.042);
    cyl(r,['#d9794a','#f3cb67','#81aa57','#b85e5a'][j],-.16+j*.33,1.566,.40,.102,.044);
  }
  if(['铁板','烤架','炸锅'].includes(station)){
    box(r,'#3f3a48',-.79,1.57,-.04,1.5,.17,.77);
    for(let k=0;k<12;k++){
      const xx=-1.39+k*.108;
      box(r,'#9b8e87',xx,1.67,-.04,.03,.026,.60);
      for(let j=0;j<3;j++)box(r,['#dc8248','#874b3d','#b7724a'][j],xx,1.71,-.24+j*.15,.101,.047,.092);
    }
  }else if(station==='饮料'||station==='冰柜'){
    box(r,'#cfddd9',-.84,1.70,-.05,1.47,.43,.8);
    box(r,'#8db4b4',-.84,1.94,-.05,1.33,.058,.65);
    for(let j=0;j<7;j++){cyl(r,'#e2bc65',-.53+j*.21,1.66,-.21,.081,.27);cyl(r,'#f9d5a0',-.53+j*.21,1.81,-.21,.092,.04);}
  }else if(station==='套圈'){
    for(let k=0;k<7;k++){const ring=mesh(tor,['#ce8c73','#93bca2','#e8c085'][k%3],-.96+(k%3)*.3,1.56+~~(k/3)*.044,.13,.15,.15,.15,r);ring.rotation.x=-Math.PI/2;}
    for(let k=0;k<6;k++)ball(r,['#a3c3ae','#ebad94','#e9c277'][k%3],-.83+k*.38,1.69,-.20,.13,.16,.13);
  }else{
    for(let k=0;k<3;k++){
      cyl(r,'#4e4248',-1.15+k*.46,1.61,-.05,.27,.17);
      for(let j=0;j<9;j++)ball(r,['#c27e4b','#e6af5e','#894a3a','#ed9073'][j%4],-1.15+k*.46+(rand()-.5)*.35,1.705+rand()*.05,-.05+(rand()-.5)*.28,.054,.046,.061);
    }
  }
  if(['铁板','烤架','炸锅','炒锅','称重'].includes(station)){
    const pos=r.localToWorld(new T.Vector3(-.86,1.7,-.03));
    for(let k=0;k<8;k++)steam.push({a:glow(accents,...pos,'#f4dbd7',.6,.24,'steam'),x:pos.x,y:pos.y,z:pos.z,seed:rand()});
    for(let k=0;k<3;k++){
      const fleck=ball(accents,'!#ffc270',pos.x,pos.y,pos.z,.036);
      steam.push({a:fleck,x:pos.x,y:pos.y,z:pos.z,seed:rand(),fleck:true});
    }
  }
  const light=pool(accents,x*.83,z,4.85,5.2,'#ff9954',.52,.109);pools.push(light);
  glow(accents,x*.945,2.25,z,'#ffb662',2.38,.49);
  const blocker=box(accents,new T.MeshBasicMaterial({visible:false}),x,1.57,z,1.8,2.7,3.6);
  blocker.userData.stall=i;targets.push(blocker);stalls.push({name,items,x,y:0,z});
}

for(const [x,z] of [[-7.4,-15],[6.6,-14],[10.0,11.6],[-9.3,15.1],[11.1,12.1],[-7.8,3], [8.4,3.4],[-8.5,-7.4]]){
  plants(fixed,x,.12,z,.8+rand()*.5);
}
for(const [x,z] of [[-4.9,15.2],[6.2,15.5],[4.85,-15.2],[-6.9,-8.8],[6.44,4.18],[-6.65,9.3]]){
  for(let j=0;j<2;j++){
    const t=group(fixed,x+j*.85,.07,z);
    box(t,j?'#bac4c0':'#aa735e',0,.48,0,.62,.084,.52);
    for(const k of [-1,1])for(const l of [-1,1])box(t,'#553f4d',k*.24,.23,l*.2,.075,.46,.073);
  }
  if(Math.abs(z)>13){cyl(fixed,'#a27568',x,.73,z-1.25,.54,.08);cyl(fixed,'#584756',x,.37,z-1.25,.094,.67);}
}
function bicycle(x,z){
  const r=group(fixed,x,.12,z);r.rotation.y=.31;
  for(const s of [-1,1]){
    mesh(tor,'#363947',s*.56,.42,0,.39,.39,.48,r);
    for(let i=0;i<10;i++){const a=i*TAU/10;beam(r,'#9c9eab',[s*.56,.42,0],[s*.56+.363*Math.cos(a),.42+.363*Math.sin(a),0],.018);}
  }
  const red='#bf6d75';
  for(const [a,b] of [[[.56,.42,0],[.33,.92,0]],[[.33,.92,0],[-.26,.88,0]],[[-.26,.88,0],[-.56,.42,0]],[[-.56,.42,0],[-.07,.46,0]],[[-.07,.46,0],[.33,.92,0]]])beam(r,red,a,b,.054);
  box(r,'#4a3951',-.26,.94,0,.28,.076,.16);
  beam(r,'#b9aa9a',[.33,.92,0],[.31,1.13,0],.06);
  box(r,'#b9aa9a',.31,1.13,0,.13,.046,.27);
}
bicycle(-9.3,12.3);bicycle(9.8,-6.4);
for(const [x,z] of [[9.6,11.8],[-8.95,-1.0]]){
  box(fixed,'#c59a95',x,1.21,z,1.0,2.20,.81);
  box(fixed,'!#94c9bc',x,1.43,z+.42,.80,1.18,.08);
  for(let i=0;i<5;i++)for(let j=0;j<4;j++)box(fixed,['#f4ce8e','#dd9b80','#78aa98'][(i+j)%3],x-.3+i*.15,1.04+j*.235,z+.477,.10,.14,.042);
  box(fixed,'#584750',x,.49,z+.46,.62,.16,.08);
}
for(const [x,z] of [[-9.4,5.75],[8.8,14.33],[-8.64,-11.1],[8.9,-12.7]]){
  for(let k=0;k<3;k++){box(fixed,'#9d725f',x+k*.59,.31,z,.53,.38,.6);for(let j=0;j<3;j++)box(fixed,'#b89270',x+k*.59-.18+j*.17,.508,z,.094,.028,.605);}
  cyl(fixed,'#648b8c',x-1,.43,z,.34,.62);
}
for(const z of [-16.1,16.05]){
  sign(fixed,'拾 光 夜 市',0,4.03,z,7.9,1.01,{bg:'#513341',fg:'#ffe6a7',border:'#df9f68'},z<0?0:Math.PI);
  for(const x of [-4.0,4.0]){
    box(fixed,'#69606d',x,1.98,z,.20,4,.19);
    lantern(fixed,x,3.62,z,.24);
  }
}
box(fixed,'#8d6a71',0,-.44,17.85,6.6,.51,.12);
sign(fixed,'拾光里 · 模 型 街 区',0,-.43,17.93,6.33,.39,{bg:'#563e50',fg:'#f6cb92',font:'bold 55px sans-serif',border:'#a87a73'});
for(const data of [[3.2,12.5],[-3.3,-8.4],[3.7,-2.4],[-2.7,4.4]]){
  const q=person(fixed,'#7b6576','#dbab8d');q.p.position.set(data[0],.08,data[1]);q.p.rotation.y=(rand()-.5)*4;
}
batch(fixed);
const actor=person(accents,'#e9a657','#e9ba93',true), shadow=pool(accents,0,11,.93,.91,'#ffde8a',.50,.12), marker=mesh(tor,'!#f3c286',0,.13,11,.27,.27,.27,accents);
marker.rotation.x=-Math.PI/2;marker.visible=false;
actor.p.position.set(0,.084,11);
let dest=new T.Vector3(0,.084,11), selected=-1, next=0, total=0, count=0, yaw=.60,pitch=.71,zoom=1,touched=false;
let dragStart=null, multi=false, lastPinch=0;
const focus=new T.Vector3(0,.8,0), ray=new T.Raycaster(), cursor=new T.Vector2(), floor=new T.Plane(new T.Vector3(0,1,0),-.084);
const pointers=new Map();
const menu=document.querySelector('#menu'), items=document.querySelector('#items'), bill=document.querySelector('#bill');
function menuFor(idx){
  if(idx===selected)return;
  selected=idx;menu.hidden=idx<0;
  if(idx<0)return;
  const s=stalls[idx];
  document.querySelector('#stall').textContent=s.name;
  items.replaceChildren(...s.items.map(([name,price])=>{
    const b=document.createElement('button'), nameText=document.createElement('span'), priceText=document.createElement('span');
    nameText.textContent=name;priceText.textContent='¥'+price;b.append(nameText,priceText);
    b.onclick=()=>{count++;total+=price;bill.textContent='小票 · '+count+' 份 · ¥'+total+'　刚点了'+name;};return b;
  }));
  bill.textContent=count?'小票 · '+count+' 份 · ¥'+total:'点击餐品加入小票';
}
let suppression=-1;
function go(x,z){
  dest.set(clamp(x,-4.18,4.18),.084,clamp(z,-15.3,15.3));
  marker.position.set(dest.x,.12,dest.z);marker.visible=true;suppression=-1;
}
function goTo(i){const s=stalls[i];go(Math.sign(s.x)*3.63,s.z);}
function click(x,y){
  const r=canvas.getBoundingClientRect();cursor.set((x-r.left)/r.width*2-1,-(y-r.top)/r.height*2+1);
  ray.setFromCamera(cursor,cam);
  const hit=ray.intersectObjects(targets,false)[0];
  if(hit){goTo(hit.object.userData.stall);return;}
  const p=ray.ray.intersectPlane(floor,new T.Vector3());
  if(p && Math.abs(p.x)<17.7 && Math.abs(p.z)<17.7)go(p.x,p.z);
}
canvas.addEventListener('pointerdown',e=>{
  if(e.button>0)return;
  canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,[e.clientX,e.clientY]);
  if(pointers.size===1){dragStart=[e.clientX,e.clientY];multi=false;}
  else{multi=true;lastPinch=0;}
});
canvas.addEventListener('pointermove',e=>{
  const prev=pointers.get(e.pointerId);if(!prev)return;
  pointers.set(e.pointerId,[e.clientX,e.clientY]);
  if(pointers.size===2){
    const [a,b]=pointers.values(), d=Math.hypot(a[0]-b[0],a[1]-b[1]);
    if(lastPinch)zoom=clamp(zoom*d/lastPinch,.72,2.0);
    lastPinch=d;touched=true;return;
  }
  if(!multi && dragStart && Math.hypot(e.clientX-dragStart[0],e.clientY-dragStart[1])>5){
    yaw-=(e.clientX-prev[0])*.008;pitch=clamp(pitch+(e.clientY-prev[1])*.005,.34,1.25);touched=true;
  }
});
function release(e){
  if(!pointers.has(e.pointerId))return;
  if(e.type==='pointerup' && !multi && dragStart && Math.hypot(e.clientX-dragStart[0],e.clientY-dragStart[1])<=5)click(e.clientX,e.clientY);
  pointers.delete(e.pointerId);if(!pointers.size){lastPinch=0;dragStart=null;}
}
canvas.addEventListener('pointerup',release);canvas.addEventListener('pointercancel',release);canvas.addEventListener('lostpointercapture',release);
canvas.addEventListener('wheel',e=>{if(e.ctrlKey||e.metaKey)return;e.preventDefault();zoom=clamp(zoom*Math.exp(-e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?canvas.clientHeight:1)*.001),.72,2.0);touched=true;},{passive:false});
canvas.tabIndex=0;canvas.setAttribute('aria-label','街道。方向键走动，减号和加号缩放。');
canvas.addEventListener('keydown',e=>{
  const move={ArrowUp:[0,-1.8],ArrowDown:[0,1.8],ArrowLeft:[-1.8,0],ArrowRight:[1.8,0]}[e.key];
  if(move){e.preventDefault();go(dest.x+move[0],dest.z+move[1]);}
  if(['+','=','-'].includes(e.key)){e.preventDefault();zoom=clamp(zoom*(e.key==='-'?.9:1.11),.72,2);}
});
document.querySelector('#close').onclick=()=>{suppression=selected;menuFor(-1);};
document.querySelector('#next').onclick=()=>goTo(next++%stalls.length);
document.querySelector('#reset').onclick=()=>{yaw=.60;pitch=.71;zoom=1;touched=false;};
const still=new URLSearchParams(location.search).has('still');
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
let last=0,elapsed=0,currentZoom=1,walkCycle=0;
function draw(now){
  const dt=last?Math.min((now-last)*.001,.05):0;last=now;if(!still && !reduce)elapsed+=dt;
  const p=actor.p.position, dx=dest.x-p.x,dz=dest.z-p.z,dist=Math.hypot(dx,dz);
  if(dist>.019){const step=Math.min(dist,dt*6.8);p.x+=dx/dist*step;p.z+=dz/dist*step;actor.p.rotation.y=Math.atan2(dx,dz);walkCycle+=dt*13;}
  else marker.visible=false;
  actor.legs.forEach((l,i)=>l.rotation.x=dist>.10&&!reduce?Math.sin(walkCycle)*(i===0?.60:-.60):0);
  shadow.position.x=p.x;shadow.position.z=p.z;
  let nearest=-1,d=2.57;
  stalls.forEach((s,i)=>{const k=Math.hypot(s.x-p.x,s.z-p.z);if(k<d){nearest=i;d=k;}});
  if(nearest!==suppression){if(nearest<0)suppression=-1;menuFor(nearest);}
  const mobile=cam.aspect<1, radius=(mobile?83/cam.aspect*.89:68)/currentZoom;
  currentZoom=mix(currentZoom,zoom,1-Math.exp(-dt*10));
  const smooth=last===now&&dt===0?1:1-Math.exp(-dt*2.5);
  focus.lerp(new T.Vector3(p.x*(touched?.50:.20),-.65,p.z*(touched?.35:.12)),smooth);
  cam.position.set(focus.x+radius*Math.cos(pitch)*Math.sin(yaw),focus.y+radius*Math.sin(pitch),focus.z+radius*Math.cos(pitch)*Math.cos(yaw));
  cam.lookAt(focus);
  steam.forEach(({a,x,y,z,seed,fleck},i)=>{
    const n=(elapsed*(fleck?.72:.26)+seed)%1;
    a.position.set(x+n*(fleck?.22:.63)+Math.sin(i+n*5)*.11,y+(fleck?.43:1.92)*n,z+Math.cos(i+n*2)*n*.34);
    if(fleck){a.visible=n<.65;a.scale.setScalar(.035*(1-n));}
    else{a.scale.setScalar(.30+n*1.14);a.material.opacity=.45*Math.sin(n*Math.PI)*(1-n*.60);}
  });
  lanterns.forEach((l,i)=>l.material.opacity=.49+Math.sin(elapsed*2.2+i*1.8)*.09);
  windows.forEach((l,i)=>l.material.opacity=.18+Math.sin(elapsed*.65+i)*.035);
  tags.forEach((t,i)=>t.rotation.z=Math.sin(elapsed*1.9+i)*.14);
  pools.forEach((light,i)=>light.material.opacity=.59+Math.sin(elapsed*1.32+i)*.11);
  renderer.render(scene,cam);
  window.__sol={ready:true,position:[p.x,p.z],selected,zoom:currentZoom,yaw,pitch,count,drawCalls:renderer.info.render.calls};
  requestAnimationFrame(draw);
}
requestAnimationFrame(draw);
