const T=window.THREE;
let seed=71843;
function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
const range=(a,b)=>a+(b-a)*rand(),pick=arr=>arr[Math.floor(rand()*arr.length)],TAU=Math.PI*2;
const v=(x,y,z)=>new T.Vector3(x,y,z);
const scene=new T.Scene(), groups=new Map(), dummy=new T.Object3D(), up=v(0,1,0);
const unit={box:new T.BoxGeometry(),ball:new T.IcosahedronGeometry(1,0),round:new T.IcosahedronGeometry(1,1),trunk:new T.CylinderGeometry(.65,1,1,7),rod:new T.CylinderGeometry(1,1,1,8),cone:new T.ConeGeometry(1,1,8)};
function stamp(type,x,y,z,sx,sy,sz,color,rx=0,ry=0,rz=0){
 dummy.position.set(x,y,z);dummy.rotation.set(rx,ry,rz);dummy.scale.set(sx,sy,sz);dummy.updateMatrix();record(type,color);
}
function record(type,color){if(!groups.has(type))groups.set(type,[]);groups.get(type).push([dummy.matrix.clone(),new T.Color(color)]);}
function stick(a,b,r,col,type='trunk'){const d=b.clone().sub(a);dummy.position.copy(a).lerp(b,.5);dummy.quaternion.setFromUnitVectors(up,d.clone().normalize());dummy.scale.set(r,d.length(),r);dummy.updateMatrix();record(type,col);}
function flush(parent=scene){for(const [key,items] of groups){
 const material=new T.MeshStandardMaterial({roughness:.9,flatShading:true});const batch=new T.InstancedMesh(unit[key],material,items.length);
 items.forEach(([m,c],i)=>{batch.setMatrixAt(i,m);batch.setColorAt(i,c)});parent.add(batch);
 }groups.clear();}
function mesh(geo,color,x=0,y=0,z=0,parent=scene,unlit=false){
 const mat=unlit?new T.MeshBasicMaterial({color}):new T.MeshStandardMaterial({color,roughness:.83,flatShading:true});
 const obj=new T.Mesh(geo,mat);obj.position.set(x,y,z);parent.add(obj);return obj;
}
function box(x,y,z,w,h,d,col,parent=scene,unlit=false){return mesh(new T.BoxGeometry(w,h,d),col,x,y,z,parent,unlit)}
function resizePerspective(renderer,camera){renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()}
function lit(sky,ground,power,sun,sunpower,dir){scene.add(new T.HemisphereLight(sky,ground,power));const l=new T.DirectionalLight(sun,sunpower);l.position.copy(dir);scene.add(l);return l}
const $=s=>document.querySelector(s);

const render=new T.WebGLRenderer({canvas:$('canvas'),antialias:true,powerPreference:'high-performance'});render.setPixelRatio(Math.min(devicePixelRatio,1.35));render.shadowMap.enabled=true;render.shadowMap.type=T.PCFSoftShadowMap;
const camera=new T.PerspectiveCamera(65,1,.065,305);const sun=lit('#fff4e1','#b2a9ba',.85,'#fff1d0',1.1,v(-44,68,37));sun.castShadow=true;Object.assign(sun.shadow.camera,{left:-70,right:70,bottom:-66,top:66,near:.2,far:190});sun.shadow.camera.updateProjectionMatrix();sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.0003;sun.shadow.normalBias=.045;const hemi=scene.children.find(o=>o.isHemisphereLight);scene.fog=new T.FogExp2('#b9d1de',.008);
const cv=$('canvas');const cube=(...a)=>stamp('box',...a);const tube=(a,b,r,c)=>stick(a,b,r,c,'rod');const colliders=[];
function solid(x,z,w,d){colliders.push({x,z,w:w*.5,d:d*.5})}
function texture(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const tex=new T.CanvasTexture(c);tex.anisotropy=Math.min(6,render.capabilities.getMaxAnisotropy());return tex}
const signCache=new Map();
function sign(texts,x,y,z,w,h,ry=0,bg='#f5ebd3',fg='#273b42',parent=scene){let key=JSON.stringify([texts,bg,fg]);let mat=signCache.get(key);if(!mat){
 const tex=texture(768,240,(c,W,H)=>{c.fillStyle=bg;c.fillRect(0,0,W,H);c.strokeStyle=fg;c.lineWidth=3;c.strokeRect(9,9,W-18,H-18);c.textAlign='center';c.textBaseline='middle';c.fillStyle=fg;
 const lines=Array.isArray(texts)?texts:[texts];if(lines.length===1){c.font='bold 99px "Hiragino Mincho ProN",serif';c.fillText(lines[0],W/2,122,W-46)}else{c.font='bold 85px "Hiragino Mincho ProN",serif';c.fillText(lines[0],W/2,82,W-45);c.font='bold 32px Georgia';c.fillText(lines[1],W/2,155,W-50);if(lines[2]){c.font='23px monospace';c.fillText(lines[2],W/2,203,W-50)}}});
 mat=new T.MeshStandardMaterial({map:tex,roughness:1,side:T.DoubleSide});signCache.set(key,mat)}const m=new T.Mesh(new T.PlaneGeometry(w,h),mat);m.position.set(x,y,z);m.rotation.y=ry;parent.add(m);return m}
function paintedGround(x,z,w,d,color,y=.014){cube(x,y,z,w,.028,d,color)}
const roads='#68767e';paintedGround(0,0,290,275,'#93a281',-.07);paintedGround(0,0,9.7,124,roads);paintedGround(0,17,61,5.5,roads);
const paving=texture(512,512,(c,w,h)=>{c.fillStyle='#c1beb0';c.fillRect(0,0,w,h);for(let y=0;y<4;y++)for(let x=0;x<4;x++){c.fillStyle=pick(['#d1cdbd','#cfcbba','#d6d0c0','#cac7ba']);c.fillRect(x*128+2,y*128+2,124,124)}for(let i=0;i<3500;i++){c.fillStyle=rand()>.5?'#9b958520':'#fffbed27';c.fillRect(rand()*w,rand()*h,2,2)}});paving.wrapS=paving.wrapT=T.RepeatWrapping;paving.repeat.set(2,57);
for(const side of [-1,1]){const walk=box(side*6.35,.10,-3.3,3.1,.21,113,'#ffffff');walk.material.map=paving;walk.receiveShadow=true;
 for(let i=0;i<4;i++)cube(side*6.15+i*.055,.22,-3.3,.035,.027,112,'#ddbd60');
 cube(side*4.73,.092,-3.3,.16,.16,113,'#b9b9ac');cube(side*4.39,.039,-3.3,.115,.016,111,'#f1eee1');for(let z=-55;z<50;z+=3.4){cube(side*4.58,.043,z,.19,.027,.56,'#48565b');for(let i=0;i<7;i++)cube(side*4.58,.062,z-.24+i*.075,.16,.015,.022,'#879397')}}
