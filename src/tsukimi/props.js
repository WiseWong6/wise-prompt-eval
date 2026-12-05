import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { streetTexture, drinkWindow, sodaSide, teaPoster, localMap, textLabel, pylonFace } from './street-art.js';

const materials = new Map();
const solid = (color, glow=0) => {
  const key = color + ':' + glow;
  if (!materials.has(key)) materials.set(key, new THREE.MeshLambertMaterial({
    color, emissive: color, emissiveIntensity: glow, flatShading: true
  }));
  return materials.get(key);
};
function decal(map, lit=false) {
  return lit ? new THREE.MeshBasicMaterial({map, toneMapped:false}) :
    new THREE.MeshLambertMaterial({map, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: .12});
}
const P = {iron:0x374854, edge:0x25373e, zinc:0x8d9c99, cream:0xdfd4af,
  jade:0x4e877a, red:0xc75a43, gold:0xcfa763, bark:0x66534a, wire:0x263342};
const vec = p => new THREE.Vector3(...p);
function at(parent,x,y,z,ry=0) {
  const g = new THREE.Group();
  g.position.set(x,y,z); g.rotation.y=ry;
  parent.add(g); return g;
}
function mesh(g,geo,m,x,y,z) {
  const obj = new THREE.Mesh(geo, typeof m==='number'?solid(m):m);
  obj.position.set(x,y,z);
  obj.castShadow = true; obj.receiveShadow = true;
  g.add(obj); return obj;
}
function box(g,x,y,z,w,h,d,m,r=0) {
  return mesh(g,r?new RoundedBoxGeometry(w,h,d,2,r):new THREE.BoxGeometry(w,h,d),m,x,y,z);
}
function cyl(g,x,y,z,rTop,rBottom,h,m,n=12) {
  return mesh(g,new THREE.CylinderGeometry(rTop,rBottom,h,n),m,x,y,z);
}
function rod(g,a,b,r,m,s=6) {
  const v=vec(a), d=vec(b).sub(v), mid=v.clone().addScaledVector(d,.5);
  const o=cyl(g,mid.x,mid.y,mid.z,r,r,d.length(),m,s);
  o.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());
  return o;
}
function tube(g,points,r,m,segments=15,closed=false) {
  const curve = new THREE.CatmullRomCurve3(points.map(vec),closed);
  return mesh(g,new THREE.TubeGeometry(curve,segments,r,5,closed),m,0,0,0);
}
function torus(g,x,y,z,r,t,m,n=28) {
  return mesh(g,new THREE.TorusGeometry(r,t,5,n),m,x,y,z);
}
function art(g,x,y,z,w,h,mat,ry=0) {
  const obj=mesh(g,new THREE.PlaneGeometry(w,h),mat,x,y,z);
  obj.rotation.y=ry; obj.castShadow=false;
  return obj;
}

function buildVendor(root) {
  const g=at(root,-4.71,.13,1.10,.035);
  const scarlet=solid(0xc65746,.16), pale=solid(0xf0d4ae,.23);
  for(const x of [-.39,.39]) for(const z of [-.25,.25]) box(g,x,.055,z,.14,.11,.14,P.iron);
  box(g,0,1.04,0,1.13,1.9,.74,scarlet,.038);
  box(g,0,1.055,.382,1.045,1.785,.047,solid(0xce654d,.14),.015);
  box(g,-.016,1.49,.419,.98,.85,.04,P.edge,.024);
  art(g,-.016,1.49,.442,.92,.786,decal(drinkWindow(),true));
  // Three key rails sit exactly below the corresponding sample rows.
  for(const y of [1.635,1.379,1.126]) {
    box(g,-.016,y,.448,.93,.031,.026,solid(0xa5bab4,.25));
    for(let j=0;j<7;j++) {
      box(g,-.413+j*.133,y,.466,.057,.018,.015,solid(0xdef3c1,.85),.004);
    }
  }
  box(g,-.16,.884,.425,.65,.19,.033,pale,.009);
  art(g,-.16,.884,.444,.623,.154,decal(textLabel('月 見 サ イ ダ ー','#397969','#fff2cb',37),true));
  box(g,.354,.79,.438,.222,.419,.055,P.iron,.011);
  box(g,.354,.914,.47,.14,.058,.024,solid(0x8bb58c,.48));
  box(g,.353,.813,.47,.095,.017,.018,P.edge);
  const coin=cyl(g,.354,.714,.473,.041,.041,.016,P.zinc,16); coin.rotation.x=Math.PI/2;
  box(g,.354,.719,.486,.041,.008,.018,P.edge);
  box(g,-.07,.456,.425,.71,.245,.071,0x93473a,.02);
  box(g,-.07,.454,.47,.628,.176,.02,P.edge,.012);
  box(g,-.07,.494,.486,.591,.044,.03,0x637375);
  for(let k=0;k<4;k++) box(g,-.25,.199+k*.021,.414,.38,.008,.012,0x804a40);
  const sideArt=decal(sodaSide());
  art(g,.567,1.04,0,.674,1.52,sideArt,Math.PI/2);
  art(g,-.567,1.04,0,.674,1.52,sideArt,-Math.PI/2);
  for (const x of [-.472,.472]) for(const y of [.217,1.91]) {
    const screw=cyl(g,x,y,.412,.011,.011,.012,P.zinc,8); screw.rotation.x=Math.PI/2;
  }
}

