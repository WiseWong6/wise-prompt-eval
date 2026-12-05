import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const floorY=2.32;
const TAU=Math.PI*2;
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const shortest=(a,b)=>T.MathUtils.euclideanModulo(b-a+Math.PI,TAU)-Math.PI;

function makePenguin(){
  const group=new T.Group(), sphere=new T.SphereGeometry(1,22,16);
  const mat=color=>new T.MeshStandardMaterial({color,roughness:.67});
  const ink=mat(0x182e39),ivory=mat(0xfff6e3),red=mat(0xce5f4d),gold=mat(0xebae5d);
  function part(material,x,y,z,sx,sy,sz){
    const m=new T.Mesh(sphere,material);
    m.position.set(x,y,z);m.scale.set(sx,sy,sz);m.castShadow=true;group.add(m);return m;
  }
  part(ink,0,.80,0,.51,.72,.43);
  part(ivory,0,.76,.176,.46,.61,.32);
  part(ink,0,1.40,0,.43,.42,.392);
  for(const side of [-1,1]){
    part(ivory,side*.142,1.43,.301,.17,.18,.085);
    part(ink,side*.128,1.46,.376,.057,.079,.031);
    part(ivory,side*.128-.011,1.482,.402,.014,.02,.009);
  }
  part(gold,0,1.31,.387,.145,.073,.132);
  const neck=part(red,0,1.13,.015,.42,.091,.355);
  neck.rotation.z=.06;
  part(red,-.235,.945,.312,.101,.21,.058).rotation.z=-.32;
  const feet=[],wings=[];
  for(const s of [-1,1]){
    const f=part(gold,s*.225,.135,.10,.194,.10,.246);feet.push(f);
    const wing=part(ink,s*.465,.81,-.005,.133,.37,.15);
    wing.rotation.z=s*.24;wings.push(wing);
  }
  const shadowCanvas=document.createElement('canvas');
  shadowCanvas.width=shadowCanvas.height=48;
  const ctx=shadowCanvas.getContext('2d'),fade=ctx.createRadialGradient(24,24,0,24,24,24);
  fade.addColorStop(0,'rgba(35,43,41,.56)');fade.addColorStop(.40,'rgba(35,43,41,.37)');fade.addColorStop(1,'rgba(35,43,41,0)');
  ctx.fillStyle=fade;ctx.fillRect(0,0,48,48);
  const shadow=new T.Mesh(new T.PlaneGeometry(1.8,1.18).rotateX(-Math.PI/2),
    new T.MeshBasicMaterial({map:new T.CanvasTexture(shadowCanvas),transparent:true,depthWrite:false}));
  group.visible=shadow.visible=false;
  return {group,feet,wings,shadow};
}

