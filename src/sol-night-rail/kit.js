import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
export {T};
export const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
export const mix=(a,b,t)=>a+(b-a)*t;
export const TAU=Math.PI*2;
export function rng(seed){return ()=>{seed=(1664525*seed+1013904223)>>>0;return seed/4294967296;};}
export function stage({near=.1,far=200,fov=40,clear=0x000000,exposure=1,shadows=false}={}){
  let renderer;
  try {renderer=new T.WebGLRenderer({alpha:true,antialias:true});}
  catch(e){document.querySelector('#fallback').hidden=false;throw e;}
  renderer.setClearColor(clear,0);
  renderer.outputColorSpace=T.SRGBColorSpace;
  renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.toneMappingExposure=exposure;
  renderer.shadowMap.enabled=shadows;
  renderer.shadowMap.type=T.PCFShadowMap;
  const scene=new T.Scene(), cam=new T.PerspectiveCamera(fov,1,near,far);
  const canvas=renderer.domElement;
  document.querySelector('#view').append(canvas);
  function size(){
    const w=canvas.parentElement.clientWidth, h=canvas.parentElement.clientHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio,w<600?1.55:1.65));
    renderer.setSize(w,h);
    cam.aspect=w/h;cam.updateProjectionMatrix();
  }
  addEventListener('resize',size);size();
  return {scene,cam,renderer,canvas};
}
export function shapes(){
  const cube=new T.BoxGeometry(1,1,1);
  const cy=new T.CylinderGeometry(1,1,1,12);
  const sph=new T.SphereGeometry(1,14,10);
  const ico=new T.IcosahedronGeometry(1,1);
  const materials=new Map();
  function mat(c){
    if(typeof c==='object')return c;
    if(!materials.has(c)){
      const lit=typeof c==='string'&&c.startsWith('!');
      const color=lit?c.slice(1):c;
      materials.set(c,lit?new T.MeshBasicMaterial({color}):new T.MeshStandardMaterial({color,roughness:.84}));
    }
    return materials.get(c);
  }
  function mesh(g,c,x,y,z,sx=1,sy=1,sz=1,root){
    const m=new T.Mesh(g,mat(c));m.position.set(x,y,z);m.scale.set(sx,sy,sz);
    root.add(m);return m;
  }
  const box=(r,c,x,y,z,w,h,d)=>mesh(cube,c,x,y,z,w,h,d,r);
  const ball=(r,c,x,y,z,w,h=w,d=w)=>mesh(sph,c,x,y,z,w,h,d,r);
  const rock=(r,c,x,y,z,w,h=w,d=w)=>mesh(ico,c,x,y,z,w,h,d,r);
  const cyl=(r,c,x,y,z,q,h)=>mesh(cy,c,x,y,z,q,h,q,r);
  function beam(r,c,a,b,w,d=w,round=false){
    const p=new T.Vector3(...a),q=new T.Vector3(...b),v=q.clone().sub(p);
    const o=mesh(round?cy:cube,c,...p.lerp(q,.5).toArray(),w,v.length(),d,r);
    o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize());return o;
  }
  function line(r,c,points,w=.035){
    const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
    return mesh(new T.TubeGeometry(curve,Math.max(8,points.length*4),w,5,false),c,0,0,0,1,1,1,r);
  }
  function group(r,x=0,y=0,z=0){const o=new T.Group();o.position.set(x,y,z);r.add(o);return o;}
  return {box,ball,cyl,rock,mesh,beam,line,group,mat,cube};
}
export function batch(root,{merge=false}={}){
  root.updateMatrixWorld(true);
  const batches=new Map(), leftover=new Map();
  root.traverse(o=>{
    if(!o.isMesh || Array.isArray(o.material) || o.material.transparent || o.userData.keep)return;
    const k=o.geometry.uuid+'/'+o.material.uuid+'/'+o.castShadow+'/'+o.receiveShadow;
    if(!batches.has(k))batches.set(k,[]);
    batches.get(k).push(o);
  });
  const inv=root.matrixWorld.clone().invert(), matrix=new T.Matrix4();
  for(const nodes of batches.values()){
    if(nodes.length<(merge?9:3)){
      if(merge){
        const {geometry,material,castShadow,receiveShadow}=nodes[0];
        const attributes=Object.keys(geometry.attributes).sort().join('/');
        const key=[material.uuid,castShadow,receiveShadow,attributes].join('/');
        if(!leftover.has(key))leftover.set(key,[]);
        leftover.get(key).push(...nodes);
      }
      continue;
    }
    const first=nodes[0], mesh=new T.InstancedMesh(first.geometry,first.material,nodes.length);
    mesh.castShadow=first.castShadow;mesh.receiveShadow=first.receiveShadow;
    nodes.forEach((o,i)=>{mesh.setMatrixAt(i,matrix.multiplyMatrices(inv,o.matrixWorld));o.removeFromParent();});
    root.add(mesh);
  }
  for(const nodes of leftover.values()){
    if(nodes.length<2)continue;
    const copies=nodes.map(o=>{
      const geometry=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();
      return geometry.applyMatrix4(matrix.multiplyMatrices(inv,o.matrixWorld));
    });
    const combined=mergeGeometries(copies);
    copies.forEach(g=>g.dispose());
    if(!combined)continue;
    const first=nodes[0], mesh=new T.Mesh(combined,first.material);
    mesh.castShadow=first.castShadow;mesh.receiveShadow=first.receiveShadow;
    nodes.forEach(o=>o.removeFromParent());root.add(mesh);
  }
}
export function label(text,{bg='#211f34',fg='#fff1c0',w=512,h=128,font='bold 68px sans-serif',border='#c59d64'}={}){
  const c=document.createElement('canvas');c.width=w;c.height=h;
  const x=c.getContext('2d');
  x.fillStyle=bg;x.fillRect(0,0,w,h);
  if(border){x.strokeStyle=border;x.lineWidth=5;x.strokeRect(9,9,w-18,h-18);}
  x.fillStyle=fg;x.font=font;x.textAlign='center';x.textBaseline='middle';x.fillText(text,w/2,h/2,w-36);
  const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
  return new T.MeshBasicMaterial({map:tex,side:T.DoubleSide});
}
export const plane=new T.PlaneGeometry(1,1);
const textures=new Map();
export function soft(type='glow'){
  if(textures.has(type))return textures.get(type);
  const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d');
  const g=x.createRadialGradient(64,64,1,64,64,63);
  if(type==='steam'){g.addColorStop(0,'rgba(240,243,255,.65)');g.addColorStop(.35,'rgba(220,224,255,.25)');}
  else {g.addColorStop(0,'rgba(255,255,255,.83)');g.addColorStop(.28,'rgba(255,255,255,.4)');g.addColorStop(.62,'rgba(255,255,255,.07)');}
  g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,128,128);
  const t=new T.CanvasTexture(c);textures.set(type,t);return t;
}
export function glow(r,x,y,z,color,size,opacity=.5,type='glow'){
  const s=new T.Sprite(new T.SpriteMaterial({map:soft(type),color,opacity,transparent:true,depthWrite:false,blending:type==='steam'?T.NormalBlending:T.AdditiveBlending}));
  s.position.set(x,y,z);s.scale.set(size,size,1);r.add(s);return s;
}
export function pool(r,x,z,w,d,color,opacity=.4,y=.036){
  const m=new T.Mesh(plane,new T.MeshBasicMaterial({map:soft(),color,transparent:true,opacity,blending:T.AdditiveBlending,depthWrite:false}));
  m.rotation.x=-Math.PI/2;m.position.set(x,y,z);m.scale.set(w,d,1);r.add(m);return m;
}