function buildBike(root) {
  const pivot=at(root,2.65,.143,-2.72,-Math.PI/2-.06);
  pivot.rotation.z=-.04;
  const g=at(pivot,0,0,0), frame=solid(0xa4826a,.12), chrome=solid(0x9aa9ab,.15);
  const rear=[-.57,.356,0], front=[.56,.356,0], crank=[-.17,.335,0];
  for(const [cx,cy] of [rear,front]) {
    torus(g,cx,cy,0,.301,.035,0x27363d,42);
    torus(g,cx,cy,0,.271,.014,chrome,36);
    for(let i=0;i<14;i++) {
      const a=i*Math.PI/7+.07;
      rod(g,[cx+.033*Math.cos(a+.42),cy+.033*Math.sin(a+.42),i%2?.019:-.019],
        [cx+.269*Math.cos(a),cy+.269*Math.sin(a),0],.0053,chrome,4);
    }
    const hub=cyl(g,cx,cy,0,.035,.035,.096,P.iron); hub.rotation.x=Math.PI/2;
    const fender=[];
    for(let i=0;i<=10;i++) {
      const a=.12+Math.PI*.87*i/10;
      fender.push([cx+.349*Math.cos(a),cy+.349*Math.sin(a),0]);
    }
    tube(g,fender,.017,chrome);
  }
  const seat=[-.27,.83,0],neck=[.33,.87,0];
  rod(g,rear,crank,.026,frame); rod(g,crank,seat,.028,frame);
  rod(g,rear,seat,.021,frame);
  tube(g,[seat,[-.16,.58,0],[.06,.565,0],neck],.024,frame,14);
  tube(g,[crank,[.01,.38,0],[.22,.55,0],[.37,.81,0]],.024,frame);
  for(const z of [-.045,.045]) tube(g,[[neck[0],neck[1],z],[.42,.59,z],[front[0],front[1],z]],.017,chrome,8);
  rod(g,[.34,.87,0],[.30,1.015,0],.02,chrome);
  tube(g,[[.194,1.03,-.18],[.284,1.034,-.12],[.30,1.015,0],[.28,1.034,.13],[.192,1.034,.18]],.015,chrome,13);
  for(const z of [-.185,.185]) rod(g,[.122,1.035,z],[.209,1.035,z],.022,P.edge);
  rod(g,seat,[-.295,.91,0],.022,chrome);
  box(g,-.30,.922,0,.211,.051,.127,0x684c42,.022);
  torus(g,crank[0],crank[1],.052,.085,.013,chrome,18);
  tube(g,[[-.57,.389,.052],[-.16,.411,.052],[-.10,.344,.052],[-.15,.266,.052],[-.57,.319,.052]],.009,P.iron,18,true);
  for(const s of [-1,1]) {
    rod(g,[crank[0],crank[1],s*.07],[crank[0]+s*.07,crank[1]+s*.055,s*.077],.013,chrome);
    box(g,crank[0]+s*.07,crank[1]+s*.055,s*.11,.085,.021,.08,P.iron);
  }
  // Slatted wire basket widens towards its rolled upper rim.
  const basketX=.59;
  for(const [y,w,d] of [[.792,.254,.198],[.892,.286,.232],[.998,.335,.285]]) {
    const corners=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>[basketX+a*w/2,y,b*d/2]);
    for(let j=0;j<4;j++) rod(g,corners[j],corners[(j+1)%4],y>.98?.012:.007,chrome);
  }
  for(let i=0;i<=4;i++) for(const s of [-1,1]) {
    const t=i/4-.5;
    rod(g,[basketX+t*.254,.792,s*.099],[basketX+t*.335,.998,s*.1425],.0065,chrome,4);
    rod(g,[basketX+s*.127,.792,t*.198],[basketX+s*.1675,.998,t*.285],.0065,chrome,4);
  }
  rod(g,[.56,.39,.037],[.66,.78,.06],.011,chrome);
  box(g,-.57,.733,0,.37,.028,.139,chrome,.008);
  rod(g,[-.60,.36,.034],[-.731,.725,.049],.011,chrome);
  rod(g,[-.60,.36,-.034],[-.731,.725,-.049],.011,chrome);
  box(g,-.782,.709,.005,.032,.045,.063,0xc3664c);
  rod(g,[-.28,.32,.04],[-.38,.002,.162],.012,P.iron);
}

