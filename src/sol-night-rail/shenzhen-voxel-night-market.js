import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {T,stage,shapes,batch,glow,pool,plane,rng,clamp,mix,TAU} from './kit.js';

const {scene,cam,renderer,canvas}=stage({fov:43,exposure:1.04});
const {box,group,mat}=shapes();
const rand=rng(904410);
const city=group(scene), emitters=group(scene), roadFx=group(scene);
const dark='#252a3d', burgundy='#662e50', mint='#60f9dc', pink='#fa6ab5', gold='#ffc275';
const lamps=[], steamPoints=[], spill=[];
const globe=new T.HemisphereLight('#8aaee5','#383243',2.00);scene.add(globe);
const fill=new T.DirectionalLight('#8fa3de',1.65);fill.position.set(11,21,13);scene.add(fill);
const rim=new T.DirectionalLight('#6796d6',1.45);rim.position.set(-13,15,-8);scene.add(rim);
const amber=new T.DirectionalLight('#ffb780',.8);amber.position.set(-2,6,16);scene.add(amber);

box(city,'#202539',0,-1.42,0,35.9,.76,34.5);
box(city,'#37455f',0,-.99,0,36.24,.16,34.83);
box(city,'#3a3e56',0,-.52,0,36.5,.76,35.10);
box(city,'#636681',0,-.115,0,36.63,.19,35.24);
const asphalt=new T.MeshStandardMaterial({color:'#333643',roughness:.57,metalness:.23});
box(city,asphalt,0,-.007,0,35.87,.05,34.44);
for(let i=0;i<500;i++){
  const x=-17.8+rand()*35.6,z=-16.8+rand()*33.6;
  box(city,['#424658','#4b4b60','#394153','#303747','#51465d'][i%5],x,.027,z,.21+rand()*.62,.021,.16+rand()*.25);
}
for(const x of [-4.6,4.6]){
  for(const [z,d] of [[8.8,9.8],[-7.64,14.32]]){
    box(city,'#414756',x,.065,z,.51,.17,d);
    for(let n=-d/2+.3;n<d/2;n+=.52)box(city,'#87828a',x,.161,z+n,.54,.052,.49);
  }
}
for(let i=-3;i<=3;i++)for(const z of [15.4,2.7,-11.6])box(city,'#a0a3a0',i*.77,.053,z,.44,.026,.97);
for(let z=-11;z<14;z+=2.6)box(city,'#858384',-.05,.055,z,.079,.033,.51);
for(let i=0;i<19;i++)box(city,'#514f66',-17.7+i*1.99,-.24,17.6,.65,.069,.08);

