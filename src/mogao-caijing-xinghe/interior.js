function painted(cv){const m=tex(cv);return M('#ffffff',{map:m,emissive:'#8f745a',emissiveMap:m,emissiveIntensity:.40})}
const plaster=M('#926d52'),rim=M('#825840'),threshold=M('#b79669'),floorMat=M('#9d805f'),bronze=M('#805b35',{metalness:.24});
const south=painted(mural('side')),north=painted(mural('side')),west=painted(mural('west')),east=painted(mural('east')),slope=painted(mural('slope'));
box(inside,0,-.071,-7,8,.14,15,floorMat).receiveShadow=true;
for(const s of [-1,1]){box(inside,s*.99,1.35,-2.5,.18,2.7,5,plaster).castShadow=true;quad(inside,[[s*4,0,-5],[s*4,0,-13],[s*4,4.2,-13],[s*4,4.2,-5]],s===1?south:north)}
box(inside,0,2.79,-2.5,1.98,.18,5,plaster);
function segment(x1,x2,y1,y2,z,mat){quad(inside,[[x1,y1,z],[x2,y1,z],[x2,y2,z],[x1,y2,z]],mat,[(x1+4)/8,y1/4.2,(x2+4)/8,y1/4.2,(x2+4)/8,y2/4.2,(x1+4)/8,y2/4.2])}
for(const [z,dx,lo,hi,mat] of [[-5,.9,0,2.7,east],[-13,1.6,.8,3.9,west]]){segment(-4,-dx,0,4.2,z,mat);segment(dx,4,0,4.2,z,mat);segment(-dx,dx,hi,4.2,z,mat);if(lo)segment(-dx,dx,0,lo,z,mat)}
for(const s of [-1,1])box(inside,s*1.63,2.32,-13.8,.09,3.1,1.6,rim);box(inside,0,.75,-13.8,3.2,.10,1.6,threshold);box(inside,0,3.96,-13.8,3.2,.13,1.6,rim);
const niche=canvas(672,626),nc=niche.getContext('2d');nc.fillStyle=C.rust;nc.fillRect(0,0,672,626);ellipse(nc,336,340,232,261,C.jade,C.gold);for(let i=0;i<21;i++){nc.save();nc.translate(336,323);nc.rotate((i-10)*.133);ink(nc,'M-20 -205 Q-20 -239 2 -267 Q-3 -245 18 -221 L21 -198Z',i%2?C.gold:C.milk,C.red,2);nc.restore()}ellipse(nc,336,318,166,188,C.red,C.milk);ellipse(nc,336,286,101,125,C.gold,C.ink);aged(nc,672,626);quad(inside,[[-1.6,.8,-14.6],[1.6,.8,-14.6],[1.6,3.9,-14.6],[-1.6,3.9,-14.6]],painted(niche));
const bm=grp(inside);bm.position.set(0,.8,-13.71);const robe=M('#ac7757'),skin=M('#d1a77e'),hair=M('#514138'),lining=M('#a88e67');
function oval(g,x,y,z,rx,ry,rz,m){const o=mesh(g,new T.SphereGeometry(1,32,22),m,x,y,z);o.scale.set(rx,ry,rz);return o}
lathe(bm,0,0,0,[[.74,0],[.85,.08],[.82,.19],[.70,.27],[.79,.33],[.72,.41]],M('#797e61'));
oval(bm,0,.54,.04,.79,.24,.44,robe);lathe(bm,0,.50,0,[[.63,0],[.54,.25],[.46,.52],[.52,.78],[.45,.95],[.22,1.06],[.17,1.21]],robe);
const face=canvas(512,256),fc=face.getContext('2d');fc.fillStyle='#cca47c';fc.fillRect(0,0,512,256);for(const s of [-1,1]){let x=128+s*27;ink(fc,`M${x-13} 113q12 -6 25 0 M${x-13} 122q12 6 24 -1`,null,'#634b39',2.8)}ink(fc,'M128 123q-5 16 -3 18q4 4 10 0 M117 154q12 5 24 -1',null,'#946546',2.2);ellipse(fc,128,110,2.8,2.8,C.red);
oval(bm,0,1.91,0,.36,.45,.31,painted(face));oval(bm,0,2.20,-.035,.376,.26,.32,hair);oval(bm,0,2.47,-.06,.17,.16,.16,hair);
for(const s of [-1,1]){oval(bm,s*.34,1.86,.01,.057,.135,.067,skin);const a=oval(bm,s*.40,1.12,.08,.135,.39,.15,robe);a.rotation.z=-s*.26;oval(bm,s*.24,.83,.31,.26,.088,.12,skin)}
function stroke3(g,points,width,material){return mesh(g,new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p))),16,width,7,false),material)}
for(let i=0;i<7;i++)stroke3(bm,[[-.43,1.39-i*.07,.15],[-.17,1.15-i*.072,.41],[.09,1.03-i*.08,.45],[.32,1.03-i*.07,.31]],.009,lining);
const lamp=grp(inside);lamp.position.set(0,0,-11.73);lathe(lamp,0,0,0,[[.34,0],[.34,.09],[.21,.17],[.095,.24],[.075,.91],[.20,.98],[.27,1.03],[.31,1.16],[.25,1.18]],bronze);
const ember=new T.MeshBasicMaterial({color:'#ffdd87'}),flame=oval(lamp,0,1.24,0,.055,.13,.055,ember),fire=new T.PointLight(0xffa75a,8,9,1.4);fire.position.set(0,1.45,-11.6);inside.add(fire);
const glowCv=canvas(128,128),gc=glowCv.getContext('2d'),grad=gc.createRadialGradient(64,64,0,64,64,64);grad.addColorStop(0,'#ffdc9ef5');grad.addColorStop(.14,'#ffc76e75');grad.addColorStop(.55,'#e7923f22');grad.addColorStop(1,'#b85d2500');gc.fillStyle=grad;gc.fillRect(0,0,128,128);const glowMap=tex(glowCv);
function glow(g,x,y,z,scale){const sp=new T.Sprite(new T.SpriteMaterial({map:glowMap,transparent:true,blending:T.AdditiveBlending,depthWrite:false}));sp.position.set(x,y,z);sp.scale.setScalar(scale);g.add(sp);return sp}
glow(lamp,0,1.24,0,1.3);const lamps=[];for(const s of [-1,1])for(let i=0;i<4;i++){const g=grp(inside);g.position.set(s*3.66,0,-6.0-i*1.92);lathe(g,0,0,0,[[.21,0],[.17,.09],[.10,.19],[.18,.23]],bronze);oval(g,0,.28,0,.039,.077,.039,ember);lamps.push(glow(g,0,.29,0,.87))}
const moonBeam=mesh(inside,new T.ConeGeometry(.92,5.4,24,1,true),new T.MeshBasicMaterial({color:'#b6cad1',transparent:true,opacity:.035,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide}),0,1.42,-2.48);moonBeam.rotation.x=-1.47;
const corners=[[-4,-5],[4,-5],[4,-13],[-4,-13]],top=corners.map(([x,z])=>[x*.4375,-9+(z+9)*.4375]);for(let i=0;i<4;i++){const j=(i+1)%4,a=corners[i],b=corners[j],c=top[j],d=top[i];quad(inside,[[a[0],4.2,a[1]],[b[0],4.2,b[1]],[c[0],7,c[1]],[d[0],7,d[1]]],slope,[0,0,1,0,.719,1,.281,1])}
const cf=coffer(),cfMat=painted(cf),center=grp(inside);function ceilingPiece(x1,x2,z1,z2,y,mat){function uv(x,z){return [(x+1.75)/3.5,(-z+1.75)/3.5]}return quad(mat===cfMat?center:inside,[[x1,y,-9+z1],[x2,y,-9+z1],[x2,y,-9+z2],[x1,y,-9+z2]],mat,[...uv(x1,z1),...uv(x2,z1),...uv(x2,z2),...uv(x1,z2)])}
const frameMat=painted(cf);for(const [a,b,c,d] of [[-1.75,-1.05,-1.75,1.75],[1.05,1.75,-1.75,1.75],[-1.05,1.05,-1.75,-1.05],[-1.05,1.05,1.05,1.75]])ceilingPiece(a,b,c,d,7,frameMat);
for(const s of [-1,1]){box(inside,s*1.075,7.175,-9,.05,.35,2.15,rim);box(inside,0,7.175,-9+s*1.075,2.14,.35,.05,rim)}ceilingPiece(-1.05,1.05,-1.05,1.05,7.35,cfMat);cfMat.transparent=true;
const figures=[],ribbons=[];for(let i=0;i<4;i++){const m=new T.MeshBasicMaterial({map:tex(apsara(i)),transparent:true,depthWrite:false,side:T.DoubleSide});const body=mesh(inside,new T.PlaneGeometry(1.47,1),m);figures.push(body);const pair=[];for(let j=0;j<2;j++){const geo=new T.BufferGeometry(),n=42,pos=new Float32Array(n*6),ind=[];for(let k=0;k<n-1;k++){const l=k*2;ind.push(l,l+1,l+2,l+1,l+3,l+2)}geo.setAttribute('position',new T.BufferAttribute(pos,3));geo.setIndex(ind);const strip=mesh(inside,geo,new T.MeshBasicMaterial({color:j?'#b65344':'#d8af78',side:T.DoubleSide,transparent:true,opacity:.86,depthWrite:false}));strip.frustumCulled=false;pair.push(strip)}ribbons.push(pair)}
const petals=[];for(let i=0;i<53;i++)petals.push(oval(inside,0,0,0,.037,.011,.059,new T.MeshBasicMaterial({color:i%3?'#bf7163':'#d1a875'})));