function buildUmbrellas(root) {
  const g=at(root,-3.52,.13,1.10,.035);
  const frame=solid(0x758f88,.13);
  box(g,0,.048,0,.61,.068,.317,frame,.015);
  for(const x of [-.274,.274]) for(const z of [-.128,.128]) rod(g,[x,.066,z],[x,.51,z],.013,frame);
  for(const x of [-.274,0,.274]) rod(g,[x,.506,-.128],[x,.506,.128],.014,frame);
  for(const z of [-.128,0,.128]) rod(g,[-.274,.506,z],[.274,.506,z],.014,frame);
  [[-.172,.08,0x8893b2],[-.065,-.05,0x8cb7ae],[.14,.02,0xbd8d79]].forEach(([x,z,col],i)=>{
    const stick=at(g,x,.07,z); stick.rotation.z=(i-1)*.12;
    cyl(stick,0,.328,0,.095,.012,.525,col,7);
    cyl(stick,0,.513,0,.085,.081,.026,0x485b68,7);
    rod(stick,[0,.565,0],[0,.68,0],.014,0xd3bc89);
    tube(stick,[[0,.67,0],[0,.737,0],[.049,.749,0],[.073,.725,0],[.073,.698,0]],.018,0xd3bc89,9);
  });
}

function buildBoardAndBins(root) {
  const g=at(root,1.60,.13,1.32,-.18);
  const wood=0x89684e;
  for(const x of [-.256,.256]) {
    rod(g,[x,.014,.15],[x,.925,-.032],.027,wood);
    rod(g,[x,.014,-.236],[x,.884,-.038],.024,wood);
  }
  const display=at(g,0,.514,.048); display.rotation.x=-.18;
  box(display,0,0,0,.535,.746,.061,wood,.008);
  art(display,0,0,.032,.487,.692,decal(teaPoster()));
  rod(g,[-.25,.136,-.177],[.25,.136,-.177],.017,wood);

  // Paired recycling boxes stay at the outer end of the vending machine.
  for(let i=0;i<2;i++) {
    const b=at(root,-5.60,.13,.85+i*.45,Math.PI/2-.13);
    box(b,0,.265,0,.367,.534,.347,solid(0x8baba5,.06),.026);
    box(b,0,.544,0,.385,.064,.359,solid(i?0xb4c5af:0x8aa2b1,.13),.019);
    cyl(b,0,.579,.006,.082,.082,.01,P.edge,14);
    box(b,0,.336,.175,.204,.091,.007,0xd2cead);
    art(b,0,.335,.181,.197,.067,decal(textLabel(i?'カン・ビン':'ペットボトル','#eaddb8','#48595c',40)));
  }
}

function buildLighting(root) {
  const lamp=at(root,-5.79,.13,1.78);
  cyl(lamp,0,.09,0,.122,.179,.18,P.iron);
  cyl(lamp,0,.225,0,.094,.122,.1,P.zinc);
  cyl(lamp,0,1.97,0,.051,.079,3.60,P.zinc);
  for(const y of [.75,.82,3.46]) cyl(lamp,0,y,0,.083,.083,.028,P.iron);
  tube(lamp,[[0,3.57,0],[0,3.82,.025],[0,3.99,.215],[0,4.04,.525],[0,3.92,.832]],.043,P.zinc);
  rod(lamp,[0,3.51,.01],[0,3.96,.49],.019,P.iron);
  const hood=cyl(lamp,0,3.874,.858,.093,.225,.117,P.iron,16); hood.scale.z=1.40;
  const glass = new THREE.MeshBasicMaterial({color:0xffd093,toneMapped:false});
  const ring=cyl(lamp,0,3.811,.858,.216,.210,.031,glass,24); ring.scale.z=1.37;
  const lens=mesh(lamp,new THREE.SphereGeometry(1,20,10),glass,0,3.775,.858);
  lens.scale.set(.188,.112,.256);
  return lamp;
}

