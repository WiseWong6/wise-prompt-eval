(async()=>{
const $=s=>document.querySelector(s),canvas=$('canvas'),panel=$('.panel'),reduced=matchMedia('(prefers-reduced-motion:reduce)').matches;
function fold(v){panel.classList.toggle('fold',v);$('#toggle').setAttribute('aria-expanded',String(!v))}
fold(innerWidth<650);$('#toggle').onclick=()=>fold(!panel.classList.contains('fold'));
const adapter=await navigator.gpu?.requestAdapter();if(!adapter){$('.fallback').hidden=false;document.documentElement.dataset.ready='fallback';return}
const dev=await adapter.requestDevice(),ctx=canvas.getContext('webgpu'),fmt=navigator.gpu.getPreferredCanvasFormat();ctx.configure({device:dev,format:fmt,alphaMode:'premultiplied'});
const shader=dev.createShaderModule({code:`
struct U {right:vec4f, up:vec4f, forward:vec4f, misc:vec4f};
@group(0) @binding(0) var<uniform> u:U;
@group(0) @binding(1) var<storage,read> water:array<f32>;
struct V { @builtin(position) pos:vec4f, @location(0) normal:vec3f, @location(1) color:vec4f, @location(2) world:vec3f };
fn ht(p:vec2f)->f32 {let a=vec2i(clamp((p+vec2f(5,4))/vec2f(10,8)*vec2f(60,48),vec2f(0),vec2f(60,48)));return water[a.x+a.y*61];}
@vertex fn vs(@location(0) vert:vec3f,@location(1) n:vec3f,@location(2) ax:vec4f,@location(3) ay:vec4f,@location(4) az:vec4f,@location(5) tr:vec4f,@location(6) col:vec4f)->V{
var p=vert.x*ax.xyz+vert.y*ay.xyz+vert.z*az.xyz+tr.xyz;
var norm=normalize(n.x*normalize(ax.xyz)+n.y*normalize(ay.xyz)+n.z*normalize(az.xyz));
if(col.w>1.5&&col.w<2.5){p.y+=ht(p.xz);norm=normalize(norm+vec3f((ht(p.xz-vec2f(.17,0))-ht(p.xz+vec2f(.17,0)))*3.,0,(ht(p.xz-vec2f(0,.17))-ht(p.xz+vec2f(0,.17)))*3.));}
p.y+=u.misc.w*p.x;
var v:V;v.pos=vec4f(dot(u.right.xyz,p)*u.right.w+u.misc.x,dot(u.up.xyz,p)*u.up.w+u.misc.y,.54-dot(u.forward.xyz,p)*.027,1);
if(tr.y < -6.){v.pos=vec4f(3,3,1,1);}
v.normal=norm;v.color=col;v.world=p;return v;}
@fragment fn fs(v:V)->@location(0) vec4f{
let n=normalize(v.normal);let l=normalize(vec3f(-.52,1,.64));let diff=max(dot(l,n),0.);
var c=v.color.rgb*(.72+.31*diff+.09*max(n.y,0.));
if(v.color.w>1.5&&v.color.w<2.5){let p=v.world;let s=sin(p.x*4.+sin(p.z*8.+p.x*1.9)+u.misc.z*.7);
let eddy=sin(length((p.xz-vec2f(1.6,1.5))*vec2f(1,2))*11.-u.misc.z*1.1+2.*sin(p.z*3.));
c=mix(c,vec3f(.85,.69,.39),.05+.08*smoothstep(.86,1.,s)*smoothstep(.1,1.,eddy)+.15*smoothstep(2.,4.,p.z));
c+=vec3f(.13,.11,.065)*pow(max(0.,dot(reflect(-l,n),u.forward.xyz)),12.);}
if(v.color.w>.5&&v.color.w<1.5){c+=vec3f(.10,.065,.042)*pow(max(0.,dot(reflect(-l,n),u.forward.xyz)),6.);c+=.018*sin(v.world.x*7.+v.world.z*8.+v.world.y*7.);}
if(v.color.w>2.5){let a=clamp(1.-dot(v.world.xz/vec2f(7.4,6.4),v.world.xz/vec2f(7.4,6.4)),0.,1.)*.19;return vec4f(c*a*a*4.,a*a*4.);}
return vec4f(c,1.);}
`});
const attr=(location,offset,format)=>({shaderLocation:location,offset,format});
const pipeline=dev.createRenderPipeline({layout:'auto',vertex:{module:shader,entryPoint:'vs',buffers:[{arrayStride:24,attributes:[attr(0,0,'float32x3'),attr(1,12,'float32x3')]},{arrayStride:80,stepMode:'instance',attributes:Array.from({length:5},(_,i)=>attr(2+i,i*16,'float32x4'))}]},fragment:{module:shader,entryPoint:'fs',targets:[{format:fmt,blend:{color:{srcFactor:'one',dstFactor:'one-minus-src-alpha'},alpha:{srcFactor:'one',dstFactor:'one-minus-src-alpha'}}}]},primitive:{topology:'triangle-list'},depthStencil:{format:'depth24plus',depthWriteEnabled:true,depthCompare:'less'},multisample:{count:4}});
const usage=GPUBufferUsage;function buf(size,use,data){const b=dev.createBuffer({size,usage:use|usage.COPY_DST});if(data)dev.queue.writeBuffer(b,0,data);return b}
const uni=buf(64,usage.UNIFORM),heights=new Float32Array(61*49),vel=heights.slice(),surf=buf(heights.byteLength,usage.STORAGE,heights),bindings=dev.createBindGroup({layout:pipeline.getBindGroupLayout(0),entries:[{binding:0,resource:{buffer:uni}},{binding:1,resource:{buffer:surf}}]});
const meshes={},cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],sub=(a,b)=>a.map((v,i)=>v-b[i]),norm=a=>{const l=Math.hypot(...a)||1;return a.map(v=>v/l)};
function shape(name,make){const vertices=[];function tri(a,b,c){const n=norm(cross(sub(b,a),sub(c,a)));vertices.push(...a,...n,...b,...n,...c,...n)}const quad=(a,b,c,d)=>{tri(a,b,c);tri(a,c,d)};make(tri,quad);const data=new Float32Array(vertices);meshes[name]={vb:buf(data.byteLength,usage.VERTEX,data),count:vertices.length/6,items:[]}}
function ring(name,rings,n=12){shape(name,(tri,quad)=>{function pos(j,k){const [y,r]=rings[j],a=k*2*Math.PI/n;return [Math.cos(a)*r,y,Math.sin(a)*r]}for(let j=0;j<rings.length-1;j++)for(let k=0;k<n;k++)quad(pos(j,k),pos(j+1,k),pos(j+1,k+1),pos(j,k+1));})}
ring('sphere',[[-.50,.01],[-.40,.31],[-.18,.47],[.07,.50],[.34,.36],[.50,.01]],10);ring('pole',[[-.5,0],[-.5,.5],[.5,.5],[.5,0]],9);ring('cone',[[-.5,0],[-.5,.5],[.5,.01]],8);
shape('box',(tri,q)=>{const p=[[-.5,-.5,-.5],[.5,-.5,-.5],[.5,.5,-.5],[-.5,.5,-.5],[-.5,-.5,.5],[.5,-.5,.5],[.5,.5,.5],[-.5,.5,.5]];for(const f of [[0,3,2,1],[4,5,6,7],[0,4,7,3],[1,2,6,5],[3,7,6,2],[0,1,5,4]])q(...f.map(i=>p[i]))});
shape('roof',(tr,q)=>{for(const s of [-1,1]){q([-.54,.5,0],[-.54,-.5,s*.57],[.54,-.5,s*.57],[.54,.5,0]);tr([s*.54,-.5,-.57],[s*.54,.5,0],[s*.54,-.5,.57])}});
shape('leaf',(tr,q)=>{for(let k=0;k<5;k++){const a=k/5,b=(k+1)/5;function p(u,s){return [u,Math.sin(u*Math.PI)*.31-u*u*.21,Math.sin(u*Math.PI)*s*.17]}for(const s of [-1,1])q(p(a,0),p(a,s),p(b,s),p(b,0))}});
function bank(x,z){return .4-z+.78*Math.sin(x*.66-.65)+.14*Math.cos(x*1.9)}function lake(x,z){return ((x+3.25)/1.08)**2+((z+1.28)/.70)**2}
function land(x,z){let b=bank(x,z);return -.32+.87*Math.max(0,Math.min(1,(b+.35)/1.0))-.61*Math.max(0,1-lake(x,z))+.054*Math.sin(x*1.4)*Math.cos(z*2)}
function slab(name,top,bottom){shape(name,(tr,q)=>{const X=60,Z=48,point=(i,j)=>{let x=-5+i/6,z=-4+j/6;const b=Math.min(Math.abs(x),5),c=Math.min(Math.abs(z),4);const cut=Math.max(0,(b-4.69)+(c-3.69)-.35);x-=Math.sign(x)*cut*.45;z-=Math.sign(z)*cut*.45;return [x,typeof top==='function'?top(x,z):top,z]};for(let i=0;i<X;i++)for(let j=0;j<Z;j++){const a=point(i,j),b=point(i,j+1),c=point(i+1,j+1),d=point(i+1,j);q(a,b,c,d);for(const [edge,p,v] of [[i===0,b,a],[i===X-1,d,c],[j===0,a,d],[j===Z-1,c,b]])if(edge)q(v,p,[p[0],bottom,p[2]],[v[0],bottom,v[2]])}})}
slab('soil',land,-.39);slab('water',.047,-.315);slab('clay',-.39,-.82);slab('sand',-.82,-1.02);slab('rose',-1.02,-1.34);slab('honey',-1.34,-1.69);slab('bottom',-1.69,-1.79);
let seed=89327;const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296),pick=a=>a[Math.floor(rnd()*a.length)];
const colors=new Map();function rgb(hex){if(!colors.has(hex)){const v=parseInt(hex.slice(1),16);colors.set(hex,[(v>>16)/255,((v>>8)&255)/255,(v&255)/255])}return colors.get(hex)}
const anim=[],hits=[],trees=[],rowers=[],actors=[];function obj(mesh,x,y,z,w,h,d,color,yaw=0,tilt=0,tag=0){const o={mesh,x,y,z,w,h,d,color,yaw,tilt,tag,pitch:0};meshes[mesh].items.push(o);return o}
const box=(...a)=>obj('box',...a),ell=(...a)=>obj('sphere',...a),pole=(...a)=>obj('pole',...a);
function cluster(x,y,z){const list=[];return {x,y,z,yaw:0,list,add(fn,...args){const o=fn(...args);o.parent=this;list.push(o);return o}}}
const shadow=ell(0,-1.94,0,14,.08,12,'#625342',0,0,3);
const layers={};for(const [mesh,c,tag] of [['soil','#7e9353',0],['water','#ad723c',2],['clay','#ae573a',1],['sand','#e7b97a',1],['rose','#ca7866',1],['honey','#d09846',1],['bottom','#8c6940',1]])layers[mesh]=obj(mesh,0,0,0,mesh==='water'?1.001:1,1,mesh==='water'?1.001:1,c,0,0,tag);
// Low understory, riverside rushes and a contrasting oxbow pool.
ell(-3.25,.159,-1.28,2.08,.064,1.20,'#638d77');
for(let i=0;i<220;i++){
 const x=rnd()*9.5-4.75,z=rnd()*4.6-3.6,y=land(x,z);
 if(y<.13||lake(x,z)<1.3||(x>2&&z<-1.5)||(x>-.99&&x<2.1&&z>-.9))continue;
 for(let j=0;j<3;j++)obj('leaf',x,y+.02,z,.08+rnd()*.17,.23,.13,pick(['#879c57','#9da865','#6a8c4d']),rnd()*6.28);
}
const greens=['#3e754d','#4d8755','#5a9455','#729a53','#427e58','#799e56'];
function trunk(x,z,h,size,palm=false){const y=land(x,z);pole(x,y+h*.43,z,size*.18,h*.86,size*.18,'#796146',0,.07);trees.push([x,y+h,z]);
 if(palm){for(let j=0;j<10;j++)obj('leaf',x+.04,y+h*.87,z,size*(1.05+rnd()*.4),size*.83,size*.86,pick(greens),j*.63+rnd()*.24);}
 else {for(let k=0;k<6;k++){let a=k*1.047;pole(x+Math.cos(a)*size*.20,y+h*.60,z+Math.sin(a)*size*.22,size*.10,h*.58,size*.11,'#705c44',-a,.36);ell(x+Math.cos(a)*size*.40,y+h*(.76+rnd()*.16),z+Math.sin(a)*size*.40,size*(.70+rnd()*.4),size*.67,size*.85,pick(greens),a)}ell(x,y+h+.12,z,size*1.1,size*.81,size,'#68a05a')}
}
for(let i=0;i<38;i++){const x=-4.75+rnd()*9.5,z=-3.89+rnd()*1.02;if(x>2.35&&z>-3.4)continue;trunk(x,z,1.35+rnd()*1.0,.83+rnd()*.48,i%5===0)}
trunk(-1.8,-2.48,3.5,2.05);for(let i=0;i<7;i++){const a=i*.85;ell(-1.8+Math.cos(a)*.36,.71,-2.48+Math.sin(a)*.38,.25,.69,.9,'#715c41',a);const vine=pole(-1.8+Math.cos(a)*1.06,2.65,-2.48+Math.sin(a),.048,1.16,.043,'#587544',0,.085)}
for(const [x,z,h] of [[-4.3,-.3,2.1],[4.76,-3.35,1.83],[2.54,-1.42,1.37],[-.6,-1.63,2.3]])trunk(x,z,h,1.12,true);
function building(x,z,w,c,roof,church=false){const y=.93;for(const a of [-.39,.39])for(const b of [-.34,.34])pole(x+a*w,.52,z+b*w,.09,1.0,.09,'#775538');
 box(x,y,z,w*1.16,.12,w*.91,'#b18a59');box(x,y+.32,z,w,.62,w*.72,c);obj('roof',x,y+.76,z,w*1.14,.37,w*.92,roof);
 for(const a of [-.30,.30]){box(x+a*w,y+.36,z+w*.366,.16,.24,.035,'#3f645d');box(x+a*w,y+.36,z+w*.39,.04,.25,.025,'#eac38c')}
 box(x,y+.22,z+w*.37,.18,.39,.05,'#674b39');if(church){box(x+w*.32,y+.85,z,w*.34,.93,w*.32,'#f7ecc4');obj('cone',x+w*.32,y+1.45,z,.51,.42,.48,'#936b48');box(x+w*.32,y+1.75,z,.045,.29,.04,'#705c45');box(x+w*.32,y+1.80,z,.20,.044,.04,'#705c45')}}
