import {T,glow,batch,TAU} from './kit.js';
import {box,ball,cyl,mesh,beam,line,group,shape,sign,jackLantern} from './carriage-assets.js';

const iron='#3b3540',frame='#413742', red='#8a3f4a',redTrim='#542b38', brass='#b18b56', shade='#73504c';
const smallTorus=new T.TorusGeometry(1,.11,7,22);
function alongX(r,c,x,y,z,radius,length){
  const d=cyl(r,c,x,y,z,radius,length);d.rotation.z=-Math.PI/2;return d;
}
function badge(r,x,y,z,size,back){
  const moon=new T.Shape();
  moon.moveTo(.25,-.87);moon.bezierCurveTo(-.88,-.84,-1.01,.61,.12,.90);
  moon.bezierCurveTo(-.22,.43,-.32,-.29,.25,-.87);
  const crest=mesh(new T.ShapeGeometry(moon,9),new T.MeshBasicMaterial({color:'#e4bb7a',side:T.DoubleSide}),x,y,z,size,size,1,r);
  crest.rotation.y=back?Math.PI:0;
}
function aWheel(r,x,h,z,q,num,wheels){
  const p=group(r,x,h,z);
  const s=Math.sign(z), outer=mesh(smallTorus,'#81706b',0,0,0,q,q,.65,p);
  const barrel=cyl(p,'#3a333e',0,0,0,q*.96,.12);barrel.rotation.x=Math.PI/2;
  const hub=cyl(p,brass,0,0,s*.075,q*.23,.076);hub.rotation.x=Math.PI/2;
  if(num>0)for(let j=0;j<num;j++){
    const angle=j*TAU/num;
    beam(p,shade,[.07*Math.cos(angle),.07*Math.sin(angle),s*.077],
      [q*.89*Math.cos(angle),q*.89*Math.sin(angle),s*.077],.034,.034);
  }
  wheels.push({p,q});return p;
}
function railCoupler(r,x){
  box(r,frame,x,.686,0,.18,.096,.27);
  for(const z of [-.45,.45]){
    const d=cyl(r,iron,x,.72,z,.087,.10);d.rotation.z=-Math.PI/2;
  }
}
function figure(r,x,y,s,outfit,number){
  const mount=group(r,x,y,Math.sign(s)*.559);
  mount.rotation.y=s>0?0:Math.PI;mount.scale.set(.77,.60,.13);
  const person=group(mount);
  const skin=['#a97766','#bb8c71','#ac7d73','#ae8378'][number%4];
  ball(person,outfit,0,-.149,0,.143,.193,.052);
  ball(person,skin,0,.018,.011,.099,.113,.041);
  ball(person,'#423440',0,.065,-.001,.107,.081,.043);
  if(number===0){box(person,'#493341',0,.097,.012,.258,.042,.047);box(person,'#564051',0,.145,-.005,.165,.087,.058);}
  if(number===1)ball(person,'#513442',.089,.072,-.006,.066,.077,.04);
  if(number>=2){
    box(person,number===3?'#78474e':'#86614d',0,-.082,.018,.173,.050,.059);
    if(number===3)box(person,'#875758',.050,-.168,.022,.071,.176,.075);
  }
  for(const dx of [-.032,.036])box(person,'#4e3d43',dx,.031,.047,.014,.019,.009);
  return person;
}