function neon(r,x,y,z,w,h,color,depth=.048){
  const p=box(r,'!'+color,x,y,z,w,h,depth);
  return p;
}
const glyphs=new Map();
function pixels(text,vertical){
  const k=text+'/'+vertical;
  if(glyphs.has(k))return glyphs.get(k);
  const glyph=16;
  const c=document.createElement('canvas');c.width=vertical?glyph:glyph*text.length;c.height=vertical?glyph*text.length:glyph;
  const ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.font='bold 14px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';
  [...text].forEach((ch,i)=>ctx.fillText(ch,vertical?8:i*glyph+8,vertical?i*glyph+8:8,14));
  const data=ctx.getImageData(0,0,c.width,c.height).data, out=[];
  for(let yy=0;yy<c.height;yy++)for(let xx=0;xx<c.width;xx++){
    if(data[(yy*c.width+xx)*4+3]>109)out.push([xx+.5-c.width/2,c.height/2-yy-.5]);
  }
  const result={out,w:c.width,h:c.height};glyphs.set(k,result);return result;
}
function sign(parent,text,x,y,z,color,unit=.097,angle=0,vertical=false){
  const r=group(parent,x,y,z);r.rotation.y=angle;
  const {out,w,h}=pixels(text,vertical);
  const width=w*unit+.18,height=h*unit+.17;
  box(r,'#242137',0,0,0,width+.17,height+.17,.18);
  box(r,'#492844',0,0,.104,width,height,.036);
  for(const s of [-1,1]){
    neon(r,s*(width/2-.027),0,.15,.028,height,color);
    neon(r,0,s*(height/2-.029),.15,width,.027,color);
  }
  out.forEach(([ux,uy])=>neon(r,ux*unit,uy*unit,.143,unit*.91,unit*.91,color,.077));
  const p=r.getWorldPosition(new T.Vector3());
  const g=glow(emitters,...p,color,Math.min(6.6,Math.max(width,height)*1.42),.34);
  lamps.push(g);
  const k=pool(roadFx,p.x,p.z+.47,Math.max(1.4,width*1.21),2.8,color,.22,.072);
  spill.push(k);
  return {p,color,angle};
}
function rowHouse(x,z,w,d,h,colors,index){
  const [wall,trim]=colors,r=group(city,x,.17,z);
  box(r,wall,0,h/2,0,w,h,d);
  box(r,trim,0,h+.12,0,w+.35,.26,d+.3);
  box(r,'#353e53',0,h+.27,0,w+.13,.06,d+.1);
  const toward=x<0?1:-1;
  for(let y=2.2;y<h-.35;y+=1.39){
    box(r,trim,0,y-.64,0,w+.17,.192,d+.13);
    for(let i=-w/2+.43;i<w/2-.34;i+=1.02){
      box(r,'#25263c',i,y,d/2,.70,.87,.077);
      box(r,i+y+index>2 && rand()<.64?'!#e6a169':'#514664',i,y,d/2+.044,.56,.68,.03);
      box(r,trim,i,y,d/2+.063,.046,.695,.043);
      if(rand()>.48){
        box(r,'#8c889b',i+.28,y-.44,d/2+.16,.49,.27,.30);
        for(let j=0;j<3;j++)box(r,'#52516b',i+.28,y-.53+j*.073,d/2+.319,.42,.024,.022);
      }
    }
    for(let i=-d/2+.5;i<d/2-.3;i+=1.1){
      box(r,'#27283e',toward*w/2,y,i,.061,.87,.71);
      box(r,rand()>.51?'!#cd9b75':'#58617d',toward*(w/2+.044),y,i,.029,.67,.56);
      box(r,trim,toward*(w/2+.065),y,i,.028,.043,.56);
    }
  }
  box(r,'#242b40',0,h+.8,-d*.23,w*.28,1.15,d*.31);
  box(r,'#565a70',0,h+1.41,-d*.23,w*.34,.12,d*.34);
  box(r,'#645f79',w*.34,h+.52,.38,.46,.49,.73);
  for(const s of [-1,1])box(r,trim,s*(w/2-.1),h+.39,0,.19,.32,d);
  box(r,'#2b3045',w*.31,h+.76,d*.22,.081,1.3,.081);
  box(r,'#8a8b9e',w*.31,h+1.38,d*.22,.91,.061,.058);
  box(r,'#2d293b',0,.68,d/2+.07,w*.64,1.36,.13);
  box(r,'!#c58b77',-.68,.68,d/2+.16,.82,1.01,.066);
  box(r,'!#f1b375',.62,.68,d/2+.16,1.16,1.01,.07);
  for(const s of [-1,1])box(r,'#d19175',s*w*.34,.08,d/2+.4,.25,.16,.71);
  return r;
}
rowHouse(-8.15,-5.1,5.6,5.62,6.55,['#644f6e','#383751'],0);
rowHouse(-8.15,-11.14,5.35,5.65,7.85,['#526b7c','#33465f'],1);
rowHouse(8.2,-5.1,5.52,5.9,7.12,['#62516f','#49364f'],2);
rowHouse(8.5,-11.24,6.1,5.64,5.75,['#56677a','#444962'],3);
rowHouse(-14.4,-4.6,5.1,4.65,5.37,['#716579','#4c4a67'],4);
rowHouse(14.5,-5,4.8,5.75,5.23,['#7c617b','#4a485f'],5);
rowHouse(-10.8,9.75,5.55,5.6,3.12,['#716379','#42405a'],6);
rowHouse(-15.7,9.65,3.75,5.5,3.65,['#697288','#444c64'],7);
rowHouse(10.9,10.48,5.5,4.2,2.62,['#5a576d','#373b53'],8);
rowHouse(15.46,11.33,3.4,4.8,3.35,['#77616c','#423b58'],9);
function tower(x,z,w,d,levels,color){
  const r=group(city,x,.14,z), step=.97, h=step*levels+.43, facade='#5a6680';
  box(r,'#333d53',0,h/2,-.04,w,h,d-.08);
  box(r,color,0,h/2,d*.035,w*.93,h,d*.91);
  for(let y=.8;y<h-.24;y+=step){
    box(r,facade,0,y-.31,0,w+.17,.095,d+.10);
    for(let xx=-w/2+.32;xx<w/2-.16;xx+=.67){
      const hot=rand(), c=hot<.24?'!#ffc884':hot<.32?'!#c4d8b6':hot<.39?'!#75a3c7':'#36384f';
      box(r,'#2d3149',xx,y,d/2,.5,.59,.089);box(r,c,xx,y,d/2+.056,.37,.45,.025);
      if(hot<.22)box(r,'#a76e68',xx+.058,y,d/2+.078,.052,.43,.018);
      if(rand()<.17)box(r,'#838699',xx+.15,y-.30,d/2+.16,.24,.17,.22);
    }
    for(const s of [-1,1])for(let zz=-d/2+.36;zz<d/2-.28;zz+=.73){
      const on=rand()>.68;box(r,on?'!#e7b67e':'#363a54',s*(w/2+.03),y,zz,.07,.46,.43);
    }
  }
  for(const s of [-1,1]){
    box(r,color,s*(w*.44),h/2,d/2+.03,.25,h,.16);
    box(r,'#424d67',s*(w/2-.12),h+.12,0,.24,.43,d+.1);
  }
  box(r,color,0,h+.19,0,w+.26,.20,d+.29);
  box(r,'#4b526d',w*.12,h+.69,-d*.14,w*.51,.84,d*.47);
  box(r,'#62728a',w*.12,h+1.13,-d*.14,w*.58,.095,d*.53);
  box(r,'#72839a',-w*.29,h+.71,.29,.065,1.215,.068);
  neon(r,-w*.29,h+1.36,.29,.14,.11,'#ef697e',.15);
}
tower(-14.6,-13.2,5.15,4.9,14,'#566985');
tower(-9.35,-14.8,4.8,4.35,19,'#515b77');
tower(-3.95,-14.7,5.1,4.59,15,'#586881');
tower(1.47,-15.05,4.7,3.7,17,'#544e6b');
tower(7.34,-14.77,4.9,4.16,12,'#565e77');
tower(13.45,-12.93,5.3,5.2,15,'#535c79');

