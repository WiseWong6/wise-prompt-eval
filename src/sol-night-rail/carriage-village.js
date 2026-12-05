import {T,pool,glow,rng,mix,TAU} from './kit.js';
import {box,rock,ball,cyl,mesh,beam,line,group,shape,sign,wallGeometry,plaster,tiledRoof,chimney,windowArch,bareTree,jackLantern} from './carriage-assets.js';

const rand=rng(1190862);
const brass='#9c7557', old='#89665b', iron='#554655', beige='#b4937e';
const pavers=['#837078','#8e7473','#746370','#725e68','#9d8078','#806a70','#a08376'];
const bronze=['#826456','#9b6b54','#a97653','#ae7050','#967157','#8f584b','#a3604d'];
const smallTorus=new T.TorusGeometry(1,.08,6,25);
function stone(r,x,y,z,w=.21,d=.18){
  const o=rock(r,pavers[~~(rand()*pavers.length)],x,y,z,w,.037+rand()*.04,d);
  o.rotation.y=rand()*6.28;return o;
}
function pathed(r,points,width,s=.31){
  for(let i=0;i<points.length-1;i++){
    const a=points[i],b=points[i+1],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz),sx=-dz/len,sz=dx/len;
    for(let k=0;k<len;k+=s*.77)for(let j=-width/2+s*.3;j<width/2;j+=s*.81){
      stone(r,a[0]+dx*k/len+j*sx+(rand()-.5)*s*.43,.027,a[1]+dz*k/len+j*sz+(rand()-.5)*s*.42,s*(.37+rand()*.17),s*(.36+rand()*.17));
    }
  }
}
function faceClock(parent,x,y,z,size,clockFace='#dbb27f'){
  const r=group(parent,x,y,z);r.scale.setScalar(size);
  const disc=cyl(r,'#6b4a4c',0,0,0,.46,.14);disc.rotation.x=Math.PI*.5;
  const inset=cyl(r,'!'+clockFace,0,0,.084,.388,.044);inset.rotation.x=Math.PI*.5;
  mesh(smallTorus,brass,0,0,.11,.428,.428,.68,r);
  for(let j=0;j<12;j++){
    const a=j*TAU/12;
    const o=box(r,'#634a4c',.325*Math.sin(a),.325*Math.cos(a),.112,j%3===0?.042:.024,j%3===0?.079:.041,.019);
    o.rotation.z=-a;
  }
  beam(r,'#4b3c46',[0,-.017,.128],[-.095,.268,.128],.032,.029);
  beam(r,'#382d3e',[0,-.021,.141],[-.03,.191,.141],.039,.032);
  ball(r,brass,0,0,.15,.041);
}
function gable(parent,y,span,depth,height,color,roll,seed){
  const g=group(parent,0,y,0);g.rotation.y=Math.PI/2;
  tiledRoof(g,span*.5,depth,height,0,{roll,seed});
  const panelShape=shape([[-span*.5,-.035],[.04,height-.02],[span*.5,roll-.045]]);
  for(const side of [-1,1]){
    const piece=mesh(new T.ShapeGeometry(panelShape),new T.MeshStandardMaterial({color,roughness:.94,side:T.DoubleSide}),0,0,side*(depth*.5-.32),1,1,1,g);
    beam(g,old,[-.02,.13,side*(depth*.5-.27)],[.04,height-.073,side*(depth*.5-.27)],.057,.066);
  }
  return g;
}
function brace(r,a,b,w=.058){return beam(r,'#6c4a53',a,b,w,w*1.08);}
function cottage(parent,x,z,angle,index,triggerGlass=null){
  const palettes=[
    [3.0,2.74,2.13,1.45,'#996e61','#70515b'],
    [2.8,3.19,2.10,1.53,'#7f666c','#664953'],
    [3.40,2.44,2.42,1.33,'#aa8370','#74565b'],
    [2.51,2.68,2.07,1.33,'#a47566','#654850']
  ];
  const [w,h,d,rise,c,trim]=palettes[index%4];
  const r=group(parent,x,.045,z);r.rotation.y=angle;
  mesh(wallGeometry(w,h,d,c,(index%2?.14:-.12)),plaster,0,0,0,1,1,1,r).castShadow=true;
  const face=d/2+.06;
  box(r,'#60515b',0,.194,0,w+.17,.29,d+.16);
  for(const y of [.47,h*.56,h-.038])box(r,trim,.021,y,face,w+.005,.116,.11);
  for(const sx of [-1,1]){
    brace(r,[sx*(w*.46),.31,face],[sx*(w*.46)+.065,h,face],.099);
    brace(r,[sx*.27,.45,face],[sx*(w*.43),h*.54,face],.069);
  }
  const withDoor=index!==2;
  if(withDoor){
    box(r,'#513846',0,.78,face+.09,.58,1.36,.105);
    box(r,'#765354',0,.77,face+.145,.43,1.24,.027);
    for(let i=0;i<4;i++)box(r,'#976e64',-.149+i*.097,.73,face+.16,.015,1.14,.020);
    ball(r,brass,.12,.65,face+.175,.031);
    box(r,'#76616a',0,.14,face+.18,.71,.18,.54);
  }
  const lamps=[];
  for(const side of [-1,1]){
    const lamp=windowArch(r,side*(w*.275),h*(index%2?.64:.628),face,.54,.83,{
      on:!(triggerGlass&&side>0),color:index%2?'#bb845d':'#d49363',material:side>0?triggerGlass:null,frame:trim
    });
    lamps.push(lamp.pane);
    if(index===2)brace(r,[side*(w*.46),h*.575,face],[side*.18,h*.945,face],.084);
    if(index===1){
      const sidePanel=group(r,side*(w/2+.043),0,.14);sidePanel.rotation.y=side*Math.PI/2;
      windowArch(sidePanel,0,h*.56,0,.59,.97,{on:side>0,color:'#b58b6a'});
    }
  }
  gable(r,h,d+.41,w+.34,rise,'#806267',index%2?.16:-.10,1298+index);
  const dorm=group(r,index%2?-.46:.58,h+.19,face*.72);
  box(dorm,'#90706c',0,.39,0,.64,.71,.45);
  windowArch(dorm,0,.40,.245,.37,.57,{color:'#bd895d',frame:'#68495b'});
  tiledRoof(dorm,.40,.63,.35,.75,{roll:-.045,seed:8013+index});
  chimney(r,index%2?.94:-.81,h+rise*.59,-.46,.82,index%2?.12:-.1);
  return r;
}
function tower(parent,x,z){
  const r=group(parent,x,.12,z);r.rotation.y=.14;
  mesh(wallGeometry(1.72,4.73,1.59,'#81717c',.12),plaster,0,0,0,1,1,1,r).castShadow=true;
  for(const y of [.25,1.89,3.76,4.57])box(r,'#75606c',.056,y,0,1.86,y<1?.39:.14,1.77);
  for(const x of [-.75,.78])box(r,'#68555e',x,2.32,.818,.093,4.60,.091);
  windowArch(r,.035,1.27,.84,.58,1.40,{color:'#a26b4c'});
  windowArch(r,.05,2.91,.84,.49,.96,{color:'#ce935d'});
  const head=group(r,.08,4.66,0);head.rotation.z=-.055;
  box(head,'#795e68',0,.53,0,1.35,1.05,1.22);
  faceClock(head,0,.58,.624,.91,'#bb926d');
  const lateral=group(head,.684,.56,0);lateral.rotation.y=Math.PI/2;
  faceClock(lateral,0,0,.022,.76,'#a7826c');
  box(head,'#8d716b',0,1.04,0,1.60,.14,1.48);
  for(let i=0;i<16;i++){
    const height=1.95/16, u=i/16,q=.98*(1-u)**1.65;
    const top=new T.CylinderGeometry(Math.max(.002,q-.075),q,height,8,1,false);
    mesh(top,['#493b56','#544361','#574758'][i%3],0,1.12+i*height,0,1,1,1,head).rotation.y=Math.PI/8;
  }
  beam(head,brass,[0,2.81,0],[0,3.29,0],.047,.047,true);
  mesh(smallTorus,'#b38766',0,3.18,0,.135,.135,1,head);
  return r;
}
function darkCat(r,x,y,z){
  const c=group(r,x,y,z);c.rotation.y=.18;
  ball(c,'#38303e',0,.164,0,.224,.172,.114);
  ball(c,'#3c303e',.164,.303,.008,.105,.106,.091);
  const ear=new T.ConeGeometry(1,1,3);
  for(const s of [-1,1]){
    const o=mesh(ear,'#443442',.132+s*.077,.400,.020,.061,.128,.047,c);o.rotation.z=-s*.23;
    ball(c,'!#c7a36b',.151+s*.040,.317,.092,.022,.014,.011);
  }
  line(c,'#3b2c3c',[[0,.179,-.04],[-.12,.091,-.145],[-.38,.094,-.18],[-.49,.157,-.17]],.035);
}
function debris(parent,x,z,w,d,count,level=.03){
  for(let i=0;i<count;i++){
    const xx=x+(rand()-.5)*w,zz=z+(rand()-.5)*d, s=.055+rand()*.122;
    const l=rock(parent,bronze[i%bronze.length],xx,level+rand()*.029,zz,s,.018+rand()*.013,s*.55);
    l.rotation.set((rand()-.5)*.46,rand()*TAU,(rand()-.5)*.33);
  }
}
function setIronFence(r,x,z,length,turn){
  const g=group(r,x,.03,z);g.rotation.y=turn;
  for(let i=0;i<length/.25;i++){
    const u=-length/2+i*.255;
    beam(g,'#4c4050',[u,.03,0],[u,i%4===0?.85:.59,0],i%4===0?.056:.036);
    if(i%4===0)ball(g,'#80605f',u,.855,0,.053);
  }
  for(const y of [.21,.495])box(g,'#594955',0,y,0,length,.040,.033);
}
function wagon(r,x,z){
  const c=group(r,x,.08,z);c.rotation.y=.27;
  box(c,'#78555b',0,.32,0,1.14,.146,.66);
  for(const s of [-1,1]){
    for(let j=0;j<3;j++)box(c,'#8d685c',0,.34+j*.086,s*.33,1.15,.062,.060);
    const wheel=mesh(smallTorus,'#62515b',0,.29,s*.364,.26,.26,.44,c);
    for(let i=0;i<7;i++){
      const a=i*TAU/7;
      beam(c,old,[0,.29,s*.371],[Math.cos(a)*.244,.29+Math.sin(a)*.244,s*.371],.031);
    }
    beam(c,'#876458',[.31,.33,s*.26],[1.16,.44,s*.32],.049);
  }
  return c;
}
export function village(fixed,moving,nearFx){
  const houses=group(fixed);
  const watchGlass=new T.MeshBasicMaterial({color:'#392e42'});
  cottage(houses,-9.85,-.79,-.12,1);
  cottage(houses,-1.40,-3.41,.063,2,watchGlass);
  cottage(houses,3.38,-3.09,-.14,1);
  cottage(houses,6.63,-1.53,.22,3);
  cottage(houses,8.36,1.41,-.27,0);
  const towerRoot=tower(houses,-4.53,-2.97);
  pathed(fixed,[[-6.7,3.42],[-4.93,2.14],[-3.34,.55],[-2.29,-2.35]],1.04);
  pathed(fixed,[[2.79,4.25],[4.45,2.31],[6.31,1.40],[8.92,1.11]],1.22);
  pathed(fixed,[[.72,3.08],[1.21,1.12],[2.18,-.31],[3.69,-1.48]],.89);
  pathed(fixed,[[-11.49,-.75],[-10.48,1.40],[-10,3.65]],.84);
  for(const [x,z,l,a] of [[-10.8,1.43,2.5,-.55],[-5.83,5.63,2.7,.17],[8.18,3.21,2.15,-.29],[6.66,-.73,1.55,0],[-4.10,-.65,1.9,-.3]])setIronFence(fixed,x,z,l,a);

  const station=group(fixed,-.49,.21,4.16);station.rotation.y=.017;
  const foundation=box(station,'#82717a',0,.073,.15,7.2,.31,4.08);foundation.receiveShadow=true;
  box(station,'#635461',0,.205,.16,7.08,.082,4.02);
  for(let i=0;i<24;i++){
    const xx=-3.36+i*.293;
    box(station,pavers[i%pavers.length],xx,.129,2.209,.28,.228,.114);
  }
  for(let k=0;k<3;k++){
    box(station,pavers[k],.46,.26-k*.048,2.27+k*.131,1.43+k*.22,.102,.35+k*.117);
    box(station,'#ac8376',.46,.312-k*.048,2.42+k*.18,1.43+k*.22,.039,.091);
  }
  for(let i=0;i<12;i++)stone(station,-3.22+i*.53,.258,1.72+rand()*.47,.14+rand()*.10,.095+rand()*.076);
  mesh(wallGeometry(5.66,2.63,2.46,'#af8771',-.06),plaster,0,.223,-.23,1,1,1,station).castShadow=true;
  const face=1.05;
  box(station,'#69515c',0,.48,face,5.82,.328,.117);
  box(station,'#9e6e61',0,1.348,face,5.83,.084,.091);
  for(const dx of [-2.75,-1.22,1.04,2.77]){
    box(station,'#735257',dx,1.56,face,.113,2.57,.100);
    brace(station,[dx,2.80,face+.12],[dx+.19,2.34,face+.12],.047);
  }
  const ticket=windowArch(station,-1.92,1.49,face+.037,.94,1.05,{color:'#e2a36f',frame:'#5a3b45'});
  sign(station,'TICKETS',-1.91,.831,face+.19,.69,.20,{font:'bold 59px Georgia',fg:'#edb781',border:''});
  windowArch(station,1.9,1.55,face+.038,.80,1.10,{color:'#d48b5f'});
  box(station,'#513943',.06,1.35,face+.073,1.09,1.91,.117);
  box(station,'#a27561',.055,1.330,face+.142,.843,1.72,.075);
  box(station,'#8c685f',-.08,.87,face+.19,.049,.729,.076);
  for(const x of [-.161,.29])box(station,'#533b43',x,1.62,face+.189,.327,.61,.033);
  for(const x of [-.16,.29])box(station,'!#cb9064',x,1.60,face+.209,.247,.46,.026);
  ball(station,brass,.334,1.174,face+.214,.039,.028,.035);
  const transom=windowArch(station,.067,2.285,face+.074,.84,.46,{color:'#ab755b'});
  gable(station,2.84,3.12,6.22,1.54,'#8b6366',.12,12092);
  chimney(station,-1.83,3.73,-.58,.91,.136);
  const dorm=group(station,.53,3.10,.80);
  box(dorm,'#8c6064',0,.39,0,1.25,.84,.75);
  tiledRoof(dorm,.76,.91,.51,.82,{roll:.03,seed:1801});
  faceClock(dorm,-.031,.394,.401,.94);
  for(const u of [-2.16,2.07]){
    const upper=group(station,u,2.89,.64);
    box(upper,'#85636a',0,.36,0,.69,.66,.43);
    tiledRoof(upper,.45,.65,.34,.68,{roll:u<0?.065:-.04,seed:21341});
    windowArch(upper,0,.43,.225,.457,.467,{color:'#af7a58'});
  }

  const porch=group(station,0,2.37,1.45);
  for(let j=0;j<28;j++){
    const x=-2.79+j*.205;
    for(let k=0;k<5;k++){
      const yy=.33-(k/4)**1.65*.38,z=-.43+k*.21;
      const panel=box(porch,j%7===0?'#9d7567':j%2?'#6d5965':'#7c6066',x,yy,z,.207,.062,.253);
      panel.rotation.x=.27+k*.08;panel.castShadow=j%2===0;
    }
    box(porch,j%2?'#9e7569':'#6b535e',x,-.116,.481,.209,.168,.052);
  }
  for(const x of [-2.48,-.89,.97,2.44]){
    beam(porch,'#52434f',[x,-2.12,.425],[x,-.045,.425],.073,.065,true).castShadow=true;
    box(porch,brass,x,-.133,.419,.120,.090,.13);
    box(porch,'#866459',x,-2.078,.44,.112,.09,.112);
    line(porch,'#7c6267',[[x,-.55,.42],[x,-.34,.32],[x,-.176,.121],[x,-.086,-.272]],.038);
    line(porch,'#78575a',[[x,-.047,-.50],[x,.291,-.39],[x+.022,.26,-.02],[x,-.048,.455]],.052);
  }
  const plaque=sign(station,'ALL HALLOWS',-.07,2.362,1.989,2.19,.30,{fg:'#e6bc91',bg:'#543b46',font:'bold 65px Georgia'});
  const ivy=mesh(smallTorus,'#948068',-.08,2.50,1.128,.33,.33,.6,station);
  for(let i=0;i<15;i++){
    const a=i*TAU/15;rock(station,bronze[i%bronze.length],-.08+Math.cos(a)*.327,2.5+Math.sin(a)*.327,1.153,.061,.041,.049);
  }
  for(const x of [-2.20,1.96]){
    const bench=group(station,x,.28,1.56);
    for(const u of [-.45,.43])brace(bench,[u,0,.15],[u,.58,-.15],.055);
    for(let i=0;i<4;i++)box(bench,'#9e7160',0,.32,-.17+i*.093,1.28,.055,.085);
    for(let j=0;j<2;j++)box(bench,'#956959',0,.47+j*.1,-.198,1.28,.073,.065);
  }
  for(const [x,z,s] of [[-2.80,1.52,.28],[-2.44,1.95,.23],[-2.66,1.82,.18],[1.45,1.83,.21]]){
    const bag=box(station,'#996e61',x,.324+s*.44,z,s*1.4,s*.83,s*.88);bag.rotation.y=.28;
    box(station,'#695058',x,.330+s*.86,z,.10,.041,.060);
    box(station,'#ac815f',x-.05,.324+s*.46,z+s*.51,.024,s*.77,.017);
  }
  const hanging=[];
  for(const [i,x] of [-2.02,-1.31,.69,1.41,2.32].entries()){
    const pivot=group(moving);station.updateMatrixWorld(true);
    pivot.position.copy(station.localToWorld(new T.Vector3(x,2.30,1.986)));
    const rod=beam(pivot,'#8a6563',[0,.03,0],[0,-.13,0],.018);
    if(i===1||i===3){
      const ghost=ball(pivot,'#d5b7a2',0,-.184,0,.079,.105,.073);
      for(let j=0;j<3;j++)ball(pivot,'#c5a696',-.058+j*.057,-.26,.015,.035,.050,.044);
      for(const s of [-1,1])ball(pivot,'#634b55',s*.026,-.171,.067,.014,.020,.014);
    }else{
      box(pivot,'#8b6659',0,-.165,0,.130,.06,.126);
      box(pivot,'!#e7a56d',0,-.243,0,.10,.15,.105);
      box(pivot,'#8f685c',0,-.332,0,.135,.042,.137);
    }
    hanging.push(pivot);
  }
  const banner=sign(station,'AUTUMN FÊTE',-.19,.59,2.217,1.4,.198,{bg:'#855659',fg:'#dfab88',border:'',font:'bold 66px Georgia'});
  banner.rotation.z=-.07;
  const spider=[-2.56,2.10,1.902], vp=group(station,...spider);
  for(let i=0;i<7;i++){
    const a=i*TAU/7;
    beam(vp,'#af9b99',[0,0,0],[Math.cos(a)*.22,Math.sin(a)*.19,.005],.014);
  }
  for(const q of [.068,.13,.18]){
    const points=Array.from({length:8},(_,i)=>[Math.cos(i*TAU/7)*q,Math.sin(i*TAU/7)*q*.85,0]);
    line(vp,'#a89190',points,.009);
  }
  const lampBase=[3.24,.34,1.80];station.updateMatrixWorld(true);
  const lp=station.localToWorld(new T.Vector3(...lampBase));
  const lamp=group(fixed,lp.x,lp.y,lp.z);
  cyl(lamp,'#61525d',0,.078,0,.134,.162);
  beam(lamp,'#534958',[0,.11,0],[0,1.77,0],.068,.06,true);
  wireMoon(lamp);
  box(lamp,'#5b4957',.21,1.87,0,.207,.079,.205);
  box(lamp,'#66515a',.21,1.54,0,.207,.064,.208);
  const lampMat=new T.MeshBasicMaterial({color:'#f2bc74'});
  box(lamp,lampMat,.21,1.704,0,.155,.264,.16);
  for(const a of [-1,1])for(const b of [-1,1])beam(lamp,'#5c4a55',[.21+a*.097,1.56,b*.096],[.21+a*.099,1.87,b*.101],.024);
  const lampCenter=lp.clone().add(new T.Vector3(.21,1.70,.0));
  const lampLight=new T.PointLight('#ffb260',10.9,7.5,2);lampLight.position.copy(lampCenter).add(new T.Vector3(0,-.07,.13));moving.add(lampLight);
  const lampGlow=glow(nearFx,...lampCenter,'#ffa25a',1.54,.63);
  const warmPool=pool(nearFx,lp.x+.22,lp.z+.25,4.35,3.33,'#ffad5f',.38,.468);
  const stationLamp=new T.PointLight('#ffad67',9.5,8,2);
  stationLamp.position.set(-2.2,2.01,6.0);moving.add(stationLamp);
  glow(nearFx,-2.44,1.61,5.49,'#dc8743',2.26,.3);

  const figureRoot=group(moving,lp.x-.72,.452,lp.z+.15);figureRoot.rotation.y=.22;
  const outfit='#4d384c';
  for(const s of [-1,1]){
    box(figureRoot,'#59414b',s*.091,.21,0,.124,.41,.13);
    box(figureRoot,'#413341',s*.09,.08,.037,.143,.138,.211);
  }
  ball(figureRoot,outfit,0,.573,0,.229,.354,.151);
  ball(figureRoot,'#b48872',0,.970,.01,.139,.177,.119);
  ball(figureRoot,'#55404e',0,1.032,-.020,.151,.133,.116);
  const hat=cyl(figureRoot,'#604754',0,1.066,.033,.185,.047);
  hat.rotation.z=.08;
  box(figureRoot,'#935251',-.006,.816,.021,.269,.084,.235);
  box(figureRoot,'#965c59',.080,.680,.154,.067,.237,.023);
  for(const s of [-1,1]){
    beam(figureRoot,outfit,[s*.15,.733,.02],[s*.21,.44,.049],.10,.105,true);
    ball(figureRoot,'#ae7d6f',s*.22,.421,.042,.058,.065,.047);
  }
  darkCat(fixed,lp.x+.44,.46,lp.z+.31);
  const clickLamp=box(nearFx,new T.MeshBasicMaterial({visible:false}),...lampCenter,.65,1.47,.72);
  clickLamp.position.y-=.25;
  const tracks=[];
  const sole=new T.Shape();
  sole.moveTo(-.16,-.53);sole.quadraticCurveTo(-.48,-.38,-.34,-.08);
  sole.quadraticCurveTo(-.53,.32,-.40,.54);sole.quadraticCurveTo(-.18,.78,.20,.71);
  sole.quadraticCurveTo(.48,.67,.37,.31);sole.quadraticCurveTo(.23,.03,.30,-.30);
  sole.quadraticCurveTo(.28,-.61,-.16,-.53);
  const soleGeometry=new T.ShapeGeometry(sole,7);
  for(let i=0;i<11;i++){
    const x=lp.x+.13+i*.202,z=lp.z+.11+i*.165+(i%2)*.095;
    const g=group(nearFx,x,i<2?.465:.067,z);
    const material=new T.MeshBasicMaterial({color:'#c8d0c7',transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide});
    const o=mesh(soleGeometry,material,0,0,0,.192,.23,1,g);
    o.rotation.set(-Math.PI/2,0,i%2?-2.0:-2.4);
    tracks.push(material);
  }
  const pumpkins=[];
  for(const [i,[x,y,z,s,q,r]] of [
    [-2.97,.29,6.01,.245,.91,-.17],[-2.51,.27,6.10,.233,1.09,.14],
    [1.54,.32,6.33,.26,1.00,.22],[1.22,.38,6.29,.17,.82,.47],
    [3.07,.03,6.86,.205,1.13,0],[4.04,.03,6.89,.258,.93,.40],
    [8.07,.03,3.16,.26,.88,.27],[-5.73,.03,5.2,.26,1.01,-.08]
  ].entries()){
    pumpkins.push(jackLantern(fixed,moving,x,y,z,{size:s,squash:q,yaw:r,expr:i%3,phase:i*1.39}));
  }
  const cart=wagon(fixed,6.53,4.11);
  for(const [i,x] of [-.26,.22].entries()){
    cart.updateWorldMatrix(true,false);
    const p=cart.localToWorld(new T.Vector3(x,.511,.016));
    pumpkins.push(jackLantern(fixed,moving,...p,{size:.24+i*.045,squash:.95,yaw:.42,expr:i+1,phase:2.8*i}));
  }
  for(const [x,z,w,d,n] of [[.41,7.32,8,1.35,110],[-5.95,4.07,1.4,2.7,48],[.6,10.63,7.2,1.2,147],[8.17,4.22,3.3,.9,75],[-12.1,1.72,2.4,1.2,80],[-4.82,-.89,2.1,2.2,65]]){
    debris(fixed,x,z,w,d,n);
  }
  for(const [i,[x,z,s,thin]] of [[-11.53,2.7,1.26,1],[-12.79,-2.14,1.13,0],[-6.76,-4.35,1.19,0],[5.10,-.18,.76,1],[10.17,3.19,.99,1],[-6.59,3.66,1.19,1],[-11.22,7.57,.73,1]].entries()){
    bareTree(fixed,x,.032,z,s,3172+i*9408,Boolean(thin));
    debris(fixed,x,z,1.84,1.45,34);
  }
  return {watchGlass,lampMat,lampLight,lampGlow,warmPool,stationLamp,figureRoot,clickLamp,tracks,hanging,pumpkins,towerRoot};
}

function wireMoon(r){
  line(r,'#6e5662',[[0,1.52,0],[.055,1.95,0],[.219,2.05,0],[.299,1.96,0],[.261,1.916,0]],.035);
  beam(r,'#85675e',[.221,1.976,0],[.221,1.857,0],.035);
}