function buildPylonSign(root) {
  const pole=at(root,-5.91,.13,-.105,.25);
  cyl(pole,0,.071,0,.152,.177,.142,0x5e625e);
  cyl(pole,0,.176,0,.122,.139,.075,P.iron);
  box(pole,0,1.825,0,.133,3.24,.129,0x31645f,.016);
  box(pole,.066,1.78,.014,.012,3.09,.018,0x589184);
  for(const y of [.428,1.39,3.24]) box(pole,0,y,0,.152,.034,.146,0x527971,.007);
  box(pole,0,3.291,0,.37,.088,.209,0x325650,.02);
  // Deep pressed-metal back and rolled enamel faces, readable from either street.
  const header=at(pole,0,3.866,0);
  box(header,0,0,0,1.057,1.15,.328,0x375854,.069);
  box(header,0,0,0,1.067,1.159,.247,0x70988b,.069);
  const face=decal(pylonFace(),true);
  face.alphaTest=.48;
  for(const dir of [-1,1]) art(header,0,0,dir*.167,.998,1.092,face,dir<0?Math.PI:0);
  for(const sx of [-1,1]) {
    for(const y of [-.334,.334]) {
      const screw=cyl(header,sx*.535,y,0,.021,.021,.011,P.zinc,10);
      screw.rotation.z=Math.PI/2;
    }
    box(header,sx*.531,.012,.005,.008,.49,.019,0x36675d);
  }
}

function buildPower(root) {
  const post=(x,z,height,heavy)=>{
    const p=at(root,x,.13,z);
    cyl(p,0,height/2,0,.090,.145,height,0x85918e,12);
    cyl(p,0,.09,0,.151,.171,.18,0x6f7777);
    for(const y of [1.72,2.54,height-.88,height-.32]) {
      cyl(p,0,y,0,.124,.124,.041,P.iron);
    }
    box(p,0,height-.36,0,1.56,.095,.105,0x736c61);
    for(const ox of [-.655,0,.655]) {
      cyl(p,ox,height-.23,0,.028,.028,.18,P.iron,8);
      for(let i=0;i<3;i++) cyl(p,ox,height-.16+i*.056,0,.060-i*.003,.047,.036,solid(0xb2b4a4,.16),10);
    }
    rod(p,[-.60,height-.38,0],[0,height-.91,0],.029,P.iron);
    rod(p,[.60,height-.38,0],[0,height-.91,0],.029,P.iron);
    if(heavy) {
      box(p,.09,height-1.36,0,.61,.072,.365,P.iron);
      cyl(p,.272,height-1.005,0,.195,.19,.655,0x738583,16);
      for(const y of [height-1.32,height-1.27,height-.77,height-.68]) cyl(p,.272,y,0,.207,.207,.027,P.iron,16);
      for(let i=0;i<5;i++) {
        const a=i*Math.PI/5+.17;
        rod(p,[.272+.189*Math.cos(a),height-1.23,.19*Math.sin(a)],
          [.272+.189*Math.cos(a),height-.83,.19*Math.sin(a)],.013,P.zinc);
      }
      for(const dx of [.2,.35]) {
        for(let k=0;k<3;k++) cyl(p,dx,height-.63+k*.035,0,.037,.032,.026,P.cream);
        tube(p,[[dx,height-.52,0],[dx+.06,height-.32,.08],[.47,height-.28,.01],[.65,height-.12,0]],.012,P.wire);
      }
      for(let y=1.5;y<height-1.5;y+=.33) {
        const sign=(Math.round(y*3)%2?-1:1);
        rod(p,[sign*.06,y,0],[sign*.195,y,.026],.014,P.zinc);
      }
      box(p,0,1.25,.139,.155,.307,.052,P.edge);
      art(p,0,1.25,.168,.131,.235,decal(streetTexture(90,160,(c,w,h)=>{
        c.fillStyle='#476e95';c.fillRect(0,0,w,h);
        c.fillStyle='#e7e2c1';c.font='bold 44px sans-serif';c.textAlign='center'; c.fillText('二',w/2,59);c.fillText('14',w/2,122);
      })));
    }
    return p;
  };
  const a=post(3.02,-5.55,5.63,true);
  const b=post(-5.82,-4.92,5.07,false);
  // Three transmission wires are strung across the rear alley, above the roofs.
  for(const off of [-.655,0,.655]) {
    const aX=3.02+off, bX=-5.82+off;
    tube(root,[[aX,5.73,-5.55],[aX*.7+bX*.3,5.08,-5.37],[aX*.35+bX*.65,4.95,-5.15],[bX,5.17,-4.92]],.0115,P.wire,30);
  }
  box(a,0,4.11,0,.80,.065,.12,P.iron); box(b,0,3.89,0,.65,.065,.102,P.iron);
  for(let i=0;i<2;i++) tube(root,[[3.26+i*.09,4.26,-5.52],[.76+i*.08,3.78,-5.32],[-2.64+i*.08,3.61,-5.14],[-5.58+i*.11,4.04,-4.91]],.016,P.wire,26);
  // Cable descends the side of the rear pole, then enters the back wall.
  tube(root,[[-5.82,3.89,-4.93],[-5.58,3.66,-4.67],[-5.28,3.43,-4.47],[-4.69,3.48,-4.21]],.018,P.wire,14);
  tube(a,[[-.18,4.06,.025],[-.29,3.70,.04],[-.16,3.54,.047],[-.04,3.67,.06],[-.04,4.06,.028]],.016,P.wire,16);
  return a;
}