const signs=[];
signs.push(sign(city,'夜市',0,5.43,13.7,gold,.154));
for(const s of [-1,1]){
  box(city,'#606578',s*3.34,2.59,13.7,.21,5.15,.21);
  box(city,'#344052',s*3.34,.36,13.7,.44,.69,.45);
  neon(city,s*3.34,4.67,13.7,.34,.103,mint,.34);
}
box(city,'#4d4a69',0,4.95,13.7,6.7,.185,.18);
signs.push(sign(city,'深圳',-10.45,5.0,-2.19,pink,.15,0));
signs.push(sign(city,'糖水',5.37,5.51,-4.02,mint,.098,-Math.PI/2,true));
signs.push(sign(city,'烧烤',-5.1,4.55,-5.02,gold,.097,Math.PI/2,true));
signs.push(sign(city,'鱼丸',9.6,3.65,-2.08,'#ffa18c',.079));
signs.push(sign(city,'24H',14.4,4.31,-1.99,mint,.095));
signs.push(sign(city,'茶',-10.7,2.57,12.64,mint,.09));
signs.push(sign(city,'海味',-14.13,3.30,-2.19,'#84deff',.082));
signs.push(sign(city,'小炒',11.05,2.13,12.72,pink,.085));
signs.push(sign(city,'粥粉面',-.35,3.37,-12.04,'#99c1fc',.076));
for(const s of [-1,1]){
  for(const z of [-10.9,-6.6,-2.45,3.25,7.25,11.41]){
    const x=s*(3.85+rand()*.9), kind=Math.floor(rand()*4);
    const r=group(city,x,.104,z);r.rotation.y=s>0?-Math.PI/2:Math.PI/2;
    const hue=['#a84661','#354e60','#a35c46','#4d7772'][kind];
    box(r,'#312743',0,.40,0,2.27,.78,1.52);
    box(r,hue,0,.64,.06,2.16,.47,1.49);
    box(r,'#93695d',0,.90,0,2.38,.14,1.65);
    for(const u of [-1,1]){
      box(r,'#584f62',u*1.03,1.81,-.62,.073,2.02,.071);
      box(r,'#756276',u*1.03,1.84,.67,.069,1.92,.073);
      box(r,'#333142',u*.71,.23,.76,.34,.36,.16);
      box(r,'#7f737e',u*.71,.23,.86,.14,.14,.07);
    }
    for(let n=0;n<9;n++){
      const u=-1.19+n*.297;
      box(r,n%2?hue:'#d6aa91',u,2.75,.05,.293,.115,1.66);
      box(r,n%2?hue:'#b08a85',u,2.59,.88,.293,.21,.075);
    }
    neon(r,0,2.19,.69,1.78,.071,kind===1?mint:gold);
    const canopyGlow=glow(emitters,x-s*.53,2.31,z,kind===1?'#64e6db':'#ff9b74',2.69,.57);
    lamps.push(canopyGlow);spill.push(pool(roadFx,x-s*.82,z,4.08,3.5,kind===1?mint:'#ff9258',.36,.066));
    for(let n=0;n<4;n++){
      box(r,'#8f8c8e',n*.42-.45,1.00,-.09,.35,.13,.51);
      for(let j=0;j<4;j++)box(r,['#a95647','#d68366','#dd9a59','#679177'][j],n*.42-.56+(j%2)*.13,1.095+(j%3)*.017,-.28+j*.095,.113,.08,.17);
    }
    box(r,'#363446',-.66,1.02,.37,.61,.16,.53);
    box(r,'#8f7c7c',-.66,1.12,.37,.44,.103,.39);
    const p=r.localToWorld(new T.Vector3(-.67,1.19,.37));
    steamPoints.push([p.x,p.y,p.z]);
    voxelPerson(r,.33,1.4,-1.2,0,kind,{worker:true});
    for(let j=0;j<2;j++){
      box(r,'#576c6c',1.14+j*.14,.32,-.39,.33,.54,.40);
      box(r,'#7e8c84',1.14+j*.14,.594,-.39,.35,.076,.41);
    }
  }
}
function cable(points,color){
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i], dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2];
    const m=box(city,color,(a[0]+b[0])*.5,(a[1]+b[1])*.5,(a[2]+b[2])*.5,Math.hypot(dx,dy,dz)*1.03,.039,.039);
    m.quaternion.setFromUnitVectors(new T.Vector3(1,0,0),new T.Vector3(dx,dy,dz).normalize());
  }
}
for(const z of [-11.24,-6.8,-1.93,4.9,9.1,13.3]){
  for(const x of [-5.34,5.39]){
    box(city,'#42455b',x,2.53,z,.135,5.13,.14);
    box(city,'#605b72',x,4.86,z,.71,.076,.083);
  }
  for(let j=0;j<3;j++){
    const points=[];
    for(let n=0;n<=24;n++){
      const x=-5.43+n*.4525,y=5.27-.62*(1-(x/5.43)**2)+j*.19;
      points.push([x,y,z+j*.21]);
      if(j===0&&n%5===2){
        box(city,'#74526c',x,y-.35,z,.039,.71,.038);
        box(city,'#e66556',x,y-.54,z,.59,.18,.48);
        box(city,'!#ffb16e',x,y-.72,z,.65,.28,.52);
        box(city,'#b94d51',x,y-.916,z,.45,.12,.39);
        const g=glow(emitters,x,y-.67,z,'#ff875b',2.26,.55);lamps.push(g);
      }
    }
    cable(points,'#29273c');
  }
}
cable([[-5.2,5.44,14],[-5.4,4.9,7],[-5.53,5.4,1],[-5.56,4.73,-4],[-5.65,5.3,-12]],'#29273c');
cable([[5.45,5.44,14],[5.4,4.8,7],[5.29,5.57,1],[5.12,4.72,-4],[5.18,5.3,-12]],'#25263a');