export function makeTrain(parent,routeLength){
  const wheels=[], rods=[], spirits=[], passengerSets=[[],[],[]], finalPanes=[], rearReflection=[];
  const r=group(parent), bodies=[r];
  box(r,frame,0,.79,0,2.39,.26,1.15).castShadow=true;
  box(r,brass,.05,.817,0,2.34,.056,1.168);
  for(const z of [-.56,.56]){
    box(r,redTrim,-.11,.86,z,2.08,.22,.108);
    box(r,'#b48759',-.095,.942,z*1.018,1.88,.038,.051);
    for(const x of [-1.00,-.74,-.36,.12,.56,.91]){
      ball(r,'#9d6f4c',x,.866,z*1.106,.029,.029,.017);
    }
  }
  alongX(r,iron,.19,1.27,0,.398,1.70).castShadow=true;
  alongX(r,'#654751',-.29,1.27,0,.409,.12);
  for(const x of [-.49,-.15,.38,.76])alongX(r,brass,x,1.27,0,.410,.051);
  alongX(r,'#51454f',1.03,1.267,0,.36,.116);
  alongX(r,'#a1754d',1.102,1.265,0,.283,.035);
  alongX(r,'#3c3343',1.126,1.265,0,.241,.035);
  cyl(r,'#6a4b4b',.75,1.681,0,.123,.295);
  cyl(r,'#483747',.75,1.836,0,.185,.07);
  cyl(r,brass,.75,1.886,0,.145,.051);
  cyl(r,'#352a3c',.75,1.914,0,.103,.015);
  for(const x of [-.295,.126,.381]){
    cyl(r,x===.126?'#9b754c':'#59414a',x,1.69,0,x===.126?.149:.113,.19);
    ball(r,x===.126?'#c39b58':'#6d4e55',x,1.798,0,x===.126?.149:.113,.065,.105);
  }
  for(const z of [-.29,.29])line(r,'#a57750',[[.83,1.17,z],[.37,1.08,z*1.44],[-.28,1.13,z*1.37],[-.7,1.42,z]],.027);
  box(r,red,-.79,1.43,0,.74,.975,1.11).castShadow=true;
  for(const z of [-.563,.563]){
    box(r,'#6d464a',-.79,1.631,z,.615,.407,.053);
    box(r,'!#cf8c56',-.779,1.642,z*1.066,.370,.30,.036);
    box(r,redTrim,-.83,1.641,z*1.09,.033,.305,.037);
    box(r,brass,-.81,1.324,z*1.089,.54,.044,.050);
    box(r,'#694849',-.74,1.132,z*1.085,.46,.238,.057);
    const plaque=sign(r,'13',-.744,1.142,z*1.16,.308,.147,{bg:'#63434a',fg:'#f1c085',w:256,h:128,font:'bold 85px Georgia'});
    if(z<0)plaque.rotation.y=Math.PI;
  }
  const roofProfile=shape([[-.643,0],[-.61,.147],[-.46,.24],[.45,.24],[.62,.14],[.65,0],[.61,-.037],[-.61,-.037]]);
  const roof=new T.ExtrudeGeometry(roofProfile,{depth:.9,bevelEnabled:false});roof.rotateY(Math.PI/2);roof.translate(-1.24,1.91,0);
  mesh(roof,'#463a50',0,0,0,1,1,1,r);
  for(const z of [-.59,.59])box(r,'#655164',-.789,1.929,z,.942,.058,.047);
  box(r,redTrim,1.27,.806,0,.369,.144,1.21);
  for(let k=0;k<8;k++){
    const z=-.49+k*.14;
    beam(r,'#9f7466',[1.16,.772,z],[1.53,.546,z],.044,.056);
  }
  box(r,'#665054',1.51,.546,0,.07,.071,1.11);
  for(const side of [-1,1]){
    const z=side*.52;
    for(const [x,q] of [[-.9,.248],[-.414,.257],[.112,.263],[.615,.25],[1.067,.184]]){
      aWheel(r,x,.375+q,z,q,q>.21?8:5,wheels);
    }
    const rod=box(r,'#b18d6b',-.097,.575,z*1.16,1.57,.055,.062);rod.rotation.z=.06;
    const crank=ball(r,brass,.706,.60,z*1.21,.08,.08,.047);
    rods.push({rod,crank});
  }
  railCoupler(r,-1.28);
  alongX(r,brass,1.083,1.682,0,.16,.163);
  alongX(r,'!#f5c07a',1.179,1.682,0,.111,.033);
  const l=glow(r,1.24,1.68,0,'#ffc275',.69,.65);
  const lamp=new T.PointLight('#ffac5f',3.9,5.1,2);lamp.position.set(1.44,1.60,.013);r.add(lamp);
  const wreath=mesh(smallTorus,'#78584b',1.141,1.279,0,.205,.205,.45,r);wreath.rotation.y=Math.PI/2;
  for(let i=0;i<13;i++){
    const a=i*TAU/13;
    ball(r,['#ad7453','#a9574e','#92724d'][i%3],1.171,1.28+.206*Math.cos(a),.204*Math.sin(a),.027,.039,.036);
  }
  jackLantern(r,r,1.22,.89,.37,{size:.145,squash:.85,expr:1});
  const paneGlass=new T.MeshBasicMaterial({color:'#e2c4a7',transparent:true,opacity:.11,depthWrite:false});
  for(let i=0;i<3;i++){
    const c=group(parent);bodies.push(c);
    const dark=i===2, base=dark?'#4c354b':['#8c4a4d','#754451'][i], siding=dark?'#5c4158':['#9b5557','#89505b'][i];
    box(c,frame,0,.74,0,2.07,.24,1.07);
    box(c,base,0,1.24,0,2.12,1.01,.93).castShadow=true;
    for(const s of [-1,1]){
      box(c,siding,0,1.013,s*.491,1.97,.273,.047);
      for(let j=0;j<12;j++)box(c,dark?'#6a5162':'#9b6263',-.93+j*.168,1.015,s*.518,.011,.202,.019);
      for(const y of [.863,1.155,1.719])box(c,brass,0,y,s*.527,2.11,.041,.027);
      for(const x of [-1.008,1.008])box(c,'#92694e',x,1.252,s*.509,.061,1.03,.048);
      for(let j=0;j<4;j++){
        const x=-.75+j*.5,z=s*.518;
        box(c,'#9b7759',x,1.431,z,.41,.431,.051);
        const pale=dark&&j===2;
        const material=new T.MeshBasicMaterial({color:pale?'#dbd6cb':'#e9a668'});
        box(c,material,x,1.431,s*.549,.329,.337,.018);
        box(c,paneGlass,x,1.431,s*.579,.326,.330,.006);
        if(dark)finalPanes.push({m:material,pale});
        box(c,'#b89b70',x-.143,1.45,s*.560,.023,.307,.024);
        box(c,'#a37c5c',x,1.571,s*.563,.324,.023,.017);
      }
      passengerSets[i].push(figure(c,[-.25,.25,-.25][i],1.470,s,['#57404c','#64554d','#514357'][i],i));
      if(dark){
        const f=figure(c,.25,1.470,s,'#503943',3);f.visible=false;spirits.push(f);
        const g=figure(c,.283,1.469,s,'#af9aac',3);g.visible=false;g.scale.setScalar(.87);
        g.traverse(o=>{
          if(o.isMesh)o.material=new T.MeshBasicMaterial({color:'#e8d4d0',transparent:true,opacity:0,depthWrite:false});
        });
        rearReflection.push(g);
      }
      for(const x of [-.72,.72])aWheel(c,x,.555,s*.418,.203,6,wheels);
      if(dark)badge(c,-.045,1.00,s*.523,.105,s<0);
      box(c,'#66505b',0,.745,s*.54,1.87,.056,.135);
    }
    for(const y of [.782,1.18,1.46])for(const x of [-1.075,1.075])box(c,y===.782?'#7f6255':'#98765c',x,y,0,.038,.063,.74);
    for(const x of [-1.084,1.084]){
      box(c,'#583e49',x,1.225,0,.04,.831,.38);
      box(c,'!#b58361',x*1.026,1.478,0,.029,.294,.218);
      box(c,'#6f5861',x*1.043,1.19,.135,.029,.047,.048);
      railCoupler(c,x*1.105);
    }
    const profile=shape([[-.55,0],[-.50,.117],[-.34,.202],[-.08,.228],[.29,.203],[.48,.134],[.56,0],[.52,-.047],[-.52,-.047]]);
    const g=new T.ExtrudeGeometry(profile,{depth:2.23,bevelEnabled:false});g.rotateY(Math.PI/2);g.translate(-1.115,1.767,0);
    mesh(g,dark?'#3c3049':'#584755',0,0,0,1,1,1,c).castShadow=true;
    for(const z of [-.542,.542])box(c,'#76616c',0,1.782,z,2.26,.061,.055);
    for(let j=0;j<6;j++){
      const x=-.91+j*.365;
      box(c,dark?'#544258':'#6b5761',x,1.997,0,.028,.027,.418);
      for(const z of [-.29,.29])box(c,dark?'#564360':'#735d66',x,1.976,z,.027,.027,.19).rotation.x=Math.sign(z)*.24;
    }
    for(const x of [-.71,.71]){
      cyl(c,'#76616a',x,1.996,0,.067,.098);cyl(c,'#967c75',x,2.052,0,.087,.022);
    }
  }
  const animated=[...wheels.map(w=>w.p),...rods.flatMap(({rod,crank})=>[rod,crank]),...passengerSets.flat(),...spirits,...rearReflection];
  for(const node of animated)node.traverse(o=>{if(o.isMesh)o.userData.keep=true;});
  bodies.forEach(b=>batch(b,{merge:true}));
  for(const {p} of wheels){
    p.traverse(o=>{if(o.isMesh)delete o.userData.keep;});
    batch(p);
  }
  const normal=new T.Color('#e9a668'),pale=new T.Color('#e6dfd5'), off=new T.Color('#563d4d');
  const rotationsPerUnit=q=>Math.round(routeLength/(q*TAU))*TAU/routeLength;
  const crankRotation=rotationsPerUnit(.252);
  wheels.forEach(w=>{w.rotationRate=rotationsPerUnit(w.q);});
  function animate(distance,state,quiet,turn,reflection,fade){
    wheels.forEach(({p,rotationRate})=>p.rotation.z=-distance*rotationRate);
    rods.forEach(({rod,crank})=>{
      const f=distance*crankRotation;
      rod.position.y=.579+.077*Math.sin(f);
      rod.position.x=-.097+.072*Math.cos(f);
      rod.rotation.z=.045*Math.sin(f+.5);
      crank.position.x=.7+.07*Math.cos(f);
      crank.position.y=.595+.077*Math.sin(f);
    });
    l.material.opacity=quiet?0:.63;lamp.intensity=quiet?0:3.9;
    passengerSets[1].forEach(p=>p.visible=state===0);
    spirits.forEach(p=>{p.visible=state===2;p.rotation.y=turn*1.58;});
    rearReflection.forEach(p=>{
      p.visible=state===2&&reflection>.01;
      p.traverse(o=>{if(o.isMesh)o.material.opacity=.20*reflection;});
    });
    finalPanes.forEach(({m,pale:isPale})=>m.color.copy(isPale?pale:normal).lerp(off,fade));
  }
  return {bodies,lead:r,animate};
}