export function createNavigation(scene,camera,viewport,canvas,land,buildings,choose,interrupt){
  const orbit=new OrbitControls(camera,canvas);
  orbit.enableDamping=true;orbit.dampingFactor=.13;
  orbit.minDistance=4.4;orbit.maxDistance=820;
  orbit.maxPolarAngle=Math.PI*.494;orbit.minPolarAngle=.025;
  orbit.enablePan=true;orbit.screenSpacePanning=false;orbit.rotateSpeed=.62;orbit.zoomSpeed=.8;
  const avatar=makePenguin();scene.add(avatar.group,avatar.shadow);
  const player=V(36,floorY,134), dir=V(), temp=V(), desired=V(), targetTemp=V();
  let yaw=.11, pitch=.16, avatarYaw=Math.PI, walking=false, step=0, firstWalk=true;
  let mode='orbit', flight=null, width=0,height=0, dragging=null, pressedAt=null, tour=null;
  const keys=new Set(), stick={x:0,z:0};
  const sphere=()=>new T.Spherical().setFromVector3(camera.position.clone().sub(orbit.target));
  const ordered=['museum','homes','cloud','towers','spiral'];
  const views={
    spiral:[.73,.41,1.04],cloud:[-1.05,.49,1.04],towers:[1.06,.46,1.04],
    homes:[-.92,.51,1.07],museum:[.44,.59,1.04]
  };
  function homePose(){
    const aspect=width/height, narrow=aspect<.88;
    return {target:V(0,narrow?12:18,-4),angle:narrow?.28:.94, elevation:narrow?.61:.43,
      distance:narrow?Math.max(475,288/aspect):Math.max(345,477/aspect)};
  }
  function pose(id){
    const b=buildings[id], v=views[id], n=width/height;
    const d=Math.max(b.height*.93,b.radius*.99,27);
    return {target:V(b.center.x,floorY+b.height*.37,b.center.z),angle:v[0],elevation:v[1],
      distance:d*(1/Math.tan(T.MathUtils.degToRad(camera.fov/2)))*.82*v[2]*Math.max(1,1.02/n)};
  }
  function setPose(p){
    orbit.target.copy(p.target);
    camera.position.setFromSphericalCoords(p.distance,Math.PI*.5-p.elevation,p.angle).add(p.target);
    camera.lookAt(p.target);
  }
  function glide(p,seconds=.98,arc=0){
    const sp=sphere();
    flight={progress:0,seconds,arc,from:{target:orbit.target.clone(),angle:sp.theta,elevation:Math.PI*.5-sp.phi,distance:sp.radius},to:p};
  }
  function advanceFlight(dt){
    if(!flight)return;
    const f=flight,a=f.from,b=f.to;
    f.progress=Math.min(1,f.progress+dt/f.seconds);
    const t=f.progress*f.progress*(3-2*f.progress);
    setPose({target:targetTemp.lerpVectors(a.target,b.target,t), angle:a.angle+shortest(a.angle,b.angle)*t,
      elevation:T.MathUtils.lerp(a.elevation,b.elevation,t)+Math.sin(t*Math.PI)*f.arc,
      distance:T.MathUtils.lerp(a.distance,b.distance,t)+Math.sin(t*Math.PI)*f.arc*150});
    if(f.progress>=1)flight=null;
  }
  function resize(){
    width=viewport.clientWidth;height=viewport.clientHeight;
    camera.aspect=width/Math.max(1,height);
    camera.fov=mode==='first'?64:mode==='third'?55:width<630?46:39;
    const offset=width>940?-Math.min(124,width*.085):0;
    if(mode==='orbit'&&offset) camera.setViewOffset(width,height,offset,0,width,height);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
  }
  function free(x,z){
    if(!land.contains(x,z))return false;
    if(land.isSolid?.(x,z))return false;
    for(const b of Object.values(buildings))if(b.isSolid?.(x,z))return false;
    return true;
  }
  function place(x,z){
    if(free(x,z)){player.set(x,floorY,z);return true;}
    for(let d=1;d<=25;d+=1.5){
      for(let a=0;a<TAU;a+=Math.PI/8){
        const nx=x+d*Math.cos(a),nz=z+d*Math.sin(a);
        if(free(nx,nz)){player.set(nx,floorY,nz);return true;}
      }
    }
    return false;
  }
  function ground(dt){
    let x=Number(keys.has('KeyD')||keys.has('ArrowRight'))-Number(keys.has('KeyA')||keys.has('ArrowLeft'))+stick.x;
    let z=Number(keys.has('KeyW')||keys.has('ArrowUp'))-Number(keys.has('KeyS')||keys.has('ArrowDown'))+stick.z;
    const magnitude=Math.hypot(x,z);
    if(magnitude>1){x/=magnitude;z/=magnitude;}
    const speed=(keys.has('ShiftLeft')||keys.has('ShiftRight'))?11.5:5.35;
    const dx=(Math.cos(yaw)*x+Math.sin(yaw)*z)*speed*dt;
    const dz=(Math.sin(yaw)*x-Math.cos(yaw)*z)*speed*dt;
    if(dx&&free(player.x+dx,player.z))player.x+=dx;
    if(dz&&free(player.x,player.z+dz))player.z+=dz;
    player.y=land.walkHeight?.(player.x,player.z)??floorY;
    walking=magnitude>.04;
    if(walking){
      avatarYaw+=shortest(avatarYaw,Math.atan2(dx,dz))*(1-Math.exp(-dt*10));step+=dt*speed*2.15;
    }
    const bob=walking?Math.sin(step)*.055:0;
    dir.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch));
    avatar.group.visible=avatar.shadow.visible=mode==='third';
    avatar.shadow.position.set(player.x+.09,player.y+.055,player.z+.04);avatar.shadow.rotation.y=avatarYaw;
    avatar.group.position.copy(player);avatar.group.position.y+=Math.abs(bob);
    avatar.group.rotation.y=avatarYaw;
    avatar.feet[0].rotation.x=bob*6;avatar.feet[1].rotation.x=-bob*6;
    avatar.wings[0].rotation.x=bob*4;avatar.wings[1].rotation.x=-bob*4;
    if(mode==='first'){
      camera.position.copy(player);camera.position.y+=1.64+bob*.22;
      camera.lookAt(temp.copy(camera.position).add(dir));
    }else{
      const follow=6.1;
      const armX=-Math.sin(yaw)*Math.cos(pitch)*follow,armZ=Math.cos(yaw)*Math.cos(pitch)*follow;
      let distanceFactor=1;
      for(let i=1;i<=10;i++){
        const f=i/10;
        if(!free(player.x+armX*f,player.z+armZ*f)){distanceFactor=Math.max(.12,f-.1);break;}
      }
      camera.position.set(player.x+armX*distanceFactor,Math.max((land.walkHeight?.(player.x+armX*distanceFactor,player.z+armZ*distanceFactor)??floorY)+.45,player.y+2.85-Math.sin(pitch)*follow*distanceFactor),player.z+armZ*distanceFactor);
      desired.copy(player).addScaledVector(dir,2.1);desired.y+=1.28;camera.lookAt(desired);
    }
  }
  function changeMode(next,id){
    flight=null;tour=null;
    if(next===mode)return;
    const wasWalk=mode!=='orbit';
    mode=next;orbit.enabled=next==='orbit';resize();keys.clear();stick.x=stick.z=0;
    if(next==='orbit'){
      avatar.group.visible=avatar.shadow.visible=false;
      const p=id?pose(id):homePose();setPose(p);orbit.update();
    }else{
      if(!wasWalk){
        if(id){
          const b=buildings[id];
          place(b.center.x+b.radius*.48,b.center.z+b.radius+4);
          yaw=Math.atan2(b.center.x-player.x,player.z-b.center.z);
          pitch=.18;
        }else if(firstWalk){
          place(36,134);yaw=-.12;pitch=.23;
        }
        firstWalk=false;avatarYaw=Math.PI-yaw+Math.PI-.5;
      }
      ground(0);
    }
  }
  orbit.addEventListener('start',()=>{
    if(mode==='orbit'){flight=null;if(tour){tour=null;interrupt();}}
  });
  canvas.tabIndex=0;canvas.setAttribute('aria-label','三维沙盘。拖动观察，滚轮缩放；地面漫游使用方向键或 WASD。');
  canvas.addEventListener('pointerdown',e=>{
    canvas.focus({preventScroll:true});pressedAt={x:e.clientX,y:e.clientY};
    if(mode!=='orbit'){dragging={id:e.pointerId,x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId);}
  });
  canvas.addEventListener('pointermove',e=>{
    if(!dragging||dragging.id!==e.pointerId)return;
    yaw-=(e.clientX-dragging.x)*.004;
    pitch=T.MathUtils.clamp(pitch-(e.clientY-dragging.y)*.0035,-1.02,1.18);
    dragging.x=e.clientX;dragging.y=e.clientY;
  });
  const ray=new T.Raycaster(),pt=new T.Vector2();
  function pick(e){
    const rect=canvas.getBoundingClientRect();
    pt.set((e.clientX-rect.left)/rect.width*2-1,1-(e.clientY-rect.top)/rect.height*2);
    ray.setFromCamera(pt,camera);
    const hits=ray.intersectObjects(Object.values(buildings).map(b=>b.group),true);
    for(const hit of hits){
      const materials=Array.isArray(hit.object.material)?hit.object.material:[hit.object.material];
      if(materials[0].clippingPlanes?.some(p=>p.distanceToPoint(hit.point)<0))continue;
      let node=hit.object;
      while(node&&!node.userData.landmarkId)node=node.parent;
      if(node){choose(node.userData.landmarkId,mode);return;}
    }
  }
  canvas.addEventListener('pointerup',e=>{
    if(pressedAt&&e.button===0&&Math.hypot(e.clientX-pressedAt.x,e.clientY-pressedAt.y)<4)pick(e);
    dragging=null;pressedAt=null;
  });
  canvas.addEventListener('pointercancel',()=>{dragging=null;pressedAt=null;});
  const onKey=(e,down)=>{
    if(mode==='orbit'||/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName))return;
    if(!['KeyW','KeyA','KeyS','KeyD','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','ShiftLeft','ShiftRight'].includes(e.code))return;
    if(e.ctrlKey||e.metaKey||e.altKey)return;
    e.preventDefault();if(down)keys.add(e.code);else keys.delete(e.code);
  };
  window.addEventListener('keydown',e=>onKey(e,true));window.addEventListener('keyup',e=>onKey(e,false));
  window.addEventListener('blur',()=>{keys.clear();stick.x=stick.z=0;dragging=null;});
  function flyTo(id){const p=id?pose(id):homePose();glide(p,1.15,.055);}
  function startTour(report){
    tour={i:-1,elapsed:0,report}; nextShot();
  }
  function nextShot(){
    tour.i++;tour.elapsed=0;
    const id=ordered[tour.i];
    if(!id){
      const report=tour.report;tour=null;report(null,true);glide(homePose(),2.4,.06);return;
    }
    const p=pose(id);
    p.angle-=.25;p.distance*=1.16;
    glide(p,2.8,.12);tour.report(id,false);
  }
  resize();setPose(homePose());orbit.update();
  return {
    resize, mode:changeMode, flyTo, startTour,
    stopTour(){tour=null;flight=null;},
    move(v){stick.x=v.x;stick.z=v.z;},
    mapMove(p){if(mode!=='orbit')place(p.x,p.z);else{
      const sp=sphere();glide({target:V(p.x,5,p.z),angle:sp.theta,elevation:Math.PI/2-sp.phi,distance:Math.min(sp.radius,145)});
    }},
    north(){if(mode!=='orbit'){yaw=0;return;}const sp=sphere();glide({target:orbit.target.clone(),angle:0,elevation:Math.PI/2-sp.phi,distance:sp.radius});},
    zoom(f){if(mode!=='orbit')return;const sp=sphere();glide({target:orbit.target.clone(),angle:sp.theta,elevation:Math.PI/2-sp.phi,distance:T.MathUtils.clamp(sp.radius*f,4.4,820)},.27);},
    update(dt){
      if(mode!=='orbit'){ground(Math.min(.09,dt));return;}
      if(tour){
        tour.elapsed+=dt;
        if(tour.elapsed>=6.6)nextShot();
        else if(tour.elapsed>2.8&&!flight){
          const offset=camera.position.sub(orbit.target);
          offset.applyAxisAngle(T.Object3D.DEFAULT_UP,dt*.083);offset.add(orbit.target);
        }
      }
      advanceFlight(dt);orbit.update(dt);
    },
    target:orbit.target,player
  };
}
