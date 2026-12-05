import {makeBay} from './terrain-water.js';

const Y=2.2, TAU=Math.PI*2;
const islandKnots=[[-24,-163],[11,-167],[43,-159],[62,-140],[73,-119],[74,-89],[77,-60],[74,-26],[83,-2],[83,26],[76,58],[69,92],[63,118],[51,137],[33,148],[13,158],[-8,161],[-29,154],[-50,143],[-64,122],[-70,96],[-77,78],[-83,53],[-82,28],[-78,5],[-74,-19],[-76,-48],[-74,-70],[-81,-97],[-75,-123],[-60,-144],[-42,-156]];
const mainlandKnots=[[-700,-119],[-480,-164],[-354,-143],[-246,-146],[-188,-158],[-136,-171],[-103,-182],[-51,-178],[-28,-161],[-18,-151],[-3,-152],[10,-176],[41,-193],[97,-197],[138,-188],[166,-158],[166,-129],[174,-103],[187,-78],[222,-66],[265,-85],[323,-96],[421,-100],[652,-122],[722,-495],[-725,-499]];
const parcels=[
  ['spiral',27,54,64,64],['homes',-32,48,52,84],['museum',0,120,64,37],
  ['cloud',-31,-32,53,64],['towers',30,-60,59,78]
];
const colors={road:'#888e8a',lane:'#e8e7cf',kerb:'#e1e0d1',walk:'#e7ddc9',bike:'#c6a58c',lawn:'#98ae85',quay:'#d3cfbe',slabs:'#e8e5d8'};
function rng(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};}
function inPolygon(x,z,points) {
  let inside=false;
  for(let i=0,j=points.length-1;i<points.length;j=i++){
    const a=points[i],b=points[j];
    if((a.z>z)!==(b.z>z)&&x<(b.x-a.x)*(z-a.z)/(b.z-a.z)+a.x) inside=!inside;
  }
  return inside;
}
function route(T,coords,closed=false,count=0) {
  const points=coords.map(p=>new T.Vector3(p[0],0,p[1]));
  const spline=new T.CatmullRomCurve3(points,closed,'centripetal');
  const out=spline.getSpacedPoints(count || Math.max(coords.length*8,16));
  if(closed)out.pop();
  return out.map(p=>({x:p.x,z:p.z}));
}
function offsets(pts,amount,closed=true){
  return pts.map((p,i)=>{
    const prev=pts[i>0?i-1:closed?pts.length-1:0], next=pts[i<pts.length-1?i+1:closed?0:i];
    const dx=next.x-prev.x,dz=next.z-prev.z,k=amount/(Math.hypot(dx,dz)||1);
    return {x:p.x-dz*k,z:p.z+dx*k};
  });
}
function nearest(x,z,pts,closed=false) {
  let best=Infinity;
  const n=closed?pts.length:pts.length-1;
  for(let i=0;i<n;i++) {
    const a=pts[i],b=pts[(i+1)%pts.length],dx=b.x-a.x,dz=b.z-a.z;
    const u=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1)));
    const d=(x-a.x-u*dx)**2+(z-a.z-u*dz)**2;
    if(d<best)best=d;
  }
  return Math.sqrt(best);
}
function siteSolids(){
  const cells=new Map(), size=10;
  const key=(i,j)=>i+','+j;
  function add(x,z,r,test){
    for(let i=Math.floor((x-r)/size);i<=Math.floor((x+r)/size);i++)for(let j=Math.floor((z-r)/size);j<=Math.floor((z+r)/size);j++){
      const id=key(i,j);if(!cells.has(id))cells.set(id,[]);cells.get(id).push(test);
    }
  }
  return {
    trunk(x,z,r){add(x,z,r,(xx,zz)=>(x-xx)**2+(z-zz)**2<r*r);},
    block(x,z,w,d,ry){const co=Math.cos(ry),si=Math.sin(ry);add(x,z,Math.hypot(w,d)*.5,
      (xx,zz)=>{const dx=xx-x,dz=zz-z;return Math.abs(co*dx-si*dz)<w*.5&&Math.abs(si*dx+co*dz)<d*.5;});},
    hit(x,z){return cells.get(key(Math.floor(x/size),Math.floor(z/size)))?.some(test=>test(x,z))||false;}
  };
}
function pathSampler(points,closed=true){
  const lengths=[0],n=points.length-(closed?0:1);
  for(let i=0;i<n;i++){const a=points[i],b=points[(i+1)%points.length];lengths.push(lengths[i]+Math.hypot(b.x-a.x,b.z-a.z));}
  const length=lengths[n];
  return {length,at(distance,offset=0){
    distance=closed?((distance%length)+length)%length:Math.max(0,Math.min(distance,length-.0001));
    let lo=0,hi=n;
    while(lo+1<hi){const k=(lo+hi)>>1;if(lengths[k]>distance)hi=k;else lo=k;}
    const a=points[lo],b=points[(lo+1)%points.length],len=lengths[lo+1]-lengths[lo],u=(distance-lengths[lo])/(len||1);
    const dx=(b.x-a.x)/len,dz=(b.z-a.z)/len;
    return {x:a.x+(b.x-a.x)*u-dz*offset,z:a.z+(b.z-a.z)*u+dx*offset,dx,dz,angle:Math.atan2(dx,dz)};
  }};
}

