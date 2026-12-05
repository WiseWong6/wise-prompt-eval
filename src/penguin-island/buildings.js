// Architectural study models. Dimensions below are in scene units.
// Each complex owns its materials so its cuts and lighting can be edited independently.
const TAU = Math.PI * 2;
const ground = 2.2;
const mix = (a, b, t) => a + (b - a) * t;
const lerp3 = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
const atHeight = (p, y) => [p[0], y, p[1]];
const rotate = (x, z, a) => [x * Math.cos(a) - z * Math.sin(a), x * Math.sin(a) + z * Math.cos(a)];
const tone = {
  silver: 0xdbe4e3, pearl: 0xf5f1e7, edge: 0xb8c5c7, grille: 0x708a90,
  glass: 0x89aeb8, brightGlass: 0xa7c9cc, shadeGlass: 0x6b8e9a, innerGlass: 0x839ca3,
  terrazzo: 0xd1cdc0, paving: 0xe1ddcf, warm: 0xc4af92, garden: 0x8da678,
  meadow: 0xafbd8d, evergreen: 0x68896b, light: 0xb7cac5,
};
function contains(poly, x, z) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ax, az] = poly[i], [bx, bz] = poly[j];
    if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) inside = !inside;
  }
  return inside;
}
function ellipse(x,z,w,d,rotation=0,n=44) {
  return Array.from({length:n}, (_,i) => {
    const a = TAU * i/n, p = rotate(w/2*Math.cos(a), d/2*Math.sin(a),rotation);
    return [x+p[0],z+p[1]];
  });
}
function rounded(x,z,w,d,r,rotation=0) {
  const loop=[];
  for(let corner=0;corner<4;corner++) {
    const a=corner*Math.PI/2, cx=(corner===0||corner===3?1:-1)*(w/2-r), cz=(corner<2?1:-1)*(d/2-r);
    for(let k=0;k<5;k++){
      const t=a+k*Math.PI/8, p=rotate(cx+r*Math.cos(t),cz+r*Math.sin(t),rotation);
      loop.push([x+p[0],z+p[1]]);
    }
  }
  return loop;
}
function centroid(poly) {
  return poly.reduce((r,p)=>[r[0]+p[0]/poly.length,r[1]+p[1]/poly.length],[0,0]);
}
function dilate(poly, factor, center = centroid(poly)) {
  return poly.map(p=>[mix(center[0],p[0],factor),mix(center[1],p[1],factor)]);
}

