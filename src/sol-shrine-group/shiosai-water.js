import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { T, rng } from './common.js';

const TAU=Math.PI*2;
const smooth=T.MathUtils.smoothstep;
const lerp=T.MathUtils.lerp;
const maxSide=5.009;

export function roundSquare(half,r,steps){
  const points=[];
  for(let q=0;q<4;q++){
    const center=[[1,1],[-1,1],[-1,-1],[1,-1]][q];
    for(let i=0;i<=steps;i++){
      const a=(q+i/steps)*Math.PI*.5;
      points.push([center[0]*(half-r)+r*Math.cos(a),center[1]*(half-r)+r*Math.sin(a)]);
    }
  }
  return points;
}
export function coastHeight(x,z){
  const sand=.205-.106*(z+.87)-.037*Math.max(0,z-2.58)**1.6;
  const margin=smooth(Math.max(Math.abs(x),z),3.83,5);
  const flat=sand-.59*margin+.018*Math.sin(x*4.7+z*2)*Math.cos(z*6.7);
  const hill=2.41*Math.exp(-((x+.78)**2/8.73+(z+3.7)**2/2.3));
  const knoll=.46*Math.exp(-((x-1.9)**2/2.85+(z+3.27)**2/1.92));
  const ripples=(.055*Math.sin(x*8+z*3)+.044*Math.cos(z*12-x*4))*smooth(hill,.32,1.4);
  const cape=.60*Math.exp(-((Math.abs(x)-3.44)**2/.62+(z-1.30)**2/.87));
  const spur=.30*Math.exp(-((Math.abs(x)-3.91)**2/.75+(z-2.00)**2/.54));
  const pad=1-smooth(Math.hypot((x-1.65)/.81,(z+2.78)/.74),.78,1.32);
  const y=flat+hill+knoll+ripples+cape+spur;
  return lerp(y,1.316,pad);
}
function waterGeometry(){
  const positions=[0,1,0], surfaces=[1], ix=[];
  const rings=[
    [4.80,.63,1,1],[4.93,.61,.984,.72],[5.00,.61,.944,.25],[maxSide,.61,.907,0],
    [maxSide,.61,0,0],
  ];
  const points=rings.map(([half,r,y,top])=>roundSquare(half,r,26).map(([x,z])=>[x,y,z,top]));
  const size=points[0].length;
  for(let k=0;k<points.length;k++){
    for(let i=0;i<size;i++){
      const [x,y,z,top]=points[k][i];
      positions.push(x,y,z);surfaces.push(top);
      const a=1+k*size+i,b=1+k*size+(i+1)%size;
      if(k===0)ix.push(0,b,a);
      else ix.push(a,a-size,b,b,a-size,b-size);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setIndex(ix);
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geo.setAttribute('surface',new T.Float32BufferAttribute(surfaces,1));
  geo.computeVertexNormals();
  return geo;
}
function target(w,h,extra={}){
  return new T.WebGLRenderTarget(w,h,{type:T.HalfFloatType,depthBuffer:false,...extra});
}
function fullscreenPass(fragment,uniforms){
  const scene=new T.Scene();
  const camera=new T.Camera();
  const shader=new T.ShaderMaterial({
    uniforms,vertexShader:`varying vec2 uv0; void main(){uv0=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:fragment,depthTest:false,depthWrite:false,toneMapped:false,
  });
  const mesh=new T.Mesh(new T.PlaneGeometry(2,2),shader);
  mesh.frustumCulled=false;
  scene.add(mesh);
  return {scene,camera};
}

function waveSolver(renderer, depth, enabled){
  const size=256;
  let current=target(size,size,{minFilter:T.LinearFilter,magFilter:T.LinearFilter});
  let next=target(size,size,{minFilter:T.LinearFilter,magFilter:T.LinearFilter});
  const initial=renderer.getClearColor(new T.Color());
  const initialAlpha=renderer.getClearAlpha();
  renderer.setClearColor(0,0);
  for(const buffer of [current,next]){renderer.setRenderTarget(buffer);renderer.clear();}
  renderer.setRenderTarget(null);
  renderer.setClearColor(initial,initialAlpha);
  const uniforms={
    source:{value:current.texture},floorTex:{value:depth},tide:{value:0},
    impulseA:{value:new T.Vector2(-1,-1)},impulseB:{value:new T.Vector2(-1,-1)},force:{value:0},
  };
  const pass=fullscreenPass(`
    varying vec2 uv0;
    uniform sampler2D source,floorTex;
    uniform vec2 impulseA,impulseB;
    uniform float tide,force;
    const vec2 pixel=vec2(1./256.);
    float shoreline(vec2 p){return step(texture2D(floorTex,p).r*4.-1.5,tide);}
    float neighbor(vec2 p,float center){return mix(center,texture2D(source,p).r,shoreline(p));}
    void main(){
      vec2 state=texture2D(source,uv0).rg;
      vec2 a=impulseB-impulseA,b=uv0-impulseA;
      float dist=length(b-a*clamp(dot(b,a)/(dot(a,a)+1e-7),0.,1.));
      float add=(1.-smoothstep(.001,.016,dist))*force;
      float sides=neighbor(uv0+vec2(pixel.x,0),state.r)+neighbor(uv0-vec2(pixel.x,0),state.r)+
        neighbor(uv0+vec2(0,pixel.y),state.r)+neighbor(uv0-vec2(0,pixel.y),state.r);
      float h=((2.*state.r-state.g)+.38*(sides-4.*state.r))*.991+add;
      float wet=shoreline(uv0);
      gl_FragColor=vec4(clamp(h,-.25,.25)*wet,state.r*wet,0,1);
    }`,uniforms);
  let accumulated=0;
  const kick={strength:0,a:new T.Vector2(),b:new T.Vector2()};
  function disturb(x,z,strength,prev){
    kick.a.set((x+5)/10,(z+5)/10);
    kick.b.set(prev ? (prev.x+5)/10:kick.a.x,prev ? (prev.z+5)/10:kick.a.y);
    kick.strength=Math.max(strength,kick.strength);
  }
  function step(delta,tide){
    if(!enabled)return current.texture;
    accumulated=Math.min(accumulated+delta,.066);
    uniforms.tide.value=tide;
    while(accumulated>=1/60){
      accumulated-=1/60;
      uniforms.source.value=current.texture;
      uniforms.impulseA.value.copy(kick.a);
      uniforms.impulseB.value.copy(kick.b);
      uniforms.force.value=kick.strength;
      kick.strength=0;
      renderer.setRenderTarget(next);
      renderer.render(pass.scene,pass.camera);
      [current,next]=[next,current];
    }
    renderer.setRenderTarget(null);
    return current.texture;
  }
  return {step,disturb};
}
function depthTexture(){
  const size=256,depthValues=new Float32Array(size*size);
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
    const x=((i+.5)/size-.5)*10,z=((j+.5)/size-.5)*10;
    depthValues[j*size+i]=(coastHeight(x,z)+1.5)/4;
  }
  const data=new T.DataTexture(depthValues,size,size,T.RedFormat,T.FloatType);
  data.minFilter=data.magFilter=T.LinearFilter;
  data.needsUpdate=true;
  return data;
}
const waterVertex=`
  uniform float tide,time,wave;
  uniform sampler2D ripples;
  attribute float surface;
  varying vec3 worldPosition;
  varying float topWeight;
  varying vec4 screenPoint,reflectionPoint;
  uniform mat4 reflectionMatrix;
  void main(){
    vec3 p=position;
    p.y=mix(-1.097,tide,p.y);
    float v=sin(p.x*14.8+p.z*8.4-time*1.62)+.62*sin(p.z*15.3-p.x*7.8+time*1.68);
    p.y+=surface*(v*.0056*wave+texture2D(ripples,p.xz*.1+.5).r*.13);
    worldPosition=p;
    topWeight=surface;
    screenPoint=projectionMatrix*modelViewMatrix*vec4(p,1.);
    reflectionPoint=reflectionMatrix*vec4(p,1.);
    gl_Position=screenPoint;
  }`;
const waterFragment=`
  varying vec3 worldPosition;
  varying float topWeight;
  varying vec4 screenPoint,reflectionPoint;
  uniform float tide,time,wave,clarity,caustic,night,span,smallScreen;
  uniform sampler2D colorBuffer,sceneDepth,bayDepth,ripples,reflection;
  uniform vec3 tint,sunPosition;
  float floorHeight(vec2 p){return texture2D(bayDepth,p*.1+.5).r*4.-1.5;}
  float heightAt(vec2 p){
    return (sin(p.x*18.8+p.y*9.4-time*1.62)+.62*sin(p.y*17.3-p.x*8.8+time*1.68))*.010*wave+
      texture2D(ripples,p*.1+.5).r*.48;
  }
  void main(){
    vec2 p=worldPosition.xz;
    vec2 uv=screenPoint.xy/screenPoint.w*.5+.5;
    float front=gl_FragCoord.z;
    float original=texture2D(sceneDepth,uv).x;
    if(original+.00007<front) discard;
    float height=heightAt(p);
    vec3 n=normalize(vec3(height-heightAt(p+vec2(.052,0)),.11,height-heightAt(p+vec2(0,.052))));
    vec3 observer=normalize(cameraPosition-worldPosition);
    vec3 sideN=normalize(vec3(sign(p.x)*pow(abs(p.x)/5.,14.),.07,sign(p.y)*pow(abs(p.y)/5.,14.)));
    n=normalize(mix(sideN,n,topWeight));
    float fresnel=pow(1.-clamp(dot(n,observer),0.,1.),3.6);
    vec2 refractUV=clamp(uv+n.xz*.017*topWeight*clarity,vec2(.001),vec2(.999));
    float refracted=texture2D(sceneDepth,refractUV).x;
    if(refracted+.00009<front)refractUV=uv;
    vec4 background=texture2D(colorBuffer,refractUV);
    float d=max(0.,(texture2D(sceneDepth,refractUV).x-front)*span);
    float depthAlong=(original>.9997?1.8:d);
    float depthBelow=max(.0,tide-floorHeight(p));
    float thickness=mix(.21+depthAlong*.45+.3*depthBelow,min(1.75,depthAlong)*.74+.34*depthBelow,topWeight);
    vec3 absorption=exp(-max(vec3(.30),vec3(1.45,1.12,.81)-tint*.56)*thickness*(1.53-clarity));
    vec3 transmission=mix(tint*.80,background.rgb,background.a)*absorption;
    vec3 deep=tint*mix(vec3(.30,.83,1.14),vec3(.12,.34,.71),night);
    vec3 result=transmission+deep*(1.-absorption);
    vec2 ref=reflectionPoint.xy/reflectionPoint.w*.5+.5+n.xz*.023;
    vec4 scenery=texture2D(reflection,clamp(ref,vec2(.002),vec2(.998)));
    vec3 sky=mix(vec3(.33,.53,.60),vec3(.39,.31,.37),night);
    vec3 echo=mix(sky,scenery.rgb,scenery.a*.89);
    result=mix(result,echo,(.20+.42*fresnel)*topWeight*
      smoothstep(.035,.29,depthBelow));
    vec3 light=normalize(sunPosition-worldPosition);
    float shine=pow(max(0.,dot(n,normalize(observer+light))),87.);
    float glitter=pow(max(0.,sin(74.*p.y+13.*p.x+3.1*sin(p.x*22.-time*2.2)-time*2.5)),21.);
    result+=((.665*shine+.071*fresnel)*glitter)*vec3(1.,.81,.58)*topWeight;
    float caust=pow(1.-abs(sin(p.x*23.+sin(p.y*11.+time*.77)*2.7)*cos(p.y*20.+sin(p.x*12.+time)*2.1)),11.);
    result+=caust*.10*caustic*exp(-1.5*depthBelow)*topWeight*vec3(.68,.86,.71);
    float bank=floorHeight(p), slope=abs(bank-floorHeight(p+vec2(.04,0.)))+abs(bank-floorHeight(p+vec2(0.,.04)));
    float bankFoam=(1.-smoothstep(.004,.049,abs(bank-tide)))*(1.-smoothstep(.021,.071,slope));
    float scum=smoothstep(.52,.89,.5+.50*sin(p.x*54.+p.y*25.+time*.78)*sin(p.y*15.));
    result=mix(result,vec3(.87,.92,.79),bankFoam*scum*topWeight*.58);
    float waveRings=max(0.,texture2D(ripples,p*.1+.5).r);
    result+=min(.11,waveRings*.52)*vec3(.84,.96,1.)*topWeight;
    float edge=(1.-topWeight)*(.27*fresnel+.14);
    result=mix(result,tint*1.27+vec3(.03,.09,.075),edge);
    float alpha=mix(.78+.20*background.a,1.,topWeight*.88);
    gl_FragColor=vec4(result,alpha);
  }`;

function makeKoi(scene){
  const geometries=[];
  const section=[[.015,-.31],[.067,-.25],[.103,-.12],[.111,-.02],[.103,.11],[.068,.205],[.041,.27],[.020,.36]];
  const body=new T.LatheGeometry(section.map(([x,z])=>new T.Vector2(x,z)),16);
  body.rotateX(Math.PI/2);body.scale(1,.72,1);
  geometries.push(body);
  const tail=new T.Shape();
  tail.moveTo(0,-.21);
  tail.quadraticCurveTo(.12,-.27,.19,-.43);
  tail.lineTo(.09,-.40);tail.lineTo(0,-.36);tail.lineTo(-.09,-.40);tail.lineTo(-.19,-.43);
  tail.quadraticCurveTo(-.12,-.27,0,-.21);
  const tg=new T.ShapeGeometry(tail);
  tg.rotateX(Math.PI/2);
  tg.rotateY(Math.PI);
  geometries.push(tg);
  for(const s of [-1,1]){
    const fin=new T.Shape();
    fin.moveTo(s*.066,-.06);fin.quadraticCurveTo(s*.22,-.012,s*.20,.115);
    fin.quadraticCurveTo(s*.15,.103,s*.075,-.02);
    const g=new T.ShapeGeometry(fin);
    g.rotateX(-Math.PI/2);
    geometries.push(g);
  }
  const geo=mergeGeometries(geometries,false);
  const mat=new T.MeshStandardMaterial({color:'#edc98c',side:T.DoubleSide,roughness:.49});
  const time={value:0};
  mat.onBeforeCompile=s=>{
    s.uniforms.swimTime=time;
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 koiP; varying float koiId; uniform float swimTime;')
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        koiP=position;
        koiId=float(gl_InstanceID);
        transformed.x+=sin(swimTime*7.+position.z*16.+koiId)*(.012+.22*position.z*position.z);
      `);
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 koiP; varying float koiId;')
      .replace('#include <color_fragment>',`#include <color_fragment>
        float mark=sin(koiP.z*21.+koiId*2.+sin(koiP.x*24.)*1.1)+.37*cos(koiP.z*38.-koiP.x*27.);
        vec3 vermillion=vec3(.86,.17,.059), pearl=vec3(.82,.73,.55);
        vec3 skin=mix(pearl,vermillion,smoothstep(.14,.38,mark));
        if(koiId>.5 && koiId<3.5)skin=mix(skin,vec3(.15,.13,.11),smoothstep(.69,.88,sin(koiP.z*28.+koiId*4.)*cos(koiP.x*20.+3.)));
        if(koiId>4.5)skin=mix(vec3(.96,.61,.12),vec3(.93,.27,.057),(koiId-5.)*.56);
        diffuseColor.rgb=skin*(.62+.38*smoothstep(-.08,.06,koiP.y));
      `);
  };
  const fleet=new T.InstancedMesh(geo,mat,7);
  fleet.frustumCulled=false;
  scene.add(fleet);
  for(const g of geometries)g.dispose();
  return {fleet,time};
}
function particles(scene,featured,state,touch){
  const count=touch?350:700;
  const geo=new T.PlaneGeometry(.049,.057);
  const fades=new Float32Array(count);
  geo.setAttribute('fade',new T.InstancedBufferAttribute(fades,1));
  const mat=new T.ShaderMaterial({
    uniforms:{season:{value:0}},transparent:true,depthWrite:false,side:T.DoubleSide,
    vertexShader:`attribute float fade; varying vec2 shapeUV; varying float opacity;
    void main(){shapeUV=uv*2.-1.;opacity=fade;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform float season; varying vec2 shapeUV; varying float opacity;
      void main(){
        vec2 p=shapeUV; float a=atan(p.y,p.x),r=length(p);
        float leaf=1.-smoothstep(.57,.69,r/(.91+.20*cos(a*5.)));
        float petal=(1.-smoothstep(.69,.84,length(p*vec2(1.13,.89))))*smoothstep(.035,.16,distance(p,vec2(0.,.72)));
        float snow=1.-smoothstep(.25,.83,r);
        float mask=season>2.56?snow:season>1.45?leaf:petal;
        vec3 c=season>2.56?vec3(.88,.94,.97):season>1.45?vec3(.68,.27,.11):vec3(.89,.53,.66);
        gl_FragColor=vec4(c,mask*opacity);
      }`,
  });
  const falling=new T.InstancedMesh(geo,mat,count);
  falling.frustumCulled=false;
  const random=rng(832);
  const drops=Array.from({length:count},()=>[random(),random(),random(),random()]);
  const sources=featured.filter(([,, ,kind])=>kind===1);
  const autumn=featured.filter(([,, ,kind])=>kind===2);
  const dummy=new T.Object3D();
  scene.add(falling);
  return function update(t, disturbance) {
    const season=state.season;
    falling.visible=state.particles&&(season<.60 || season>1.73);
    if(!falling.visible)return;
    mat.uniforms.season.value=season;
    for(let i=0;i<count;i++){
      const [a,b,c,s]=drops[i], f=(t*(.095+b*.038)+a)%1;
      const kindSources=season>1.55?autumn:sources;
      const winter=season>2.56;
      const [sx,sy,sz]=kindSources[i%kindSources.length]??[0,2,-1];
      let x=winter?(b-.5)*9.2:sx+(b-.5)*.38+Math.sin(s*TAU+f*18)*.26+f*.45;
      let z=winter?(c-.5)*9.2:sz+(c-.5)*.37+f*(1.56+a*1.16);
      x=T.MathUtils.clamp(x,-4.83,4.83);z=T.MathUtils.clamp(z,-4.83,4.83);
      const land=coastHeight(x,z);
      const begin=winter?2.6+2*b:sy+.25*c;
      const air=begin-f*(winter?5.53:3.0+b*.53);
      let y=Math.max(land+.013,state.tide+.015,air);
      if(air<state.tide&&state.tide>land&&!winter){
        x+=Math.sin(t+s*9)*.055;
        y+=.007*Math.cos(t*2+x*15);
        const dx=x-disturbance.x,dz=z-disturbance.z;
        const dis=Math.hypot(dx,dz);
        if(dis<1.2){x+=dx*.21*(1-dis/1.2);z+=dz*.21*(1-dis/1.2);}
      }
      dummy.position.set(x,y,z);
      dummy.rotation.set(air>y-.01?s*8+t*.87:Math.PI*.5,c*7+t*.41,a*8+t*.46);
      dummy.scale.setScalar((winter?.65:1)*(.51+.83*s));
      dummy.updateMatrix();falling.setMatrixAt(i,dummy.matrix);
      fades[i]=(winter&&air<state.tide&&state.tide>land?0:Math.min(1,(1-f)*8,f*33))*(.28+.54*c);
    }
    falling.instanceMatrix.needsUpdate=true;
    geo.attributes.fade.needsUpdate=true;
  };
}

export function createTide({scene,renderer,camera,canvas,state,touch,reduced,featured}){
  const opaque=target(1,1,{depthBuffer:true,depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType),samples:touch?0:2});
  const reflected=target(touch?355:560,touch?275:400,{depthBuffer:true});
  const composited=target(1,1,{depthBuffer:true,samples:touch?0:2});
  const floorTex=depthTexture();
  const ripple=waveSolver(renderer,floorTex,true);
  const mirrorCamera=camera.clone(), mirrorClip=[new T.Plane(new T.Vector3(0,1,0),0)];
  const dims=new T.Vector2(), look=new T.Vector3();
  const waterUniforms={
    tide:{value:0},time:{value:0},wave:{value:1},clarity:{value:.7},caustic:{value:1},night:{value:0},
    span:{value:camera.far-camera.near},tint:{value:new T.Color(state.tint)},sunPosition:{value:new T.Vector3()},
    colorBuffer:{value:opaque.texture},sceneDepth:{value:opaque.depthTexture},bayDepth:{value:floorTex},
    ripples:{value:null},reflection:{value:reflected.texture},reflectionMatrix:{value:new T.Matrix4()},
  };
  const waterMat=new T.ShaderMaterial({
    vertexShader:waterVertex,fragmentShader:waterFragment,uniforms:waterUniforms,
    transparent:true,depthWrite:false,side:T.FrontSide,
  });
  const water=new T.Mesh(waterGeometry(),waterMat);
  water.frustumCulled=false;water.renderOrder=1;scene.add(water);
  const postUniforms={inputImage:{value:composited.texture},pixels:{value:new T.Vector2(1,1)},tilt:{value:.22},exposure:{value:1.15}};
  const post=fullscreenPass(`
    uniform sampler2D inputImage;
    uniform vec2 pixels;
    uniform float tilt,exposure;
    varying vec2 uv0;
    vec3 curve(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
    void main(){
      float focus=smoothstep(.15,.53,abs(uv0.y-.53));
      vec2 d=pixels*focus*tilt*5.2;
      vec4 p=.48*texture2D(inputImage,uv0)+.13*(texture2D(inputImage,uv0+vec2(d.x,d.y))+texture2D(inputImage,uv0-vec2(d.x,d.y))+
        texture2D(inputImage,uv0+vec2(-d.x,d.y))+texture2D(inputImage,uv0+vec2(d.x,-d.y)));
      gl_FragColor=vec4(curve(p.rgb*exposure),p.a);
      #include <colorspace_fragment>
    }`,postUniforms);
  const koi=makeKoi(scene);
  const addParticles=particles(scene,featured,state,touch);
  const ripplePointer={x:40,z:40};
  let lastTouch=null,lastForceAt=0;
  const ray=new T.Raycaster(), mouse=new T.Vector2(), waterPlane=new T.Plane(new T.Vector3(0,1,0),0);
  const hit=new T.Vector3();
  let down=null,splashUntil=0, splashCount=0, pointerTime=0;
  const burstGeo=new T.SphereGeometry(.026,8,6);
  const burst=new T.InstancedMesh(burstGeo,new T.MeshBasicMaterial({color:'#d0ece7',transparent:true,opacity:.58}),28);
  burst.frustumCulled=false;scene.add(burst);
  const burstAxes=new T.Object3D(), dropsOrigin=new T.Vector3();
  burst.visible=false;
  function testPointer(event){
    const bounds=canvas.getBoundingClientRect();
    mouse.set((event.clientX-bounds.left)/bounds.width*2-1,1-(event.clientY-bounds.top)/bounds.height*2);
    ray.setFromCamera(mouse,camera);
    waterPlane.constant=-state.tide;
    if(!ray.ray.intersectPlane(waterPlane,hit))return false;
    const distance=Math.hypot(Math.max(Math.abs(hit.x)-4.43,0),Math.max(Math.abs(hit.z)-4.43,0));
    return distance<.55&&coastHeight(hit.x,hit.z)<state.tide-.012;
  }
  canvas.addEventListener('pointermove',event=>{
    if(event.pointerType!=='mouse'||reduced||state.ripple<=0||event.buttons!==0)return;
    if(!testPointer(event)){lastTouch=null;return;}
    const now=performance.now();
    if(now-lastForceAt<35)return;
    if(lastTouch&&Math.hypot(lastTouch.x-hit.x,lastTouch.z-hit.z)>.73)lastTouch=null;
    ripple.disturb(hit.x,hit.z,.028*state.ripple,lastTouch);
    ripplePointer.x=hit.x;ripplePointer.z=hit.z;
    lastTouch={x:hit.x,z:hit.z};lastForceAt=pointerTime=now;
  });
  canvas.addEventListener('pointerleave',()=>{lastTouch=null;});
  canvas.addEventListener('pointerdown',e=>{down={x:e.clientX,y:e.clientY};});
  canvas.addEventListener('pointercancel',()=>{down=null;});
  canvas.addEventListener('pointerup',event=>{
    if(!down||Math.hypot(event.clientX-down.x,event.clientY-down.y)>6)return;
    down=null;
    if(state.ripple<=0||!testPointer(event))return;
    ripple.disturb(hit.x,hit.z,.137*state.ripple,null);
    ripplePointer.x=hit.x;ripplePointer.z=hit.z;
    pointerTime=performance.now();dropsOrigin.copy(hit);
    splashUntil=pointerTime+620;
    canvas.dataset.splashes=String(++splashCount);
  });
  function update(t,delta){
    const time=reduced?0:t;
    waterUniforms.ripples.value=ripple.step(reduced||!delta?1/60:delta,state.tide);
    const sunset=state.sunset;
    const now=performance.now();
    if(now-pointerTime>1300){ripplePointer.x=40;ripplePointer.z=40;}
    const w=waterUniforms;
    w.tide.value=state.tide;w.time.value=time;w.wave.value=state.wave;w.clarity.value=state.clarity;
    w.caustic.value=state.caustic;w.night.value=sunset;w.tint.value.set(state.tint);
    const azimuth=T.MathUtils.degToRad(state.azimuth), altitude=lerp(1.2,.31,state.time/490);
    w.sunPosition.value.set(Math.sin(azimuth)*Math.cos(altitude)*12,Math.sin(altitude)*12,Math.cos(azimuth)*Math.cos(altitude)*12);
    postUniforms.tilt.value=state.tilt;
    koi.time.value=time;
    const floor=T.MathUtils.smoothstep(-state.tide,.07,.55);
    for(let i=0;i<7;i++){
      const a=time*(.24+i*.028)+i*1.42;
      let x=(.94+i*.18)*Math.sin(a);
      let z=lerp(2.82,4.38,floor)+(.64-floor*.41)*Math.cos(a*1.22+i*.7);
      const dx=x-ripplePointer.x,dz=z-ripplePointer.z,dis=Math.hypot(dx,dz);
      if(dis<1.25){
        x+=dx*(1.25-dis)*.46;
        z+=dz*(1.25-dis)*.46;
      }
      const bottom=coastHeight(x,z);
      burstAxes.position.set(x,Math.max(bottom+.048,state.tide-.191-i*.022),z);
      burstAxes.rotation.set(.06*Math.sin(a),Math.atan2(Math.cos(a)*(.94+i*.18),-Math.sin(a*1.22+i*.7)*.77),.06*Math.sin(a*2));
      burstAxes.scale.setScalar(.51+i*.041);
      burstAxes.updateMatrix();koi.fleet.setMatrixAt(i,burstAxes.matrix);
    }
    koi.fleet.instanceMatrix.needsUpdate=true;
    addParticles(time,ripplePointer);
    if(!reduced && now<splashUntil){
      const f=1-(splashUntil-now)/620;
      burst.visible=true;
      for(let j=0;j<28;j++){
        const a=j*2.39,r=f*(.24+(j%6)*.067),dy=Math.max(0,f*(1.4+j%4*.17)-f*f*1.84);
        burstAxes.position.set(dropsOrigin.x+Math.cos(a)*r,state.tide+dy,dropsOrigin.z+Math.sin(a)*r);
        burstAxes.rotation.set(0,a,0);
        burstAxes.scale.setScalar((1-f)*(.60+j%4*.16));
        burstAxes.updateMatrix();burst.setMatrixAt(j,burstAxes.matrix);
      }
      burst.instanceMatrix.needsUpdate=true;
    } else burst.visible=false;
  }
  let offscreenScale=touch?.87:1;
  function reduceResolution(){offscreenScale=Math.max(.64,offscreenScale-.10);}
  function draw(){
    renderer.getDrawingBufferSize(dims);
    const width=Math.floor(dims.x*offscreenScale),height=Math.floor(dims.y*offscreenScale);
    if(opaque.width!==width||opaque.height!==height){
      opaque.setSize(width,height);composited.setSize(width,height);
      postUniforms.pixels.value.set(1/width,1/height);
    }
    water.visible=false;
    renderer.setRenderTarget(opaque);
    renderer.render(scene,camera);
    mirrorCamera.position.copy(camera.position);
    mirrorCamera.position.y=2*state.tide-camera.position.y;
    camera.getWorldDirection(look);
    look.y=-look.y;
    mirrorCamera.up.setFromMatrixColumn(camera.matrixWorld,1);
    mirrorCamera.up.y=-mirrorCamera.up.y;
    mirrorCamera.lookAt(look.add(mirrorCamera.position));
    mirrorCamera.updateMatrixWorld();
    mirrorCamera.projectionMatrix.copy(camera.projectionMatrix);
    mirrorClip[0].constant=-state.tide-.008;
    waterUniforms.reflectionMatrix.value.copy(mirrorCamera.projectionMatrix).multiply(mirrorCamera.matrixWorldInverse);
    renderer.clippingPlanes=mirrorClip;
    renderer.setRenderTarget(reflected);
    renderer.render(scene,mirrorCamera);
    renderer.clippingPlanes=[];
    water.visible=true;
    renderer.setRenderTarget(composited);
    renderer.render(scene,camera);
    renderer.setRenderTarget(null);
    renderer.render(post.scene,post.camera);
  }
  return {update,draw,reduceResolution};
}
