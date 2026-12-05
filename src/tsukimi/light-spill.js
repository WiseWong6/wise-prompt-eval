import * as THREE from 'three';

export function addLightSpill(scene) {
  const c=document.createElement('canvas');c.width=c.height=128;
  const ctx=c.getContext('2d');
  const g=ctx.createRadialGradient(64,64,0,64,64,64);
  for(const [k,v] of [[0,1],[.07,.64],[.17,.36],[.34,.16],[.62,.046],[1,0]])
    g.addColorStop(k,'rgba(255,255,255,'+v+')');
  ctx.fillStyle=g;ctx.fillRect(0,0,128,128);
  const map=new THREE.CanvasTexture(c);
  function halo(x,y,z,w,h,tint,opacity) {
    const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map,color:tint,opacity,transparent:true,
      blending:THREE.AdditiveBlending,depthTest:true,depthWrite:false}));
    sprite.position.set(x,y,z);sprite.scale.set(w,h,1);sprite.renderOrder=10;scene.add(sprite);
  }
  halo(-5.79,3.905,2.638,1.76,1.76,0xffae68,.63);
  halo(-5.91,4.02,.107,2.27,2.38,0x66f6dc,.21);
  halo(-4.7,1.30,1.53,1.90,2.38,0xffbb7b,.11);
  halo(2.60,2.95,-.487,1.34,1.34,0xffe49b,.12);

  // Transmitted light from the actual openings, broken at mullions. The moving
  // sidewalk reflection is still rendered above this diffuse pool of light.
  const cm=document.createElement('canvas');cm.width=768;cm.height=192;
  const cx=cm.getContext('2d');
  const panes=[[-4.87,-3.2],[-3.1,-1.65],[-1.54,.18],[.3,1.98]];
  for(const [left,right] of panes){
    const x=(left+5.1)/7.48*768,r=(right+5.1)/7.48*768;
    cx.save();cx.filter='blur(6px)';
    const fade=cx.createLinearGradient(0,192,0,0);
    fade.addColorStop(0,'rgba(255,191,105,.64)');fade.addColorStop(.43,'rgba(255,170,83,.28)');fade.addColorStop(1,'rgba(255,152,71,0)');
    cx.fillStyle=fade;
    cx.beginPath();cx.moveTo(x,192);cx.lineTo(r,192);cx.lineTo(r-22,2);cx.lineTo(x-25,2);cx.fill();cx.restore();
  }
  const tex=new THREE.CanvasTexture(cm);tex.colorSpace=THREE.SRGBColorSpace;
  const plane=new THREE.Mesh(new THREE.PlaneGeometry(7.48,1.59),new THREE.MeshBasicMaterial({
    map:tex,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,opacity:.44
  }));
  plane.rotation.x=-Math.PI/2;plane.rotation.z=Math.PI;
  plane.scale.x=-1;
  plane.position.set(-1.36,.1317,1.434);plane.renderOrder=2;scene.add(plane);
}