function builder(T, key, name, x, z) {
  const group = new T.Group(); group.name=name; group.position.set(x,ground,z);
  const buckets=new Map(), colors=new Map(), solids=[];
  const materialKind = {silver:'metal',pearl:'metal',edge:'metal',grille:'metal',
    glass:'glass',brightGlass:'glass',shadeGlass:'glass',innerGlass:'glass',light:'windows'};
  function face(shade,...points) {
    const kind=materialKind[shade]||'stone';
    let data=buckets.get(kind);
    if(!data){ data={position:[],color:[],index:[]};buckets.set(kind,data); }
    let color=colors.get(shade);
    if (!color) {color=new T.Color(tone[shade]);colors.set(shade,color);}
    const offset=data.position.length/3;
    points.forEach(p=>{data.position.push(...p);data.color.push(color.r,color.g,color.b);});
    data.index.push(offset,offset+1,offset+2);
    if(points.length===4) data.index.push(offset,offset+2,offset+3);
  }
  function wall(loop,upper,lo,hi,shade) {
    for(let i=0;i<loop.length;i++){
      const j=(i+1)%loop.length;
      face(typeof shade==='function'?shade(i):shade,
        atHeight(loop[i],lo),atHeight(upper[i],hi),atHeight(upper[j],hi),atHeight(loop[j],lo));
    }
  }
  function lid(loop,y,shade,center=centroid(loop)){
    loop.forEach((p,i)=>face(shade,atHeight(center,y),atHeight(loop[(i+1)%loop.length],y),atHeight(p,y)));
  }
  function prism(loop,lo,hi,side,roof=side,upper=loop){
    wall(loop,upper,lo,hi,side); lid(upper,hi,roof);
  }
  function block(cx,y,cz,w,h,d,shade,rotation=0){
    const l=[[-w/2,-d/2],[w/2,-d/2],[w/2,d/2],[-w/2,d/2]].map(([px,pz])=>{
      const p=rotate(px,pz,rotation);return [cx+p[0],cz+p[1]];
    });
    prism(l,y,y+h,shade); face(shade,...l.map(p=>atHeight(p,y)));
    return l;
  }
  // Narrow beams use four-sided sections. Round structural cores use independent curved walls.
  function beam(a,b,width,shade,depth=width) {
    const A=new T.Vector3(...a), B=new T.Vector3(...b), axis=B.clone().sub(A).normalize();
    const lateral=new T.Vector3().crossVectors(axis,Math.abs(axis.y)>.96?new T.Vector3(0,0,1):new T.Vector3(0,1,0)).normalize().multiplyScalar(width/2);
    const upright=new T.Vector3().crossVectors(axis,lateral).normalize().multiplyScalar(depth/2);
    const corners=(end)=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>end.clone().addScaledVector(lateral,i).addScaledVector(upright,j).toArray());
    const a0=corners(A),b0=corners(B);
    for(let i=0;i<4;i++){const j=(i+1)%4;face(shade,a0[i],a0[j],b0[j],b0[i]);}
  }
  // Lift shaft, open stair and landing. The same components that support
  // each stack of plans remain visible when the clipping plane passes through.
  function serviceCore(x,z,w,d,lo,hi,rot=0){
    const P=(px,y,pz)=>{const q=rotate(px,pz,rot);return [x+q[0],y,z+q[1]];};
    const wallAt=(px,pz,width,depth,base,h,shade)=>{
      const q=P(px,base,pz);block(q[0],base,q[2],width,h,depth,shade,rot);
    };
    const th=.21;
    wallAt(-w*.5,0,th,d,lo,hi-lo,'terrazzo');
    wallAt(w*.5,0,th,d,lo,hi-lo,'terrazzo');
    wallAt(0,d*.5,w,th,lo,hi-lo,'warm');
    wallAt(w*.24,-d*.08,w*.38,d*.75,lo,hi-lo,'edge');
    for(let i=0;i<8;i++){
      const y=mix(lo+.03,hi-.16,(i+1)/8),z0=mix(-d*.45,d*.32,i/8),z1=mix(-d*.45,d*.32,(i+1)/8);
      const l=-w*.43,r=-w*.005;
      face('warm',P(l,y,z0),P(l,y,z1),P(r,y,z1),P(r,y,z0));
      face('terrazzo',P(l,y,z0),P(r,y,z0),P(r,y-(hi-lo)/8,z0),P(l,y-(hi-lo)/8,z0));
    }
    wallAt(-w*.215,d*.40,w*.44,d*.15,hi-.17,.15,'paving');
  }
  function finish(scene,height,radius){
    for(const [kind,data] of buckets){
      const geometry=new T.BufferGeometry();
      geometry.setAttribute('position',new T.Float32BufferAttribute(data.position,3));
      geometry.setAttribute('color',new T.Float32BufferAttribute(data.color,3));
      geometry.setIndex(data.index);geometry.computeVertexNormals();geometry.computeBoundingSphere();
      const mat=new T.MeshStandardMaterial({
        vertexColors:true,side:T.DoubleSide,roughness:kind==='stone'?.87:kind==='glass'?.27:.51,
        metalness:kind==='stone'?.02:kind==='glass'?.22:.27
      });
      if(kind==='windows'){mat.emissive.setHex(0xffc983);mat.emissiveIntensity=0;mat.userData.nightGlow=.85;}
      const mesh=new T.Mesh(geometry,mat);mesh.name=name+' / '+kind;
      mesh.castShadow=kind!=='windows';mesh.receiveShadow=true;mesh.userData.landmark=key;group.add(mesh);
    }
    group.userData.landmark=key;scene.add(group);
    return {group,center:new T.Vector3(x,ground+height*.42,z),height,radius,isSolid:(wx,wz)=>solids.some(p=>contains(p,wx-x,wz-z))};
  }
  return {face,wall,lid,prism,block,beam,serviceCore,solids,finish};
}