building(-.63,-.36,.89,'#d58056','#9a5144');building(.50,-.62,.82,'#68b4a2','#885844');building(1.57,-.47,.8,'#e6b463','#527d72');building(4.09,-.61,1.05,'#f0dfae','#ad6e4a',true);
function dock(x,z,w,d){box(x,.54,z,w,.13,d,'#b78552');for(let a=-w/2+.09;a<w/2;a+=.18)box(x+a,.614,z,.025,.018,d*.98,'#96683f');for(const k of [-.42,.42])for(const s of [-.40,.40])pole(x+w*k,.20,z+d*s,.07,.81,.07,'#705137')}
dock(.6,.32,3.6,.36);dock(.42,1.08,.39,1.58);dock(.65,1.91,1.48,.42);hits.push(['feed',.55,.57,1.64]);
const field=box(3.26,.64,-2.35,2.02,.07,1.15,'#88a653');for(const z of [-2.86,-1.84])box(3.26,.683,z,1.9,.017,.025,'#e5d9aa');for(const x of [2.33,3.26,4.19])box(x,.683,-2.35,.025,.017,1.04,'#e5d9aa');for(const x of [2.33,4.19]){for(const z of [-2.60,-2.1])pole(x,.83,z,.028,.31,.028,'#f6e4bd');box(x,.975,-2.35,.04,.035,.53,'#f6e4bd')}
function person(g,x,y,z,c){g.add(pole,x,y+.17,z,.12,.21,.12,c);g.add(ell,x,y+.33,z,.13,.14,.13,'#ae7953');for(const s of [-1,1])g.add(pole,x+s*.032,y+.061,z,.041,.12,.04,'#534d44')}
for(let i=0;i<6;i++){const g=cluster(i<3?2.65+i*.46:-.45+i*.21,i<3?.69:.63,i<3?-2.46+i*.13:.32);person(g,0,0,0,i%2?'#eeb854':'#b45345');actors.push(g)}
const ball=ell(3.1,.76,-2.24,.115,.115,.115,'#efe3b9');
function craft(x,z,big){const g=cluster(x,.17,z);g.add(ell,0,0,0,big?2.2:1.45,.27,big?.81:.36,big?'#784d38':'#785136');g.add(ell,0,.10,0,big?1.95:1.12,.14,big?.68:.24,big?'#e3ba75':'#4b4e38');if(big){for(const a of [-.77,-.25,.27,.77])for(const b of [-.25,.25])g.add(pole,a,.44,b,.047,.70,.047,'#f0d298');g.add(box,0,.60,0,1.84,.1,.71,'#d49855');g.add(box,0,.97,0,1.93,.1,.77,'#50958c');for(const a of [-.66,-.22,.22,.66]){g.add(ell,a,.39,.05,.36,.16,.19,'#ba7762',0,-.19);g.add(box,a,.77,0,.32,.25,.51,'#f0d69b')}person(g,.61,.15,0,'#da8f59')}else{person(g,-.14,.10,0,'#dad0a2');g.add(pole,-.1,.22,.26,.035,.87,.035,'#846338',0,.94)}return g}
const ship=craft(1.72,2.14,true),canoe=craft(-2.8,.83,false);hits.push(['boat',ship.x,.58,ship.z]);const shop=cluster(-1.68,.18,1.12);shop.add(box,0,0,0,.9,.17,.60,'#a17656');shop.add(box,0,.32,0,.59,.51,.45,'#bc8a49');shop.add(box,0,.63,0,.93,.09,.66,'#6b9b8d');const passenger=cluster(1.81,.80,2.13);person(passenger,0,0,0,'#b85b4d');
for(let i=0;i<40;i++){const a=rnd()*6.28,r=Math.sqrt(rnd());const x=-3.25+Math.cos(a)*.91*r,z=-1.28+Math.sin(a)*.52*r;ell(x,.20,z,.21+rnd()*.13,.038,.2+rnd()*.1,'#779654');if(i%7===0)ell(x,.23,z,.086,.074,.09,'#e1a494')}
for(let i=0;i<25;i++){let x=3.65+rnd()*1.0,z=.62+rnd()*.64;ell(x,.13,z,.22,.07,.19,'#67955d');if(i%4===0)ell(x,.20,z,.07,.10,.07,'#b49bb7')}
ell(-3.62,-.035,2.46,2.65,.32,1.20,'#dfb878');box(-3.61,.26,2.39,1.4,.18,.19,'#745b41',-.25);
function animal(type,x,y,z){const g=cluster(x,y,z),E=(...a)=>g.add(ell,...a);if(type==='cap'){E(0,.17,0,.47,.32,.26,'#a8794d');E(.22,.26,0,.23,.25,.20,'#b78c5b');E(.21,.40,.05,.06,.085,.05,'#886544')}if(type==='croc'){E(0,.10,0,.95,.17,.25,'#607b4d');E(.55,.15,0,.42,.08,.17,'#688454',0,.19);E(.53,.075,0,.40,.06,.15,'#aa9466');E(-.60,.09,0,.76,.09,.13,'#677e4c',-.20);for(const s of [-1,1])E(-.08,.07,s*.14,.34,.08,.09,'#617447',s*.44)}
if(type==='turtle'){E(0,.095,0,.29,.18,.21,'#65704c');E(.17,.1,0,.11,.08,.09,'#92965d')}return g}
const groundAnimals=[animal('cap',-4.06,.62,-1.81),animal('cap',-3.79,.61,-1.95),animal('croc',-3.46,.14,2.63),animal('turtle',-3.79,.37,2.46),animal('turtle',-3.25,.37,2.35)];groundAnimals.forEach(g=>g.home=[g.x,g.y,g.z]);
function fish(color,L){const g=cluster(0,0,0);g.add(ell,0,0,0,L,L*.30,L*.28,color);g.add(ell,-L*.48,.015,0,L*.30,L*.28,.044,color,0,.35);g.add(ell,L*.28,.043,L*.095,L*.036,L*.036,.023,'#413e35');return g}
const shoal=Array.from({length:23},(_,i)=>fish(i<16?'#945f43':'#afb194',i<16?.24:.14)),arapa=[fish('#778153',.88),fish('#849260',.76)],dolphin=fish('#d59486',.96);dolphin.add(ell,.45,.014,0,.37,.092,.10,'#dba69a');
function bird(type){const g=cluster(0,0,0),white=type==='egret',mac=type==='macaw',king=type==='king',c=white?'#f5edd4':mac?'#c8563b':king?'#488a9a':'#344d40';g.add(ell,0,.08,0,.31,.19,.15,c);g.add(ell,.13,.17,0,.14,.14,.13,c);g.add(ell,.23,.17,0,white?.18:.22,.07,.07,'#df9f44');for(const s of [-1,1])g.add(ell,-.025,.11,s*(mac?.19:.09),.21,.059,mac?.30:.13,mac?'#467f93':c);if(white)for(const s of [-1,1])g.add(pole,0,-.055,s*.037,.02,.21,.02,'#57513e');return g}
const birds=['macaw','macaw','toucan','king','egret'].map(bird);birds[4].x=-4.5;birds[4].z=1.8;
const debris=Array.from({length:38},(_,i)=>ell(0,-5,0,.073,.045,.062,i%3?'#d6b669':'#c27640')),foam=Array.from({length:48},()=>ell(0,0,0,.16,.018,.04,'#d2b985')),rain=Array.from({length:140},()=>pole(0,-9,0,.014,.23,.013,'#afd1c8',0,-.16)),mist=Array.from({length:18},()=>ell(0,-8,0,.62,.068,.20,'#c4cfac'));
const rainbow=[];for(let i=0;i<36;i++)for(let j=0;j<5;j++)rainbow.push(ell(0,-8,0,.18,.14,.09,['#dc9176','#e0b16f','#cfca7c','#80ac92','#899fb0'][j]));
const tau=Math.PI*2,events={},duration={feed:9,flood:120,boat:32,storm:25},names={feed:'撒食',flood:'洪水',boat:'河船',storm:'暴雨'};let t=0,last=0,paused=reduced,silent=false,bites=0,spark=0,treeSpot=[0,0,0],fall=-99,shake=0,manualTilt=0,zoom=1,yaw=.49,elev=.47,view=null,audio;
function sound(f,d=.15){if(silent||paused)return;try{audio??=new AudioContext();audio.resume();const osc=audio.createOscillator(),gain=audio.createGain();osc.type=f<120?'triangle':'sine';osc.frequency.setValueAtTime(f,audio.currentTime);osc.frequency.exponentialRampToValueAtTime(Math.max(30,f*.47),audio.currentTime+d);gain.gain.setValueAtTime(.07,audio.currentTime);gain.gain.exponentialRampToValueAtTime(.001,audio.currentTime+d);osc.connect(gain).connect(audio.destination);osc.start();osc.stop(audio.currentTime+d)}catch{}}
function trigger(k){if(k==="boat")landed=false;events[k]=0;shake=.023; sound(({feed:490,flood:112,boat:275,storm:65})[k],.38);document.querySelector('[data-event='+k+']').classList.add('active');status()}
document.querySelectorAll('[data-event]').forEach(b=>b.onclick=()=>trigger(b.dataset.event));$('#pause').onclick=()=>{paused=!paused;$('#pause').textContent=paused?'继续':'暂停'};$('#pause').textContent=paused?'继续':'暂停';$('#mute').onclick=()=>{silent=!silent;$('#mute').textContent=silent?'开声':'静音';if(silent&&audio)audio.suspend()};$('#reset').onclick=()=>{yaw=.49;elev=.47;zoom=1;landed=false;manualTilt=shake=0;bites=0;Object.keys(events).forEach(k=>delete events[k]);document.querySelectorAll('.active').forEach(b=>b.classList.remove('active'));heights.fill(0);vel.fill(0);status()};
const palettes=[['#ad723c','#7e9353','#ca7866'],['#a36443','#92935b','#c46b77'],['#659c91','#82a16b','#ac9ac0']];$('#palette').onchange=e=>{const p=palettes[e.target.selectedIndex];[layers.water.color,layers.soil.color,layers.rose.color]=p};
function status(){const e=Object.entries(events).map(([k,v])=>names[k]+' '+Math.ceil(duration[k]-v)+'s').join(' · ');$('#status').textContent=(e||'平水期')+' · 咬食 '+bites+' 次'}
function pulse(x,z,power){const ix=Math.max(2,Math.min(58,Math.round((x+5)*6))),iz=Math.max(2,Math.min(46,Math.round((z+4)*6)));for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++)vel[ix+i+(iz+j)*61]+=power*Math.exp(-(i*i+j*j)*.57)}
function wave(dt){const damp=.978-Number($('#damp').value)*.00031;const k=Math.min(1,dt*60);for(let j=1;j<48;j++)for(let i=1;i<60;i++){const a=i+j*61;vel[a]=(vel[a]+.14*k*(heights[a-1]+heights[a+1]+heights[a+61]+heights[a-61]-4*heights[a]))*Math.pow(damp,k)}for(let a=0;a<heights.length;a++)heights[a]=Math.max(-.2,Math.min(.2,heights[a]+vel[a]*k))}
let colorTex,depthTex;
function resize(){const d=Math.min(devicePixelRatio,1.5),w=Math.round(innerWidth*d),h=Math.round(innerHeight*d);if(canvas.width!==w||canvas.height!==h||!depthTex){canvas.width=w;canvas.height=h;colorTex?.destroy();depthTex?.destroy();colorTex=dev.createTexture({size:[w,h],sampleCount:4,format:fmt,usage:GPUTextureUsage.RENDER_ATTACHMENT});depthTex=dev.createTexture({size:[w,h],sampleCount:4,format:'depth24plus',usage:GPUTextureUsage.RENDER_ATTACHMENT})}}
function setup(){let r=[Math.cos(yaw),0,-Math.sin(yaw)],f=[Math.sin(yaw)*Math.cos(elev),Math.sin(elev),Math.cos(yaw)*Math.cos(elev)],u=cross(f,r),w=innerWidth,h=innerHeight,n=w<650,scale=Math.min(w/(n?13.7:18.5),h/(n?10:12.4))*zoom;view={r,f,u,scale,ox:w*(n?.5:.445),oy:h*(n?.53:.53)};return new Float32Array([...r,scale*2/w,...u,scale*2/h,...f,0,view.ox*2/w-1,1-view.oy*2/h,t,manualTilt+shake*Math.sin(t*11)])}
function project(x,y,z){const {r,u,ox,oy,scale}=view;return [ox+(r[0]*x+r[2]*z)*scale,oy-(u[0]*x+u[1]*y+u[2]*z)*scale]}
function plane(px,py,y){const {r,u,ox,oy,scale}=view;const a=(px-ox)/scale,b=((oy-py)/scale-u[1]*y),det=r[0]*u[2]-r[2]*u[0];return [(a*u[2]-b*r[2])/det,(b*r[0]-a*u[0])/det]}
const pointers=new Map();let mode='',start,prev,pinch=0,flee=[0,0,-99];canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,[e.clientX,e.clientY]);let[x,z]=plane(e.clientX,e.clientY,.25);mode=Math.abs(x)<5&&Math.abs(z)<4?(bank(x,z)<.4?'water':'land'):'orbit';if(e.shiftKey)mode='orbit';start=prev=[e.clientX,e.clientY];if(pointers.size===2){const [a,b]=[...pointers.values()];pinch=Math.hypot(a[0]-b[0],a[1]-b[1])}};
function zoomBy(s){zoom=Math.min(2.6,Math.max(.66,zoom*s));fold(true)}
canvas.onpointermove=e=>{if(!pointers.has(e.pointerId))return;pointers.set(e.pointerId,[e.clientX,e.clientY]);const dx=e.clientX-prev[0],dy=e.clientY-prev[1];if(pointers.size===2){const [a,b]=[...pointers.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]);zoomBy(d/Math.max(1,pinch));pinch=d}else if(mode==='orbit'){yaw-=dx*.009;elev=Math.max(.19,Math.min(1.08,elev+dy*.007))}else if(mode==='land'){manualTilt=Math.max(-.13,Math.min(.13,manualTilt+dx*.002));shake=.03}else{const [x,z]=plane(e.clientX,e.clientY,layers.water.y+.05);pulse(x,z,.14);flee=[x,z,t]}prev=[e.clientX,e.clientY]};
canvas.onpointerup=e=>{pointers.delete(e.pointerId);if(Math.hypot(e.clientX-start[0],e.clientY-start[1])<7){let taken=false;for(const [k,x,y,z] of [['boat',ship.x,ship.y+.5,ship.z],...hits]){const p=project(x,y,z);if(Math.hypot(e.clientX-p[0],e.clientY-p[1])<view.scale*.76){trigger(k);taken=true;break}}if(!taken){for(const tree of trees){const p=project(...tree);if(Math.hypot(e.clientX-p[0],e.clientY-p[1])<view.scale*.8){treeSpot=tree;fall=t;shake=.028;break}}}}};canvas.onpointercancel=e=>pointers.delete(e.pointerId);canvas.onwheel=e=>{e.preventDefault();zoomBy(Math.exp(-e.deltaY*.0015))};
let landed=false;function update(dt){if(paused)return;t+=dt;for(const k of Object.keys(events)){events[k]+=dt;if(events[k]>=duration[k]){if(k==="boat")landed=true;delete events[k];document.querySelector('[data-event='+k+']').classList.remove('active')}}
const flood=events.flood,boat=events.boat,feed=events.feed,storm=events.storm;let high=flood===undefined?0:Math.min(1,flood/15,(120-flood)/17);const level=high*.71;layers.water.y=level;shop.y=.18+level;let ag=actors[3];ag.x=feed===undefined?.18:.4;ag.z=feed===undefined?.32:.32+1.5*Math.min(1,feed/2,(9-feed)/2);
if(feed>2&&feed<7&&Math.floor(feed*5)>Math.floor((feed-dt)*5)){bites++;sound(420+180*(bites%4),.075);pulse(.45,2.17,.13)}
if(boat!==undefined){const k=boat/32,a=k*tau;ship.x=1.72-3.65*Math.sin(a/2)**2;ship.z=2.14+1.22*Math.sin(a);ship.yaw=-Math.atan2(1.22*Math.cos(a),-1.825*Math.sin(a))}else{ship.x=1.72;ship.z=2.14;ship.yaw=0}ship.y=.16+level+.018*Math.sin(t*2);passenger.x=boat>28?1.72-(boat-28)*.29:ship.x;passenger.z=boat>28?2.14-(boat-28)*.10:ship.z;passenger.y=boat>28?.64:ship.y+.61;if(landed){passenger.x=.56;passenger.z=1.74;passenger.y=.64}
canoe.x=-2.8+.55*Math.sin(t*.22);canoe.z=.83+.22*Math.cos(t*.27);canoe.y=.18+level;canoe.yaw=.13*Math.sin(t);
actors.forEach((g,i)=>{if(i<3){g.x=2.68+i*.46+.19*Math.sin(t*1.4+i);g.z=-2.33+.21*Math.sin(t*1.65+i*2)}else if(i!==3)g.x=.4+i*.16+.20*Math.sin(t*.54+i)});ball.x=3+.53*Math.sin(t*1.6);ball.y=.77+Math.abs(Math.sin(t*3.2))*.12;
shoal.forEach((g,i)=>{const eating=feed>1.9&&feed<7.5;g.x=(eating?.48:.32)+Math.cos(t*(eating?3.8:.52)+i*.79)*(eating?.43:1.11)+high*(i%2?1.8:-2.7);g.z=(eating?2.23:1.47)+Math.sin(t*.78+i*1.87)*.42-high*3.4;const fx=g.x-flee[0],fz=g.z-flee[1],dist=Math.hypot(fx,fz);if(t-flee[2]<1.5&&dist<1.7){g.x+=fx*(1.5-t+flee[2]);g.z+=fz*(1.5-t+flee[2])}g.y=level+.066+(eating?.08*Math.abs(Math.sin(t*5+i)):0);g.yaw=-(t*(eating?3.8:.52)+i*.79)});
arapa.forEach((g,i)=>{g.x=-1.1+.9*Math.sin(t*.26+i*3)-high*.8;g.z=2.46+i*.5+.21*Math.cos(t*.47)-high*4.6;g.y=level+.06+.10*Math.max(0,Math.sin(t*.63+i))**8;g.yaw=Math.cos(t*.26+i*3)*.46});
dolphin.x=boat===undefined?2.7+.65*Math.sin(t*.42):ship.x+.98*Math.cos(ship.yaw);dolphin.z=boat===undefined?2.98:ship.z-.98*Math.sin(ship.yaw);dolphin.y=level+.016+.16*Math.sin(t*.9);dolphin.yaw=ship.yaw;
groundAnimals.forEach((g,i)=>{g.z=g.home[2]-high*(i>1?3.8:.85);g.y=g.home[1]+high*.61;g.yaw=.045*Math.sin(t+i)});
birds.forEach((b,i)=>{if(i<2){b.x=-1.3+Math.cos(t*.35+i*.65)*2.25;b.z=-1.94+Math.sin(t*.35+i*.65);b.y=3.59+Math.sin(t*1.8+i)*.13;b.yaw=-t*.35-i*.65}else if(i===2){b.x=-1.47+.3*Math.sin(t*.72);b.y=3.99+Math.abs(Math.sin(t*1.13))*.18;b.z=-2.34}else if(i===3){const q=(1+Math.cos(t*.77))*.5;b.x=-2.9+q*1.5;b.y=.28+q*1.8+level;b.z=1.72-q*.85}else b.y=.14+level});
debris.forEach((o,i)=>{let leaf=t-fall<2.6;const f=leaf?(t-fall)/2.6:((t*.47+i/38)%1);if(leaf||high>.85||feed>1.8&&feed<7){o.x=(leaf?treeSpot[0]:high>.85?-1.9:.48)+Math.sin(i*16+f*3)*(.12+f*.52);o.z=(leaf?treeSpot[2]:high>.85?-1.9:2.18)+Math.cos(i*12+f)*.29;o.y=(leaf?treeSpot[1]:high>.85?3.2:1.10)*(1-f)+level*f;o.tilt=f*3+i}else o.y=-8});
foam.forEach((o,i)=>{o.x=((i*.79+t*.16)%9.6)-4.8;o.z=1.35+(i*1.423%2.39)+.045*Math.sin(t+o.x*2);o.y=.087+level+.01*Math.sin(t+i);o.w=.10+.19*((i%7)/7);o.yaw=.17*Math.sin(o.x+i)});
rain.forEach((o,i)=>{if(storm!==undefined&&storm<16){o.x=-4.9+(i*2.74%9.8);o.z=-3.9+(i*1.37%7.8);o.y=.24+(4.8-(t*(storm<4?3.5:6.0)+i*.21)%4.8);o.h=storm<4?.13:.27}else o.y=-9});mist.forEach((o,i)=>{o.y=storm>=15?.38+(storm-15)*.044:-9;o.x=-4+i*.47;o.z=.4+Math.sin(i+t*.14)*1.7});rainbow.forEach((o,i)=>{if(storm>=17){let j=i%5,a=Math.floor(i/5)*Math.PI/35,r=2.4+j*.070;o.x=.4+Math.cos(a)*r;o.y=.49+Math.sin(a)*r;o.z=-3.48}else o.y=-9});
if(storm!==undefined&&storm>4&&storm<16&&Math.floor(storm*2)>Math.floor((storm-dt)*2)){pulse(Math.sin(t*7)*4,2+Math.cos(t*6),.12);if(Math.floor(storm)%5===0)sound(52,.28)}
canvas.style.filter=storm!==undefined&&storm<16?(storm>4&&storm%5<.16?'brightness(1.42)':'saturate(.79) brightness(.87)'):'';
if(Math.floor(t*2)!==Math.floor((t-dt)*2)){pulse(-2+Math.sin(t*.55)*2,2.8,.018*Number($('#wind').value)/45);status()}
manualTilt*=Math.exp(-dt*(.5+Number($('#hard').value)/26));shake*=Math.exp(-dt*2);wave(dt)}
function upload(m){const n=m.items.length;if(!m.instances){m.data=new Float32Array(n*20);m.instances=buf(m.data.byteLength,usage.VERTEX)}let i=0;for(const o of m.items){let x=o.x,y=o.y,z=o.z,a=o.yaw;const g=o.parent;if(g){let c=Math.cos(g.yaw),s=Math.sin(g.yaw);[x,z]=[g.x+x*c+z*s,g.z-x*s+z*c];y+=g.y;a+=g.yaw}
const c=Math.cos(a),s=Math.sin(a),ct=Math.cos(o.tilt),st=Math.sin(o.tilt);m.data.set([c*ct*o.w,st*o.w,-s*ct*o.w,0,-c*st*o.h,ct*o.h,s*st*o.h,0,s*o.d,0,c*o.d,0,x,y,z,0,...rgb(o.color),o.tag],i);i+=20}dev.queue.writeBuffer(m.instances,0,m.data)}
function frame(now){resize();const dt=Math.max(0,Math.min(.12,(now-last)/1000));last=now;update(dt);dev.queue.writeBuffer(uni,0,setup());dev.queue.writeBuffer(surf,0,heights);
const enc=dev.createCommandEncoder(),pass=enc.beginRenderPass({colorAttachments:[{view:colorTex.createView(),resolveTarget:ctx.getCurrentTexture().createView(),clearValue:{r:0,g:0,b:0,a:0},loadOp:'clear',storeOp:'discard'}],depthStencilAttachment:{view:depthTex.createView(),depthClearValue:1,depthLoadOp:'clear',depthStoreOp:'discard'}});pass.setPipeline(pipeline);pass.setBindGroup(0,bindings);for(const m of Object.values(meshes)){if(!m.items.length)continue;upload(m);pass.setVertexBuffer(0,m.vb);pass.setVertexBuffer(1,m.instances);pass.draw(m.count,m.items.length)}pass.end();dev.queue.submit([enc.finish()]);document.documentElement.dataset.ready='1';requestAnimationFrame(frame)}
// Lay out the animals once even when a visitor prefers a still first frame.
const initialPause=paused;paused=false;update(.001);paused=initialPause;requestAnimationFrame(frame)
})().catch(e=>{console.error(e);document.querySelector('.fallback').hidden=false});

