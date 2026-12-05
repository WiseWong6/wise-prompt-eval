import * as T from 'three';

function studioReflection() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createLinearGradient(0, 0, 0, 128);
  for (const [stop, color] of [[0,'#7199b3'], [.36,'#c0d7df'], [.49,'#f7f6e7'], [.52,'#7c969d'], [.68,'#87978e'], [1,'#67695f']]) {
    gradient.addColorStop(stop, color);
  }
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 256, 128);
  const sun = ctx.createRadialGradient(48, 47, 1, 48, 47, 35);
  sun.addColorStop(0,'#ffffed');
  sun.addColorStop(1,'rgba(250,251,234,0)');
  ctx.fillStyle = sun;
  ctx.fillRect(10, 6, 80, 80);
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.mapping = T.EquirectangularReflectionMapping;
  return texture;
}

export function createAtmosphere(scene, renderer) {
  scene.environment = studioReflection();
  scene.fog = new T.FogExp2(0xc1d7da, .0016);
  const hemi = new T.HemisphereLight(0xe5f3ff, 0xa69e88, 1.42);
  const key = new T.DirectionalLight(0xfff1d4, 2.6);
  key.position.set(-146, 180, 111);
  key.target.position.set(0, 0, -4);
  key.castShadow = true;
  Object.assign(key.shadow.camera, { left:-196, right:196, top:186, bottom:-193, near:4, far:510 });
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.mapSize.set(3072, 3072);
  key.shadow.bias = -.00022;
  key.shadow.normalBias = .11;
  const fill = new T.DirectionalLight(0xd5edf5, .35);
  fill.position.set(150, 60, -100);
  scene.add(hemi, key, key.target, fill);
  const uniforms = {
    topColor:{value:new T.Color()}, horizonColor:{value:new T.Color()}, cloudColor:{value:new T.Color()},
    clouds:{value:.18}, time:{value:0}, night:{value:0}
  };
  const sky = new T.Mesh(new T.SphereGeometry(1400, 32, 18), new T.ShaderMaterial({
    side:T.BackSide, depthWrite:false, uniforms,
    vertexShader: 'varying vec3 vDir; void main(){vDir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `
      varying vec3 vDir;
      uniform vec3 topColor,horizonColor,cloudColor;
      uniform float clouds,time,night;
      float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float noise(vec2 p){vec2 a=floor(p),b=fract(p);b=b*b*(3.-2.*b);return mix(mix(hash(a),hash(a+vec2(1,0)),b.x),mix(hash(a+vec2(0,1)),hash(a+vec2(1)),b.x),b.y);}
      void main(){
        vec3 dir=normalize(vDir);
        float h=max(dir.y,0.);
        vec3 col=mix(horizonColor,topColor,pow(h,.58));
        vec2 p=dir.xz/(h+.18)*2.6+vec2(time*.003,0.);
        float n=noise(p)*.57+noise(p*2.)*.29+noise(p*4.2)*.14;
        float cloud=smoothstep(.43,.78,n)*smoothstep(-.025,.13,dir.y)*clouds;
        col=mix(col,cloudColor,cloud);
        float star=step(.9986,hash(floor(dir.xz/(h+.45)*600.)))*smoothstep(.06,.5,h)*night;
        gl_FragColor=vec4(col+star*.17,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  sky.renderOrder = -100;
  scene.add(sky);
  const rainCount = 1200;
  const positions = new Float32Array(rainCount*6);
  let seed=7234;
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223|0)>>>0)/4294967296;
  for (let i=0; i<rainCount; i++) {
    const k=6*i;
    positions[k]=positions[k+3]=(rand()-.5)*98;
    positions[k+1]=positions[k+4]=rand()*67;
    positions[k+2]=positions[k+5]=(rand()-.5)*98;
    positions[k+3]-=.2; positions[k+4]-=1.2; positions[k+5]+=.13;
  }
  const geom = new T.BufferGeometry();
  geom.setAttribute('position', new T.BufferAttribute(positions,3));
  const rain = new T.LineSegments(geom,new T.LineBasicMaterial({color:0xa7c5cd,transparent:true,opacity:.46,depthWrite:false}));
  rain.frustumCulled=false;
  scene.add(rain);
  const daySky=new T.Color(0x75a6bd), darkSky=new T.Color(0x101f35), greySky=new T.Color(0x8a9da8);
  const dayFog=new T.Color(0xbbd3de), darkFog=new T.Color(0x23384b), greyFog=new T.Color(0xa0b2b8);
  const dayCloud=new T.Color(0xf9f7ea), darkCloud=new T.Color(0x394e5e);
  const warm=new T.Color(0xffeed3), cool=new T.Color(0xb4d7ff);
  let night=0, cloud=0;
  return (dt,time,camera,state)=>{
    const blend=1-Math.exp(-dt*4);
    night=T.MathUtils.lerp(night,state.night?1:0,blend);
    cloud=T.MathUtils.lerp(cloud,state.weather==='rain'?1:state.weather==='cloud'?.7:0,blend);
    sky.position.copy(camera.position);
    uniforms.topColor.value.copy(daySky).lerp(greySky,cloud).lerp(darkSky,night);
    uniforms.horizonColor.value.copy(dayFog).lerp(greyFog,cloud).lerp(darkFog,night);
    uniforms.cloudColor.value.copy(dayCloud).lerp(darkCloud,night);
    uniforms.clouds.value=.19+cloud*.51;
    uniforms.time.value=time;
    uniforms.night.value=night;
    scene.fog.color.copy(uniforms.horizonColor.value);
    scene.fog.density=.00092+cloud*.00150+night*.00012;
    key.color.copy(warm).lerp(cool,.42*cloud+.58*night);
    key.intensity=(2.4-1.55*cloud)*(1-.75*night);
    hemi.intensity=(.98+cloud*.24)*(1-.74*night);
    fill.intensity=.28*(1-.74*night);
    scene.environmentIntensity=.44*(1-.88*night);
    renderer.toneMappingExposure=.91-.06*cloud-.05*night;
    rain.visible=state.weather==='rain';
    if (rain.visible) {
      const fall=dt*31;
      for(let i=0;i<positions.length;i+=6){
        positions[i+1]-=fall; positions[i+4]-=fall;
        if(positions[i+1]<0){positions[i+1]+=67;positions[i+4]+=67;}
      }
      geom.attributes.position.needsUpdate=true;
      rain.position.set(camera.position.x,camera.position.y-24,camera.position.z);
    }
    return night;
  };
}
