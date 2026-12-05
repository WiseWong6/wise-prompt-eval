import {T,glow,pool,rng,clamp,TAU,mix} from './kit.js';
import {box,rock,ball,cyl,mesh,group,beam,shape,line,bareTree,jackLantern} from './carriage-assets.js';

const random=rng(208109);
const rocks=['#6d5c6b','#82717b','#88707a','#746775','#766375','#9a7d80','#7b6c78'];
function tunnelArch(parent,inward){
  const archZ=-.027;
  const masonry=shape([[-2.43,0],[-1.24,0],[-1.24,1.55],[-1.15,1.99],[-.88,2.32],[-.49,2.59],[0,2.68],[.49,2.59],[.88,2.32],[1.15,1.99],[1.24,1.55],[1.24,0],[2.43,0],[2.35,2.36],[1.99,3.10],[1.31,3.49],[.30,3.65],[-.77,3.58],[-1.92,3.11],[-2.38,2.37]]);
  const g=new T.ExtrudeGeometry(masonry,{depth:.45,bevelEnabled:false});g.translate(0,0,-.45);
  mesh(g,'#645565',0,0,archZ,1,1,1,parent).castShadow=true;
  const hole=shape([[-1.22,0],[1.22,0],[1.22,1.55],[1.11,2.01],[.85,2.33],[.48,2.53],[0,2.63],[-.48,2.53],[-.85,2.33],[-1.11,2.01],[-1.22,1.55]]);
  const soot=new T.MeshBasicMaterial({color:'#262133',side:T.DoubleSide});
  mesh(new T.ShapeGeometry(hole),soot,0,.004,-1.91,1,1,1,parent);
  for(let idx=0;idx<13;idx++){
    const step=Math.PI/13,a=idx*step+.013,b=(idx+1)*step-.013,inner=1.254,outer=1.62+random()*.055;
    const p=[[inner*Math.cos(a),1.56+inner*.895*Math.sin(a)],[outer*Math.cos(a),1.56+outer*.895*Math.sin(a)],[outer*Math.cos(b),1.56+outer*.895*Math.sin(b)],[inner*Math.cos(b),1.56+inner*.895*Math.sin(b)]];
    const geo=new T.ExtrudeGeometry(shape(p),{depth:.15,bevelEnabled:false});
    mesh(geo,rocks[idx%rocks.length],0,0,-.118,1,1,1,parent);
  }
  for(const side of [-1,1]){
    for(let j=0;j<5;j++){
      const x=side*(1.41+.034*Math.sin(j)), y=.16+.302*j;
      box(parent,rocks[(j+3)%rocks.length],x,y,.048,.400+random()*.10,.279,.18);
      for(let k=0;k<2;k++){
        const o=box(parent,rocks[(j+k+1)%rocks.length],side*(1.75+k*.365),y-.097,.019,.348+random()*.08,.192,.105);o.rotation.z=.055*(random()-.5);
      }
    }
    for(let j=0;j<3;j++){
      const zz=.27+j*.23;
      box(parent,j%2?rocks[2]:rocks[4],side*1.94,.12+(2-j)*.11,zz,.67+random()*.037,.22,.378);
    }
    const n=side*(1.80+random()*.32);
    line(parent,'#634d53',[[n,3.16,.030],[n+side*.17,2.77,.06],[n+side*.06,2.31,.061],[n+side*.33,1.86,.085],[n+side*.13,1.37,.08]],.034);
    for(let j=0;j<27;j++){
      const x=n+(random()-.5)*.68, y=1.64+random()*1.49;
      const c=['#66584e','#776b58','#8a745e','#766453'][j%4];
      const iv=rock(parent,c,x,y,.114+.06*random(),.117,.050+random()*.045,.035);
      iv.rotation.z=random()*TAU;
    }
  }
  box(parent,'#6a555d',0,3.24,.041,.63,.271,.073);
  const emblem=new T.Shape();
  emblem.moveTo(.108,-.087);emblem.bezierCurveTo(-.113,-.134,-.169,.089,.03,.099);emblem.bezierCurveTo(-.037,.039,-.041,-.044,.108,-.087);
  mesh(new T.ShapeGeometry(emblem,9),new T.MeshBasicMaterial({color:'#d2a878'}),0,3.24,.090,1,1,1,parent);
  return parent;
}