for(let z=-55;z<56;z+=7)if(Math.abs(z-17)>4&&Math.abs(z+32)>5)cube(0,.038,z,.13,.018,3.3,'#f1ebd6');for(const z of [12.6,21.5,-25.2])for(let x=-4.08;x<4.35;x+=.97)cube(x,.041,z,.54,.02,2.3,'#ebe8d9');
const shopnames=[['花霞書房','HANAGASUMI BOOKS'],['灯町珈琲','TOMACHI COFFEE'],['渚の洋品店','NAGISA CLOTHIERS'],['鈴枝青果','SUZUE GREENGROCER'],['朝糸ベーカリー','ASAITO BAKERY'],['月庭薬房','TSUKINIWA APOTHECARY'],['風鈴理髪店','FURIN BARBER'],['白芽雑貨','SHIROME GENERAL'],['小町自転車','KOMACHI CYCLES'],['桃窓花店','MOMOMADO FLOWERS'],['春帆茶舗','HARUHO TEA'],['麦島食堂','MUGISHIMA DINER'],['薄雲写真館','USUGUMO PHOTO'],['灯影ラーメン','HOKAGE NOODLES'],['夕凪文庫','YUNAGI BOOKS'],['菫音洋菓子','SUMINE PATISSERIE'],['森里陶器','MORISATO CERAMICS'],['葉音食料市','HAOTO MARKET'],['雲雀菓寮','HIBARI SWEETS'],['千雨傘店','CHISAME UMBRELLAS'],['双葉琴房','FUTABA MUSIC'],['三日月文具','MIKAZUKI PAPERS'],['波織布店','NAMIORI TEXTILES'],['灯川時計舗','HIKAWA CLOCKS']];
const windows=[],nights=[],spinners=[],awningCols=['#bb6c60','#4a9091','#647995','#c9964f','#709078','#ad7680'],walls=['#e8d6bc','#d8dcca','#e4caba','#e5dfc5','#becfd1','#e4d2c6'];
function placeWindow(x,y,z,w,h,d){cube(x,y,z,w,h,d,'#5f7680');windows.push([x,y,z,w,h,d])}
const posZ=[-23,-16.7,-10.4,-4.1,2.2,8.5,25,31.3,37.6,43.9,50.2,56.5];
for(let row=0;row<2;row++){const s=row?1:-1,face=-s,rot=face*Math.PI/2;for(let i=0;i<12;i++){let n=row*12+i,z=posZ[i],front=s*8.2,w=range(5.66,6.14),h=range(5.6,8),acol=awningCols[(i+row*2)%6],wall=walls[(i*3+row+i%2)%6];
 const local=(depth,y,along,depthSize,height,width,color)=>cube(front+s*depth,y,z+along,depthSize,height,width,color);
 solid(front+s*2.65,z,5.25,w);local(3.26,h/2,0,4.13,h,w,wall);local(.53,1.73,-w/2+.1,1.43,3.46,.22,wall);local(.53,1.73,w/2-.1,1.43,3.46,.22,wall);local(.56,3.31,0,1.61,.36,w,wall);
 local(1.08,1.39,0,.08,2.51,w-.49,'#485b61');for(let p=-1;p<=1;p++){local(1.025,1.49,p*w*.265,.047,1.69,w*.21,p===0?'#788c90':'#9aafb1');local(.99,1.02,p*w*.265,.045,.048,w*.211,'#cccebc')}
 for(let side of [-1,1]){local(.86,1.36,side*(w/2-.31),.18,2.64,.14,'#766557');local(.18,.24,side*1.72,.65,.09,1.5,'#a48668')}
 local(2.65,h-.15,0,5.4,.24,w+.24,'#828b87');local(2.65,h+.035,0,5.55,.12,w+.37,'#727d7c');
 for(let k=-1;k<=1;k++){let zz=z+k*w*.29;cube(front+s*1.09,h-1.38,zz,.07,1.43,w*.224,'#eee5ce');placeWindow(front+s*1.04,h-1.38,zz,.045,1.21,w*.196);cube(front+s*1.005,h-1.38,zz,.037,1.24,.055,'#b7b9ad');}
 local(.52,4.25,0,.99,.15,w-.55,'#b9afa2');local(.05,4.77,0,.065,.065,w-.54,'#687a79');for(let k=-4;k<=4;k++)local(.055,4.53,k*.51,.041,.51,.04,'#738382');
 for(let j=0;j<3;j++){local(.13,4.69,-1+j*.51,.05,.48,.38,pick(['#d9c4b4','#a7b7c6','#eee7d4']));}
 local(1.04,h-.57,w*.33,.31,.48,.78,'#bcbaad');for(let j=0;j<6;j++)local(.871,h-.7+j*.05,w*.33,.022,.018,.55,'#88918b');
 tube(v(front+s*3,h,z+.5),v(front+s*3,h+1.76,z+.5),.028,'#677076');for(let j=0;j<5;j++)tube(v(front+s*(2.67+j*.14),h+1.39+j*.038,z+.12),v(front+s*(2.67+j*.14),h+1.39+j*.038,z+.89),.019,'#647078');
 local(-.15,3.56,0,.32,.99,w*.96,'#6e7165');sign([shopnames[n][0],shopnames[n][1],'TEL 000 - 41'+String(n).padStart(2,'0')+' - 0268'],front-s*.325,3.55,z,w*.91,.93,rot,i%3===0?acol:'#f8edd1',i%3===0?'#fff3db':'#464641');
 for(let k=0;k<14;k++){let zz=z-w/2+(k+.5)*w/14,c=k%2===0?acol:'#f5e8c9';cube(front-s*.56,2.83,zz,1.48,.082,w/14,c,0,0,s*.20);cube(front-s*1.24,2.56,zz,.07,.21,w/14,c);stamp('ball',front-s*1.24,2.48,zz,.043,.11,w/28,c)}
 local(-.48,3.67,w*.42,1.02,.08,.08,'#6f695c');const flagx=front-s*.91;cube(flagx,3.21,z+w*.42,.72,.89,.11,acol);sign(shopnames[n][0].slice(0,2),flagx,3.21,z+w*.42+.06,.66,.64,0,acol,'#fff1d7');
 let xx=front-s*.68,zz=z-w*.31;
 if(n%4===0||n%4===1){for(let j=0;j<2;j++){cube(xx,.53,zz+j*.8,.65,.49,.71,'#9f7855');for(let q=0;q<8;q++)stamp('ball',xx+range(-.26,.26),.84+rand()*.08,zz+j*.8+range(-.27,.27),.095,.089,.095,pick(n%4?['#eeb8b9','#d89d78','#b0ae69']:['#d99753','#b76341','#b3ad5f']))}}
 else if(n%4===2){for(let j=0;j<3;j++){cube(xx,.43+j*.27,zz+j*.058,.5,.06,.77,'#7a6756');for(let k=0;k<4;k++)cube(xx-.03,.54+j*.27,zz-.25+k*.16+j*.058,.28,.21,.13,pick(['#aa6b60','#6a8b8d','#eac88a','#9b9e65']))}}
 else{local(-.74,.57,-1.2,.6,.63,1.14,'#82725f');local(-.74,.98,-1.2,.62,.18,1.18,'#c3cebd');for(let k=0;k<5;k++)stamp('ball',xx,.95,zz+k*.18,.14,.11,.11,'#d6a162')}
 if(n===6||n===14){let pole=mesh(new T.CylinderGeometry(.13,.13,.78,14), '#ffffff',xx,1.57,zz);pole.material.map=texture(64,128,(c)=>{c.fillStyle='#e8e6d8';c.fillRect(0,0,64,128);for(let a=-3;a<9;a++){c.strokeStyle=a%2?'#bb4f58':'#608aa2';c.lineWidth=8;c.beginPath();c.moveTo(-8,a*24);c.lineTo(82,a*24-40);c.stroke()}});spinners.push(pole)}
 }}
// Wires hang in catenary-like segments above the sidewalks.
for(const side of [-1,1]){for(let z=-50;z<=56;z+=13.2){let x=side*7.45;stamp('trunk',x,4.5,z,.14,9,.14,'#79746a');cube(x,8.1,z,2.08,.1,.13,'#62676a');
 for(let i=0;i<4;i++){let xx=x-.76+i*.47;stamp('rod',xx,8.27,z,.085,.19,.085,'#aab5ab');for(let k=0;k<5;k++){let a=k/5,b=(k+1)/5;stick(v(xx,8.35-.57*Math.sin(a*Math.PI),z+13.2*a),v(xx,8.35-.57*Math.sin(b*Math.PI),z+13.2*b),.019,'#555f67','rod')}}
 let xx=side*5.25;stamp('rod',xx,2.76,z+.66,.065,5.1,.065,'#53726f');tube(v(xx,5.25,z+.66),v(xx-side*.68,5.25,z+.66),.056,'#577a76');stamp('round',xx-side*.69,5.04,z+.66,.18,.24,.18,'#f8edcb');nights.push([xx-side*.69,5.04,z+.66]);cube(xx+.24,4.03,z+.66,.48,1.16,.06,pick(['#a95d70','#74989c']));sign('桜祭',xx+.24,4.05,z+.699,.44,.62,0,'#b56b7c','#fff0d4');
 }}