function facadeShade(i,floor,phase) {
  const v=(i*29+floor*13+phase*19)%61;
  if(v>53) return 'light';
  if(v<12) return 'brightGlass';
  return v>45?'shadeGlass':'glass';
}

// Four thick occupied ribbons curve around an open garden. Their J-shaped
// rising edges are boundaries of each floor plate, including the top/soffit.
function helix(g) {
  const heights=[48,61,70,55], angleOffset=.27;
  for(let wing=0;wing<4;wing++){
    const H=heights[wing], floors=Math.round(H/2.1), segments=23, rotation=angleOffset+wing*Math.PI/2;
    function profile(level,u,w){
      const y=level*H;
      // An exponential retreat at the low end draws the kick of the J.
      // Floors above the kick keep a broad, mostly upright crown.
      const start=.553*(1-Math.exp(-Math.max(0,level-.037)*8));
      const end=.998-.115*level+.017*Math.sin(level*Math.PI);
      let s=mix(start,end,u);
      const halfWidth=3.25+2.05*Math.sin(Math.min(1,s/.76)*Math.PI/2)+.58*level;
      const chamfer=(1-Math.min(1,u/.16,(1-u)/.16))*.011*Math.pow(Math.abs(w),3)*(u<.5?1:-1);
      const angle=rotation-1.18+(s+chamfer)*2.14 + .115*level-.028*Math.sin(level*Math.PI);
      const rad=26.8-8.3*s+1.15*Math.sin(s*Math.PI*1.3)+w*halfWidth+1.05*level-1.15*Math.sin(Math.PI*level);
      return [Math.cos(angle)*rad,y,Math.sin(angle)*rad];
    }
    const slice=(level,coordinates,shade)=>{
      for(let j=0;j<segments;j++){
        const a=mix(coordinates[0],coordinates[1],j/segments),b=mix(coordinates[0],coordinates[1],(j+1)/segments);
        g.face(shade,profile(level,a,-1),profile(level,b,-1),profile(level,b,1),profile(level,a,1));
      }
    };
    const gateLo=9/segments,gateHi=12/segments;
    for(let floor=0;floor<floors;floor++){
      const lo=floor/floors,hi=(floor+1)/floors,lip=lo+(hi-lo)*.155;
      if(floor===1){
        slice(lo,[0,gateLo],'paving');slice(lo,[gateHi,1],'paving');
      }else slice(lo,[0,1],'paving');
      // Vertical circulation and column lines occupy the broader tower
      // portion. At ground level the radial public passage stays clear.
      const start=.553*(1-Math.exp(-Math.max(0,lo-.037)*8));
      const end=.998-.115*lo+.017*Math.sin(lo*Math.PI);
      const coreU=(.738-start)/(end-start),core=profile(lo,coreU,.04),next=profile(lo,coreU+.001,.04);
      const axis=Math.atan2(next[2]-core[2],next[0]-core[0]);
      g.serviceCore(core[0],core[2],4.3,2.7,lo*H+.04,hi*H-.02,axis);
      for(const s of [.635,.83]){
        const u=(s-start)/(end-start);
        for(const w of [-.61,.59]){
          const p=profile(lo,u,w);g.block(p[0],lo*H+.03,p[2],.38,(hi-lo)*H-.04,.4,'pearl',axis);
        }
      }
      if(floor<2){
        for(const u of [gateLo,gateHi]){
          g.face('warm',profile(lo,u,-1),profile(lo,u,1),profile(hi,u,1),profile(hi,u,-1));
        }
      }
      for(let e=0;e<2;e++){
        const w=e?1:-1;
        for(let j=0;j<segments;j++){
          const u=j/segments,v=(j+1)/segments;
          if(floor<2 && j>=9 && j<12)continue;
          g.face('silver',profile(lo,u,w),profile(lip,u,w),profile(lip,v,w),profile(lo,v,w));
          g.face(facadeShade(j,floor,wing),profile(lip,u,w),profile(hi,u,w),profile(hi,v,w),profile(lip,v,w));
          // Facade mullions share the same parametric coordinates as the glazing.
          const c=(j+.115)/segments;
          g.face(j%4===0?'pearl':'edge',profile(lip,u,w*1.006),profile(hi,u,w*1.006),profile(hi,c,w*1.006),profile(lip,c,w*1.006));
        }
      }
      for(const u of [0,1]){
        for(let p=0;p<9;p++){
          const a=-1+p*2/9,b=a+2/9;
          g.face('silver',profile(lo,u,a),profile(lip,u,a),profile(lip,u,b),profile(lo,u,b));
          g.face(u===0&&lo<.28?'pearl':facadeShade(p,floor,wing+1),profile(lip,u,a),profile(hi,u,a),profile(hi,u,b),profile(lip,u,b));
          if(p%2===0)g.beam(profile(lip,u,a),profile(hi,u,a),.11,'silver');
        }
      }
    }
    // Narrow fascias follow the curved roof edge all the way to the toe.
    for(const w of [-1,1]){
      for(let f=0;f<floors;f++){
        g.beam(profile(f/floors,0,w),profile((f+1)/floors,0,w),.32,'pearl');
      }
    }
    slice(1,[0,1],'pearl');
    for(let j=0;j<segments;j++){
      const u=j/segments,v=(j+1)/segments;
      const roof=(s,w)=>{const p=profile(1,s,w);p[1]+=.18;return p;};
      if(u>.08&&v<.94)g.face('meadow',roof(u,-.82),roof(v,-.82),roof(v,.81),roof(u,.81));
      if(u>.23&&v<.76){
        const raised=(s,w)=>{const p=roof(s,w);p[1]+=.38;return p;};
        g.face('silver',raised(u,-.52),raised(v,-.52),raised(v,.41),raised(u,.41));
        for(const w of [-.52,.41])g.face('grille',roof(u,w),raised(u,w),raised(v,w),roof(v,w));
      }
      // Uneven roof crowns lift at the tips and fold into the rising facade.
      for(const w of [-1,1]){
        const crown=(s)=>{const p=roof(s,w);p[1]+=.21+1.18*s+.42*Math.max(0,-w);return p;};
        g.face('edge',roof(u,w),crown(u),crown(v),roof(v,w));
        g.beam(crown(u),crown(v),.21,'pearl');
      }
    }
    for(const [min,max] of [[0,9],[12,segments]]){
      const ring=[];
      for(let j=min;j<=max;j++){const p=profile(0,j/segments,1);ring.push([p[0],p[2]]);}
      for(let j=max;j>=min;j--){const p=profile(0,j/segments,-1);ring.push([p[0],p[2]]);}
      g.solids.push(ring);
    }
    // Terraced paths spiral within the courtyard, ending in a planted overlook.
    for(let j=0;j<19;j++){
      const a=rotation-.75+j*.069,b=a+.069, h=.82+j*.09;
      const p=(t,r,y)=>[Math.cos(t)*r,y,Math.sin(t)*r];
      g.face('meadow',p(a,10.7,h),p(b,10.7,h),p(b,13.2,h),p(a,13.2,h));
      g.face('pearl',p(a,10.7,.13),p(b,10.7,.13),p(b,10.7,h),p(a,10.7,h));
    }
  }
  const forum=ellipse(0,0,19.5,19.5);
  g.prism(forum,.03,.13,'pearl','paving');
  g.prism(ellipse(0,0,10,10),.13,.48,'warm','meadow');
}