function buildSignals(root) {
  const mast=at(root,3.14,.13,-4.65);
  cyl(mast,0,1.81,0,.052,.078,3.62,P.zinc);
  cyl(mast,0,.095,0,.094,.125,.19,P.iron);
  rod(mast,[0,3.54,0],[1.14,3.54,0],.045,P.iron);
  rod(mast,[0,3.08,0],[.7,3.54,0],.026,P.zinc);
  const head=at(mast,.98,3.55,0);
  box(head,0,0,0,.891,.320,.196,0x505d63,.066);
  const lensColors=[0x71ccab,0xf4bf73,0xe97865];
  const lamps=lensColors.map((col,i)=>{
    const x=-.280+i*.280;
    const rim=cyl(head,x,0,.108,.117,.117,.038,P.edge,20); rim.rotation.x=Math.PI/2;
    const material=new THREE.MeshBasicMaterial({color:col, toneMapped:false});
    const face=cyl(head,x,0,.133,.091,.094,.018,material,20); face.rotation.x=Math.PI/2;
    face.userData.dynamic=true;
    // Rolled visors only wrap the upper half, keeping the lamp face readable.
    const shade=mesh(head,new THREE.CylinderGeometry(.115,.109,.113,14,1,true,-Math.PI/2,Math.PI),
      solid(P.iron),x,0,.14);
    shade.rotation.x=Math.PI/2;
    shade.rotation.y=Math.PI;
    return material;
  });
  box(mast,-.04,2.42,.06,.769,.208,.063,0x567273);
  art(mast,-.04,2.42,.095,.74,.18,decal(textLabel('月 見 二 丁 目','#477973','#f6edd1',39)));
  return lamps;
}

function buildGuardrails(root) {
  const make=(x,z,rot,length)=>{
    const g=at(root,x,.13,z,rot);
    const half=length/2, paint=solid(0xb6b6a2,.10);
    const path=[[-half,.012,0],[-half,.485,0],[-half+.025,.548,0],[-half+.095,.563,0],
      [-half*.58,.563,0],[0,.563,0],[half*.58,.563,0],[half-.095,.563,0],[half-.025,.548,0],[half,.485,0],[half,.012,0]];
    tube(g,path,.032,paint,47);
    rod(g,[-half,.224,0],[half,.224,0],.021,paint);
    for(const ox of [-half,half]) {
      cyl(g,ox,.051,0,.070,.077,.102,0x687378);
      cyl(g,ox,.432,0,.036,.036,.045,0xcba56f);
    }
    for (const s of [-1,1]) rod(g,[s*half*.72,.563,0],[s*half*.62,.563,0],.034,solid(0xc09369,.1));
  };
  make(-4.695,2.215,0,1.90);
  make(3.35,-1.93,Math.PI/2,1.89);
}