for(let z of [-20,0,27,48])for(let i=0;i<=14;i++){let x=-6.8+i*.97,y=6+.85*(x/6.8)**2;tube(v(x,y,z),v(x+.97,6+.85*((x+.97)/6.8)**2,z),.025,'#6a7067');if(i%2===0){stamp('round',x,y-.32,z,.19,.25,.19,i%4?'#e5c8ab':'#c97877');cube(x,y-.57,z,.14,.05,.14,'#68554c');nights.push([x,y-.32,z])}}
for(const s of [-1,1]){const x=s*4.95,z=16.4+s*3.5;stamp('rod',x,1.43,z,.045,2.8,.045,'#9ca5a1');const tr=mesh(new T.CircleGeometry(.49,3),'#af4856',x,2.72,z);tr.rotation.z=Math.PI;sign('止まれ',x,2.68,z+.012,.53,.18,0,'#b54c54','#fff5dc')}
stamp('rod',5.18,1.67,11.6,.055,2.99,.055,'#728176');sign(['花霞通り','BUS STOP'],5.18,2.7,11.6,.83,.56,0,'#e6efdb','#4d7261');cube(5.6,.58,10.6,.54,.13,1.75,'#98806b');


for(const rz of [-30,-37]){paintedGround(0,rz,156,2.93,'#9a998f',.009);for(let x=-77;x<78;x+=.7)cube(x,.083,rz,.24,.095,2.41,'#80766c');for(const s of [-1,1])cube(0,.167,rz+s*.86,156,.13,.096,'#78838c')}
paintedGround(0,-33.5,8.8,11.8,'#777f82',.189);
for(let x=-65;x<75;x+=14){for(const z of [-40,-27.8])stamp('rod',x,3.72,z,.095,7.45,.095,'#91968f');cube(x,7.27,-33.9,.14,.17,12.5,'#7f8987');for(let z of [-30,-37])tube(v(x,5.92,z),v(x+14,5.92,z),.023,'#5e656a')}
cube(18,.63,-33.5,29,1.15,3.87,'#a29f91');cube(18,1.23,-33.5,29.15,.11,3.91,'#d4d1be');for(const z of [-35.22,-31.78])cube(18,1.30,z,29,.04,.21,'#d8b864');
for(let i=0;i<7;i++)cube(3.3-i*.4,(7-i)*.09,-33.5,.43,(7-i)*.18,1.82,'#cbc6b5');
for(let x=7;x<33;x+=5.8){cube(x,2.59,-33.5,.16,2.63,.17,'#80a29e');cube(x,3.87,-33.5,.14,.15,3.2,'#73928d');cube(x+.9,1.8,-33.4,2.05,.11,.59,'#a1835d');for(const d of [-.76,.76])cube(x+.9+d,1.54,-33.4,.088,.53,.31,'#7f857c')}
cube(18.2,4,-33.5,26.5,.17,3.91,'#7c9994');cube(18.2,3.86,-31.58,26.5,.23,.13,'#acc2b3');sign(['桜ヶ丘','SAKURAGAOKA'],13,2.72,-32.72,3.8,.86,0,'#e8ead6','#447a71');
cube(24.2,2.2,-33.15,.93,1.82,.73,'#b96662');for(let i=0;i<3;i++)for(let j=0;j<4;j++)cube(23.91+j*.18,2.66-i*.29,-32.765,.12,.22,.05,pick(['#f3ce86','#dce6cf','#91b5bd']));sign('飲料',24.2,1.76,-32.76,.64,.29,0,'#a85e5e','#fff0da');
flush();const train=new T.Group();scene.add(train);for(const cc of [-4.18,4.18]){const body='#dce3d6',strip='#527d76';cube(cc,1.04,0,8.08,.86,2.1,body);cube(cc,1.24,0,8.12,.22,2.13,strip);cube(cc,2.69,0,8.1,.18,2.14,body);cube(cc,2.86,0,8.16,.16,2.22,'#899d99');
 for(const side of [-1,1]){for(let i=0;i<9;i++)cube(cc-3.93+i*.98,2.03,side*1.01,.09,1.12,.12,body);for(let j=0;j<7;j++)cube(cc-3+j,1.43,side*.66,.81,.2,.38,'#a48687');for(let j=0;j<12;j++){let x=cc-3.59+j*.65;cube(x,2.54,side*.67,.017,.22,.017,'#aaa695');let ring=mesh(new T.TorusGeometry(.068,.012,4,9),'#b8b4a2',x,2.38,side*.67,train)}
 let win=box(cc,2.04,side*1.018,7.94,1.07,.025,'#bad3d8',train);win.material.transparent=true;win.material.opacity=.26;win.material.depthWrite=false}
 for(const side of [-1,1]){cube(cc+side*4.01,1.86,0,.14,1.72,2.04,body);cube(cc+side*4.095,2.09,0,.028,.73,1.79,'#68818a');for(const z of [-.75,.75])cube(cc+side*4.11,1.43,z,.05,.17,.27,'#fff1ab')}
 for(const x of [-2.66,2.66])cube(cc+x,.55,0,1.28,.49,1.95,'#4b5358')}
 // Flush train stamps into their own local group after the static railway is committed below.


flush(train);train.position.z=-30;
const gates=[],signals=[];
for(const [x,z,s] of [[-4,-26.8,1],[4,-39.9,-1]]){cube(x,1.82,z,.21,3.64,.21,'#444b4f');for(let k=0;k<8;k++)cube(x,.33+k*.42,z,.22,.22,.22,'#e6bc57');
 for(const angle of [-.64,.64])cube(x,3.51,z,.14,1.2,.12,'#eac25a',0,0,angle);const arm=new T.Group();arm.position.set(x,1.1,z);scene.add(arm);for(let j=0;j<12;j++)box(s*(j+.5)*.52,0,0,.52,.11,.13,j%2?'#464b45':'#e3ba50',arm);gates.push([arm,s]);
 for(const j of [-1,1]){stamp('round',x+j*.27,2.83,z,.24,.24,.15,'#363d41');const q=mesh(unit.round,'#8d4442',x+j*.27,2.84,z+.125);q.scale.set(.165,.165,.055);signals.push([q,j])}}
paintedGround(25,16,18.7,14,'#c3bcab');for(let i=0;i<16;i++){let a=i/16*TAU;cube(25+Math.sin(a)*2.75,.62,16+Math.cos(a)*2.75,1.02,.12,.48,'#9e7858',0,a,0);cube(25+Math.sin(a)*2.75,.32,16+Math.cos(a)*2.75,.2,.53,.28,'#8c8d7d')}
sign(['百年桜','CENTENNIAL CHERRY'],23.4,1.17,18.5,1.56,.49,0,'#e9debd','#665741');
paintedGround(-26,14,20,20,'#c5bfab');for(let i=0;i<440;i++){let x=range(-36,-16),z=range(4,24);stamp('ball',x,.058,z,.045,.018,.049,pick(['#a9a59d','#d5d0c0','#b6afa2']))}
function torii(x,z,w,h){for(const s of [-1,1]){stamp('rod',x+s*w*.38,h*.49,z,w*.044,h*.98,w*.044,'#b85037');stamp('rod',x+s*w*.38,.29,z,w*.056,.57,w*.056,'#565958')}
 cube(x,h*.75,z,w*.97,h*.07,w*.08,'#be5239');cube(x,h*.97,z,w*1.19,h*.08,w*.11,'#bc533a');cube(x,h*1.035,z,w*1.24,h*.045,w*.118,'#535953');cube(x,h*.86,z,w*.12,h*.16,w*.067,'#8b573d')}