function cloudrise(g) {
  const pods=[[-9,-19,30,23,-.22,12.3],[11,0,27,24,.35,14.4],[-9,18.5,30,23,.18,11.6]];
  pods.forEach(([x,z,w,d,rot,H],id)=>{
    const outline=ellipse(x,z,w,d,rot,56), base=4.65;
    const coreOffsets=id===1?[[-4,-3],[3,-3],[-3,3],[3,3]]:[[-4,-2.2],[3.3,-2],[.4,3.3]];
    for(const [a,b] of coreOffsets){
      const p=rotate(a,b,rot), loop=ellipse(x+p[0],z+p[1],3.3,3,rot,22);
      g.prism(loop,.03,base+2,'pearl'); g.solids.push(loop);
    }
    const rings=[
      [base,.67,'terrazzo'],[base+.42,.8,'terrazzo'],[base+1.04,.92,'pearl'],[base+1.55,.987,'silver'],
      [H-1.8,1,'glass'],[H-1.46,1.018,'pearl'],[H-.87,.96,'silver'],[H-.32,.86,'pearl'],
      [H,.73,'paving'],[H+.2,.57,'pearl']
    ];
    for(let i=1;i<rings.length;i++){
      const [low,s0]=rings[i-1], [high,s1,mat]=rings[i];
      g.wall(dilate(outline,s0,[x,z]),dilate(outline,s1,[x,z]),low,high,mat==='glass'?j=>facadeShade(j,id,id):mat);
    }
    const soffit=dilate(outline,.67,[x,z]);g.lid(soffit,base,'terrazzo',[x,z]);
    g.lid(dilate(outline,.57,[x,z]),H+.2,'paving',[x,z]);
    for(let k=0;k<56;k++){
      const q=outline[k],a=[mix(x,q[0],.987),base+1.55,mix(z,q[1],.987)],b=[q[0],H-1.8,q[1]];
      g.beam(a,b,k%4===0?.19:.105,'pearl');
    }
    const trim=dilate(outline,.995,[x,z]);const mid=(base+1.55+H-1.8)/2;
    g.wall(trim,trim,mid,mid+.14,'edge');
    g.lid(dilate(outline,.993,[x,z]),mid,'paving',[x,z]);
    g.lid(dilate(outline,.92,[x,z]),base+1.08,'paving',[x,z]);
    for(const [y0,y1] of [[base+1.09,mid],[mid+.02,H-1.12]]){
      g.serviceCore(x-1.65,z+1.6,4.4,3.1,y0,y1,rot);
      const q=rotate(3.4,0,rot);
      g.block(x+q[0],y0,z+q[1],.25,y1-y0,d*.43,'terrazzo',rot);
      for(const s of [-1,1]){const a=rotate(s*w*.29,0,rot);g.block(x+a[0],y0,z+a[1],.53,y1-y0,.53,'pearl',rot);}
    }
    // Radial skylight, with separate glazing and a structure on top.
    const sky=ellipse(x-w*.035,z,w*.53,d*.5,rot,40),c=[x-w*.035,z];
    g.wall(sky,sky,H+.19,H+.44,'edge');
    const top=sky.map(q=>[mix(c[0],q[0],.8),mix(c[1],q[1],.8)]);
    g.wall(sky,top,H+.44,H+.82,'brightGlass');g.lid(top,H+.82,'brightGlass',c);
    sky.forEach((p,k)=>{if(k%3===0)g.beam(atHeight(p,H+.46),[c[0],H+.91,c[1]],.085,'silver');});
  });
  function bridge(ax,az,bx,bz,y,w){
    const dx=bx-ax,dz=bz-az,L=Math.hypot(dx,dz),nx=-dz/L,nz=dx/L;
    const at=(t,side,h)=>[mix(ax,bx,t)+nx*side*w/2,h,mix(az,bz,t)+nz*side*w/2];
    g.face('warm',at(0,-1,y),at(0,1,y),at(1,1,y),at(1,-1,y));
    g.face('pearl',at(0,-1,y+2.1),at(0,1,y+2.1),at(1,1,y+2.1),at(1,-1,y+2.1));
    const bays=Math.ceil(L/2.7);
    for(const side of [-1,1]){
      g.beam(at(0,side,y),at(1,side,y),.28,'silver');
      g.beam(at(0,side,y+2.1),at(1,side,y+2.1),.23,'silver');
      for(let i=0;i<bays;i++){
        const a=i/bays,b=(i+1)/bays;
        g.beam(at(a,side,y+(i%2)*2.1),at(b,side,y+(1-i%2)*2.1),.19,'pearl');
      }
    }
  }
  bridge(-9,-13,-9,12,8.1,3.2);
  bridge(-2,-14,7,-6,8.25,3.1);
  bridge(7,6,-3,14,8.25,3.1);
}

