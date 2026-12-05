import * as THREE from 'three';

// The upstairs dwelling shares the back wall of the shop. Everything is in metres.
export function createLoft(scene) {
  const loft = new THREE.Group();
  loft.position.set(-2.75, 3.28, -3.02);
  scene.add(loft);
  const mats = new Map();
  function paint(hex) {
    if (!mats.has(hex)) mats.set(hex, new THREE.MeshLambertMaterial({ color: hex }));
    return mats.get(hex);
  }
  const dark = paint(0x263740), metal = paint(0x617f87), timber = paint(0x715653);
  const trim = paint(0xa59582), wall = paint(0x829294);
  function mesh(g, m, x, y, z) {
    const o = new THREE.Mesh(g, m);
    o.position.set(x,y,z);
    o.castShadow = o.receiveShadow = true;
    loft.add(o);
    return o;
  }
  function box(x,y,z,w,h,d,m) { return mesh(new THREE.BoxGeometry(w,h,d),m,x,y,z); }
  function rod(a,b,r,m,n=8) {
    const av = new THREE.Vector3(...a), bv = new THREE.Vector3(...b);
    const d = bv.clone().sub(av);
    const o = mesh(new THREE.CylinderGeometry(r,r,d.length(),n),m,...av.add(bv).multiplyScalar(.5).toArray());
    o.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());
    return o;
  }

  const W=3.78, D=1.98, eave=1.72, ridge=2.23;
  box(0,eave/2,0,W,eave,D,wall);
  // Slate weatherboards with a narrow shadow below each overlap.
  for (const side of [-1,1]) {
    for (let i=0;i<12;i++) {
      const y=.115+i*.14;
      box(0,y,side*(D/2+.008),W,.014,.022,metal);
      box(side*(W/2+.008),y,0,.022,.014,D,metal);
    }
    for (const other of [-1,1]) box(side*(W/2-.025),.87,other*D/2,.07,1.74,.08,dark);
  }

  function windowTexture(dusk) {
    const c=document.createElement('canvas'); c.width=480; c.height=224;
    const g=c.getContext('2d');
    const gradient=g.createLinearGradient(0,0,420,210);
    const stops=dusk?['#ffc68e','#f0a46f','#a95f60']:['#f7d890','#ffc981','#d48a64'];
    stops.forEach((s,i)=>gradient.addColorStop(i/2,s));
    g.fillStyle=gradient;g.fillRect(0,0,480,224);
    // Silhouettes just inside the curtain: a pendant, low books and a potted fern.
    g.fillStyle='rgba(98,70,66,.36)';
    g.fillRect(328,0,2,43);
    g.beginPath();g.moveTo(325,41);g.quadraticCurveTo(305,43,299,57);g.lineTo(358,57);g.quadraticCurveTo(350,44,333,41);g.fill();
    const lit=g.createRadialGradient(328,64,1,328,64,124);
    lit.addColorStop(0,'rgba(255,240,164,.68)');lit.addColorStop(1,'rgba(255,216,147,0)');
    g.fillStyle=lit;g.fillRect(195,0,280,224);
    g.fillStyle='rgba(98,68,67,.47)';
    g.fillRect(0,184,192,7);g.fillRect(31,169,22,14);g.fillRect(55,158,9,25);
    g.fillRect(65,152,6,31);g.fillRect(74,159,10,24);
    g.beginPath();g.moveTo(116,161);g.lineTo(145,161);g.lineTo(142,183);g.lineTo(121,183);g.fill();
    for(let j=0;j<5;j++){
      const start=130+(j-2)*19,end=94+Math.abs(j-2)*10;
      g.strokeStyle='rgba(109,80,66,.59)';g.lineWidth=2;g.beginPath();g.moveTo(131,162);g.quadraticCurveTo(start,140,start,end);g.stroke();
      for(let k=0;k<3;k++){
        const xx=131+(start-131)*(k+1)/3,yy=156-(k+1)*(156-end)/3;
        for(const side of [-1,1]){
          g.beginPath();g.ellipse(xx+side*5,yy+3,8,3,side*.72,0,Math.PI*2);g.fill();
        }
      }
    }
    for(let i=0;i<19;i++){
      const x=i*28-10, k=Math.sin(i*4)*6;
      g.fillStyle=i%3?'rgba(255,225,169,.19)':'rgba(143,78,76,.15)';
      g.beginPath();g.moveTo(x,0);g.lineTo(x+9,0);g.lineTo(x+12+k,219);g.lineTo(x+k,219);g.fill();
    }
    g.fillStyle='rgba(149,86,78,.22)';g.fillRect(0,205,480,7);
    const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;
    return new THREE.MeshBasicMaterial({map:tex});
  }
  function windowFrame(x,y,z,w,h,angle,mat) {
    const group=new THREE.Group();group.position.set(x,y,z);group.rotation.y=angle;loft.add(group);
    function frameBox(x,y,z,w,h,d,m) {
      const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);o.position.set(x,y,z);group.add(o);return o;
    }
    frameBox(0,0,0,w+.13,h+.14,.09,timber);
    const glass=new THREE.Mesh(new THREE.PlaneGeometry(w,h),mat);glass.position.z=.052;group.add(glass);
    for (const xx of [-w/2,0,w/2]) frameBox(xx,0,.066,.047,h,.035,dark);
    for (const yy of [-h/2,h*.23,h/2]) frameBox(0,yy,.068,w,.035,.035,dark);
    frameBox(0,-h*.5-.035,.085,w+.18,.05,.21,trim);
  }
  windowFrame(-.30,.98,D/2+.018,2.09,1.06,0,windowTexture(false));
  windowFrame(W/2+.018,1.01,.05,1.06,.79,Math.PI/2,windowTexture(true));
  windowFrame(.47,.97,-D/2-.018,.98,.74,Math.PI,windowTexture(true));

  // A tiny balcony with a rail, planter troughs and late-season grasses.
  box(-.29,.32,1.18,2.30,.095,.46,dark);
  box(-.29,.345,1.18,2.22,.065,.43,timber);
  for(const x of [-1.38,-.82,-.27,.28,.80]) {
    box(x,.56,1.38,.027,.42,.027,dark);
  }
  box(-.29,.77,1.38,2.23,.037,.044,trim);
  box(-.29,.48,1.38,2.23,.024,.024,metal);
  for (const x of [-1.38,.80]) box(x,.77,1.18,.025,.034,.42,trim);
  for(const x of [-1.08,.54]){
    box(x,.44,1.21,.43,.16,.19,paint(0xa76a5c));
    box(x,.526,1.21,.47,.035,.215,paint(0xc4886d));
    for(let j=0;j<9;j++){
      const a=j*2.4;
      const leaf=mesh(new THREE.IcosahedronGeometry(1,0),paint([0x446b57,0x64845c,0x819668][j%3]),x+Math.sin(a)*.17,.58+(j%3)*.022,1.21+Math.cos(a)*.055);
      leaf.scale.set(.06,.12,.046);leaf.rotation.z=.65*Math.sin(a);
    }
  }

  // Gable end panels, board trim and a small louvred attic vent.
  for (const side of [-1,1]) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute([
      side*W/2,eave,-D/2, side*W/2,ridge,0, side*W/2,eave,D/2
    ],3));
    g.computeVertexNormals();
    const face=paint(0x768c8b).clone();face.side=THREE.DoubleSide;mesh(g,face,0,0,0);
    box(side*(W/2+.03),eave+.14,0,.036,.19,.32,dark);
    for(let i=0;i<4;i++)box(side*(W/2+.05),eave+.065+i*.042,0,.028,.017,.29,metal);
  }
  // Interlocking shallow blue tiles. Each course has its own raised lip and glaze.
  const run=1.24, rise=.59, width=4.12, angle=Math.atan2(rise,run);
  const slope=Math.hypot(run,rise), tileCount=19, step=width/tileCount;
  const tilePalette=[0x436477,0x54768a,0x486d83,0x5a7c90,0x405e75];
  for(const side of [-1,1]){
    const roof=box(0,ridge-rise/2+.01,side*run/2,width+.04,.075,slope+.09,dark);
    roof.rotation.x=side*angle;
    box(0,ridge-rise-.011,side*run,width+.09,.096,.095,timber);
    for(let k=0;k<5;k++){
      let near=k/5, far=(k+1)/5;
      for(let j=0;j<tileCount;j++){
        const x=-width/2+(j+.5)*step;
        const tile=box(x,ridge-rise*(near+far)/2+.066,side*run*(near+far)/2,step-.006,.055,slope/5+.025,paint(tilePalette[(j*13+k*11+Math.floor(j/4))%5]));
        tile.rotation.x=side*angle;
        rod([x-step*.5,ridge-rise*near+.099,side*run*near],[x-step*.5,ridge-rise*far+.102,side*run*far],.029,paint(tilePalette[(j*2+k+2)%5]),7);
      }
    }
    // Gutters, cable clips and the outlet downpipe.
    rod([-2.09,ridge-rise-.085,side*1.27],[2.09,ridge-rise-.085,side*1.27],.05,metal);
    for(const x of [-1.88,-1.27,-.66,-.05,.56,1.17,1.78])box(x,ridge-rise-.1,side*1.22,.023,.085,.15,dark);
  }
  rod([-2.13,ridge+.12,0],[2.13,ridge+.12,0],.093,paint(0x3d5665),12);
  for(let i=0;i<15;i++){
    const x=-2.08+i*.291;
    rod([x,ridge+.122,0],[x+.026,ridge+.122,0],.10,metal,12);
  }
  rod([1.79,1.56,-1.27],[1.79,1.46,-1.03],.047,metal);
  rod([1.79,1.46,-1.03],[1.79,.04,-1.03],.047,metal);
  // Small Yagi aerial in silhouette, guyed to the ridge.
  const mastX=-1.22, mastZ=-.36;
  rod([mastX,1.91,mastZ],[mastX,3.03,mastZ],.024,metal);
  rod([mastX-.51,3.01,mastZ-.11],[mastX+.51,3.01,mastZ+.11],.018,trim);
  for(let j=0;j<7;j++){
    const x=mastX-.48+j*.15,z=mastZ+(j-3)*.032,length=.14+j*.018;
    rod([x+.042,3.013,z-length],[x-.042,3.013,z+length],.013,trim,6);
  }
  for (const dx of [-.42,.42]) rod([mastX,2.62,mastZ],[mastX+dx,2.03,mastZ-.18],.008,dark,5);
}