torii(-26,23.2,6.1,5.0);for(let j=0;j<6;j++)torii(-26,19.6-j*1.43,2.74,2.87);
const shrineZ=7.85;cube(-26,1.63,shrineZ,5.4,2.86,3.48,'#a67b56');cube(-26,.48,shrineZ+.5,6.31,.69,4.2,'#8b7561');for(let j=-4;j<=4;j++){cube(-26+j*.49,1.91,shrineZ+1.76,.105,2.26,.13,'#6e5143')}
for(const s of [-1,1]){cube(-26,3.7,shrineZ+s*1.14,7.1,.26,2.63,'#688a78',-s*.41,0,0);cube(-26,3.22,shrineZ+s*2.39,7.22,.19,.16,'#536f60')}
cube(-26,4.28,shrineZ,7.3,.28,.32,'#708875');for(let i=0;i<5;i++)stamp('rod',-28.25+i*1.15,4.52,shrineZ,.14,1,.14,'#a58e68',Math.PI/2);for(const x of [-28.7,-23.3])for(const s of [-1,1])cube(x,4.55,shrineZ+s*.28,.14,1.55,.13,'#b2946b',s*.74);
cube(-26,.93,10.37,1.7,.75,.82,'#966f4c');for(let k=-4;k<=4;k++)cube(-26+k*.17,1.35,10.37,.065,.07,.81,'#584b3e');stamp('round',-26,2.93,10.22,.23,.24,.21,'#a88d59');tube(v(-26,2.8,10.22),v(-26,1.58,10.29),.043,'#b5a281');
for(const side of [-1,1])for(const Z of [12,17,21]){let x=-26+side*2.65;cube(x,.15,Z,.75,.29,.75,'#94988a');stamp('rod',x,.75,Z,.19,1.1,.19,'#999e91');cube(x,1.46,Z,.59,.45,.59,'#aaa99a');cube(x,1.47,Z+.3,.32,.29,.025,'#e6dcb9');stamp('cone',x,1.88,Z,.63,.47,.63,'#8d9486');stamp('ball',x,2.16,Z,.14,.16,.14,'#9ca18e')}
for(const s of [-1,1]){let x=-26+s*3.44,z=20.7;cube(x,.39,z,.88,.72,.86,'#92978e');stamp('round',x,.99,z,.22,.38,.26,'#b4b2a2');stamp('ball',x,1.38,z+.14,.22,.21,.21,'#bcb9ac');for(const k of [-1,1])stamp('cone',x+k*.12,1.59,z+.13,.1,.26,.08,'#acafa0');stamp('round',x,1.14,z-.27,.12,.33,.14,'#a8aa9b',-.59);cube(x,1.24,z+.22,.31,.19,.06,'#b55b55')}
cube(-31,.75,13,1.59,.89,1.1,'#969b8e');cube(-31,1.23,13,1.3,.05,.81,'#7faba2');for(let x of [-31.9,-30.1])for(let z of [12.3,13.7])cube(x,1.4,z,.11,2.8,.11,'#927956');cube(-31,2.96,13,2.55,.24,2,'#718c79');
for(let k=0;k<4;k++){let x=-30.6+k*.47;stamp('round',x,.45,17,.2,.31,.19,'#999e92');stamp('round',x,.83,17,.16,.18,.15,'#adae9d');cube(x,.65,17.15,.24,.14,.039,'#ba6964')}
cube(-22,1.65,12,2.1,.13,.13,'#8c7152');for(const xx of [-23,-21])cube(xx,.86,12,.13,1.72,.14,'#8c7152');for(let k=0;k<12;k++)cube(-22.85+(k%6)*.32,1.35-Math.floor(k/6)*.34,12.05,.26,.21,.05,'#c39b68',0,0,range(-.2,.2));
paintedGround(42,0,8.4,121,'#bcbaa5');paintedGround(56,0,17,128,'#86b9c3',-.012);for(const x of [47.35,64.66])cube(x,.01,0,.8,.48,125,'#a6aa9a');for(let i=0;i<400;i++){let z=range(-62,62),x=range(48,64);cube(x,.032,z,range(.23,1.64),.016,.045,'#b5d5ce')}
for(let i=0;i<25;i++){let x=range(68,89),z=range(-62,61),w=range(2.4,4.1);cube(x,1.65,z,w,3.3,3.2,pick(walls));for(const s of [-1,1])cube(x,3.7,z+s*.89,w+.46,.19,2.14,pick(['#7c8b94','#94887c']),-s*.38);cube(x-w/2-.02,1.88,z,.05,.83,1.14,'#879fa7')}
for(let j=0;j<110;j++){let a=j/110*TAU,r=range(112,141);stamp('round',Math.cos(a)*r,-4,Math.sin(a)*r,range(9,22),range(8,17),range(13,24),pick(['#8da4ac','#98adb0','#9fb4b4']),0,range(0,TAU))}
flush();


// An enamel shopping-street arch marks the southern entrance.
for(const side of [-1,1]){stamp('rod',side*5.35,2.85,17,.115,5.64,.115,'#548781');stamp('rod',side*5.35,.41,17,.22,.75,.22,'#899491');for(const k of [0,1])tube(v(side*5.35,4.06+k*.31,17),v(side*3.34,5.15+k*.31,17),.073,'#67978c')}
for(let i=0;i<24;i++){let x=-5.35+i*10.7/24,x1=x+10.7/24,y=5.16+.68*(1-(x/5.35)**2),y1=5.16+.68*(1-(x1/5.35)**2);for(const j of [0,.39])tube(v(x,y+j,17),v(x1,y1+j,17),.075,'#568781');if(i%2===0)tube(v(x,y,17),v(x,y+.39,17),.04,'#668e82')}
cube(0,5.72,17,4.07,.88,.18,'#587f73');sign(['桜ヶ丘商店街','SAKURAGAOKA  ·  SHOPPING STREET'],0,5.72,17.11,3.96,.80,0,'#fff0d4','#476f68');
for(let i=0;i<42;i++){let x=range(-71,67),z=range(-65,-46),w=range(3.1,5.5),d=range(3.6,5.4),h=range(2.9,5.7);cube(x,h/2,z,w,h,d,pick(walls));for(const side of [-1,1])cube(x,h+d*.095,z+side*d*.25,w+.55,.17,d*.58,pick(['#707d87','#828c92','#a38c7c']),-side*.36);for(const a of [-1,1])cube(x+a*w*.25,h*.67,z+d*.5+.02,w*.22,h*.30,.055,'#80969c')}
for(const side of [-1,1])for(let i=0;i<12;i++){let z=posZ[i],x=side*7.41;const col=awningCols[(i+2)%6];
 if(i===5||i===6){const sideZ=z+(i===5?1:-1)*3.08;let xx=side*11.4,frontSign=i===5?0:Math.PI;for(const j of [-1,0,1]){cube(xx+j*1.19,4.53,sideZ, .92,1.15,.06,'#849ca4');cube(xx+j*1.19,4.54,sideZ+.025,.06,1.22,.11,'#b2b7ab')}
 sign([shopnames[(side>0?12:0)+i][0],shopnames[(side>0?12:0)+i][1]],xx,2.52,sideZ+(i===5?.03:-.03),3.5,1.07,frontSign,'#dfcaad','#756051');}
 if(i%3===0){for(let j=0;j<5;j++){cube(x,2.17,z-.83+j*.37,.035,.68,.345,col);cube(x-side*.023,2.16,z-.83+j*.37,.02,.19,.095,'#efdec9')}}
 if(i%3===1){cube(x-side*.59,.69,z+1.72,.075,.91,.57,'#91745c',0,0,side*.15);sign('本日',x-side*.60,.76,z+1.72,.52,.57,-side*Math.PI/2,'#364c47','#e9d9bf')}
 for(let j=0;j<3;j++){let yy=.71+j*.34;cube(x+side*.95,yy,z-1.35,.36,.045,1.22,'#8b7159');for(let k=0;k<5;k++)cube(x+side*.9,yy+.12,z-1.78+k*.2,range(.1,.21),range(.12,.22),.12,pick(['#d7ad7a','#b87567','#b4b988','#e3c29c']))}
}
sign(['桜ヶ丘','SAKURAGAOKA'],13,2.72,-32.75,3.8,.86,Math.PI,'#e8ead6','#447a71');
flush();
const flowerMap=texture(128,128,(c)=>{for(let i=0;i<32;i++){const x=range(18,110),y=range(18,108),r=range(7,16);let g=c.createRadialGradient(x,y,0,x,y,r*1.7);g.addColorStop(0,'#eab7c2');g.addColorStop(1,'#ebc4c700');c.fillStyle=g;c.fillRect(x-r*2,y-r*2,r*4,r*4);c.save();c.translate(x,y);for(let k=0;k<5;k++){c.rotate(TAU/5);c.fillStyle=pick(['#ffe8e5','#ffe2e2','#f8d4d8','#f3c5d0']);c.beginPath();c.moveTo(0,1);c.bezierCurveTo(-r*.63,-r*.2,-r*.61,-r*.92,-r*.23,-r);c.lineTo(0,-r*.77);c.lineTo(r*.18,-r);c.bezierCurveTo(r*.63,-r*.83,r*.51,-r*.11,0,1);c.fill()}c.fillStyle='#cd8496';c.beginPath();c.arc(0,0,2.5,0,TAU);c.fill();for(let k=0;k<6;k++){c.fillStyle='#e6b48f';c.fillRect(Math.cos(k)*3,Math.sin(k)*3,1.5,1.5)}c.restore()}});
unit.flowerCore=new T.IcosahedronGeometry(1,1);const cards=[];let treeIndex=0;function cherry(x,z,s,centennial=false){const c=centennial?'#6a564e':'#79645d',stem=v(x,1.51*s,z);stick(v(x,.09,z),stem,.22*s*(centennial?1.5:1),c);
 function fork(base,a,len,level){const dir=v(Math.cos(a)*len,level===3?len*.62:level===2?len*.45:len*.20,Math.sin(a)*len);let end=base.clone().add(dir);stick(base,end,level*.054*s,c);
 if(level>1){for(const side of [-1,1])fork(end,a+side*range(.34,.88),len*range(.6,.84),level-1)}else{const r=range(.65,.93)*s,center=end.clone().add(v(0,.15*s,0));stamp('flowerCore',center.x,center.y,center.z,r*.90,r*.54,r*.83,pick(['#deafbb','#e7bbc7','#d7a8b6','#e9c1cc']),0,range(0,6));
 for(let k=0;k<57;k++){const angle=range(0,TAU),u=range(-1,1),q=Math.sqrt(1-u*u);cards.push([center.x+r*q*Math.cos(angle),center.y+u*r*.69,center.z+r*q*Math.sin(angle),range(.38,.57)*s,range(-.84,.84),angle,range(-.81,.81),u])}}}
 for(let i=0;i<4;i++)fork(stem,TAU*(i+rand()*.4)/4,range(1.13,1.61)*s,3);
 for(let k=0;k<74;k++){let a=range(0,TAU),r=range(.4,2.95)*s;stamp('ball',x+Math.sin(a)*r,.243,z+Math.cos(a)*r,range(.034,.09),.006,range(.025,.056),'#ebc1cb',0,rand()*6)}treeIndex++}