function buildServiceYard(root) {
  const g=at(root,-.97,.13,-4.24,Math.PI);
  // Painted conduits, an analog meter and a cut-off cock on the service entrance.
  box(g,.24,1.22,.042,.51,.624,.134,0x84918a,.014);
  box(g,.24,1.36,.122,.276,.203,.021,P.iron,.014);
  box(g,.24,1.36,.143,.218,.141,.01,0xbeb899);
  const meter=cyl(g,.24,1.36,.153,.047,.047,.017,0x516366); meter.rotation.x=Math.PI/2;
  box(g,.436,1.12,.122,.025,.12,.027,P.edge);
  for(const x of [.11,.40]) {
    tube(g,[[x,.911,.064],[x,.44,.075],[x+.04,.29,.113],[x+.04,.09,.137]],.027,P.zinc);
    tube(g,[[x,1.54,.063],[x,2.28,.063],[x-.095,2.44,.068],[x-.58,2.44,.068]],.023,P.zinc);
  }
  for(const h of [.385,.74,1.87,2.13]) box(g,.242,h,.073,.375,.036,.037,P.iron);

  const board=at(root,.90,.13,-4.475,Math.PI);
  for(const x of [-.644,.644]) box(board,x,.76,0,.065,1.52,.075,0x526c69);
  box(board,0,1.24,.013,1.44,.96,.104,0x426663,.018);
  art(board,0,1.24,.069,1.351,.893,decal(localMap()));
  box(board,0,1.75,.037,1.58,.055,.28,0x597975,.012);
  box(board,0,1.685,.172,1.51,.053,.023,P.iron);

  const crate = (parent) => {
    const m=solid(0xaf8052,.10);
    box(parent,0,.035,0,.47,.055,.382,m);
    for(const x of [-.220,.220]) for(const z of [-.173,.173]) box(parent,x,.158,z,.035,.282,.033,m);
    for(let j=0;j<3;j++) {
      const y=.077+.091*j;
      for(const z of [-.177,.177]) box(parent,0,y,z,.464,.049,.032,m);
      for(const x of [-.22,.22]) box(parent,x,y,0,.034,.049,.374,m);
    }
    for (let ix=0;ix<3;ix++) for(let iz=0;iz<2;iz++) {
      const x=-.14+ix*.137,z=-.08+iz*.16;
      cyl(parent,x,.172,z,.042,.043,.236,0x475f54,8);
      cyl(parent,x,.308,z,.022,.037,.044,0x475f54,8);
      cyl(parent,x,.346,z,.020,.022,.037,0x688875,8);
    }
  };
  crate(at(root,-4.57,.13,-4.71,.07));
  crate(at(root,-4.63,.13,-5.18,-.05));
}

