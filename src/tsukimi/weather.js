import * as THREE from 'three';

function randomSequence(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

export function createWeather(scene) {
  const time={value:0};
  const rand=randomSequence(7442);
  const dropGeometry=new THREE.BufferGeometry();
  const pos=[], offsets=[],speeds=[];
  for(let i=0;i<1160;i++) {
    const x=(rand()-.5)*13.42,z=(rand()-.5)*13.42;
    const phase=rand(), speed=.56+rand()*.28, length=.07+rand()*.15;
    pos.push(x,0,z,x-.014*length/.2,length,z+.02*length/.2);
    offsets.push(phase,phase);speeds.push(speed,speed);
  }
  dropGeometry.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  dropGeometry.setAttribute('phase',new THREE.Float32BufferAttribute(offsets,1));
  dropGeometry.setAttribute('speed',new THREE.Float32BufferAttribute(speeds,1));
  const drops=new THREE.LineSegments(dropGeometry,new THREE.ShaderMaterial({
    uniforms:{time},transparent:true,depthWrite:false,toneMapped:false,
    vertexShader:`
      attribute float phase,speed;
      uniform float time;
      varying vec3 spot;
      varying float weight;
      void main(){
        float height=fract(phase-time*speed)*8.0;
        spot=position+vec3(.32-.080*height,height,.055*height-.22);
        weight=0.25+speed*.4;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(spot,1.);
      }`,
    fragmentShader:`
      varying vec3 spot;
      varying float weight;
      void main(){
        if(max(abs(spot.x),abs(spot.z))>6.73) discard;
        bool underStore=spot.x> -5.11 && spot.x<2.39 && spot.z> -4.30 && spot.z<1.04;
        bool underLoft=spot.x> -4.84 && spot.x<-.66 && abs(spot.z+3.02)<1.28;
        if(underStore && spot.y<3.39 || underLoft && spot.y<5.62-.47*abs(spot.z+3.02)) discard;
        float light=max(exp(-.53*distance(spot,vec3(-1.,1.8,1.3))),exp(-.75*distance(spot,vec3(-5.79,3.90,2.64))));
        float top=1.-smoothstep(5.0,8.0,spot.y);
        float margin=1.-smoothstep(5.4,6.78,max(abs(spot.x),abs(spot.z)))*smoothstep(1.,5.,spot.y);
        float a=.25*weight*(.53+2.7*light)*top*margin;
        gl_FragColor=vec4(mix(vec3(.32,.46,.59),vec3(1.0,.79,.48),light),a);
        #include <colorspace_fragment>
      }`
  }));
  drops.frustumCulled=false;drops.renderOrder=12;scene.add(drops);

  const ripples=new THREE.Group();scene.add(ripples);
  const circles=[],drips=[];
  for(let i=0;i<128;i++){
    const x=rand()*13.25-6.625,z=rand()*13.25-6.625;
    if(x<3.59 && z<2.45)continue;
    circles.push({x,z,y:.032,period:1.0+rand()*1.6,phase:rand(),size:.05+rand()*.115});
  }
  function eave(x,z,y){
    const period=0.85+rand()*1.3, phase=rand(),fall=Math.sqrt((y-.14)/4.9);
    const drip={x,y,z,period,phase,fall};
    drips.push(drip);
    circles.push({x,z,y:.142,period,phase:(phase-fall/period+1)%1,size:.10});
  }
  for(let i=0;i<11;i++)eave(-4.89+i*.68,1.029,2.58);
  for(let i=0;i<6;i++)eave(2.39,-3.71+i*.74,2.58);
  const ringMat=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,side:THREE.DoubleSide,
    uniforms:{time},
    vertexShader:`
      attribute vec4 seed;
      attribute float size;
      varying vec2 local;
      varying float age;
      uniform float time;
      void main(){
        age=fract(time/seed.z+seed.w);
        local=position.xy;
        vec3 world=vec3(seed.x+local.x*size,position.z,seed.y+local.y*size);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(world,1.);
      }`,
    fragmentShader:`
      varying vec2 local;
      varying float age;
      void main(){
        float r=length(local);
        float rad=.06+.9*age;
        float line=1.-smoothstep(.012,.035+fwidth(r)*.7,abs(r-rad));
        float echo=(1.-smoothstep(.013,.033+fwidth(r)*.65,abs(r-rad+.26)))*smoothstep(.3,.55,age);
        float opacity=(line+.38*echo)*sin(pow(age,.72)*3.14159)*.45;
        gl_FragColor=vec4(.47,.66,.70,opacity);
        #include <colorspace_fragment>
      }`
  });
  const verts=[],meta=[],rad=[];
  const quad=[[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]];
  for(const el of circles)for(const [u,v] of quad){
    verts.push(u,v,el.y);meta.push(el.x,el.z,el.period,el.phase);rad.push(el.size);
  }
  const geom=new THREE.BufferGeometry();
  geom.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));
  geom.setAttribute('seed',new THREE.Float32BufferAttribute(meta,4));
  geom.setAttribute('size',new THREE.Float32BufferAttribute(rad,1));
  const ringMesh=new THREE.Mesh(geom,ringMat);ringMesh.frustumCulled=false;ringMesh.renderOrder=9;ripples.add(ringMesh);
  const water=new THREE.InstancedMesh(new THREE.SphereGeometry(1,6,5),new THREE.MeshBasicMaterial({color:0xc0e6dd,transparent:true,opacity:.61,depthWrite:false}),drips.length);
  water.frustumCulled=false;ripples.add(water);
  const dummy=new THREE.Object3D();
  return {update(t){
    time.value=t;
    drips.forEach((d,i)=>{
      const seconds=((t/d.period+d.phase)%1)*d.period;
      const falling=seconds<d.fall;
      const progress=falling?seconds/d.fall:0;
      const radius=falling?.012:.003+.011*(seconds-d.fall)/(d.period-d.fall);
      dummy.position.set(d.x,d.y-4.9*(progress*d.fall)**2,d.z);
      dummy.scale.set(radius,radius*(1.18+progress*4.6),radius);
      dummy.updateMatrix();water.setMatrixAt(i,dummy.matrix);
    });
    water.instanceMatrix.needsUpdate=true;
  }};
}