function skyTowers(g) {
  const specs=[[-13,-24,19,19,53,-.10],[13,-25,16,18,39,.16],[-15,0,17,18,48,.13],[13,-1,20,17,34,-.13],[-14,23,19,17,40,-.08],[12,24,16,17,29,.19]];
  specs.forEach(([x,z,w,d,H,rot],id)=>{
    const shape=rounded(x,z,w,d,Math.min(w,d)*.25,rot), floors=Math.round(H/2);
    function outline(t){
      const scale=1.003-.074*t-.092*Math.max(0,t-.78)/.22;
      return dilate(shape,scale,[x,z]).map(([px,pz])=>[px+.95*t,pz+.57*Math.sin(t*Math.PI)]);
    }
    const site=outline(0);
    g.prism(dilate(site,1.11),.04,.47,'terrazzo','paving');
    g.solids.push(site);
    for(let f=0;f<floors;f++){
      const t=f/floors,u=(f+1)/floors,lo=.48+t*H,hi=.48+u*H;
      const a=outline(t),b=outline(u);
      g.wall(a,b,lo,hi,j=>facadeShade(j+Math.floor(f/3),f,id));
      const edge=dilate(a,1.006);
      g.wall(edge,edge,lo,lo+.22,'edge');g.lid(a,lo+.08,'paving');
      g.serviceCore(x+.22,z,w*.28,d*.30,lo+.09,hi-.025,rot);
      for(const side of [-1,1]){
        const [dx,dz]=rotate(side*w*.28,d*.18,rot);
        g.block(x+dx,lo+.09,z+dz,.3,hi-lo-.1,.3,'pearl',rot);
        const [mx,mz]=rotate(side*w*.26,-d*.19,rot);
        g.block(x+mx,lo+.09,z+mz,w*.21,hi-lo-.16,.18,'terrazzo',rot);
      }
    }
    // Metal sunshades project and change orientation over the full tower height.
    // Sample at regular distances on the outline, independent of corner tessellation.
    const lengths=shape.map((p,i)=>{const q=shape[(i+1)%shape.length];return Math.hypot(q[0]-p[0],q[1]-p[1]);});
    const length=lengths.reduce((s,v)=>s+v,0), fins=Math.ceil(length/1.15);
    for(let j=0;j<fins;j++){
      let s=j*length/fins,i=0;
      while(i<lengths.length-1 && s>lengths[i])s-=lengths[i++];
      const k=(i+1)%shape.length,r=s/lengths[i],tx=(shape[k][0]-shape[i][0])/lengths[i],tz=(shape[k][1]-shape[i][1])/lengths[i];
      function fin(t){
        const poly=outline(t),xx=mix(poly[i][0],poly[k][0],r),zz=mix(poly[i][1],poly[k][1],r),yy=.48+t*H;
        const wave=Math.sin(t*4.7+j/fins*TAU+id*.5),a=.53+.32*wave,slant=.45*Math.cos(t*3.8+j/fins*TAU);
        return [[xx+tz*.05,yy,zz-tx*.05],[xx+tz*a+tx*slant,yy,zz-tx*a+tz*slant]];
      }
      for(let h=0;h<7;h++){
        const a=fin(h/7),b=fin((h+1)/7);g.face(j%4===0?'pearl':'silver',a[0],b[0],b[1],a[1]);
      }
    }
    const roof=outline(1);
    g.prism(roof,H+.48,H+.85,'pearl','paving');
    const cap=rounded(x+.9,z,w*.64,d*.57,1.9,rot);
    g.prism(cap,H+.86,H+1.6,'grille','edge');
    for(let i=-2;i<=2;i++){
      const [ox,oz]=rotate(0,i*1.07,rot);g.block(x+.9+ox,H+1.62,z+oz,w*.4,.13,.32,'silver',rot);
    }
  });
}