export function landscape(fixed,moving,nearFx,{V,angle,length,inDistance,outDistance}){
  const hillPos=[], hillColor=[];
  const rows=56, offsets=[-3.18,-2.69,-2.16,-1.65,-1.27,-.68,0,.63,1.27,1.74,2.23,2.77,3.23];
  const hillHeight=(u,d)=>{
    const x=Math.abs(d);
    const ridge=3.36+.96*Math.sin(u*Math.PI)+.25*Math.sin(u*TAU*2+.9);
    return x<1.49?ridge+.095*Math.cos(d*4+u*8):mix(ridge,.01,Math.pow(clamp((x-1.49)/1.65),.75))+.08*Math.sin(d*9+u*53);
  };
  const hillWidth=(u,off)=>(.82+.17*Math.sin(u*Math.PI)**.75)*off;
  const hillPoint=(u,d)=>{
    const height=hillHeight(u,d)*(u<.036?.987:1);
    return V(mix(inDistance,outDistance,u),hillWidth(u,d),height);
  };
  const hillTones=['#706272','#6e616d','#786979','#695c68','#675964','#725e65'];
  for(let i=0;i<rows;i++)for(let j=0;j<offsets.length-1;j++){
    const a=i/rows,b=(i+1)/rows;
    const p=[hillPoint(a,offsets[j]),hillPoint(a,offsets[j+1]),hillPoint(b,offsets[j+1]),hillPoint(b,offsets[j])];
    const color=new T.Color(hillTones[(i*13+j*11)%hillTones.length]);
    color.multiplyScalar(.90+random()*.18);
    for(const k of [0,1,2,0,2,3]){hillPos.push(...p[k]);hillColor.push(color.r,color.g,color.b);}
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(hillPos,3));
  g.setAttribute('color',new T.Float32BufferAttribute(hillColor,3));g.computeVertexNormals();
  const hill=mesh(g,new T.MeshStandardMaterial({vertexColors:true,roughness:.95,side:T.DoubleSide}),0,0,0,1,1,1,fixed);
  hill.castShadow=true;hill.receiveShadow=true;
  const tunnelPumpkins=[];
  for(const [idx,s] of [inDistance,outDistance].entries()){
    const p=V(s,0,.057);
    const r=group(fixed,...p);r.rotation.y=angle(s)+(idx>0?Math.PI*.5:-Math.PI*.5);
    tunnelArch(r,idx===0);
    r.updateMatrixWorld(true);
    for(const [j,[x,y,z,q]] of (idx===0?[[-1.78,.26,.56,.30],[1.73,.17,.86,.25],[2.22,.06,1.09,.23]]:[[-1.78,.15,.75,.211],[1.69,.12,1.0,.247]]).entries()){
      const loc=r.localToWorld(new T.Vector3(x,y,z));
      tunnelPumpkins.push(jackLantern(fixed,moving,...loc,{size:q,squash:1-.14*(j%2),yaw:r.rotation.y+.27,expr:j%3,phase:2.3+j*2.5}));
      pool(nearFx,loc.x,loc.z,1.36,1.76,'#ec9553',.28,.056);
    }
    const k=r.localToWorld(new T.Vector3(.09,.85,1.07));
    const light=new T.PointLight('#d88c56',idx===0?4.4:2.4,5.9,2);
    light.position.copy(k);moving.add(light);
  }
  for(let i=0;i<218;i++){
    const u=.008+random()*.983, off=(random()<.5?-1:1)*(1.43+random()*1.57), p=hillPoint(u,off);
    const f=.12+random()*.32;
    const o=rock(fixed,rocks[i%rocks.length],p.x,p.y-.01,p.z,f,.095+f*.55,f*.76);
    o.rotation.set(random()*.65,random()*TAU,(random()-.5)*.46);
    if(i%9===0){
      for(let j=0;j<6;j++)rock(fixed,['#8b685d','#916857','#765759'][j%3],p.x+(random()-.5)*.61,p.y+.08+random()*.2,p.z+(random()-.5)*.59,.115,.069,.118);
    }
  }
  for(const [i,[u,offset,q]] of [[.064,1.56,.72],[.143,-1.16,.86],[.232,1.83,.75],[.330,-1.92,.69],[.407,.55,.92],[.493,-1.82,.94],[.609,.06,.92],[.732,1.39,.89],[.852,-1.21,.82],[.935,1.56,.75]].entries()){
    const p=hillPoint(u,offset);bareTree(fixed,p.x,p.y-.04,p.z,q,78102+i*3102,i%3===0);
  }
  const bridgeDistance=.864*length, bridgeP=V(bridgeDistance);
  const bridge=group(fixed,...bridgeP);bridge.rotation.y=angle(bridgeDistance);
  const span=3.42;
  for(const side of [-1,1]){
    const shapeWall=shape([[-span/2,-.53],[-.64,-.53],[-.55,-.26],[-.35,-.12],[0,-.073],[.35,-.12],[.55,-.26],[.64,-.53],[span/2,-.53],[span/2,.162],[-span/2,.162]]);
    const wall=new T.ExtrudeGeometry(shapeWall,{depth:.24,bevelEnabled:false});wall.translate(0,0,-.12);
    mesh(wall,'#716775',0,0,side*.764,1,1,1,bridge);
    const top=box(bridge,'#8c7a83',0,.157,side*.871,span+.10,.104,.179);top.receiveShadow=true;
    for(let i=0;i<12;i++){
      for(let j=0;j<2;j++){
        const x=-span/2+.13+i*.275+j*.035, y=-.05-j*.224;
        if(Math.abs(x)<(j===0?.28:.69))continue;
        box(bridge,rocks[(i+4*j)%rocks.length],x,y,side*.900,.21+random()*.05,.153+random()*.04,.06);
      }
    }
    for(let i=0;i<9;i++){
      const a=Math.PI*i/8;
      const voussoir=box(bridge,rocks[(i+2)%rocks.length],Math.cos(a)*.648,-.514+Math.sin(a)*.478,side*.934,.225,.105,.066);
      voussoir.rotation.z=a+Math.PI/2;
    }
  }
  box(bridge,'#685f70',0,.113,0,span,.082,1.69);
  for(const [x,z] of [[-12.94,8.38],[-11.95,7.02],[-9.0,4.56],[-8.35,3.4],[-6.58,1.45],[-7.83,-.98],[-7.90,1.95],[-14.15,9.41],[-9.71,7.8],[-11.08,8.75]]){
    for(let k=0;k<6;k++){
      const f=.13+random()*.22,a=random()*TAU,gap=.215+random()*.38;
      rock(fixed,rocks[k%rocks.length],x+Math.cos(a)*gap,-.044+random()*.095,z+Math.sin(a)*gap,f,f*.60,f*.82).rotation.y=a;
    }
  }
  const ribbons=[];
  for(let j=0;j<16;j++){
    const s=j/16,a=mix(-13.4,-7.18,s)+Math.sin(s*9)*.2,z=mix(9.25,-.04,s);
    const rip=pool(nearFx,a,z,.63+random()*.99,.11+random()*.12,j%4===0?'#9e7c89':'#6d7baf',.27,-.461);
    rip.rotation.z=1.19+(random()-.5)*.50;ribbons.push(rip);
  }
  const mist=[];
  for(let j=0;j<12;j++){
    const x=-14.5+j*.52,z=10.1-(j*.39);
    mist.push({sprite:glow(nearFx,x,-.30,z,'#b0a1c7',.88,.09,'steam'),x,z,phase:random()*TAU});
  }
  return {tunnelPumpkins,ribbons,mist};
}