// Combine static site surfaces and facade details. Grass, street markings and the quay still have distinct geometry.
function batches(T,group) {
  const pos=[],col=[],instances=new Map(),c=new T.Color(),temp=new T.Object3D();
  const shapes={box:new T.BoxGeometry(1,1,1),round:new T.CylinderGeometry(.5,.5,1,8),crown:new T.IcosahedronGeometry(1,0),crownFine:new T.IcosahedronGeometry(1,1),pine:new T.ConeGeometry(1,1,6),disc:new T.CylinderGeometry(.5,.5,1,16),rock:new T.IcosahedronGeometry(1,0)};
  function tri(a,b,d,color) {
    c.set(color);
    for(const p of [a,b,d]){pos.push(...p);col.push(c.r,c.g,c.b);}
  }
  function rectLayer(points,y,color) {
    const vs=points.map(p=>new T.Vector2(p.x,p.z));
    for(const ids of T.ShapeUtils.triangulateShape(vs,[])) {
      const [a,b,d]=ids.map(i=>[points[i].x,y,points[i].z]); tri(a,d,b,color);
    }
  }
  function connect(a,b,ya,yb,color,closed=true){
    const n=closed?a.length:a.length-1;
    for(let i=0;i<n;i++){
      const j=(i+1)%a.length,A=[a[i].x,ya,a[i].z],B=[a[j].x,ya,a[j].z],
            C=[b[j].x,yb,b[j].z],D=[b[i].x,yb,b[i].z];
      tri(A,D,C,color);tri(A,C,B,color);
    }
  }
  function strip(points,width,y,color,closed=false){
    connect(offsets(points,-width/2,closed),offsets(points,width/2,closed),y,y,color,closed);
  }
  function inst(type,color,x,y,z,w,h,d,ry=0,rx=0,rz=0){
    if(!instances.has(type))instances.set(type,[]);
    temp.position.set(x,y,z);temp.rotation.set(rx,ry,rz,'YXZ');temp.scale.set(w,h,d);temp.updateMatrix();
    instances.get(type).push([temp.matrix.clone(),color]);
  }
  function beam(a,b,r,color,round=false){
    if(!instances.has(round?'round':'box'))instances.set(round?'round':'box',[]);
    const v=new T.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
    temp.position.set((a[0]+b[0])*.5,(a[1]+b[1])*.5,(a[2]+b[2])*.5);
    temp.scale.set(r,v.length(),r);temp.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize());temp.updateMatrix();
    instances.get(round?'round':'box').push([temp.matrix.clone(),color]);
  }
  function finish(){
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('color',new T.Float32BufferAttribute(col,3));
    geo.computeVertexNormals();
    const surface=new T.Mesh(geo,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
    surface.name='地表、步道与海岸台阶';surface.receiveShadow=true;group.add(surface);
    // The sides of a contour use another winding than the upper paving. Use double sided lighting on the full site shell.
    for(const [type,list] of instances){
      const material=new T.MeshLambertMaterial({color:0xffffff,flatShading:type==='crown'||type==='rock'});
      const mesh=new T.InstancedMesh(shapes[type],material,list.length);
      list.forEach(([m,color],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,c.set(color));});
      mesh.castShadow=type!=='disc';mesh.receiveShadow=true;
      mesh.name='场地构件 · '+type;group.add(mesh);
    }
  }
  return {tri,rectLayer,strip,connect,inst,beam,finish};
}
function roundedRect(x,z,w,h,r=1.3) {
  const out=[];
  for(const [sx,sz,start] of [[1,1,0],[-1,1,90],[-1,-1,180],[1,-1,270]]){
    const cx=x+sx*(w*.5-r),cz=z+sz*(h*.5-r);
    for(let j=0;j<=3;j++){const a=(start+j*30)*Math.PI/180;out.push({x:cx+Math.cos(a)*r,z:cz+Math.sin(a)*r});}
  }return out;
}
function intersectsParcel(x,z,margin=0) {return parcels.some(([,cx,cz,w,h])=>Math.abs(x-cx)<w*.5+margin&&Math.abs(z-cz)<h*.5+margin);}
function coast(T,b,outline){
  b.rectLayer(outline,Y,colors.lawn);
  const toe=offsets(outline,-2.9),low=offsets(outline,-1.25),edge=offsets(outline,.18),walk=offsets(outline,2.9),verge=offsets(outline,3.5);
  b.connect(toe,toe,-1.7,.15,'#9aa69b');b.connect(toe,low,.15,.3,'#bac4b0');
  b.connect(low,low,.3,.94,'#94a298');b.connect(low,edge,.94,1.16,'#d1d2bb');
  b.connect(edge,edge,1.16,Y+.025,'#c1c1ae');b.connect(edge,walk,Y+.025,Y+.025,colors.quay);
  b.connect(walk,verge,Y+.029,Y+.029,colors.bike);b.strip(offsets(outline,1.25),.13,Y+.04,'#f6f0d8',true);
  const outer=pathSampler(outline),step=4.6;
  for(let v=1;v<outer.length;v+=step){
    const p=outer.at(v,.38);
    if(p.z<-145&&Math.abs(p.x)<35) continue;
    b.inst('round','#aeb9ae',p.x,Y+.34,p.z,.105,.66,.105);
    const q=outer.at(v+step,.38);
    b.beam([p.x,Y+.62,p.z],[q.x,Y+.62,q.z],.08,'#dfe4d9');
  }
}
function parkDesign(T,b,outline,rand) {
  const streetLoop=offsets(outline,8.6);
  const roadDefs=[
    {pts:streetLoop,w:3.9,loop:true},
    {pts:route(T,[[-67,-104],[-44,-102],[-11,-104],[27,-106],[66,-109]]),w:4.45},
    {pts:route(T,[[-67,-4],[-49,-3],[-18,1],[-1,1],[15,-1],[42,-9],[73,-15]]),w:3.9},
    {pts:route(T,[[-65,99],[-52,96],[-20,95],[8,94],[31,92],[62,91]]),w:3.8},
    {pts:route(T,[[-8,-197],[-8,-164],[-9,-144],[-9,-123],[-11,-104]]),w:4.45},
    {pts:route(T,[[67,-109],[84,-110],[100,-109]]),w:4.4}
  ];
  const spine=route(T,[[1,-158],[-3,-135],[-3,-117],[-2,-100],[-1,-78],[-2,-58],[-2,-32],[0,-14],[4,-5],[3,4],[-1,13],[-4,23],[-5,45],[-4.9,67],[-4.9,86],[1,93],[13,100]]);
  const garden=route(T,[[3,-12],[17,-16],[36,-17],[57,-20],[67,-17],[62,-11],[43,-5],[27,4],[44,11],[59,15],[65,23],[55,25],[22,17],[3,17],[-2,8]]);
  const southGarden=route(T,[[-39,107],[-49,114],[-45,128],[-35,139],[-13,145],[11,146],[32,140],[42,130],[43,118],[37,109]]);
  const westGarden=route(T,[[-59,90],[-63,76],[-68,61],[-67,44],[-69,29],[-65,15],[-62,6]]);
  const walks=[{pts:spine,w:2.1},{pts:garden,w:1.1},{pts:westGarden,w:1.25},{pts:southGarden,w:1.45}];
  for(const [,cx,cz,w,h] of parcels){
    b.rectLayer(roundedRect(cx,cz,w+1.8,h+1.4,2.7),Y+.032,'#c7cbb2');
    b.rectLayer(roundedRect(cx,cz,w-.2,h-.3,2),Y+.048,'#d5d5bf');
    const border=roundedRect(cx,cz,w-2,h-1.6,1.5);
    b.strip(border,.23,Y+.064,'#e4e0ce',true);
    // Score the pale stone plaza slabs, visible on foot and in oblique sun.
    for(let x=cx-w/2+4;x<cx+w/2-1.5;x+=4.2)b.strip([{x,z:cz-h/2+1.6},{x,z:cz+h/2-1.6}],.046,Y+.06,'#bcbfaf');
    for(let z=cz-h/2+3;z<cz+h/2-1.5;z+=4.2)b.strip([{x:cx-w/2+1.6,z},{x:cx+w/2-1.6,z}],.046,Y+.06,'#bcbfaf');
  }
  b.strip(spine,5.5,Y+.073,'#8ba979');
  b.strip(offsets(spine,1.7,false),.74,Y+.082,'#b3be86');
  for(const {pts,w} of walks) {
    b.strip(pts,w+.55,Y+.086,'#b5b998');b.strip(pts,w,Y+.10,colors.walk);
  }
  const gravel=route(T,[[4,1],[16,-7],[25,-9],[41,-10],[53,-11],[41,-6],[23,1],[12,4]],true,44);
  b.rectLayer(gravel,Y+.095,'#8caaa3');
  b.strip(gravel,.38,Y+.115,'#d6cdb1',true);
  const gardenPath=route(T,[[3,10],[16,6],[28,5],[40,4],[55,1],[64,-3]]);
  b.strip(gardenPath,1.18,Y+.118,'#ddc7a8');walks.push({pts:gardenPath,w:1.18});
  const lawnBands=['#abbb90','#a1b489','#9cab7d'];
  for(let i=0;i<65;i++){
    const x=rand()*150-75,z=rand()*285-150;
    if(!inPolygon(x,z,outline)||nearest(x,z,outline,true)<12||intersectsParcel(x,z,3))continue;
    b.inst('disc',lawnBands[i%3],x,Y+.008,z,3+rand()*5,.014,1.4+rand()*3,rand()*Math.PI);
  }
  for(const r of roadDefs){
    const closed=!!r.loop, half=r.w*.5;
    b.strip(r.pts,r.w,Y+.175,colors.road,closed);
    for(const k of [-1,1]) {
      // Abutting verges retain a clean road edge in long-distance, grazing-angle views.
      b.strip(offsets(r.pts,k*(half+.095),closed),.19,Y+.184,colors.kerb,closed);
      b.strip(offsets(r.pts,k*(half+.65),closed),.92,Y+.185,colors.walk,closed);
      b.strip(offsets(r.pts,k*(half-.24),closed),.069,Y+.226,'#d9d9c6',closed);
    }
    const run=pathSampler(r.pts,r.loop||false);
    for(let d=2;d<run.length-1;d+=4.8){
      const p=run.at(d);b.inst('box',colors.lane,p.x,Y+.231,p.z,.086,.016,1.76,p.angle);
    }
  }
  // Zebra crossings follow the roads at the two primary park entries.
  for(const [x,z] of [[-1,1],[8,94],[-11,-104],[-63,97],[63,92]]) {
    for(let k=-2;k<=2;k++)b.inst('box','#e8e7d3',x+k*.62,Y+.237,z,.33,.014,3.15);
  }
  return {roadDefs,walks};
}
function siteLife(T,b,outline,roads,walks,rand,solids) {
  const trunks=['#827963','#817965','#827b64'];
  const leaves=['#72936d','#84a076','#759970','#8ba77a','#94aa7e','#789a7c','#a2ad79','#668f72'];
  const highlight=['#83a078','#92aa7f','#87a57b','#9bb485','#a6b78e','#8eaa86','#afbb8e','#81a181'];
  const bushes=['#809d6b','#a8b88a','#8ea785','#b6b884'];
  const street=pathSampler(roads[0].pts), coastPath=pathSampler(outline);
  const smallLeaves=new Set();
  function tree(x,z,size=1,mode='deciduous'){
    const h=(2.6+rand()*1.7)*size, w=h*(.31+rand()*.12),i=Math.floor(rand()*leaves.length),rotation=rand()*TAU;
    b.inst('disc','#889b78',x+.24*w,Y+.022,z+.20*w,2.28*w,.022,1.68*w,rotation);
    solids.trunk(x,z,.21+h*.04);
    b.inst('round',trunks[i%3],x,Y+.3*h,z,h*.074,h*.60,h*.075,rotation);
    if(mode==='pine'){
      b.inst('pine',leaves[i],x,Y+h*.63,z,w*.88,h*.81,w*.84,rotation);
      b.inst('pine',highlight[i],x,Y+h*.85,z,w*.64,h*.67,w*.60,rotation+.3);
    }else{
      b.inst('crownFine',leaves[i],x,Y+h*.72,z,w*.95,h*.34,w*.86,rotation);
      b.inst('crown',highlight[i],x+w*.32,Y+h*.83,z-w*.13,w*.73,h*.25,w*.75,rotation+.8);
      b.inst('crown',leaves[(i+3)%leaves.length],x-w*.32,Y+h*.68,z+w*.21,w*.69,h*.24,w*.72,rotation-.3);
    }
  }
  function free(x,z,margin=.5) {
    if(!inPolygon(x,z,outline)||nearest(x,z,outline,true)<3.9||intersectsParcel(x,z,margin))return false;
    return !roads.some(r=>nearest(x,z,r.pts,r.loop)<r.w/2+1.25+margin) && !walks.some(w=>nearest(x,z,w.pts)<w.w*.5+.5+margin);
  }
  // A regular double cadence marks the quays, with more irregular groves in the parks behind.
  for(let d=1;d<coastPath.length;d+=5.2){
    const p=coastPath.at(d,5+rand()*.44);
    if(p.z<-145&&Math.abs(p.x)<34)continue;
    if(roads.slice(1).some(r=>nearest(p.x,p.z,r.pts,r.loop)<4))continue;
    tree(p.x,p.z,.68+rand()*.25);
  }
  for(let d=3;d<street.length;d+=5.1){
    const p=street.at(d,4.85+rand()*.8);
    if(free(p.x,p.z,.42))tree(p.x,p.z,.7+rand()*.35);
  }
  // Landscape clusters preserve the campus building pads. The northern plots are reserved for the science park.
  for(let i=0;i<1780;i++){
    const x=rand()*164-82,z=rand()*315-156;
    if(z<-111&&Math.abs(x)<60)continue;
    if(x>3&&x<53&&z<2&&z>-12)continue;
    if(!free(x,z,.65))continue;
    const cell=Math.round(x/2.6)+','+Math.round(z/2.6);
    if(smallLeaves.has(cell))continue;
    smallLeaves.add(cell);
    if(rand()<.85)tree(x,z,.72+rand()*.48,rand()<.09?'pine':'deciduous');
    else b.inst('crown',bushes[i%4],x,Y+.45,z,.65+rand(),.48+rand()*.32,.5+rand());
  }
  // Fine palm leaves are folded along a curved midrib so they catch light from both sides.
  function palm(x,z,s) {
    const h=s*4.6,tx=x+s*.23,tz=z+s*.16;solids.trunk(x,z,.20+s*.15);
    b.beam([x,Y,z],[tx,Y+h,tz],s*.23,'#a29776',true);
    const turn=rand()*TAU;
    for(let i=0;i<9;i++){
      const a=turn+i*TAU/9,dx=Math.cos(a),dz=Math.sin(a),length=s*(1.7+rand()*.75),shade=i%2?'#638e76':'#789b76';
      const p=(k,side)=>[tx+dx*length*k-dz*side,Y+h+s*(.74*Math.sin(Math.PI*k)-.39*k),tz+dz*length*k+dx*side];
      for(let j=0;j<5;j++){
        const u=j/5,v=(j+1)/5;
        const wa=Math.sin(u*Math.PI)*s*.22,wb=Math.sin(v*Math.PI)*s*.22;
        b.tri(p(u,-wa),p(v,0),p(v,-wb),shade);b.tri(p(u,-wa),p(u,0),p(v,0),shade);
        b.tri(p(u,0),p(v,wb),p(v,0),'#89a97d');b.tri(p(u,0),p(u,wa),p(v,wb),'#89a97d');
      }
    }
  }
  for(let d=3;d<coastPath.length;d+=8.7){
    const p=coastPath.at(d,3.9);
    if(p.z>106&&p.x>-56)palm(p.x,p.z,.77+rand()*.14);
  }
  function bench(x,z,a){
    b.inst('box','#ac9679',x,Y+.38,z,1.34,.14,.41,a);
    b.inst('box','#a99579',x-Math.sin(a)*.17,Y+.54,z-Math.cos(a)*.17,1.34,.28,.10,a);
    for(const k of [-.43,.43])b.inst('box','#7a8780',x+k*Math.cos(a),Y+.21,z-k*Math.sin(a),.09,.29,.28,a);
  }
  for(let d=7;d<coastPath.length;d+=15.2){
    const p=coastPath.at(d,2.5);
    if(p.z<-144)continue;
    bench(p.x,p.z,p.angle+Math.PI/2);
  }
  const spine=pathSampler(walks[0].pts,false);
  for(let d=9;d<spine.length;d+=13.5){const p=spine.at(d,1.58);bench(p.x,p.z,p.angle+Math.PI/2);}
  return {tree,street,coastPath};
}
function buildingsAndBridge(T,b,mainland,island,flora,rand,solids) {
  const roofs=['#d4d6ca','#dfe0d2','#bac7bd','#c5cbc2'];
  const glazes=['#8fa3a5','#9baaaa','#81969b','#a4b3af','#a5b7b6'];
  const roofEquipment=['#c3c8bf','#a3aea8','#b7beb5'];
  function tower(x,z,w,d,h,ry=0,size='near'){
    solids.block(x,z,w+.55,d+.55,ry);
    const sine=Math.sin(ry),cos=Math.cos(ry);
    const pos=(lx,lz)=>[x+lx*cos+lz*sine,z-lx*sine+lz*cos];
    const put=(color,lx,y,lz,ww,hh,dd)=>{const [xx,zz]=pos(lx,lz);b.inst('box',color,xx,Y+y,zz,ww,hh,dd,ry);};
    const base=roofs[Math.floor(rand()*roofs.length)],glass=glazes[Math.floor(rand()*glazes.length)];
    put('#b9c1b5',0,.21,0,w+.78,.41,d+.78);
    put(glass,0,.42+h*.5,0,w,h,d);
    let step=size==='near'?1.25:Math.max(2.1,h/14);
    for(let k=.8+step;k<h+.4;k+=step)put(base,0,k,0,w+.22,.115,d+.22);
    put(base,0,h+.46,0,w+.28,.32,d+.28);
    put('#b5bdb5',0,h+.64,0,w*.85,.12,d*.86);
    put(roofEquipment[Math.floor(rand()*3)],w*.11,h+.96,-d*.08,w*.37,.65,d*.34);
    if(size==='near'){
      for(let k=-w*.5+.6;k<w*.5;k+=1.75)for(const side of [-1,1])put('#b2bab3',k,h*.5+.44,side*d*.5,.085,h,.11);
      for(const side of [-1,1])put('#e0dfcf',side*(w*.5-.21),h*.5+.44,0,.4,h,d+.14);
      for(let k=0;k<3;k++)put('#9ca9a3',-.26*w+k*.2*w,h+.85,d*.24,w*.14,.52,d*.14);
    } else if(h>15) {
      for(let k=-w*.42;k<w*.45;k+=Math.max(1.7,w/6))put(base,k,h*.5+.44,d*.502,.13,h,.13);
    }
  }
  // Secondary research district at the landward end. Courtyards sit below the five signature buildings.
  for(const [x,z,w,d,h,r] of [
    [-45,-117,9,12,9,.13],[-33,-118,9,11,11,.13],[-21,-118,8,12,7,.13],
    [-37,-135,12,11,6,-.10],[-21,-140,9,13,9,-.10],
    [7,-124,9,17,12,-.12],[20,-127,9,15,9,-.12],[36,-120,12,11,6,-.12],
    [9,-146,10,10,6,.18],[23,-144,10,11,7,.18],[48,-134,8,10,7,.08],
    [-51,-103,10,6,4.2,.15],[-38,-102,10,5.4,5.3,.13]
  ]) {
    b.rectLayer(roundedRect(x,z,w+4,d+3,1.4),Y+.07,'#c9cbbb');tower(x,z,w,d,h,r);
  }
  for(const [x,z] of [[-57,-120],[-52,-133],[-29,-130],[-12,-134],[-19,-149],[29,-147],[43,-126],[16,-137],[47,-111],[3,-139]]){
    for(let k=0;k<5;k++)flora.tree(x+rand()*3-1.5,z+rand()*5-2.5,.74+rand()*.2);
  }
  // District streets on the opposite bay are extruded buildings and quay surfaces, visible during orbit and walking.
  b.rectLayer(mainland,Y+.01,'#acb6a0');
  b.connect(mainland,mainland,-.35,Y+.01,'#c6c6b4');
  const arterial=route(T,[[-520,-182],[-360,-175],[-247,-167],[-185,-175],[-139,-193],[-80,-201],[-25,-195],[29,-201],[96,-215],[152,-203],[186,-167],[201,-122],[235,-101],[343,-122],[510,-141]]);
  b.strip(arterial,4.8,Y+.09,'#c0c5b9');b.strip(arterial,3.35,Y+.11,'#a4aea4');
  const boulevard=pathSampler(arterial,false),urbanRoads=[arterial];
  // A grid drawn into the opposite shore gives the distant massing actual blocks, side streets and planted setbacks.
  function farStreet(points,width){
    let piece=[];
    function flush(){if(piece.length>1){b.strip(piece,width+.74,Y+.09,'#c4c8b9');b.strip(piece,width,Y+.15,'#9ca9a0');urbanRoads.push(piece);}piece=[];}
    for(const pt of points){if(!inPolygon(pt.x,pt.z,mainland)||inPolygon(pt.x,pt.z,island)){flush();continue;}piece.push(pt);}flush();
  }
  for(const off of [-23,-48,-73])farStreet(offsets(arterial,off,false),2.08);
  for(let station=9;station<boulevard.length-20;station+=31){
    const pts=[];
    for(let off=0;off>=-83;off-=3.5){const v=boulevard.at(station,off);pts.push({x:v.x,z:v.z});}
    farStreet(pts,1.87);
  }
  for(let station=17;station<boulevard.length-12;station+=15.5)for(const off of [-11.4,-35.7,-60.5]){
    const p=boulevard.at(station+(rand()-.5)*2,off+(rand()-.5)*2.7);
    if(Math.abs(p.x)>490||p.z< -315||!inPolygon(p.x,p.z,mainland)||inPolygon(p.x,p.z,island)||nearest(p.x,p.z,mainland,true)<7)continue;
    if(urbanRoads.some(line=>nearest(p.x,p.z,line)<4.2))continue;
    const w=5.1+rand()*4,d=6.8+rand()*5,h=3.5+rand()**1.65*16;
    const cluster=(p.x>140&&p.x<235)||(p.x< -60&&p.x> -169);
    const a=p.angle+Math.PI/2;
    b.inst('box','#b9c3b5',p.x,Y+.09,p.z,w+1.65,.14,d+1.65,a);
    tower(p.x,p.z,w,d,h*(cluster?1.45:1),a,'far');
  }
  for(let v=2;v<boulevard.length;v+=5.6){
    const p=boulevard.at(v,3.6);
    if(!inPolygon(p.x,p.z,mainland)||inPolygon(p.x,p.z,island))continue;
    const h=1.6+rand()*.86;b.inst('crownFine','#93a68e',p.x,Y+h*.56,p.z,h*.71,h*.57,h*.67);
  }
  for(let i=0;i<630;i++){
    const x=rand()*890-450,z=-300+rand()*220;
    if(inPolygon(x,z,mainland)&&!inPolygon(x,z,island)&&!urbanRoads.some(line=>nearest(x,z,line)<4.3)){
      const q=(2+rand()*3.7);b.inst('crown','#95a48c',x,Y+q*.30,z,q*.8,q*.65,q*.76,rand()*TAU);
    }
  }
  // A shallow cable-stayed crossing ties the eastern ring road into the mainland quay.
  const bridge=route(T,[[68,-108.6],[84,-110],[108,-109],[136,-106],[161,-102],[186,-103],[197,-111]]);
  const bridgeLen=pathSampler(bridge,false);
  const deckAt=(s,off=0)=>{const p=bridgeLen.at(s,off);return [p.x,Y+.19+1.72*Math.sin(Math.PI*Math.max(0,Math.min(1,s/bridgeLen.length)))**.8,p.z];};
  for(let s=0;s<bridgeLen.length-.03;s+=2.35){
    const e=Math.min(s+2.35,bridgeLen.length-.02);
    const a=deckAt(s,-2.37),aa=deckAt(s,2.37),c=deckAt(e,-2.37),cc=deckAt(e,2.37);
    b.tri(a,aa,cc,'#939a94');b.tri(a,cc,c,'#939a94');
    for(const off of [-2.37,2.37]) {
      const p=deckAt(s,off),q=deckAt(e,off);
      b.beam(p,q,.36,'#ccd3cc');p[1]+=.68;q[1]+=.68;b.beam(p,q,.094,'#e4e6d7');
    }
    if(Math.floor(s/2.35)%2===0){const p=deckAt(s),q=deckAt(e);p[1]+=.035;q[1]+=.035;b.beam(p,q,.075,'#eae4cc');}
  }
  for(let s=13;s<bridgeLen.length-8;s+=16.5){
    const p=deckAt(s);
    b.inst('box','#b7c4be',p[0],(p[1]-.6)*.5,p[2],1.13,p[1]+.35,4.00);
  }
  for(const fraction of [.36,.65]){
    const s=bridgeLen.length*fraction;
    for(const off of [-2.61,2.61]){
      const foot=deckAt(s,off),top=deckAt(s+2.5,off*.42);top[1]+=12.4;
      b.beam(foot,top,.54,'#e4e5db');
      for(let k=1;k<=5;k++)for(const dir of [-1,1]){
        const q=deckAt(s+dir*(k*2.8+2.1),off*.92);
        const high=[top[0]-(5-k)*.14,top[1]-(5-k)*.65,top[2]];
        b.beam(high,q,.067,'#dce1d8');
      }
    }
  }
  // Use the same sine profile and lane width for the walking surface as for the deck.
  const dxBounds=[66,201],dzBounds=[-116,-96];
  function bridgeHeight(x,z) {
    if(x<dxBounds[0]||x>dxBounds[1]||z<dzBounds[0]||z>dzBounds[1])return null;
    let at=0,best=4.25,height=null;
    for(let i=1;i<bridge.length;i++){
      const p=bridge[i-1],q=bridge[i],dx=q.x-p.x,dz=q.z-p.z,len=Math.hypot(dx,dz);
      const a=Math.max(0,Math.min(1,((x-p.x)*dx+(z-p.z)*dz)/(len*len)));
      const dist=(x-p.x-dx*a)**2+(z-p.z-dz*a)**2;
      if(dist<=best){best=dist;height=deckAt(at+a*len)[1]+.05;}
      at+=len;
    }return height;
  }
  return {bridge,bridgeHeight};
}
function ridges(T,b,rand){
  const tones=['#9eafa5','#a7b6a8','#a5b6aa','#9fb0a5','#a7b8aa','#9bad9f'];
  for(let track=0;track<2;track++){
    const rows=8,columns=86,grid=[];
    for(let j=0;j<=rows;j++){
      const line=[];
      for(let i=0;i<=columns;i++){
        const x=-830+i*19.4+(j===0?0:rand()*6);
        const crest=(12+7*Math.sin(x*.020)+5*Math.sin(x*.043+1.6)+14*Math.sin(x*.008+.8)**2)*(track?1.5:1);
        const y=Y+Math.sin(Math.PI*j/rows)*crest+(j===0||j===rows?0:rand()*3.2);
        const z=-296-track*91-j*12+Math.sin(x*.009+j*.18)*12;
        line.push([x,y,z]);
      }grid.push(line);
    }
    for(let j=0;j<rows;j++)for(let i=0;i<columns;i++){
      const a=grid[j][i],d=grid[j][i+1],c=grid[j+1][i+1],e=grid[j+1][i];
      b.tri(a,d,c,tones[(rand()*6)|0]);b.tri(a,c,e,tones[(rand()*6)|0]);
    }
  }
}
function waterfront(T,b,outline,rand) {
  const coast=pathSampler(outline);
  let berth=0;
  for(let d=0;d<coast.length;d++){const p=coast.at(d);if(p.x<-64&&Math.abs(p.z-97)<1){berth=d;break;}}
  if(berth){
    const f=(s,t)=>{const p=coast.at(berth);return {x:p.x+p.dx*s-p.dz*t,z:p.z+p.dz*s+p.dx*t,angle:p.angle};};
    function dock(s,t,length,width,across=false){
      const p=f(s,t);b.inst('box','#b8a78e',p.x,.70,p.z,width,.34,length,p.angle+(across?Math.PI*.5:0));
      for(const k of [-.42,.42]){
        const q=across?f(s,t+k*length):f(s+k*length,t);
        b.inst('round','#84988c',q.x,.15,q.z,.27,1.3,.27);
      }
    }
    dock(0,-6.8,14.6,1.8,true);dock(0,-13,21,1.85);
    for(const d of [-8,-2.6,2.8,8.2])dock(d,-16.24,5.3,.72,true);
    for(const d of [-5.6,.1,5.5]){const p=f(d,-16.4);yacht(b,p.x,p.z,p.angle+Math.PI/2,.59,false);}
  }
  for(const [x,z,a,s,sail] of [[92,117,-.75,1.04,true],[-103,33,.3,.84,true],[-70,166,1.14,.8,false],[112,-16,.4,.85,false],[141,-66,-.9,.69,true],[54,187,-1.18,.7,true],[-120,-135,1.6,.75,false]]) {
    yacht(b,x,z,a,s,sail);
  }
  // A handful of navigation buoys mark the entrance to the marina channel.
  for(let i=0;i<8;i++){
    const p=coast.at(berth+24+(i%4)*13,-17-Math.floor(i/4)*9);
    b.inst('round','#f1e9ce',p.x,.05,p.z,.37,.47,.37);
    b.inst('round',i<4?'#9a634e':'#698f7d',p.x,.54,p.z,.19,.78,.19);
  }
  for(let i=0;i<370;i++){
    const d=rand()*coast.length,p=coast.at(d,-1.85-rand()*2.4);
    if(p.z<-148||p.z>122||Math.sin(d*.041)<.12)continue;
    const r=.30+rand()*.72;b.inst('rock',i%3?'#acb7a7':'#b7bdaf',p.x,.04+rand()*.26,p.z,r,r*.54,r*.72,rand()*TAU);
  }
}
function yacht(b,x,z,ry,scale,sail) {
  const c=Math.cos(ry),s=Math.sin(ry);
  const v=(dx,y,dz)=>[x+scale*(dx*c+dz*s),-.11+y*scale,z+scale*(-dx*s+dz*c)];
  const sides=[[-.55,-1.7],[.55,-1.7],[.7,.51],[.48,1.22],[0,2.06],[-.48,1.22],[-.7,.51]];
  for(let i=0;i<sides.length;i++) {
    const a=sides[i],q=sides[(i+1)%sides.length];
    b.tri(v(0,.40,0),v(a[0],.4,a[1]),v(q[0],.4,q[1]),'#eae8d7');
    b.tri(v(a[0],.4,a[1]),v(a[0]*.62,.02,a[1]*.83),v(q[0],.4,q[1]),'#b9c8c4');
    b.tri(v(q[0],.4,q[1]),v(a[0]*.62,.02,a[1]*.83),v(q[0]*.62,.02,q[1]*.83),'#b9c8c4');
  }
  const at=v(0,.58,-.19);b.inst('box','#acbab7',at[0],at[1],at[2],.85*scale,.33*scale,1.4*scale,ry);
  if(sail){
    b.beam(v(0,.3,.15),v(0,4.55,.15),.055*scale,'#a0a99e');
    b.tri(v(.02,4.4,.14),v(.1,.96,.09),v(.33,.99,-1.65),'#f4f1df');
    b.tri(v(0,3.72,.22),v(.1,.89,1.77),v(0,1.20,.36),'#e1d8b9');
  }else {
    const deck=v(0,.82,-.26);b.inst('box','#efeada',deck[0],deck[1],deck[2],1.03*scale,.12*scale,1.63*scale,ry);
  }
}
function mobiles(T,group,flora,roads,walks,rand,b) {
  const road=flora.street,quay=flora.coastPath,spine=pathSampler(walks[0].pts,false);
  const lampPositions=[];
  for(let s=2;s<road.length;s+=12.2){
    const p=road.at(s,-3.05);
    b.inst('round','#939f96',p.x,Y+1.24,p.z,.104,2.48,.104);
    b.inst('box','#c6cbbd',p.x+.16*p.dz,Y+2.49,p.z-.16*p.dx,.17,.15,.60,p.angle+Math.PI/2);
    lampPositions.push([p.x+.25*p.dz,Y+2.47,p.z-.25*p.dx]);
  }
  const lamps=new T.InstancedMesh(new T.SphereGeometry(.125,5,3),new T.MeshBasicMaterial({color:'#ffdb94',toneMapped:false}),lampPositions.length);
  const tmp=new T.Object3D(),color=new T.Color();
  lampPositions.forEach(([x,y,z],i)=>{tmp.position.set(x,y,z);tmp.updateMatrix();lamps.setMatrixAt(i,tmp.matrix);});
  // A warm pool beneath each luminaire keeps the ring road readable at night.
  const lightCanvas=document.createElement('canvas');
  lightCanvas.width=lightCanvas.height=64;
  const lightCtx=lightCanvas.getContext('2d'),falloff=lightCtx.createRadialGradient(32,32,0,32,32,32);
  falloff.addColorStop(0,'rgba(255,211,148,.86)');falloff.addColorStop(.35,'rgba(255,209,150,.41)');
  falloff.addColorStop(1,'rgba(255,208,151,0)');lightCtx.fillStyle=falloff;lightCtx.fillRect(0,0,64,64);
  const lightMap=new T.CanvasTexture(lightCanvas);lightMap.colorSpace=T.SRGBColorSpace;
  const glowMat=new T.MeshBasicMaterial({map:lightMap,blending:T.AdditiveBlending,transparent:true,depthWrite:false,toneMapped:false});
  const glows=new T.InstancedMesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),glowMat,lampPositions.length);
  lampPositions.forEach(([x,y,z],i)=>{
    tmp.position.set(x,Y+.205,z);tmp.scale.set(6.9,1,6.9);tmp.updateMatrix();glows.setMatrixAt(i,tmp.matrix);
  });
  lamps.visible=glows.visible=false;group.add(lamps,glows);
  const cars=[],people=[];
  const paints=['#e5e4d7','#eaecdb','#728c96','#a77b62','#f1eedd','#729b9f','#c0bdb2','#7f8b82'];
  const coats=['#b78e74','#8a9e9c','#8792a5','#d9c7ad','#b97460','#889479','#d3b17a','#657c88'];
  const skin=['#bd9b7c','#ceac8e','#dbb89b','#b5977a','#ac866b'];
  for(let i=0;i<28;i++) {
    const lane=i%5===0?pathSampler(roads[1+i%3].pts,false):road;
    const bus=i%10===0;
    cars.push({route:lane,dist:rand()*lane.length,sign:i%2?1:-1,speed:1.5+rand()*1.3,bus,tint:paints[i%8]});
  }
  for(let i=0;i<72;i++){
    const r=i%3===0?spine:quay;
    people.push({route:r,dist:rand()*r.length,sign:i%2?-1:1,speed:.21+rand()*.14,offset:i%3===0?-.46+rand()*.9:.98+rand()*1.15,
      shirt:coats[i%8],skin:skin[i%5],h:.78+rand()*.26,id:i});
  }
  function dyn(geometry,n,name) {
    const mesh=new T.InstancedMesh(geometry,new T.MeshLambertMaterial({color:0xffffff}),n);
    mesh.name=name;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.frustumCulled=false;
    group.add(mesh);return mesh;
  }
  const carBody=dyn(new T.BoxGeometry(1,1,1),cars.length,'车辆车身'),carCab=dyn(new T.BoxGeometry(1,1,1),cars.length,'车窗'),carCap=dyn(new T.BoxGeometry(1,1,1),cars.length,'车顶');
  const heads=dyn(new T.SphereGeometry(1,6,4),people.length,'行人头部'),shirts=dyn(new T.CylinderGeometry(.86,1,1,5),people.length,'行人衣服'),feet=dyn(new T.BoxGeometry(1,1,1),people.length*2,'行人步态');
  cars.forEach((car,i)=>{carBody.setColorAt(i,color.set(car.tint));carCap.setColorAt(i,color.set(car.tint));carCab.setColorAt(i,color.set('#687c80'));});
  people.forEach((p,i)=>{heads.setColorAt(i,color.set(p.skin));shirts.setColorAt(i,color.set(p.shirt));feet.setColorAt(i*2,color.set('#54655f'));feet.setColorAt(i*2+1,color.set('#54655f'));});
  function pose(mesh,i,x,y,z,sx,sy,sz,a=0){tmp.position.set(x,y,z);tmp.rotation.set(0,a,0);tmp.scale.set(sx,sy,sz);tmp.updateMatrix();mesh.setMatrixAt(i,tmp.matrix);}
  // Delivery routes on open streets reverse at the terminal plaza.
  function step(v,dt) {
    v.dist+=v.speed*v.sign*dt;
    if(v.route===road||v.route===quay){v.dist=(v.dist+v.route.length)%v.route.length;}
    else if(v.dist>=v.route.length-.5||v.dist<.5){v.sign*=-1;v.dist=Math.max(.51,Math.min(v.route.length-.51,v.dist));}
  }
  let elapsed=0;
  function update(dt,time,night) {
    lamps.visible=glows.visible=night>.06;glowMat.opacity=night*.49;elapsed+=dt;
    if(elapsed<1/22&&dt!==0)return;
    for(let i=0;i<cars.length;i++){
      const c=cars[i];step(c,elapsed);
      const p=c.route.at(c.dist,-c.sign*.92),a=p.angle+(c.sign<0?Math.PI:0);
      const l=c.bus?2.57:1.58,w=c.bus?.83:.69,h=c.bus?.51:.29;
      pose(carBody,i,p.x,Y+.13+h*.5+.16,p.z,w,h,l,a);
      const dx=.09*p.dx*c.sign,dz=.09*p.dz*c.sign;
      pose(carCab,i,p.x-dx,Y+.28+h+.11,p.z-dz,w*.88,.22,l*(c.bus?.92:.63),a);
      pose(carCap,i,p.x-dx,Y+.28+h+.24,p.z-dz,w*.86,.055,l*(c.bus?.91:.54),a);
    }
    for(let i=0;i<people.length;i++){
      const g=people[i];step(g,elapsed);
      const p=g.route.at(g.dist,g.offset),a=p.angle,h=g.h,y=Y+(g.route===spine?.105:.045);
      pose(heads,i,p.x,y+h*.87,p.z,h*.11,h*.13,h*.105);
      pose(shirts,i,p.x,y+h*.58,p.z,h*.14,h*.35,h*.11,a);
      for(const side of [-1,1]){
        const u=side*h*.08,f=side*Math.sin(time*4.5+i)*.055;
        pose(feet,i*2+(side===1?1:0),p.x+u*p.dz+f*p.dx,y+h*.216,p.z-u*p.dx+f*p.dz,h*.09,h*.42,h*.09,a);
      }
    }
    [carBody,carCab,carCap,heads,shirts,feet].forEach(m=>{m.instanceMatrix.needsUpdate=true;});
    elapsed=0;
  }
  update(0,0,0);return update;
}