function residences(g) {
  const clusters=[
    {p:[-11,-23],t:[[-19,-28,26],[-7.8,-30,30],[-13,-13.3,20]]},
    {p:[11,-13],t:[[4.8,-16.9,24],[17.7,-18.9,31],[13.8,-3.8,19]]},
    {p:[-12,17],t:[[-19,7,24],[-6.7,12.1,30],[-15.3,28.4,18]]},
    {p:[11.2,24],t:[[4.7,26.8,25],[17.4,23.7,32]]}
  ];
  let serial=0;
  clusters.forEach(({p,t},cluster)=>{
    const terrace=rounded(...p,25.1,23,4,cluster%2?.09:-.13);
    g.prism(terrace,.04,.39,'pearl','paving');
    g.prism(ellipse(p[0],p[1],5.5,4.5),.39,.61,'warm','meadow');
    for(const [x,z,H] of t){
      const n=serial++,rot=(n%2===0?.15:-.13)+(cluster>=2?.04:-.04),floors=Math.round(H/1.7);
      const W=7.65+(n%3)*.6,D=10.5+(n%2)*1.2;
      const floorPlan=(f)=>{
        const tier=Math.min(2,Math.floor(3*f/floors)),dw=tier*1.23,dd=tier*.75;
        const p=rotate((n%2===0?1:-1)*dw*.46,-dd*.43,rot);
        return rounded(x+p[0],z+p[1],W-dw,D-dd,.39,rot);
      };
      const base=floorPlan(0);g.solids.push(base);g.prism(dilate(base,1.065),.41,.96,'terrazzo','paving');
      for(let f=0;f<floors;f++){
        const lo=.97+f*H/floors,hi=.97+(f+1)*H/floors;
        const plate=floorPlan(f),terrace=dilate(plate,1.075);
        g.prism(terrace,lo,lo+.29,'pearl','pearl');
        g.wall(plate,plate,lo+.29,hi,j=>j%5===4?'glass':'pearl');
        const c=centroid(plate),depth=10.5+(n%2)*1.2-Math.min(2,Math.floor(3*f/floors))*.75;
        g.serviceCore(c[0],c[1],2.45,2.7,lo+.31,hi-.02,rot);
        for(const sign of [-1,1]){
          const q=rotate(0,sign*depth*.29,rot);
          g.block(c[0]+q[0],lo+.31,c[1]+q[1],.17,hi-lo-.34,depth*.31,'terrazzo',rot);
        }
        for(const side of [-1,1]){
          const sign=n%2?-1:1,dx=(f%3-1)*.45*sign;
          const balcony=(px,pz,y)=>{const a=rotate(px,pz,rot);return [c[0]+a[0],y,c[1]+a[1]];};
          const width=(W-Math.min(2,Math.floor(3*f/floors))*1.23)*.80;
          const line=[-.5,-.22,.01,.28,.5];
          for(let i=0;i<line.length-1;i++){
            const a=line[i]*width,b=line[i+1]*width,outer=side*(depth/2+.88+(i%2)*.3),inner=side*(depth/2+.03);
            const aa=balcony(a+dx,outer,lo+.67),bb=balcony(b+dx,outer,lo+.67);
            g.face('pearl',balcony(a+dx,inner,lo+.30),balcony(b+dx,inner,lo+.30),balcony(b+dx,outer,lo+.30),balcony(a+dx,outer,lo+.30));
            g.face(i%3===0?'edge':'pearl',balcony(a+dx,outer,lo+.30),balcony(b+dx,outer,lo+.30),bb,aa);
            g.face(facadeShade(i,f,n),balcony(a+.10,inner,lo+.34),balcony(a+.10,inner,hi-.20),balcony(b-.10,inner,hi-.20),balcony(b-.10,inner,lo+.34));
          }
        }
        if(f===Math.ceil(floors/3)-1||f===Math.ceil(floors*2/3)-1){
          g.prism(dilate(terrace,1.11),hi-.23,hi+.015,'pearl','meadow');
        }
      }
      const roof=floorPlan(floors-1),c=centroid(roof);
      g.prism(dilate(roof,1.05),H+.97,H+1.22,'pearl','meadow');
      g.prism(rounded(c[0],c[1],W*.43,D*.43,.4,rot),H+1.22,H+2,'edge','pearl');
    }
  });
}

