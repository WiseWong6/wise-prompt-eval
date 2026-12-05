import * as T from 'three';
import { buildLandscape } from './landscape.js';
import { buildLandmarks } from './buildings.js';
import { createAtmosphere } from './atmosphere.js';
import { createNavigation } from './navigation.js';
import { setupMap } from './map.js';
import { setupUI } from './ui.js';

const viewport=document.querySelector('#viewport');
const layer=document.querySelector('#labels');
const state={selected:null, mode:'orbit', weather:'clear', night:false, cut:1, tour:false, record:false, labels:true};
const ids=['cloud','towers','homes','spiral','museum'];
const titles=['腾云中心','云海大厦','企鹅公寓','腾讯螺旋','科技馆'];

function download(blob,extension) {
  const a=document.createElement('a'), url=URL.createObjectURL(blob);
  const stamp=new Date().toISOString().replace(/[:.]/g,'-');
  a.href=url;a.download='腾讯企鹅岛-'+stamp+'.'+extension;
  document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
}

function init(){
  const renderer=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'});
  const canvas=renderer.domElement;
  viewport.append(canvas);
  renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.65));
  renderer.setSize(viewport.clientWidth,viewport.clientHeight,false);
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFShadowMap;
  renderer.shadowMap.autoUpdate=false;
  renderer.shadowMap.needsUpdate=true;
  renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.localClippingEnabled=true;
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(39,1,.14,2400);
  const atmosphere=createAtmosphere(scene,renderer);
  const land=buildLandscape(T,scene), buildings=buildLandmarks(T,scene);
  const cameraDir=new T.Vector3(),projected=new T.Vector3();
  const clipPlane=new T.Plane(new T.Vector3(0,-1,0),100);
  const buildingMats={},glow=[];
  const tags=ids.map((id,i)=>{
    const b=buildings[id];b.group.userData.landmarkId=id;
    const mats=new Set();
    b.group.traverse(obj=>{
      if(!obj.material)return;
      for(const mat of [].concat(obj.material)){mats.add(mat);if(mat.userData.nightGlow)glow.push(mat);}
    });
    buildingMats[id]=[...mats];
    const button=document.createElement('button');
    button.type='button';button.className='scene-label';button.setAttribute('aria-label','查看'+titles[i]);
    const dot=document.createElement('i');const title=document.createElement('span');title.textContent=titles[i];
    button.append(dot,title);layer.append(button);button.addEventListener('click',()=>handle('select',id));
    return button;
  });
  const ui=setupUI(handle);
  const nav=createNavigation(scene,camera,viewport,canvas,land,buildings,(id,mode)=>mode==='orbit'?handle('select',id):setSelection(id),()=>stopTour());
  const updateMap=setupMap(land,buildings,id=>handle('select',id),p=>{
    stopTour();setSelection(null);nav.mapMove(p);
  });
  const compass=document.querySelector('#compass-needle');
  function sync(patch){Object.assign(state,patch);ui.setState(patch);}
  function applyCut(){
    const b=buildings[state.selected];
    if(b)clipPlane.constant=2.2+Math.max(.48,b.height*state.cut);
    for(const [id,mats] of Object.entries(buildingMats)){
      const enabled=state.cut<.999&&state.selected===id;
      for(const mat of mats){
        if(enabled===Boolean(mat.clippingPlanes?.length))continue;
        mat.clippingPlanes=enabled?[clipPlane]:null;mat.clipShadows=enabled;mat.needsUpdate=true;
      }
    }
    renderer.shadowMap.needsUpdate=true;
  }
  function setSelection(id){
    sync({selected:id,cut:1});applyCut();
    tags.forEach((node,i)=>node.classList.toggle('active',ids[i]===id));
  }
  function stopTour(){
    if(state.tour){nav.stopTour();sync({tour:false});}
  }
  let recorder=null;
  function captureRecording(on){
    if(!on){
      if(recorder&&recorder.state!=='inactive')recorder.stop();
      return;
    }
    if(recorder)return;
    if(!canvas.captureStream||typeof MediaRecorder==='undefined'){
      sync({record:false});ui.toast('当前浏览器未提供画面录制，请使用支持录制的桌面浏览器。');return;
    }
    let stream=null;
    try{
      stream=canvas.captureStream(30);
      const mime=['video/webm;codecs=vp9','video/webm;codecs=vp8','video/mp4','video/webm'].find(type=>MediaRecorder.isTypeSupported(type));
      const active=new MediaRecorder(stream,mime?{mimeType:mime,videoBitsPerSecond:8000000}:undefined);
      const chunks=[];
      recorder=active;
      active.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
      active.onstop=()=>{
        const type=active.mimeType||chunks[0]?.type||'video/webm';
        if(chunks.length){download(new Blob(chunks,{type}),type.includes('mp4')?'mp4':'webm');ui.toast('已导出场景录像');}
        else ui.toast('未捕获到视频帧，请延长录制时间后重试。');
        stream.getTracks().forEach(t=>t.stop());recorder=null;sync({record:false});
      };
      active.onerror=()=>{ui.toast('录制中断，请重新开始录制。');if(active.state!=='inactive')active.stop();};
      active.start(250);sync({record:true});ui.toast('正在录制三维画面，再点一次即可导出');
    }catch{
      stream?.getTracks().forEach(t=>t.stop());recorder=null;sync({record:false});ui.toast('浏览器未能启动录制，请检查本机视频编码支持。');
    }
  }
  function handle(type,value){
    switch(type){
      case 'select':
        if(value&&!buildings[value])return;
        stopTour();nav.mode('orbit',value);sync({mode:'orbit'});setSelection(value);nav.flyTo(value);break;
      case 'mode':
        stopTour();nav.mode(value,state.selected);sync({mode:value});break;
      case 'home':
        stopTour();nav.mode('orbit');sync({mode:'orbit'});setSelection(null);nav.flyTo(null);break;
      case 'cut':
        if(!state.selected&&value<1)handle('select','spiral');
        stopTour();sync({cut:T.MathUtils.clamp(Number(value),0,1)});applyCut();break;
      case 'tour':
        if(!value){stopTour();break;}
        nav.mode('orbit');sync({tour:true,mode:'orbit'});
        nav.startTour((id,done)=>{setSelection(id);if(done){sync({tour:false});ui.toast('全岛导览结束');}});break;
      case 'weather':sync({weather:value});break;
      case 'night':sync({night:!!value});break;
      case 'labels':sync({labels:!!value});break;
      case 'zoom':stopTour();nav.zoom(value);break;
      case 'north':stopTour();nav.north();break;
      case 'move':nav.move(value);break;
      case 'shot':
        renderer.render(scene,camera);
        canvas.toBlob(blob=>{
          if(blob){download(blob,'png');ui.toast('已导出当前视角 PNG');}else ui.toast('截图未生成，请重试。');
        },'image/png');
        break;
      case 'record':captureRecording(!!value);break;
    }
  }
  let width=0,height=0;
  function resize(){width=viewport.clientWidth;height=viewport.clientHeight;renderer.setSize(width,height,false);nav.resize();}
  new ResizeObserver(resize).observe(viewport);resize();
  let lastLabel=-1;
  function projectTags(){
    let placed=[];
    const hideAll=!state.labels||document.body.classList.contains('clean');
    const order=state.selected?[state.selected,...ids.filter(id=>id!==state.selected)]:['spiral','towers','museum','cloud','homes'];
    for(const id of order){
      const i=ids.indexOf(id),b=buildings[id],el=tags[i];
      const selectedOnly=state.selected&&id!==state.selected;
      projected.set(b.center.x,2.2+b.height*(id===state.selected?Math.min(1,state.cut):1)+2.2,b.center.z).project(camera);
      const x=(projected.x*.5+.5)*width,y=(-projected.y*.5+.5)*height;
      let hide=hideAll||selectedOnly||projected.z<-1||projected.z>1||x<26||x>width-29||y<15||y>height-42;
      let left=x-35,top=y-21;
      if(!hide){
        for(let j=0;j<4&&placed.some(p=>Math.abs(p.left-left)<77&&Math.abs(p.top-top)<24);j++)top-=24;
        hide=top<2;
      }
      el.hidden=!!hide;
      if(!hide){placed.push({left,top});el.style.transform='translate('+Math.round(left)+'px,'+Math.round(top)+'px)';}
    }
  }
  let time=0,prev=performance.now(),elapsed=0;
  document.addEventListener('visibilitychange',()=>{prev=performance.now();});
  function tick(now){
    const dt=Math.min(.40,(now-prev)*.001);prev=now;time+=dt;
    nav.update(dt);camera.updateMatrixWorld();
    const night=atmosphere(dt,time,camera,state);
    land.update(dt,time,night,state.weather);
    for(const mat of glow)mat.emissiveIntensity=mat.userData.nightGlow*night;
    renderer.render(scene,camera);
    elapsed+=dt;
    if(elapsed>=1/20||lastLabel<0){
      elapsed=0;lastLabel=time;
      camera.getWorldDirection(cameraDir);
      if(compass)compass.style.transform='rotate('+Math.atan2(cameraDir.x,-cameraDir.z)+'rad)';
      projectTags();updateMap(camera.position,cameraDir,state.selected,state.mode!=='orbit',nav.target);
    }
    requestAnimationFrame(tick);
  }
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();ui.toast('图形设备已断开，请重新打开文件恢复场景。');});
  document.documentElement.dataset.threeRevision=T.REVISION;
  renderer.shadowMap.needsUpdate=true;requestAnimationFrame(tick);
}
try{init();}catch(error){
  console.error(error);
  const notice=document.createElement('div');
  notice.style.cssText='position:absolute;inset:35% 10% auto;padding:24px;background:#fafbf4;color:#354c48;border-radius:14px;text-align:center;z-index:20';
  notice.textContent='三维场景启动失败。请在支持 WebGL 2 的浏览器中打开文件，并启用硬件加速。';
  document.body.append(notice);
}
