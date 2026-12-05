import {T,shapes,label,plane,glow,rng,mix,TAU} from './kit.js';

export const {box,ball,rock,cyl,mesh,beam,line,group,mat}=shapes();
export const slate=['#363249','#403b54','#4c475c','#524961','#423c4e','#59505b'];
export const gold='#a97f50', trim='#634652', bone='#c4a179', theDark='#302735';
export function shape(points){
  const sh=new T.Shape();points.forEach(([x,y],i)=>i?sh.lineTo(x,y):sh.moveTo(x,y));sh.closePath();return sh;
}
export function sign(r,text,x,y,z,w,h,style={}){
  return mesh(plane,label(text,{bg:'#4d3137',fg:'#e8b184',border:'#a67b57',font:'bold 62px Georgia, serif',...style}),x,y,z,w,h,1,r);
}
const windows=new Map();
function arch(w,h){
  const half=w*.5, crown=Math.min(w*.55,h*.40), s=new T.Shape();
  s.moveTo(-half,-h/2);s.lineTo(half,-h/2);s.lineTo(half,h/2-crown);
  s.quadraticCurveTo(half,h/2-crown*.27,0,h/2);s.quadraticCurveTo(-half,h/2-crown*.27,-half,h/2-crown);s.closePath();
  return s;
}
function windowGeometry(w,h,frame){
  const key=[w,h,frame].join(':');
  if(windows.has(key))return windows.get(key);
  const g=frame?new T.ExtrudeGeometry(arch(w,h),{depth:.09,bevelEnabled:false,curveSegments:5}):
    new T.ShapeGeometry(arch(w,h),5);
  windows.set(key,g);return g;
}
export function windowArch(r,x,y,z,w,h,{on=true,color='#e39b5f',material=null,frame='#533b40'}={}){
  const outer=mesh(windowGeometry(w,h,true),frame,x,y,z,1,1,1,r);
  const pane=mesh(windowGeometry(w-.13,h-.12,false),material??(on?'!'+color:'#373343'),x,y,z+.092,1,1,1,r);
  box(r,frame,x,y-.08,z+.111,.041,h*.72,.055);
  box(r,frame,x,y-.065,z+.111,w*.91,.042,.048);
  box(r,gold,x,y-h*.52,z+.095,w+.19,.080,.26);
  if(on){
    box(r,'!#f5bf81',x-w*.28,y+.02,z+.107,.016,h*.7,.009);
    box(r,'#ba7955',x+w*.27,y+.015,z+.103,.018,h*.60,.009);
  }
  return {outer,pane};
}
const roofCross=(f,width,height,curve)=>[f*width, height*(1-Math.abs(f)**.82)+curve*f];
export function tiledRoof(r,width,depth,height,y,{roll=0,seed=1}={}){
  const rand=rng(seed);
  const p=Array.from({length:17},(_,i)=>roofCross(i/8-1,width,height,roll));
  const profile=shape([...p,...p.slice().reverse().map(([x,k])=>[x,k-.10])]);
  const body=new T.ExtrudeGeometry(profile,{depth,bevelEnabled:false,curveSegments:3});
  body.translate(0,y,-depth/2);
  mesh(body,slate[0],0,0,0,1,1,1,r).castShadow=true;
  const rows=Math.max(6,Math.ceil(width/.31));
  for(const side of [-1,1]){
    for(let row=0;row<rows;row++){
      const f=(row+.5)/rows*side, [x,yy]=roofCross(f,width,height,roll);
      const [xa,ya]=roofCross(f-.032,width,height,roll),[xb,yb]=roofCross(f+.032,width,height,roll);
      const pitch=Math.atan2(yb-ya,xb-xa),step=.31;
      for(let z=-depth/2+step*.40+(row%2)*step*.39;z<depth/2;z+=step){
        const tile=box(r,slate[~~(rand()*slate.length)],x,y+yy+.038+(rand()-.5)*.022,z,
          Math.hypot(xb-xa,yb-ya)*(1/rows/.064)*1.12,.058+rand()*.024,Math.min(depth/2-z+.10,.29+rand()*.034));
        tile.rotation.z=pitch+(rand()-.5)*.035;
      }
    }
    const edge=p.filter(([x])=>x*side>=-.001);
    line(r,'#6b555d',edge.map(([x,h])=>[x,y+h-.02,depth/2+.022]),.063);
    line(r,'#63545d',[[side*width,y-.055,-depth/2-.04],[side*width,y-.076,0],[side*width,y-.028,depth/2+.04]],.086);
    beam(r,'#685250',[side*(width-.05),y-.03,depth/2],[side*(width-.05),y-.67,depth/2-.03],.063,.063,true);
  }
  for(let z=-depth/2+.14;z<depth/2;z+=.28){
    const cap=box(r,'#6d5862',0,y+height+.047,z,.18,.085,.274);cap.rotation.y=(rand()-.5)*.08;
  }
}
export function wallGeometry(w,h,d,c,lean=.1){
  const pos=[], colors=[];
  const base=new T.Color(c), vertex=(x,y,z,col)=>{pos.push(x,y,z);colors.push(col.r,col.g,col.b);};
  const warp=(u,v,face)=>{
    const center=v*lean, wobble=Math.sin(u*4.7+v*3.6)*.045*(.25+.75*Math.sin(v*Math.PI));
    if(face===0)return [u*w/2+center,v*h,d/2+wobble];
    if(face===1)return [-u*w/2+center,v*h,-d/2-wobble];
    if(face===2)return [w/2+center+wobble,v*h,-u*d/2];
    return [-w/2+center-wobble,v*h,u*d/2];
  };
  for(let face=0;face<4;face++)for(let a=0;a<14;a++)for(let b=0;b<6;b++){
    const u=a/7-1,t=(a+1)/7-1,v=b/6,n=(b+1)/6;
    const points=[warp(u,v,face),warp(t,v,face),warp(t,n,face),warp(u,n,face)];
    const col=base.clone().multiplyScalar(.88+((a*41+b*29+face*13)%37)/190+.05*v);
    for(const j of [0,1,2,0,2,3])vertex(...points[j],col);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.computeVertexNormals();
  return geo;
}
export const plaster=new T.MeshStandardMaterial({vertexColors:true,roughness:.94,side:T.DoubleSide});
export function chimney(r,x,y,z,s,turn=0){
  const c=group(r,x,y,z);c.rotation.z=turn;c.scale.setScalar(s);
  box(c,'#835b53',0,.37,0,.42,.75,.39).castShadow=true;
  for(let j=0;j<6;j++)for(let i=0;i<2;i++)box(c,j%3===0?'#81595b':'#9a695e',-.112+i*.214+((j%2)*2-1)*.024,.074+j*.11,.210,.196,.086,.066);
  box(c,'#635058',0,.72,0,.49,.101,.45);
  box(c,'#3c3543',0,.79,0,.31,.063,.31);
  return c;
}
export function bareTree(parent,x,y,z,s,seed,thin=false){
  const rand=rng(seed),r=group(parent,x,y,z);r.scale.setScalar(s);r.rotation.y=rand()*TAU;
  const trunk='#554049', old='#6c4d4a', twigs=['#70504d','#67474c','#74514c'];
  const trunkLine=[[0,0,0],[-.14,.9,.11],[-.02,1.66,.09],[-.31,2.32,.22],[-.25,2.85,.09],[-.43,3.46,.04]];
  for(let i=1;i<trunkLine.length;i++){
    const a=trunkLine[i-1],b=trunkLine[i],width=.32*(1-(i-1)/5.4);
    const d=beam(r,i%2?trunk:old,a,b,width,width*.79,true);d.castShadow=i<4;
  }
  for(let i=0;i<4;i++){
    const a=i*TAU/4+.42;
    beam(r,trunk,[0,.14,0],[Math.cos(a)*.49,-.014,Math.sin(a)*.48],.14,.105,true);
  }
  for(let i=0;i<11;i++){
    const a=i*2.377, h=1.35+(i%7)*.28,len=.72+rand()*.70,rr=thin?.73:1;
    const start=[-.13,h,.11], bend=[Math.cos(a)*len*.46*rr-.08,h+.31+rand()*.14,Math.sin(a)*len*.44*rr];
    const end=[Math.cos(a)*len*rr-.12,h+.58+rand()*.39,Math.sin(a)*len*rr];
    beam(r,old,start,bend,.095,.08,true).castShadow=true;beam(r,twigs[i%3],bend,end,.062,.055,true);
    for(let j=0;j<3;j++){
      const d=a+(j-1)*.63,at=[mix(bend[0],end[0],.53+j*.15),mix(bend[1],end[1],.54+j*.13),mix(bend[2],end[2],.54+j*.13)];
      const far=[at[0]+Math.cos(d)*(.24+rand()*.3),at[1]+.26+rand()*.27,at[2]+Math.sin(d)*(.26+rand()*.24)];
      beam(r,twigs[(i+j)%3],at,far,.030,.028,true);
      if(rand()<(thin?.39:.73))for(let k=0;k<3+(i%3);k++){
        const hue=['#9f564a','#ae6350','#b87957','#b96c4d','#895061','#a76255'][(i+j+k)%6];
        const l=rock(r,hue,far[0]+(rand()-.5)*.36,far[1]+(rand()-.5)*.24,far[2]+(rand()-.5)*.35,.119+rand()*.104,.043+rand()*.054,.08+rand()*.067);
        l.rotation.set(rand()*2,rand()*TAU,rand()*2);
      }
    }
  }
  return r;
}
function inside(poly,x,y){
  let yes=false;
  for(let i=0,j=poly.length-1;i<poly.length;j=i++){
    const [a,b]=poly[i],[c,d]=poly[j];
    if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)yes=!yes;
  }
  return yes;
}
const expressions=[
  [[[-.79,.22],[-.27,.19],[-.48,.48]],[[.26,.19],[.79,.23],[.48,.46]],[[-.13,.06],[.14,.06],[.0,.24]],[[-.78,-.05],[-.56,-.31],[-.32,-.44],[.32,-.44],[.60,-.27],[.79,-.05],[.42,-.17],[.31,-.12],[.19,-.23],[-.13,-.23],[-.21,-.12],[-.33,-.18]]],
  [[[-.88,.33],[-.52,.36],[-.24,.18],[-.57,.14]],[[.24,.18],[.54,.38],[.88,.33],[.59,.15]],[[-.13,.01],[.14,.01],[.0,.21]],[[-.67,-.16],[-.40,-.43],[-.12,-.35],[.03,-.50],[.36,-.4],[.63,-.13],[.34,-.19],[.22,-.28],[-.09,-.19],[-.28,-.27]]],
  [[[-.72,.18],[-.39,.17],[-.30,.32],[-.47,.47],[-.69,.45],[-.79,.31]],[[.27,.21],[.59,.14],[.81,.28],[.67,.44],[.39,.43]],[[-.10,.02],[.12,.025],[.04,.14]],[[-.62,-.19],[-.40,-.37],[-.21,-.44],[.11,-.50],[.39,-.36],[.58,-.19],[.35,-.22],[.13,-.19],[.01,-.28],[-.20,-.25],[-.40,-.25]]]
];
const gourdBodies=new Map(), skin=new T.MeshStandardMaterial({vertexColors:true,roughness:.51,metalness:.035,side:T.DoubleSide});
function pumpkinShell(expr,detail){
  const id=expr+'/'+detail;if(gourdBodies.has(id))return gourdBodies.get(id);
  const lonCount=detail?200:84, latCount=detail?110:48, n=(lonCount+1)*(latCount+1);
  const pos=[],colors=[],indices=[],mask=new Uint8Array(lonCount*latCount);
  const outer=expressions[expr%3], base=new T.Color(['#cb651d','#be5221','#d77a2c'][expr%3]), inner=new T.Color('#793b24'), cut=new T.Color('#c77c39');
  const point=(i,j,thickness=0)=>{
    const angle=-Math.PI+i/lonCount*TAU, latitude=-Math.PI/2+j/latCount*Math.PI;
    const lobe=1+.088*Math.cos(angle*(10+expr%2)+.6*Math.sin(latitude*2.4))+.032*Math.sin(3*angle+latitude*.88)+.019*Math.cos(angle*5-latitude);
    const radius=1-thickness;
    return [Math.sin(angle)*Math.cos(latitude)*lobe*radius+(Math.sin(latitude)*.020),.764*Math.sin(latitude)*radius,Math.cos(angle)*Math.cos(latitude)*lobe*radius];
  };
  for(let layer=0;layer<=1;layer++){
    for(let j=0;j<=latCount;j++)for(let i=0;i<=lonCount;i++){
      pos.push(...point(i,j,layer*.098));
      const a=i/lonCount*TAU,h=j/latCount;
      const m=(layer?inner:base).clone().multiplyScalar(.80+.15*Math.cos(a*(10+expr%2))+.19*Math.sin(Math.PI*h)+.038*Math.sin(i*3.94+j*1.9));
      colors.push(m.r,m.g,m.b);
    }
  }
  const ix=(i,j)=>j*(lonCount+1)+i;
  const cell=(i,j)=>j*lonCount+i;
  for(let j=0;j<latCount;j++)for(let i=0;i<lonCount;i++){
    const a=-Math.PI+(i+.5)/lonCount*TAU,b=-Math.PI*.5+(j+.5)/latCount*Math.PI;
    mask[cell(i,j)]=Math.abs(a)<1.0&&Math.abs(b)<.55&&outer.some(poly=>inside(poly,a,b))?0:1;
  }
  function sidewall(a,b){
    const q=pos.length/3;
    for(const id of [a,b,b+n,a+n]){
      pos.push(pos[id*3],pos[id*3+1],pos[id*3+2]);colors.push(cut.r,cut.g,cut.b);
    }
    indices.push(q,q+1,q+2,q,q+2,q+3);
  }
  for(let j=0;j<latCount;j++)for(let i=0;i<lonCount;i++){
    if(!mask[cell(i,j)])continue;
    const a=ix(i,j),b=ix(i+1,j),c=ix(i+1,j+1),d=ix(i,j+1);
    indices.push(a,b,c,a,c,d,a+n,c+n,b+n,a+n,d+n,c+n);
    if(j>0&&!mask[cell(i,j-1)])sidewall(b,a);
    if(j<latCount-1&&!mask[cell(i,j+1)])sidewall(d,c);
    if(i>0&&!mask[cell(i-1,j)])sidewall(a,d);
    if(i<lonCount-1&&!mask[cell(i+1,j)])sidewall(c,b);
  }
  const g=new T.BufferGeometry();g.setIndex(indices);
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals();
  gourdBodies.set(id,g);return g;
}
export function jackLantern(staticParent,dynamicParent,x,y,z,{size=1,squash=1,yaw=0,expr=0,hero=false,phase=0}={}){
  const r=group(staticParent,x,y+size*.70*squash,z);
  r.rotation.set(-.42,yaw,0,"YXZ");r.scale.set(size,size*squash,size);
  const body=mesh(pumpkinShell(expr,hero),skin,0,0,0,1,1,1,r);body.castShadow=false;
  line(r,'#6f5539',[[0,.715,0],[-.045,.82,.02],[-.08,.96,.026],[.028,1.035,.09],[.126,1.06,.078]],.063);
  beam(r,'#a17c4d',[0,.746,0],[-.086,.868,.023],.045,.045,true);
  const dynamic=group(dynamicParent,x,y+size*.70*squash,z);
  dynamic.rotation.copy(r.rotation);dynamic.scale.copy(r.scale);
  const flame=group(dynamic,0,-.22,.02);
  const wax=cyl(dynamic,'#d2995d',0,-.393,.02,.103,.19);
  ball(dynamic,'!#a54c20',0,-.04,-.37,.75,.53,.29);
  ball(dynamic,'!#d98135',.025,-.12,-.19,.52,.37,.16);
  const outside=new T.MeshBasicMaterial({color:'#ffae55',toneMapped:false});
  const core=new T.MeshBasicMaterial({color:'#ffdfa0',toneMapped:false});
  ball(flame,outside,0,.074,.006,.15,.23,.16);
  ball(flame,core,0,.032,.052,.090,.155,.088);
  const g=glow(dynamic,0,-.12,.20,'#ff9837',1.39,.65);
  const light=new T.PointLight('#ff9f43',hero?4.8:0,3.9,2);
  if(hero)light.position.set(Math.sin(yaw)*size*.76,-.02,Math.cos(yaw)*size*.76);
  if(hero)dynamic.add(light);
  return {flame,light,g,phase,hero,wax};
}