function voxelPerson(parent,x,scale,z,rotation,index,{worker=false}={}){
  const r=group(parent,x,0,z);r.rotation.y=rotation;r.scale.setScalar(scale*.63);
  const shirt=['#bb686c','#5a8c9a','#dfaa72','#a77aa7','#8ba88b','#607cae'][index%6], skin=['#e7a27f','#b77966','#f0c7a9','#cc9488'][index%4];
  const pants=['#40384a','#34394c','#4d3851'][index%3];
  box(r,shirt,0,.88,0,.38,.45,.31);
  box(r,skin,0,1.238,.026,.31,.29,.29);
  box(r,'#383146',0,1.396,.006,.33,.09,.32);
  box(r,'#3e3449',-.094,1.262,.178,.031,.048,.02);box(r,'#3e3449',.085,1.262,.178,.031,.048,.02);
  if(worker)box(r,'#c9ac97',0,.83,.169,.29,.41,.057);
  else if(index%4===0){box(r,'#685376',0,.87,-.19,.30,.35,.15);box(r,'#a68b99',.10,.82,-.27,.042,.32,.03);}
  const legs=[],arms=[];
  for(const s of [-1,1]){
    const a=group(r,s*.254,1.059,0);
    box(a,shirt,0,-.14,0,.113,.32,.15);box(a,skin,0,-.324,.013,.10,.104,.118);
    arms.push(a);
    const l=group(r,s*.104,.66,0);
    box(l,pants,0,-.22,0,.151,.46,.18);box(l,'#383149',0,-.48,.041,.155,.091,.233);
    legs.push(l);
  }
  return {r,legs,arms};
}
for(const [x,z] of [[-3.50,-7.1],[2.90,-3.25],[-3.16,4.44],[3.07,8.41],[-12.2,13.5],[-7.46,11.5],[11.4,6.54],[12.8,8.68],[7.3,11.8],[-13.7,1.31]]){
  box(city,'#4b3b52',x,.36,z,.88,.62,.74);
  box(city,'#a47770',x,.692,z,1.04,.102,.91);
  for(const s of [-1,1]){
    box(city,'#776284',x+s*.78,.33,z,.37,.49,.36);
    const p=voxelPerson(city,x+s*.75,1.17,z,s*Math.PI*.5,~~(rand()*18));p.r.position.y=.17;
    p.legs.forEach(l=>l.rotation.x=-1.22);
    p.arms.forEach((a,i)=>a.rotation.x=-.68+i*.22);
  }
  box(city,'#d0a5a2',x+.13,.784,z-.21,.19,.07,.17);box(city,'#d89d68',x-.19,.784,z+.13,.23,.073,.20);
}
const puddleMaterial=new T.ShaderMaterial({
  transparent:true,depthWrite:false,side:T.DoubleSide,
  uniforms:{time:{value:0},color:{value:new T.Color(gold)},phase:{value:0}},
  vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec2 v; uniform float time,phase;uniform vec3 color;
    float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    void main(){
      vec2 a=abs(v-.5)*2.;
      float edge=1.-smoothstep(.39,1.,length(vec2(a.x,a.y*.83))+hash(floor(v*vec2(26.,71.)))*.13);
      float ripple=sin((v.y*74.+v.x*2.)+time*4.+phase)*.5+.5;
      float stripe=smoothstep(.22,.79,hash(vec2(floor(v.y*118.),floor(v.x*15.))))*.56 + ripple*.44;
      gl_FragColor=vec4(pow(color,vec3(.52))*(.69+ripple*.27),edge*(stripe*.86+.08));
    }`
});
const puddles=[];
for(const {p,color,angle} of signs){
  for(let j=0;j<3;j++){
    const material=puddleMaterial.clone();material.uniforms.color.value.set(color);material.uniforms.phase.value=rand()*TAU;
    const m=new T.Mesh(plane,material);m.rotation.set(-Math.PI/2,0,-angle+(rand()-.5)*.37);
    m.position.set(p.x+(rand()-.5)*1.7,.076+j*.001,p.z+1.2+j*.56);
    m.scale.set(.67+rand()*.7,1.46+rand()*1.7,1);roadFx.add(m);puddles.push(material);
  }
}
for(let i=0;i<22;i++){
  const x=(rand()-.5)*7.2,z=(rand()-.5)*29.3;
  const material=puddleMaterial.clone();material.uniforms.color.value.set(i%3===0?'#647baf':i%3===1?'#a46b9d':'#ba886c');
  material.uniforms.phase.value=i;const m=new T.Mesh(plane,material);
  m.rotation.x=-Math.PI/2;m.position.set(x,.061+i*.000053,z);m.scale.set(.5+rand()*.9,.71+rand()*1.7,1);
  roadFx.add(m);puddles.push(material);
}
for(const [x,z] of [[-2.9,13.4],[3.0,13.8],[-3.4,-1.65],[4.66,2.6],[-5.1,2.8],[7,1],[-6,12.7],[-7.25,5.4],[9.4,4.67]]){
  for(let j=0;j<3;j++){
    box(city,['#875b60','#90715e','#775264'][j],x+j*.46,.23,z+.12*(j%2),.38,.39,.5);
    box(city,'#a68377',x+j*.46,.435,z+.12*(j%2),.42,.064,.51);
  }
}
batch(city);

const traffic=group(scene);
const walkPaths=[
 [[-2.61,14.7],[-2.46,7],[-2.32,.7],[-2.51,-8.0],[-1.43,-11.3],[1.31,-10.6],[2.31,-5.2],[2.36,5.2],[2.08,12.6],[.1,14.9]],
 [[-13.5,1.1],[-8.2,1.11],[-4.9,1.15],[.2,1.66],[7.9,1.7],[13.7,1.4],[14.2,2.76],[7.5,2.9],[-1.8,2.82],[-11.7,2.43]],
 [[-6.8,5.1],[-4.2,5.6],[.3,6.2],[4.7,5.46],[9.2,5.18],[9.1,7.2],[4.8,7.3],[0,7.5],[-4.3,7.4],[-6.7,7.1]]
];
const track=points=>new T.CatmullRomCurve3(points.map(([x,z])=>new T.Vector3(x,.04,z)),true,'centripetal');
const walk=walkPaths.map(track);
const pedestrians=Array.from({length:19},(_,i)=>({...voxelPerson(traffic,0,1.08+(i%4)*.09,0,0,i),path:walk[i%3],phase:(i*17%31)/31}));
function scooter(index,color,phase){
  const r=group(traffic), wheel=group(r);
  box(r,color,0,.35,0,.38,.33,1.23);
  box(r,color,0,.53,.39,.43,.49,.24);
  box(r,'#322e46',0,.54,-.29,.40,.105,.59);
  box(r,'#968293',0,.78,.36,.54,.061,.09);
  for(const z of [-.49,.45])box(wheel,'#2b2a3d',0,.20,z,.15,.31,.31);
  box(r,'!#ffd08b',0,.63,.53,.27,.106,.071);box(r,'!#ec5d7a',0,.43,-.67,.28,.086,.061);
  const rider=voxelPerson(r,0,.99,-.18,0,index);rider.r.position.y=.42;
  rider.legs.forEach(l=>l.rotation.x=-.90);rider.arms.forEach(a=>a.rotation.x=-1.05);
  const lamp=pool(traffic,0,0,1.5,2.6,'#ffe3ab',.31,.085);
  return {r,lamp,phase};
}
const scooters=[scooter(4,'#965377',.12),scooter(2,'#507a9e',.56),scooter(6,'#996746',.82)];
const ride=track([[-.89,15],[-.97,8.75],[-.51,3.66],[-.92,-3],[-.94,-9.7],[1.08,-10.0],[1.31,-4.2],[1.07,2.5],[1.4,9.4],[1.31,14.2]]);
const weather=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshBasicMaterial({color:'#c6acbc',opacity:.27,transparent:true,depthWrite:false}),steamPoints.length*10);
weather.frustumCulled=false;scene.add(weather);
const mist=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshBasicMaterial({color:'#9ba9d5',opacity:.14,transparent:true,depthWrite:false}),160);
mist.frustumCulled=false;scene.add(mist);
const rain=Array.from({length:160},()=>[(rand()-.5)*36,(rand()-.5)*32,rand(),rand()]);
const matrixNode=new T.Object3D();

const points=[
  [27,25.3,43],[10,11.0,25],[2.7,3.5,16.8],[.60,2.68,10.5],[-1.62,3.01,4.65],
  [-1.1,3.65,.65],[5.21,5.02,2.13],[13.4,9.5,4.24],[23.3,15.4,10.65],[31.8,25.5,26.8]
];
const targets=[
  [.55,3.05,1.0],[.2,4.05,1.9],[.10,2.27,6.3],[-.83,2.6,-.6],[.97,2.60,-5.3],
  [4.5,2.58,-3.65],[-.82,2.82,-4.11],[.22,3.27,-2.5],[2.12,4.47,-5.5],[.25,3.65,-1.8]
];
const cameraPath=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)),true,'centripetal');
const targetPath=new T.CatmullRomCurve3(targets.map(p=>new T.Vector3(...p)),true,'centripetal');
const controls=new OrbitControls(cam,canvas);controls.enabled=false;controls.enablePan=false;controls.enableDamping=true;controls.minDistance=2.1;controls.maxDistance=120;controls.minPolarAngle=.32;controls.maxPolarAngle=1.61;
let mode='cinematic',time=0,ambient=0,preview=new URLSearchParams(location.search).has('still'),transition=1,offset=new T.Vector3(),offsetTarget=new T.Vector3(),shownTarget=new T.Vector3(0,3.5,0);
const bar=document.querySelector('#orbit-bar');
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
if(reduce)preview=true;
function modeTo(){
  if(mode==='cinematic'){
    mode='orbit';controls.target.copy(shownTarget);controls.enabled=true;
    controls.maxDistance=180;controls.update();
  }else{
    mode='cinematic';controls.enabled=false;transition=0;
    offset.copy(cam.position);offsetTarget.copy(controls.target);
  }
  document.body.dataset.mode=mode;bar.hidden=mode==='cinematic';
}
addEventListener('keydown',e=>{if(e.key.toLowerCase()==='c'){e.preventDefault();modeTo();}});
document.querySelector('#resume').onclick=modeTo;
canvas.tabIndex=0;canvas.setAttribute('aria-label','电影巡航。按 C 或在触屏轻点两次，切换自由环绕。');
let tapTime=0,tapPoint=null;
canvas.addEventListener('pointerdown',e=>{if(e.pointerType==='touch')tapPoint=[e.clientX,e.clientY];});
canvas.addEventListener('pointerup',e=>{
  if(e.pointerType!=='touch'||!tapPoint||Math.hypot(e.clientX-tapPoint[0],e.clientY-tapPoint[1])>15){tapTime=0;return;}
  const now=performance.now();if(now-tapTime<350&&tapTime>0){modeTo();tapTime=0;}else tapTime=now;
});
canvas.addEventListener('pointercancel',()=>{tapTime=0;tapPoint=null;});
canvas.addEventListener('dblclick',e=>{if(e.sourceCapabilities?.firesTouchEvents)return;modeTo();});
const currentPosition=new T.Vector3(), currentDirection=new T.Vector3(), look=new T.Vector3(), ideal=new T.Vector3();
window.solSeek=t=>{ambient=time=((t%30)+30)%30;preview=true;};
function sample(path,u,moving){
  path.getPointAt((u+1)%1,currentPosition);
  path.getTangentAt((u+1)%1,currentDirection);
  moving.position.copy(currentPosition);moving.rotation.y=Math.atan2(currentDirection.x,currentDirection.z);
}
let previous=0;
function draw(now){
  const dt=previous?Math.min(.1,(now-previous)/1000):0;previous=now;
  if(!preview){ambient=(ambient+dt)%30;if(mode==='cinematic')time=(time+dt)%30;}
  const progress=time/30;
  if(mode==='cinematic'){
    cameraPath.getPoint(progress,ideal);targetPath.getPoint(progress,look);
    const mobile=cam.aspect<.94;
    if(mobile){
      const wide=(Math.cos(TAU*progress)*.5+.5)**5;
      ideal.sub(look).multiplyScalar(1+wide*(.93/cam.aspect-.56)).add(look);
    }
    transition=clamp(transition+dt*.76);
    const f=transition*transition*(3-2*transition);
    cam.position.copy(offset).lerp(ideal,f);
    shownTarget.copy(offsetTarget).lerp(look,f);
    cam.lookAt(shownTarget);
  }else controls.update();
  const t=ambient/30;
  pedestrians.forEach(({r,path,phase,legs,arms},i)=>{
    sample(path,t+phase,r);
    r.position.y=.055+Math.abs(Math.sin(t*32*TAU+i))*.028;
    legs.forEach((l,n)=>l.rotation.x=Math.sin(t*32*TAU+n*Math.PI+i)*.42);
    arms.forEach((l,n)=>l.rotation.x=-Math.sin(t*32*TAU+n*Math.PI+i)*.31);
  });
  scooters.forEach(({r,lamp,phase})=>{
    sample(ride,t*2+phase,r);
    lamp.position.set(r.position.x+currentDirection.x*.83,.084,r.position.z+currentDirection.z*.83);
    lamp.rotation.z=-r.rotation.y;
  });
  lamps.forEach((s,i)=>s.material.opacity=.37+.10*Math.sin(t*13*TAU+i*1.36)+.06*Math.sin(t*4*TAU+i));
  spill.forEach((s,i)=>s.material.opacity=.26+.065*Math.sin(t*8*TAU+i));
  puddles.forEach(m=>m.uniforms.time.value=t*TAU);
  steamPoints.forEach(([x,y,z],i)=>{
    for(let j=0;j<10;j++){
      const n=(t*9+j*.1+i*.115)%1,q=(.25+.23*n)*Math.sin(Math.PI*n);
      matrixNode.position.set(x+n*.50+Math.sin(n*6+j)*.17,y+n*1.91,z+Math.cos(n*5+j)*n*.49);
      matrixNode.scale.set(q,q*.76,q*.88);matrixNode.rotation.y=(j%3)*.18;
      matrixNode.updateMatrix();weather.setMatrixAt(i*10+j,matrixNode.matrix);
    }
  });
  rain.forEach(([x,z,p,q],i)=>{
    matrixNode.position.set(x,.28+((1-(t*21+p)%1)*13),z);
    matrixNode.scale.set(.017,.18+q*.36,.026);matrixNode.rotation.set(0,0,-.19);matrixNode.updateMatrix();mist.setMatrixAt(i,matrixNode.matrix);
  });
  weather.instanceMatrix.needsUpdate=true;mist.instanceMatrix.needsUpdate=true;
  renderer.render(scene,cam);
  window.__sol={ready:true,mode,time,transition,camera:cam.position.toArray(),drawCalls:renderer.info.render.calls};
  requestAnimationFrame(draw);
}
requestAnimationFrame(draw);
