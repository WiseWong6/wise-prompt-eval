const ICONS = {
  index:'<path d="M3.5 6.5 12 2l8.5 4.5L12 11zM3.5 11l8.5 4.5 8.5-4.5M3.5 15.5 12 20l8.5-4.5"/>',
  chevron:'<path d="m9 5 7 7-7 7"/>',down:'<path d="m6 9 6 6 6-6"/>', close:'<path d="m6 6 12 12m0-12L6 18"/>',
  orbit:'<ellipse cx="12" cy="12" rx="10" ry="4.4" transform="rotate(-28 12 12)"/><circle cx="12" cy="12" r="3.6"/><circle cx="19.5" cy="5.8" r="1.7" fill="currentColor" stroke="none"/>',
  walk:'<circle cx="13.6" cy="4.1" r="1.7"/><path d="m6 12 3.8-1.6 2-3.2 3 1.9 1.7 3.1 3 1.1M12 8l-1.3 6 3.3 3L15.5 21M10.8 14l-2.1 4L6.5 21"/>',
  cut:'<path d="m3.5 7 8.5-4.3L20.5 7 12 11.4zM4 14.2l8 4.1 8-4.1M3.4 10.5l8.6 4.4 8.6-4.4" stroke-dasharray="2 2"/><path d="M4 8v2m16-2v2M4 15.7v1.8l8 4 8-4v-1.8"/>',
  tour:'<rect x="3" y="5" width="13" height="14" rx="2"/><path d="m16 9 5-3v12l-5-3z"/><path d="m8 9 4 3-4 3z" fill="currentColor" stroke="none"/>',
  shot:'<path d="M3 8a1.6 1.6 0 0 1 1.6-1.6H8L9.7 4h4.6L16 6.4h3.4A1.6 1.6 0 0 1 21 8v10a1.6 1.6 0 0 1-1.6 1.6H4.6A1.6 1.6 0 0 1 3 18z"/><circle cx="12" cy="12.8" r="3.5"/>',
  record:'<rect x="3" y="5" width="18" height="14" rx="2.5"/><circle cx="12" cy="12" r="3.2" fill="currentColor" stroke="none"/>',
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.9 4.9l1.5 1.5m11.2 11.2 1.5 1.5m0-14.2-1.5 1.5M6.4 17.6l-1.5 1.5"/>',
  moon:'<path d="M20.8 14.1a8.8 8.8 0 0 1-11-11A9.1 9.1 0 1 0 20.8 14z"/>',
  cloud:'<path d="M6 17.8a4.3 4.3 0 0 1-.1-8.6 6.2 6.2 0 0 1 11.6-1A4.8 4.8 0 1 1 18.7 17.8z"/>',
  rain:'<path d="M6.4 15a3.9 3.9 0 1 1 .1-7.8 5.4 5.4 0 0 1 9.9-.8A4.3 4.3 0 1 1 18 14.8h-.7M8 16.4l-1.3 3m6.3-3-1.3 3"/>',
  map:'<path d="m2.8 5.5 6-2.4 6.4 2.5 6-2.4v15.3l-6 2.4-6.4-2.5-6 2.4zM8.8 3.5v14.9M15.2 5.8v14.7"/>',
  panel:'<rect x="3" y="4.5" width="18" height="15" rx="1.8"/><path d="M8 5v14m3.5-9 2.5 2-2.5 2"/>',
  fold:'<rect x="3" y="4.5" width="18" height="15" rx="1.8"/><path d="M8 5v14m6-9-2.5 2 2.5 2"/>',
  eye:'<path d="M2.3 12s3.6-6.2 9.7-6.2 9.7 6.2 9.7 6.2-3.6 6.2-9.7 6.2S2.3 12 2.3 12z"/><circle cx="12" cy="12" r="2.7"/>',
  frame:'<path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/><path d="m7.5 12 4.5-2.5 4.5 2.5-4.5 2.5z"/>',
  tag:'<path d="M4 4h7.5l8.2 8.2a1.8 1.8 0 0 1 0 2.5l-5 5a1.8 1.8 0 0 1-2.5 0L4 11.5z"/><circle cx="8.5" cy="8.5" r="1"/>',
  penguin:'<path d="M6.2 13.5c0-5 2.1-10.2 5.8-10.2s5.8 5.2 5.8 10.2c0 3.9-2.2 6.4-5.8 6.4s-5.8-2.5-5.8-6.4zM7.5 8.7l-4 6.2m13-6.2 4 6.2m-11 5-2.1 1.1m7.1-1.1 2.1 1.1"/><path d="m11 8.1 1 1 1-1"/>',
  plus:'<path d="M5 12h14m-7-7v14"/>',minus:'<path d="M5 12h14"/>',up:'<path d="m5 15 7-7 7 7"/>',left:'<path d="m15 5-7 7 7 7"/>',
};
const ico=(name,extra='')=>'<svg class="icon '+extra+'" aria-hidden="true" viewBox="0 0 24 24">'+ICONS[name]+'</svg>';
const landmarks=[
  {id:'cloud',name:'腾云中心',sub:'云楼与钢桁架连桥',description:'三座低矮云楼架在筒体之上。钢桁架连桥跨过楼间空地，地面视线可以穿过架空层。'},
  {id:'towers',name:'云海大厦',sub:'六塔与金属翼片',description:'六栋高低错落的塔楼围成一组。沿立面重复排列的金属翼片，在旋转视角时呈现不同疏密。'},
  {id:'homes',name:'企鹅公寓',sub:'锯齿楼列与共享退台',description:'十一栋公寓沿地块错位排列，形成锯齿状街墙。相邻楼栋间的共享退台连接居住组团。'},
  {id:'spiral',name:'腾讯螺旋',sub:'连续回旋的四片立面',description:'四片建筑立面从地面回折起势，沿塔身连续转向、展宽。绕到塔脚，可以观察各片立面的 J 形收脚。'},
  {id:'museum',name:'科技馆',sub:'连续绿顶与开放内庭',description:'环形绿顶沿建筑连续展开，中间留出内庭。切换到高处观察，可看清屋顶和庭院的边界。',note:'图像拟合、非测绘'},
];
const weatherInfo={clear:['sun','晴天'],cloud:['cloud','多云'],rain:['rain','雨天']};
const brand='<svg aria-hidden="true" viewBox="0 0 40 40" class="brand-symbol"><rect x="1" y="1" width="38" height="38" rx="9" fill="#196951"/><path d="m6.5 26.4 6.9-12.9 4.1 4.4-6.4 10.9zm8.2 2.4L23.2 11l4.2 4.1-6.9 14.8z" fill="#f2f7e8"/><path d="m23.5 28.6 6.1-12.4 3.7 4.5-3.5 6.8z" fill="#abcfac"/><path d="m6.8 31.8 25.8-2.1" fill="none" stroke="#d8e9ce" stroke-width="1.1" stroke-linecap="round"/></svg>';
const outline='#658375', roof='#f5f7ea', front='#afc7b5', side='#d6e2d1';
const fix=n=>Math.round(n*10)/10;
const path=(d,fill=roof,stroke=outline,width=.8)=>'<path d="'+d+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+width+'" stroke-linejoin="round" stroke-linecap="round"/>';
const poly=pts=>'M'+pts.map(([x,y])=>fix(x)+' '+fix(y)).join('L')+'Z';
function block(x,y,w,d,h) {
  const top=[[x,y-h],[x+w*.82,y+w*.26-h],[x+w*.82-d*.73,y+w*.26+d*.35-h],[x-d*.73,y+d*.35-h]];
  const feet=top.map(([a,b])=>[a,b+h]);
  let s=path(poly([top[3],top[2],feet[2],feet[3]]),front)+path(poly([top[2],top[1],feet[1],feet[2]]),side);
  for(let dy=3;dy<h;dy+=3) s+=path('M'+fix(top[3][0])+' '+fix(top[3][1]+dy)+'l'+fix(w*.82)+' '+fix(w*.26)+' '+fix(d*.73)+' '+fix(-d*.35),'none','#819e8c',.5);
  return s+path(poly(top));
}
function drawing(id) {
  let art='';
  if(id==='cloud'){
    art=block(22,33,13,7,9)+block(41,35,13,8,11)+block(24,39,16,8,10);
    art+=path('M17 24.8 28 28.1 38 24.5 38 27 28 31.1 17 27.5z','#d1dfc9');
    art+=path('m19 25.7 2 2.7 2-1.3 2.3 2.7 2.2-1.1 2 1.6 2-2.8 2 1.1 2-2.7','none',outline,.6);
    art+=block(15,22,13,7,5)+block(38,22.5,13,8,6)+block(25,30,15,8,5);
  } else if(id==='towers'){
    art=block(25,23,6,5,13)+block(34,25,7,6,18)+block(42,32,7,6,17)+block(18,30,8,6,14)+block(26,35,7,6,21)+block(34,39,8,6,15);
  } else if(id==='homes'){
    for(let i=0;i<5;i++) art+=block(19+i*5.3,23+i*1.35,5.2,5,9+(i%2)*3);
    for(let i=0;i<6;i++) art+=block(12+i*5.5,30+i*1.35,5.7,6,9+((i+1)%2)*3);
    art+=path('M10 34 40 42l10-5','none','#8da995',1.5);
  } else if(id==='spiral'){
    art=path('M10 33C15 32 20 34 23 27c3-5 2-11 3-15l9-5c-3 9-1 20-6 24-6 5-11 6-19 2Z','#abc4af');
    art+=path('M15 38c12 0 18-3 19-11 1-6 0-10 2-16l7-2c-3 7-2 15-3 20-2 9-14 13-25 9Z','#dbe5cf');
    art+=path('M19 40c14 2 21-1 26-6 3-4 3-8 7-12l-8-1c-2 8-5 16-17 17z','#c1d3ba');
    art+=path('M8 32c6-1 11-2 13-8s3-12 8-16l5-2-1 4c-4 0-6 2-8 7s-3 11-7 13c-4 3-8 4-10 2z','#edf2df');
    art+=path('M14 34c13-2 14-8 15-16m-9 17c8-2 10-8 11-15m-7 18c12-4 11-9 13-18m-8 18c9-4 10-8 11-13','none','#829f88',.65);
  } else {
    art=path('M8 25c0-6 11-14 25-14 11 0 17 3 18 8l1 6c-1 7-14 13-28 13-7 0-13-2-16-6z',front);
    art+=path('M8 26c1-6 13-14 26-14 10 0 16 3 17 7 0 6-13 14-25 15-11 1-18-2-18-8z','#b2cba6');
    art+=path('M18 25c2-4 8-7 14-8 5-1 9 0 10 2-1 4-8 8-15 9-5 1-9 0-9-3z','#73947f');
    art+=path('M19 26c5-4 16-7 22-6-3 4-10 7-15 7-2 .5-5 .5-7-1z','#dee8d7');
    art+=path('M10 29c8 8 29 4 40-7m-35 11 1 2m7 0v2m8-3v2m8-5v2m7-6v2','none',outline,.6);
  }
  return '<svg viewBox="0 0 60 48" aria-hidden="true"><path d="m5 32 24 8 26-10m-49 6 24 8 25-10" stroke="#b4c6b6" stroke-width=".55" fill="none"/>'+art+'</svg>';
}
const btn=(id,icon,label)=>'<button type="button" class="tool '+id+'" data-tool="'+id+'" title="'+label+'" aria-label="'+label+'">'+ico(icon)+'<span>'+label+'</span></button>';
const landmarkRows=landmarks.map((l,i)=>'<button type="button" class="landmark-row" data-place="'+l.id+'"><span class="plate">'+drawing(l.id)+'</span><span class="row-words"><span class="row-name">'+l.name+'<small class="order">'+String(i+1).padStart(2,'0')+'</small></span><span class="row-sub">'+l.sub+'</span></span>'+ico('chevron')+'</button>').join('');
const weatherOptions=Object.entries(weatherInfo).map(([id,[name,label]])=>'<button type="button" class="weather-choice" data-weather="'+id+'">'+ico(name)+label+'</button>').join('');
const el=id=>document.getElementById(id);
export function setupUI(action) {
  const wrapper=el('tool-layer');
  wrapper.innerHTML=`
<header class="topbar">
 <div class="identity">${brand}<div class="brand-words"><h1>腾讯企鹅岛</h1><div class="system-title">3D 数字沙盘<small class="wordmark">PENGUIN ISLAND</small></div></div></div>
 <div class="top-ops">
  <div class="seg" aria-label="光照"><button type="button" data-light="day" title="日间环境">${ico('sun')}日间</button><button type="button" data-light="night" title="夜间环境">${ico('moon')}夜间</button></div>
  <button id="weather-button" class="header-control" type="button" aria-haspopup="true" aria-expanded="false"></button>
  <i class="divider"></i><button id="hide-tools" class="icon-btn" type="button" title="隐藏工具 (H)" aria-label="隐藏工具">${ico('fold')}</button>
 </div>
</header>
<div id="weather-menu" class="surface" hidden>${weatherOptions}</div>
<aside id="landmark-panel" class="surface" aria-label="建筑索引">
 <div class="index-heading"><div class="index-title" id="index-title">${ico('index')}建筑索引</div><button class="foot-action" type="button" id="detail-back" hidden>${ico('left')}建筑索引</button><button id="index-close" type="button" class="icon-btn muted" aria-label="收起建筑索引" title="收起建筑索引">${ico('fold')}</button></div>
 <div id="landmark-list">${landmarkRows}</div>
 <div id="detail" hidden><div class="detail-head"><strong id="detail-name"></strong><span class="detail-code" id="detail-code"></span></div><p id="detail-description"></p><small id="detail-note" class="note" hidden></small></div>
 <div class="index-foot"><button type="button" id="home-button" class="foot-action">${ico('frame')}全岛总览</button><button type="button" id="labels-button" class="foot-action" title="显示或隐藏场景标注">${ico('tag')}地标标注</button></div>
</aside>
<button type="button" id="index-open" class="surface" hidden>${ico('index')}建筑索引</button>
<aside class="map-box surface" aria-label="方位图"><div class="mini-head"><span>${ico('map')}方位图</span><span class="north-mark" title="点按地图定位">${ico('frame')}</span></div><canvas id="minimap" width="350" height="212" aria-label="点按方位图定位"></canvas><span id="scale-readout" hidden><i id="scale-bar"></i><span id="scale-text"></span></span></aside>
<div class="camera-stack"><button type="button" id="north-button" class="compass surface" title="转向正北" aria-label="转向正北"><b>N</b><svg id="compass-needle" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.6 17 14l-5-2.8-5 2.8z" fill="#286e57"/><path d="m12 22.3 5-8.3-5-2.8L7 14z" fill="#b7cbbd"/></svg></button><div class="zoom-box surface"><button type="button" data-zoom="0.82" aria-label="拉近视角" title="拉近视角">${ico('plus')}</button><button type="button" data-zoom="1.22" aria-label="拉远视角" title="拉远视角">${ico('minus')}</button></div></div>
<div id="bottom-cluster">
 <div id="tour-banner" class="surface" hidden><i class="pulse"></i><span id="tour-label">电影导览中</span><button type="button" class="tour-stop" id="stop-tour">结束导览</button></div>
 <div id="walk-menu" class="context-pop surface" hidden><div class="panel-cap">地面漫游<button type="button" class="icon-btn muted dismiss-pop" aria-label="关闭漫游面板">${ico('close')}</button></div><button type="button" class="walk-option" data-walk="first">${ico('eye')}第一人称</button><button type="button" class="walk-option" data-walk="third">${ico('penguin')}第三人称 · 企鹅化身</button></div>
 <div id="cut-menu" class="context-pop surface" hidden><div class="panel-cap"><span id="cut-title">楼层剖切</span><button type="button" class="icon-btn muted dismiss-pop" aria-label="关闭剖切面板">${ico('close')}</button></div><div class="section-line"><label for="cut-control">保留建筑高度</label><output id="cut-value" for="cut-control">100%</output></div><input id="cut-control" aria-label="保留建筑高度" type="range" min="0" max="100" value="100"><button type="button" class="pop-link" id="cut-reset">恢复完整建筑</button></div>
 <div id="hint" class="surface" hidden></div>
 <nav aria-label="沙盘工具" class="dock surface">${btn('orbit','orbit','轨道观察')}${btn('walk','walk','地面漫游')}${btn('cut','cut','楼层剖切')}<i class="dock-divider"></i>${btn('tour','tour','电影导览')}${btn('shot','shot','截图')}${btn('record','record','录制')}</nav>
</div>
<div id="move-pad" class="move-pad surface" hidden aria-label="地面移动"><button type="button" data-move="0,1" aria-label="前进">${ico('up')}</button><button type="button" data-move="-1,0" aria-label="左移">${ico('left')}</button><button type="button" data-move="0,-1" aria-label="后退">${ico('down')}</button><button type="button" data-move="1,0" aria-label="右移">${ico('chevron')}</button></div>
<div role="status" aria-live="polite" id="toast" class="surface" hidden></div>`;
  el('ui-restore').innerHTML=ico('panel')+'显示工具';
  const state={selected:null,mode:'orbit',weather:'clear',night:false,cut:1,tour:false,record:false,labels:true};
  const compact=matchMedia('(max-width:680px),(max-height:530px)');
  let popup=null, toastTimer, compactDetail=false, indexOpen=!compact.matches;
  function render() {
    const current=landmarks.find(l=>l.id===state.selected);
    wrapper.querySelectorAll('[data-place]').forEach(b=>{const active=b.dataset.place===state.selected;b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active));});
    wrapper.querySelectorAll('[data-light]').forEach(b=>b.setAttribute('aria-pressed',String(state.night===(b.dataset.light==='night'))));
    wrapper.querySelectorAll('[data-weather]').forEach(b=>b.classList.toggle('active',b.dataset.weather===state.weather));
    wrapper.querySelectorAll('[data-walk]').forEach(b=>b.classList.toggle('active',b.dataset.walk===state.mode));
    for(const b of wrapper.querySelectorAll('[data-zoom]'))b.disabled=state.mode!=='orbit';
    const [weatherIcon,weatherLabel]=weatherInfo[state.weather]||weatherInfo.clear;
    el('weather-button').innerHTML=ico(weatherIcon)+weatherLabel+ico('down','chev');
    el('weather-button').setAttribute('aria-label','天气 · '+weatherLabel);
    el('weather-button').setAttribute('aria-expanded',String(popup==='weather'));
    el('weather-menu').hidden=popup!=='weather';
    el('walk-menu').hidden=popup!=='walk';el('cut-menu').hidden=popup!=='cut';
    const enabled={orbit:state.mode==='orbit'&&!state.tour,walk:state.mode!=='orbit'||popup==='walk',cut:state.cut<.999||popup==='cut',tour:state.tour,record:state.record};
    Object.entries(enabled).forEach(([key,value])=>wrapper.querySelector('[data-tool="'+key+'"]').setAttribute('aria-pressed',String(value)));
    wrapper.querySelector('[data-tool="record"] span').textContent=state.record?'停止录制':'录制';
    wrapper.querySelector('[data-tool="record"]').setAttribute('aria-label',state.record?'停止录制':'录制');
    el('landmark-panel').hidden=!indexOpen;el('index-open').hidden=indexOpen;
    el('detail').hidden=!current;
    const detailOnly=compact.matches && compactDetail && Boolean(current);
    el('landmark-list').hidden=detailOnly;el('index-title').hidden=detailOnly;el('detail-back').hidden=!detailOnly;
    if(current){
      el('detail-name').textContent=current.name;el('detail-description').textContent=current.description;
      el('detail-code').textContent=String(landmarks.indexOf(current)+1).padStart(2,'0')+' / 05';
      el('detail-note').hidden=!current.note;el('detail-note').textContent=current.note||'';
    }
    el('cut-control').value=String(Math.round(state.cut*100));el('cut-value').textContent=el('cut-control').value+'%';
    el('cut-title').textContent='楼层剖切 · '+(current?.name||'腾讯螺旋');
    el('tour-banner').hidden=!state.tour;
    el('tour-label').textContent='电影导览中'+(current?' · '+current.name:'');
    el('labels-button').setAttribute('aria-pressed',String(state.labels));el('labels').hidden=!state.labels;
    el('hint').hidden=state.mode==='orbit'||!!popup||state.tour;
    el('hint').textContent=matchMedia('(pointer:coarse)').matches?'按方向键移动，拖动画面环视':'W A S D 移动 · 拖动画面环视';
    el('move-pad').hidden=state.mode==='orbit';
  }
  function setState(values){
    if('selected' in values && !state.tour){
      if(values.selected){indexOpen=true;compactDetail=true;}
      else if(compact.matches){indexOpen=false;compactDetail=false;}
    }
    Object.assign(state,values);render();
  }
  compact.addEventListener('change',()=>{indexOpen=!compact.matches;compactDetail=false;render();});
  function emit(type,value){action(type,value);}
  function closePop(){if(popup){popup=null;render();}}
  function openPop(name){popup=popup===name?null:name;render();}
  function clean(on){document.body.classList.toggle('clean',on);el('ui-restore').hidden=!on;closePop();(on?el('ui-restore'):el('hide-tools')).focus({preventScroll:true});}
  wrapper.addEventListener('click',e=>{
    const b=e.target.closest('button');if(!b)return;
    if(b.dataset.place){popup=null;emit('select',b.dataset.place);render();return;}
    if(b.dataset.weather){popup=null;emit('weather',b.dataset.weather);render();return;}
    if(b.dataset.light){popup=null;emit('night',b.dataset.light==='night');render();return;}
    if(b.dataset.walk){popup=null;emit('mode',b.dataset.walk);render();return;}
    if(b.dataset.zoom){emit('zoom',Number(b.dataset.zoom));return;}
    if(b.classList.contains('dismiss-pop')){closePop();return;}
    switch(b.id||b.dataset.tool){
      case 'index-open':indexOpen=true;compactDetail=false;render();break;
      case 'detail-back':compactDetail=false;render();break;
      case 'index-close':indexOpen=false;render();break;
      case 'weather-button':openPop('weather');break;
      case 'hide-tools':clean(true);break;
      case 'north-button':emit('north');break;
      case 'home-button':popup=null;emit('home');render();break;
      case 'labels-button':emit('labels',!state.labels);break;
      case 'walk':openPop('walk');break;
      case 'orbit':popup=null;emit('mode','orbit');render();break;
      case 'cut':openPop('cut');break;
      case 'cut-reset':emit('cut',1);break;
      case 'tour':popup=null;emit('tour',!state.tour);render();break;
      case 'stop-tour':emit('tour',false);break;
      case 'shot':closePop();emit('shot');break;
      case 'record':closePop();emit('record',!state.record);break;
    }
  });
  el('cut-control').addEventListener('input',e=>{
    const fraction=Number(e.target.value)/100;
    if(!state.selected&&fraction<1)emit('select','spiral');
    emit('cut',fraction);
  });
  for(const b of wrapper.querySelectorAll('[data-move]')){
    const [x,z]=b.dataset.move.split(',').map(Number);
    b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);b.classList.add('pressed');emit('move',{x,z});});
    const stop=()=>{if(b.classList.contains('pressed')){b.classList.remove('pressed');emit('move',{x:0,z:0});}};
    b.addEventListener('pointerup',stop);b.addEventListener('pointercancel',stop);b.addEventListener('lostpointercapture',stop);
    b.addEventListener('keydown',e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();b.classList.add('pressed');emit('move',{x,z});}});
    b.addEventListener('keyup',stop);b.addEventListener('blur',stop);
  }
  el('viewport').addEventListener('pointerdown',closePop);
  el('ui-restore').addEventListener('click',()=>clean(false));
  document.addEventListener('keydown',e=>{
    if(e.ctrlKey||e.altKey||e.metaKey||e.target.matches('input,textarea,select'))return;
    if(e.key.toLowerCase()==='h'&&!e.repeat){e.preventDefault();clean(!document.body.classList.contains('clean'));}
    if(e.key==='Escape'){if(document.body.classList.contains('clean'))clean(false);else closePop();}
  });
  function toast(message){el('toast').textContent=message;el('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>{el('toast').hidden=true;},3600);}
  render();return {setState,toast};
}