for(const x of [-5.36,5.35])for(let i=0;i<6;i++)cherry(x,[-22.3,-8.3,6,24.2,37.1,50.7][i]+(x<0?0:2.1),range(.96,1.23));
cherry(25,16,2.18,true);cherry(-31.8,7.3,1.72,true);for(const x of [39.1,45.6])for(let z=-33;z<=44;z+=7.2){cherry(x,z,1.17);if(x>40){stamp('rod',x-.5,1.72,z,.045,3.44,.045,'#71685d');stamp('round',x-.5,3.32,z,.21,.31,.21,'#e7c0b2');nights.push([x-.5,3.32,z])}}flush();
scene.traverse(m=>{if(m.geometry===unit.flowerCore){m.material.emissive.set('#49303a');m.material.flatShading=false}});
const flowerMat=new T.MeshStandardMaterial({map:flowerMap,alphaTest:.32,side:T.DoubleSide,roughness:1,metalness:0});let gust={value:0};flowerMat.onBeforeCompile=sh=>{sh.uniforms.breeze=gust;sh.vertexShader='uniform float breeze;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n transformed.x+=.035*sin(breeze*1.26+instanceMatrix[3].z*.7);')};
const originalBreeze=flowerMat.onBeforeCompile;flowerMat.onBeforeCompile=shader=>{originalBreeze(shader);shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\n if(!gl_FrontFacing) normal=-normal;');shader.vertexShader=shader.vertexShader.replace('#include <defaultnormal_vertex>','#include <defaultnormal_vertex>\n transformedNormal=normalMatrix*normalize(vec3(.16,1.,.12));')};
const canopy=new T.InstancedMesh(new T.PlaneGeometry(1,1),flowerMat,cards.length);cards.forEach(([x,y,z,s,rx,ry,rz,u],i)=>{dummy.position.set(x,y,z);dummy.rotation.set(rx,ry,rz);dummy.scale.setScalar(s);dummy.updateMatrix();canopy.setMatrixAt(i,dummy.matrix);canopy.setColorAt(i,new T.Color().setRGB(.87+.11*(u+1)/2,.79+.2*(u+1)/2,.85+.14*(u+1)/2))});scene.add(canopy);
const petalGeo=new T.BufferGeometry(),petals=new Float32Array(850*3);for(let i=0;i<850;i++)petals.set([range(-30,48),range(0,9),range(-40,54)],i*3);petalGeo.setAttribute('position',new T.BufferAttribute(petals,3));const pMat=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{t:gust},vertexShader:`uniform float t;varying float phase;void main(){vec3 p=position;phase=p.x+p.z+t;p.y=mod(p.y-t*.63,9.);p.x+=sin(t*.63+p.z)*.56;p.z+=cos(t*.64+p.x)*.36;vec4 m=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;gl_PointSize=clamp(89./-m.z,1.,13.);}`,fragmentShader:`varying float phase;void main(){vec2 p=gl_PointCoord-.5;float c=cos(phase),s=sin(phase);p=mat2(c,-s,s,c)*p;if(dot(p*vec2(1.02,1.9),p*vec2(1.02,1.9))>.23)discard;gl_FragColor=vec4(1.,.80,.84,.87);}`});scene.add(new T.Points(petalGeo,pMat));
const skyU={top:{value:new T.Color('#78b7dd')},low:{value:new T.Color('#e6ece7')},cloud:{value:new T.Color('#fff9e9')}};
const sky=new T.Mesh(new T.SphereGeometry(245,42,19),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:skyU,vertexShader:`varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:`varying vec3 d;uniform vec3 top,low,cloud;float h(vec2 p){return fract(sin(dot(p,vec2(17.3,43.2)))*4375.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}void main(){vec3 p=normalize(d);float y=max(0.,p.y);vec2 u=p.xz/max(.085,y+.07)*1.45;float f=n(u)*.55+n(u*2.1)*.29+n(u*4.3)*.16;vec3 base=mix(low,top,smoothstep(0.,.65,y));gl_FragColor=vec4(mix(base,cloud,smoothstep(.45,.73,f)*smoothstep(.02,.18,y)*.9),1.);}` }));scene.add(sky);


const dynamic=new Map(),people=[];
function joint(parent,x,y,z){let q=new T.Object3D();parent.add(q);q.position.set(x,y,z);return q}
function part(p,key,x,y,z,w,h,d,color,rx=0,rz=0,outline=false){let o=joint(p,x,y,z);o.scale.set(w,h,d);o.rotation.set(rx,0,rz);if(!dynamic.has(key))dynamic.set(key,[]);dynamic.get(key).push([o,color]);if(outline){let line=joint(o,0,0,0);line.scale.setScalar(1.065);const k=key+'-ink';if(!dynamic.has(k))dynamic.set(k,[]);dynamic.get(k).push([line,'#514b57'])}return o}
function makeFace(closed){const tex=texture(128,96,(c)=>{c.fillStyle='#f0cdb4';c.fillRect(0,0,128,96);for(const x of [36,92]){c.fillStyle='#e9b2a6';c.beginPath();c.ellipse(x,66,11,4,0,0,TAU);c.fill();c.strokeStyle='#4c4042';c.lineWidth=3;c.beginPath();c.moveTo(x-11,30);c.quadraticCurveTo(x,23,x+9,29);c.stroke();if(closed){c.beginPath();c.moveTo(x-11,51);c.quadraticCurveTo(x,57,x+12,48);c.stroke()}else{c.fillStyle='#fff6e7';c.beginPath();c.ellipse(x,47,12,14,0,0,TAU);c.fill();c.fillStyle='#615455';c.beginPath();c.ellipse(x,47,7.8,12,0,0,TAU);c.fill();c.fillStyle='#fffbeb';c.beginPath();c.arc(x-3,41,3.4,0,TAU);c.fill();c.beginPath();c.moveTo(x-13,45);c.quadraticCurveTo(x,28,x+13,43);c.stroke()}}c.lineWidth=2;c.strokeStyle='#985f61';c.beginPath();c.moveTo(57,77);c.quadraticCurveTo(65,81,72,75);c.stroke()});return new T.MeshStandardMaterial({map:tex,roughness:1})}
const faces=[makeFace(false),makeFace(true)],faceGeo=new T.PlaneGeometry(.261,.209);const clothes=['#5a7187','#e4c8a5','#a66f78','#5f7772','#535c73','#d8cfbb'],hair=['#544944','#403d49','#78604f','#6a5251','#53484f'];
function resident(i){const g=new T.Group();scene.add(g);const torso=joint(g,0,.88,0),head=joint(torso,0,.53,0),arms=[],legs=[],shirts=clothes[i%6],hc=hair[i%5],skirt=i%3!==1;g.scale.setScalar(range(.91,1.1));part(torso,'trunk',0,.18,0,.192,.43,.134,shirts,0,0,true);
 if(skirt)part(torso,'trunk',0,-.09,0,.23,.23,.17,pick(['#636b7b','#736a78','#656c63']),0,0,true);
 part(torso,'box',0,.31,.123,.18,.09,.025,i%3?'#d7cfba':'#e9e1cf');part(torso,'box',0,.22,.148,.043,.17,.027,i%2?'#856269':'#ac6f70');
 part(head,'round',0,.035,0,.184,.212,.166,'#efd1b7',0,0,true);part(head,'round',0,.107,-.04,.203,.19,.172,hc,0,0,true);
 for(let k=0;k<5;k++)part(head,'ball',(k-2)*.066,.137+Math.sin(k)*.019,.115,.054,.104,.048,hc,0,(k-2)*.14);
 const tails=[];for(const side of [-1,1]){if(i%4===3||i%4===2&&side===1){let tail=joint(head,side*.145,.08,-.089);part(tail,'round',side*.065,-.115,-.059,.084,.159,.089,hc);tails.push(tail)}else part(head,'round',side*.148,-.032,-.054,.071,i%4===0?.193:.12,.114,hc)}
 const face=new T.Mesh(faceGeo,faces[0]);head.add(face);face.position.set(0,.025,.151);
 for(const side of [-1,1]){let sh=joint(torso,side*.18,.32,0),el=joint(sh,0,-.23,0);part(sh,'trunk',0,-.11,0,.061,.235,.059,shirts);part(el,'rod',0,-.10,0,.046,.202,.046,i%2?'#edc5a9':shirts);part(el,'round',0,-.222,.018,.053,.072,.049,'#e7bfa3');arms.push([sh,el]);
 let hip=joint(g,side*.091,.82,0),knee=joint(hip,0,-.345,0);part(hip,'trunk',0,-.17,0,.075,.35,.071,skirt?'#d7baa6':'#586073');part(knee,'rod',0,-.15,0,.061,.3,.061,skirt?'#5c5963':'#5c6170');part(knee,'round',0,-.322,.049,.077,.068,.141,'#4a4548');legs.push([hip,knee])}
 const role=i<14?'street':i<18?'plaza':i<21?'station':i<24?'shrine':'cycle';const p={i,g,head,torso,face,arms,legs,tails,role,seed:range(0,TAU)};
 if(role==='cycle'){for(const z of [-.48,.48]){const wh=mesh(new T.TorusGeometry(.285,.031,6,18),'#515e62',0,.31,z,g);wh.rotation.y=Math.PI/2}const pts=[v(0,.34,-.47),v(0,.69,-.17),v(0,.34,.04),v(0,.72,.34),v(0,.34,.47)];for(let j=1;j<pts.length;j++)stick(pts[j-1],pts[j],.034,'#84978b','rod');stick(pts[0],pts[2],.027,'#84978b','rod');stick(pts[1],pts[3],.026,'#84978b','rod');flush(g)}
 return p}
for(let i=0;i<26;i++)people.push(resident(i));
const personBatches=[];for(const [key,items] of dynamic){const ink=key.endsWith('-ink'),base=key.replace('-ink','');const mat=new T.MeshStandardMaterial({roughness:1,side:ink?T.BackSide:T.FrontSide});if(!ink)mat.onBeforeCompile=sh=>{sh.fragmentShader=sh.fragmentShader.replace('#include <output_fragment>','outgoingLight=diffuseColor.rgb*mix(vec3(.64,.65,.74),vec3(1.03,.99,.91),smoothstep(.42,.50,dot(normalize(normal),normalize(vec3(-.4,.8,.5)))));\n#include <output_fragment>')};let b=new T.InstancedMesh(unit[base],mat,items.length);items.forEach(([o,c],j)=>b.setColorAt(j,new T.Color(c)));b.instanceMatrix.setUsage(T.DynamicDrawUsage);b.frustumCulled=false;scene.add(b);personBatches.push([b,items])}
function animatePeople(t){for(const p of people){const {i,g,role}=p,phase=t*(role==='cycle'?4.7:3.8)+p.seed;let walk=1,ground=.22;
 if(role==='street'){const u=(t*.53+i*5.7)%124,forward=u<62;g.position.set((i%2?1:-1)*(6.44+.46*Math.sin(i)),ground,forward?-23+u:101-u);g.rotation.y=forward?0:Math.PI}
 if(role==='plaza'){const a=(i-14)*Math.PI/2;g.position.set(22.1+Math.cos(a)*1.05,.06,19.9+Math.sin(a)*.77);g.rotation.y=-a-Math.PI/2;walk=.08}
 if(role==='shrine'){g.position.set(-27.2+(i-21)*1.09,.08,11.83+(i%2)*.23);g.rotation.y=Math.PI;p.torso.rotation.x=.12+.15*Math.sin(t*.82+i);walk=.02}
 if(role==='station'){g.position.set(10+(i-18)*4.7,1.31,-32.37);g.rotation.y=.25;walk=.03}
 if(role==='cycle'){const u=(t*1.54+i*23)%112;g.position.set(41.4+(i%2)*1.2,.09,u<56?-27+u:85-u);g.rotation.y=u<56?0:Math.PI}
 p.torso.position.y=.88+Math.abs(Math.sin(phase))*.017*walk;p.head.rotation.y=.12*Math.sin(t*.56+i);p.face.material=faces[(t+i*.61)%(3.3+(i%4)*.17)<.14?1:0];
 p.arms.forEach(([s,e],j)=>{s.rotation.x=role==='cycle'?-.62:Math.sin(phase+j*Math.PI)*.49*walk;e.rotation.x=-.22-.19*Math.max(0,Math.sin(phase+j*Math.PI))*walk});p.legs.forEach(([h,k],j)=>{let a=Math.sin(phase+j*Math.PI);h.rotation.x=-a*.48*walk;k.rotation.x=Math.max(0,a)*.68*walk});p.tails.forEach((s,j)=>s.rotation.x=.19*Math.sin(phase+j));
 g.updateMatrixWorld(true)}
 for(const [b,items] of personBatches){items.forEach(([obj],i)=>b.setMatrixAt(i,obj.matrixWorld));b.instanceMatrix.needsUpdate=true}}


const cars=[];function automobile(color,z,dir){const g=new T.Group();scene.add(g);const profile=new T.Shape();profile.moveTo(-1.79,.36);profile.lineTo(-1.77,.76);profile.lineTo(-1.17,.84);profile.lineTo(-.72,1.36);profile.lineTo(.52,1.39);profile.lineTo(1.06,.9);profile.lineTo(1.72,.78);profile.lineTo(1.78,.36);profile.lineTo(1.44,.36);profile.absarc(1.08,.36,.36,0,Math.PI,false);profile.lineTo(-.74,.36);profile.absarc(-1.08,.36,.34,0,Math.PI,false);profile.lineTo(-1.79,.36);
 let body=mesh(new T.ExtrudeGeometry(profile,{depth:1.35,bevelEnabled:true,bevelSize:.055,bevelThickness:.055,bevelSegments:1}),color,0,0,-.674,g);
 for(const side of [-1,1]){for(const a of [-1,1]){let window=new T.Shape();if(a<0){window.moveTo(-1.08,.88);window.lineTo(-.68,1.28);window.lineTo(-.07,1.28);window.lineTo(-.07,.88)}else{window.moveTo(.02,.88);window.lineTo(.02,1.28);window.lineTo(.48,1.28);window.lineTo(.94,.88)}window.closePath();let m=mesh(new T.ShapeGeometry(window),'#667f8e',0,0,side*.738,g);m.material.side=T.DoubleSide}
 box(.53,.8,side*.748,.16,.035,.026,'#d4d1bd',g);box(1.77,.7,side*.46,.067,.16,.28,'#eee7bf',g);box(-1.77,.66,side*.47,.06,.093,.27,'#bd615e',g)}
 sign('桜  07·18',1.81,.44,0,.52,.18,Math.PI/2,'#f2edd9','#374c42',g);
 const wheels=[];for(const x of [-1.08,1.08])for(const side of [-1,1]){const wh=mesh(new T.CylinderGeometry(.31,.31,.18,15),'#454c55',x,.35,side*.65,g);wh.rotation.x=Math.PI/2;let cap=mesh(new T.CylinderGeometry(.18,.18,.018,8),'#b1b4b1',0,side*.103,0,wh);box(0,side*.118,0,.24,.015,.047,'#7c858c',wh);wheels.push(wh)}
 g.position.set(dir<0?-2.35:2.35,.035,z);g.rotation.y=dir<0?Math.PI/2:-Math.PI/2;cars.push({g,wheels,dir,speed:range(2.6,3.5)})}
automobile('#8bafb0',-16,-1);automobile('#d9bfa0',48,-1);automobile('#9eafb9',-50,1);automobile('#c18d84',7,1);
const lanternFaces=new T.Group();scene.add(lanternFaces);for(const [x,y,z] of nights)stamp('round',x,y,z,.19,.255,.19,'#ffe9bf');for(const p of windows)cube(p[0]+Math.sign(-p[0])*.028,p[1],p[2],p[3],p[4]*.96,p[5]*.94,'#ffd99c');flush(lanternFaces);lanternFaces.traverse(o=>{if(o.isMesh)o.material=new T.MeshBasicMaterial({color:0xffffff})});lanternFaces.visible=false;
scene.traverse(o=>{if(o.isInstancedMesh&&o!==canopy&&!personBatches.some(b=>b[0]===o)){o.castShadow=true;o.receiveShadow=true}});render.shadowMap.autoUpdate=false;render.shadowMap.needsUpdate=true;
const places=[['商店街',-1.15,29.6,-.28,.046],['站台',5.55,-33.5,-Math.PI/2,.005],['百年桜',20.1,22.85,-.61,.12],['稻荷神社',-28,29.7,-.17,.07],['河堤',42.3,31.7,-.14,.03]];
let yaw=0,pitch=0,baseY=0,vy=0,flight=false,muted=false,timeMode=0,elapsed=0,stage='',touchMove=null,touchLook=null,axisX=0,axisY=0;const keys=new Set(),player=v(0,0,0);
function floorAt(x,z){if(x>3.43&&x<32.8&&z>-35.61&&z<-31.4)return 1.32;if(x>.44&&x<=3.43&&Math.abs(z+33.5)<.97)return Math.ceil((x-.43)/.43)*.18;
if(x>-29.2&&x<-22.8&&z>5.9&&z<10.15)return .84;if(Math.abs(x)<4.65&&z< -26&&z> -40)return .22;if(Math.abs(x)>4.73&&Math.abs(x)<8.1&&Math.abs(z-17)>2.7)return .22;return .06}
function teleport(i){const [,x,z,y,p]=places[i];player.set(x,0,z);yaw=y;pitch=p;vy=0;flight=false;baseY=floorAt(x,z);document.querySelectorAll('.places button').forEach((b,n)=>b.setAttribute('aria-pressed',String(i===n)));document.documentElement.dataset.place=i}
for(const [i,p] of places.entries()){const b=document.createElement('button');b.innerHTML='<b>'+String(i+1).padStart(2,'0')+'</b>'+p[0];b.onclick=()=>teleport(i);$('.places').append(b)}
for(const [x,z,w,d] of [[-26,7.85,5.44,3.51],[-31,13,1.62,1.15],[25,16,1.2,1.15],[24.2,-33.15,1,.79],[0,70,190,1],[0,-65,190,1]])solid(x,z,w,d);
function blocks(x,z){if(Math.abs(x)>86||Math.abs(z)>64)return true;if(!flight&&x>47.6&&x<64.6)return true;if(flight&&baseY>9.2)return false;return colliders.some(c=>Math.abs(x-c.x)<c.w+.18&&Math.abs(z-c.z)<c.d+.18)||(!flight&&floorAt(x,z)-baseY>.47)}
function skyMode(i){timeMode=i;const opts=[['#80b9dd','#e9ece2','#fff9ec','#cfd9dc','#fff0df',.57,.62],['#8d91b5','#edc6af','#f5d3c7','#d9beb8','#f7c397',.58,.54],['#263857','#62617e','#76758e','#75778c','#a7afdc',.49,.43]][i];skyU.top.value.set(opts[0]);skyU.low.value.set(opts[1]);skyU.cloud.value.set(opts[2]);scene.fog.color.set(opts[3]);sun.color.set(opts[4]);sun.intensity=opts[5];hemi.intensity=opts[6];lanternFaces.visible=i===2;document.body.classList.toggle('night',i===2);document.querySelectorAll('[data-time]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.time===i)))}
document.querySelectorAll('[data-time]').forEach(b=>b.onclick=()=>skyMode(+b.dataset.time));$('#quality').onchange=()=>{let q=$('#quality').selectedIndex;render.setPixelRatio(Math.min(devicePixelRatio,[1.65,1.25,.82][q]));render.shadowMap.enabled=q!==2;render.shadowMap.needsUpdate=true;petalGeo.setDrawRange(0,[850,580,300][q]);flowerMat.alphaTest=[.27,.32,.43][q];flowerMat.needsUpdate=true};
$('#guide').onclick=()=>$('.help').classList.toggle('open');$('#restore').onclick=()=>document.body.classList.remove('hidden');
let audioCtx=null,master,trainHum,nextBell=0,nextBird=0;
function startSound(){if(!audioCtx){const A=window.AudioContext||window.webkitAudioContext;if(!A)return;audioCtx=new A();master=audioCtx.createGain();master.gain.value=muted?0:.27;master.connect(audioCtx.destination);const L=audioCtx.sampleRate*3,b=audioCtx.createBuffer(1,L,audioCtx.sampleRate),raw=b.getChannelData(0);let last=0;for(let i=0;i<L;i++){last=.96*last+.04*(Math.random()*2-1);raw[i]=last}const wind=audioCtx.createBufferSource();wind.buffer=b;wind.loop=true;const lp=audioCtx.createBiquadFilter();lp.frequency.value=620;wind.connect(lp);lp.connect(master);wind.start();const drone=audioCtx.createOscillator();drone.type='triangle';drone.frequency.value=58;trainHum=audioCtx.createGain();trainHum.gain.value=0;drone.connect(trainHum);trainHum.connect(master);drone.start()}if(audioCtx.state==='suspended')audioCtx.resume().catch(()=>{})}
function tone(hz,end,secs,vol,type){if(!audioCtx||muted)return;let o=audioCtx.createOscillator(),g=audioCtx.createGain(),now=audioCtx.currentTime;o.type=type;o.frequency.setValueAtTime(hz,now);o.frequency.exponentialRampToValueAtTime(end,now+secs);g.gain.setValueAtTime(.0001,now);g.gain.exponentialRampToValueAtTime(Math.max(.001,vol),now+.016);g.gain.exponentialRampToValueAtTime(.0001,now+secs);o.connect(g);g.connect(master);o.start();o.stop(now+secs+.01);o.onended=()=>{o.disconnect();g.disconnect()}}
function soundToggle(){muted=!muted;startSound();if(master)master.gain.value=muted?0:.27;$('#sound').textContent=muted?'声音 关':'声音 开'}
$('#sound').onclick=soundToggle;
onkeydown=e=>{if(e.target.tagName==='SELECT'||e.repeat&&['Space','KeyH','KeyM','KeyF'].includes(e.code))return;keys.add(e.code);if(['Space','ArrowUp','ArrowDown'].includes(e.code))e.preventDefault();if(e.code==='KeyH')document.body.classList.toggle('hidden');if(e.code==='KeyM')soundToggle();if(e.code==='KeyF'){flight=!flight;vy=0}if(e.code==='Space'&&!flight&&baseY<=floorAt(player.x,player.z)+.027)vy=4.85;if(/Digit[1-5]/.test(e.code))teleport(+e.code.slice(-1)-1)};
onkeyup=e=>keys.delete(e.code);onblur=()=>{keys.clear();axisX=axisY=0};
cv.addEventListener('click',e=>{if(e.pointerType==='touch'||matchMedia('(pointer:coarse)').matches)return;startSound();if(document.pointerLockElement!==cv){const promise=cv.requestPointerLock?.();promise?.catch?.(()=>{$('.tips').textContent='拖动环顾 · WASD 行走'})}});
let dragLook=null;cv.onpointerdown=e=>{startSound();if(e.pointerType==='touch'){cv.setPointerCapture(e.pointerId);if(e.clientX<innerWidth*.5)touchMove=[e.pointerId,e.clientX,e.clientY];else touchLook=[e.pointerId,e.clientX,e.clientY]}else dragLook=[e.clientX,e.clientY]};
function look(dx,dy){yaw-=dx*.0028;pitch=T.MathUtils.clamp(pitch-dy*.0027,-1.17,1.24)}
cv.onpointermove=e=>{if(document.pointerLockElement===cv){look(e.movementX,e.movementY);return}if(touchMove?.[0]===e.pointerId){axisX=T.MathUtils.clamp((e.clientX-touchMove[1])/45,-1,1);axisY=T.MathUtils.clamp((touchMove[2]-e.clientY)/45,-1,1)}else if(touchLook?.[0]===e.pointerId){look(e.clientX-touchLook[1],e.clientY-touchLook[2]);touchLook=[e.pointerId,e.clientX,e.clientY]}else if(e.buttons&&dragLook){look(e.clientX-dragLook[0],e.clientY-dragLook[1]);dragLook=[e.clientX,e.clientY]}};
cv.onpointerup=cv.onpointercancel=e=>{if(touchMove?.[0]===e.pointerId){touchMove=null;axisX=axisY=0}if(touchLook?.[0]===e.pointerId)touchLook=null;dragLook=null};
function crossing(t,dt){const cycle=t%48;let x;
 if(cycle<11){const f=cycle/11;x=10.8-63*(1-f)**2;stage='arriving'}else if(cycle<25){x=10.8;stage='dwell'}else if(cycle<36){x=10.8+68*((cycle-25)/11)**1.55;stage='leaving'}else{x=-75;stage='open'}
 const closed=cycle<31||cycle>46,arm=T.MathUtils.clamp(cycle<2?1-cycle/2:cycle<31?0:cycle<33?(cycle-31)/2:cycle>46?(48-cycle)/2:1,0,1);train.position.x=x;train.visible=cycle<36;gates.forEach(([o,s])=>o.rotation.z=s*arm*1.43);signals.forEach(([m,s])=>{let on=closed&&(Math.sin(t*9)>0)===(s>0);m.material.color.set(on?'#ff5352':'#753f43');m.material.emissive.set(on?'#bc2023':'#000000')});
 $('#crossing').textContent=stage==='dwell'?'列车停靠　·　桜ヶ丘駅':closed?'道口警铃　·　列车通行':'道口开放';let blocked=closed||arm<.99;
 for(const dir of [-1,1]){const lane=cars.filter(c=>c.dir===dir).sort((a,b)=>dir*(b.g.position.z-a.g.position.z));let leader=null;for(const c of lane){let z=c.g.position.z,step=c.speed*dt,stop=dir<0?-24.5:-42.1;
 if(blocked&&(stop-z)*dir>=-.02)step=Math.min(step,Math.max(0,(stop-z)*dir));if(leader!==null)step=Math.min(step,Math.max(0,(leader-z)*dir-4.9));z+=step*dir;leader=z;if(z<-62)z=59;if(z>60)z=-61;c.g.position.z=z;c.wheels.forEach(wh=>wh.rotation.y+=step*dir*2.9)}}
 if(audioCtx){let dist=Math.hypot(player.x,player.z+30),volume=Math.min(1,12/(dist+1));trainHum.gain.value=stage==='dwell'||stage==='open'?0:.18*Math.max(0,1-Math.hypot(player.x-x,player.z+30)/65);if(closed&&t>nextBell){tone(840,820,.23,.25*volume,'sine');nextBell=t+.48}if(t>nextBird&&timeMode!==2){tone(1850,2810,.16,.069,'sine');nextBird=t+range(2.2,4.7)}}
 Object.assign(document.documentElement.dataset,{train:stage,trainX:x.toFixed(3),carZ:cars[0].g.position.z.toFixed(2),gate:arm.toFixed(3)})}
function frame(now){const real=(now-start)/1000,dt=Math.min(.072,Math.max(0,(now-prev)/1000));prev=now;elapsed+=dt;
 let f=(keys.has('KeyW')?1:0)-(keys.has('KeyS')?1:0)+axisY,r=(keys.has('KeyD')?1:0)-(keys.has('KeyA')?1:0)+axisX;const speed=(keys.has('ShiftLeft')||keys.has('ShiftRight')?6.8:3.2)*dt/Math.max(1,Math.hypot(f,r));
 let dx=(r*Math.cos(yaw)-f*Math.sin(yaw))*speed,dz=(-f*Math.cos(yaw)-r*Math.sin(yaw))*speed;
 if(!blocks(player.x+dx,player.z))player.x+=dx;if(!blocks(player.x,player.z+dz))player.z+=dz;
 let floor=floorAt(player.x,player.z);if(flight){baseY=Math.max(floor,baseY+(f*Math.sin(pitch)+(keys.has('Space')?1:0)-(keys.has('KeyC')?1:0))*dt*3.3)}else{vy-=10.5*dt;baseY=Math.max(floor,baseY+vy*dt);if(baseY===floor)vy=0}
 camera.position.set(player.x,baseY+1.61+(!flight&&Math.abs(f)+Math.abs(r)>.1?Math.sin(elapsed*8)*.024:0),player.z);camera.rotation.order='YXZ';camera.rotation.set(pitch,yaw,0);sky.position.copy(camera.position);gust.value=elapsed;spinners.forEach(o=>o.rotation.y=elapsed*1.23);animatePeople(elapsed);crossing(real,dt);
 $('.tips').textContent=matchMedia('(pointer:coarse)').matches?'左侧拖动行走　·　右侧环顾':flight?'飞行　·　Space 上升　C 下降':document.pointerLockElement===cv?'WASD 行走　·　Esc 释放鼠标':'点击街景开始散策';
 render.render(scene,camera);Object.assign(document.documentElement.dataset,{ready:'true',x:player.x.toFixed(3),z:player.z.toFixed(3),y:baseY.toFixed(3),yaw:yaw.toFixed(3),flight:String(flight),cards:cards.length});requestAnimationFrame(frame)}
teleport(0);skyMode(0);$('#quality').onchange();onresize=()=>resizePerspective(render,camera);onresize();const start=performance.now();let prev=start;requestAnimationFrame(frame);