function rngFrom(seed) {
  return ()=>{ seed=(Math.imul(seed,1664525)+1013904223)>>>0; return seed/4294967296; };
}
function makeLeaves() {
  // A shallow spine folds each pointed leaf in two so its facets catch cool rim light.
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute([
    0,0,0,   -.39,.57,.015,  0,.58,.136,
    0,.58,.136, -.39,.57,.015, 0,1,0,
    0,0,0,  0,.58,.136, .39,.57,.015,
    .39,.57,.015, 0,.58,.136, 0,1,0
  ],3));
  geo.computeVertexNormals(); geo.computeBoundingSphere();
  return geo;
}
function buildGreenery(root) {
  const rand=rngFrom(8741), leaf=makeLeaves();
  const leafMats=[0x416952,0x4d765a,0x648565,0x709174,0x385e55,0x648a77].map(c=>{
    const m=solid(c,.18).clone(); m.side=THREE.DoubleSide;return m;
  });
  const addLeaf=(g,x,y,z,scale,heading,tilt,m)=>{
    const o=mesh(g,leaf,m,x,y,z);
    o.rotation.order='YXZ'; o.rotation.y=heading; o.rotation.x=tilt;
    o.scale.set(scale*(.79+rand()*.26),scale,scale); o.castShadow=false;
    return o;
  };
  const flowerGeometry = new THREE.IcosahedronGeometry(1,0);
  const blossomMats=[0x8e9bb5,0xa9a8c2,0x8fa7b9,0xa8bdbf,0xb8b3cd].map(c=>solid(c,.25));
  const makePot=(x,z,sz,flowers)=>{
    const g=at(root,x,.131,z);
    g.scale.setScalar(sz);
    cyl(g,0,.155,0,.22,.161,.31,0x9b715c,14);
    cyl(g,0,.288,0,.235,.228,.076,0xb28b71,14);
    cyl(g,0,.327,0,.211,.211,.016,0x53534b,14);
    cyl(g,0,.03,0,.18,.185,.040,0x8b6a5c,14);
    const leafCount=flowers?27:38;
    for(let i=0;i<leafCount;i++) {
      const a=i*2.39996+rand()*.33, rad=.018+.12*rand(), deep=i/leafCount;
      addLeaf(g,Math.cos(a)*rad,.318+deep*.185,Math.sin(a)*rad,.145+rand()*.16,
        Math.PI/2-a,.63+rand()*.75,leafMats[i%6]);
    }
    if(flowers) for(let i=0;i<5;i++) {
      const a=i*2.39996+.3, x=Math.cos(a)*.155, z=Math.sin(a)*.155, y=.56+rand()*.094;
      rod(g,[x*.31,.31,z*.31],[x,y,z],.011,0x63745b);
      for(let j=0;j<11;j++) {
        const q=j*2.39996, height=(j+.5)/11, rad=.093*Math.sqrt(1-height*height);
        const o=mesh(g,flowerGeometry,blossomMats[(j+i*3)%5],x+Math.cos(q)*rad,y+height*.074,z+Math.sin(q)*rad);
        o.scale.set(.046,.038,.045);o.rotation.y=q;o.castShadow=false;
      }
    }
  };
  makePot(2.43,.68,1.02,true);
  makePot(2.71,.53,.74,false);
  makePot(-4.93,-4.68,.93,true);
  makePot(-5.41,-4.55,.82,false);

  // A pruned street-side tree rises on the far flank, with individually lit foliage clusters.
  const tree=at(root,-5.79,.13,-2.27), crownGeo=new THREE.IcosahedronGeometry(1,1);
  tree.name='側庭の植木'; tree.scale.x=.68;
  cyl(tree,0,.09,0,.35,.32,.18,0x697875,12);
  cyl(tree,0,.177,0,.315,.31,.019,0x504f48,12);
  tube(tree,[[0,.17,0],[.018,.78,.012],[-.08,1.38,.05],[.018,1.99,.08],[-.10,2.62,.11]],.061,0x6e6357,16);
  const branches=[[-.39,2.13,.20],[.39,2.23,.21],[.18,2.47,-.32],[-.27,2.63,-.18],[.05,2.87,.06],[-.27,2.25,.36]];
  branches.forEach(([bx,by,bz],i)=>{
    tube(tree,[[-.033,by-1.19,.035],[bx*.23,by-.57,bz*.18],[bx*.77,by-.21,bz*.61],[bx,by,bz]],.035,0x645d51,8);
    for(let j=0;j<5;j++){
      const a=j*2.39996+i*1.51, rr=j===0?0:.193+rand()*.069, yy=.071+rand()*.132;
      const c=mesh(tree,crownGeo,leafMats[(i+2*j)%6],bx+rr*Math.cos(a),by+yy,bz+rr*Math.sin(a));
      c.rotation.set(rand()*.5,a,.18-rand()*.36);
      c.scale.set(.264+rand()*.097,.199+rand()*.102,.239+rand()*.085);
    }
  });
}

export function createProps(scene) {
  const root=new THREE.Group();
  root.name='月見二丁目の街具';
  scene.add(root);
  buildVendor(root);
  buildBike(root);
  buildUmbrellas(root);
  buildBoardAndBins(root);
  buildLighting(root);
  buildPylonSign(root);
  buildPower(root);
  const signals=buildSignals(root);
  buildGuardrails(root);
  buildServiceYard(root);
  buildGreenery(root);
  const bright=[0x8ce7c3,0xf3bd68,0xf68c74].map(c=>new THREE.Color(c));
  const dark=[0x364d4a,0x544d42,0x574343].map(c=>new THREE.Color(c));
  return {update(t) {
    const phase=(t+1.1)%22;
    const active=phase<10?0:phase<12?1:2;
    for(let i=0;i<3;i++) signals[i].color.copy(i===active?bright[i]:dark[i]);
  }};
}