function scienceMuseum(g) {
  const N=112;
  function vertex(t,v,yOffset=0,groundLevel=false){
    const a=TAU*t,cs=Math.cos(a),sn=Math.sin(a);
    const ox=30.6*cs+1.65*Math.sin(2*a+.4),oz=16.4*sn+.85*Math.cos(2*a-.4);
    const ix=12.4*cs+3.1+.55*Math.sin(2*a),iz=7.1*sn-.65+.6*Math.cos(2*a);
    const crown=6.24+1.8*Math.sin(a-.9)+.91*Math.cos(2*a+.4)-1.28*v+.46*Math.sin(Math.PI*v);
    return [mix(ox,ix,v),groundLevel?yOffset:crown+yOffset,mix(oz,iz,v)];
  }
  for(let i=0;i<N;i++){
    const a=i/N,b=(i+1)/N,portal=Math.abs(Math.cos(TAU*(a+b)/2))<.151;
    for(const [v1,v2,mat] of [[0,.043,'pearl'],[.043,.14,'garden'],[.14,.63,'meadow'],[.63,.679,'paving'],[.679,.945,'garden'],[.945,1,'pearl']]){
      g.face(mat,vertex(a,v1),vertex(b,v1),vertex(b,v2),vertex(a,v2));
    }
    for(const v of [0,1]){
      g.face('pearl',vertex(a,v),vertex(b,v),vertex(b,v,-.43),vertex(a,v,-.43));
    }
    for(const floor of [0,.47]){
      const s=.045,e=.957;
      const ht=(u,v,h)=>{const p=vertex(u,v);p[1]=.45+(p[1]-.95)*h;return p;};
      const lower=portal?Math.max(.6,floor):floor,upper=floor===0?.47:1;
      if(lower>=upper) continue;
      for(const v of [s,e]){
        g.face(facadeShade(i,floor?1:0,1),ht(a,v,lower),ht(a,v,upper),ht(b,v,upper),ht(b,v,lower));
        if(i%2===0)g.beam(ht(a,v,lower),ht(a,v,upper),.13,'silver');
      }
      g.face('paving',ht(a,s,lower),ht(b,s,lower),ht(b,e,lower),ht(a,e,lower));
    }
    if(i%2===0 && !portal) {
      const p=vertex(a,.083,0,true),q=vertex(a,.083,-.68);g.beam(p,q,.24,'pearl');
    }
    if(i%7===0 && !portal){
      const p=vertex(a,.52,0,true),q=vertex(a,.52,-.41);
      g.beam(p,q,.33,'terrazzo');
      if(i%14===0){
        // Radial gallery partitions leave a continuous inner circulation aisle.
        const p1=vertex(a,.195,.38,true),p2=vertex(a,.59,.38,true);
        g.face('warm',p1,p2,vertex(a,.59,-.6),vertex(a,.195,-.6));
      }
    }
    if(!portal){
      const quad=[vertex(a,.045),vertex(b,.045),vertex(b,.957),vertex(a,.957)].map(p=>[p[0],p[2]]);
      g.solids.push(quad);
    }
  }
  // Slender planted swaths follow the roof's varying elevation. The central
  // garden and its approaches remain real openings through the annulus.
  for(let j=0;j<6;j++){
    const start=j/6+.014,end=start+.075;
    for(let k=0;k<14;k++){
      const a=mix(start,end,k/14),b=mix(start,end,(k+1)/14);
      const bed=(t,outer)=>{
        const s=(t-start)/(end-start),v=.34+.026*Math.sin(s*Math.PI*2)+(outer?1:-1)*(.018+.074*Math.sin(s*Math.PI));
        return vertex(t,v,.062);
      };
      g.face(j%2?'garden':'evergreen',bed(a,false),bed(b,false),bed(b,true),bed(a,true));
    }
    const a=start+.08,b=a+.015;
    g.face('brightGlass',vertex(a,.20,.12),vertex(b,.20,.12),vertex(b,.44,.12),vertex(a,.44,.12));
  }
  const court=ellipse(2.8,-.5,19,10.4);
  g.prism(court,.02,.13,'paving');
  g.prism(ellipse(3.5,-.8,9.1,4.6,-.19),.13,.37,'pearl','meadow');
  const stair=rounded(2,11.7,9.2,5.8,.6);g.prism(stair,.03,.16,'terrazzo','paving');
}

export function buildLandmarks(THREE,scene) {
  const specs=[
    ['spiral','腾讯螺旋',27,54,72.2,37,helix],
    ['cloud','腾云中心',-31,-32,15.4,35,cloudrise],
    ['towers','云海大厦',30,-60,55,43,skyTowers],
    ['homes','企鹅公寓',-32,48,34,43,residences],
    ['museum','科技馆',0,120,9.1,34,scienceMuseum],
  ];
  const result={};
  for(const [key,name,x,z,height,radius,make] of specs){
    const g=builder(THREE,key,name,x,z);make(g);result[key]=g.finish(scene,height,radius);
  }
  return result;
}