export function buildLandscape(T,scene) {
  const rand=rng(214521),group=new T.Group();group.name='海岸、绿脊与城市';scene.add(group);
  const outline=route(T,islandKnots,true,160),mainland=route(T,mainlandKnots,true,215);
  const oceanUpdate=makeBay(T,group,[outline,mainland]);
  const b=batches(T,group);
  coast(T,b,outline);
  const {roadDefs,walks}=parkDesign(T,b,outline,rand);
  const solids=siteSolids();
  const flora=siteLife(T,b,outline,roadDefs,walks,rand,solids);
  const {bridge,bridgeHeight}=buildingsAndBridge(T,b,mainland,outline,flora,rand,solids);
  ridges(T,b,rand);waterfront(T,b,outline,rand);
  const lifeUpdate=mobiles(T,group,flora,roadDefs,walks,rand,b);b.finish();
  return {group,outline,mapRoads:[...roadDefs.map(r=>r.loop?[...r.pts,r.pts[0]]:r.pts),bridge],spine:walks[0].pts,
    contains(x,z){
      if(inPolygon(x,z,outline)||bridgeHeight(x,z)!==null)return true;
      return z>=-270 && x>=-360 && x<=350 && inPolygon(x,z,mainland);
    },
    walkHeight(x,z){return bridgeHeight(x,z)??Y+.18;},
    isSolid:solids.hit,
    update(dt,time,nightFactor,weather){oceanUpdate(time,nightFactor,weather);lifeUpdate(dt,time,nightFactor);}
  };
}
