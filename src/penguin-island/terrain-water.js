// A bathymetry field follows the model coastline. Its samples and all waves are generated locally.
export function makeBay(T, group, shores) {
  const minX = -380, maxX = 380, minZ = -370, maxZ = 250;
  const width = 192, height = 160;
  const field = new Uint8Array(width * height);
  const segments = shores.flatMap(shore => shore.map((a, i) => {
    const b = shore[(i + 1) % shore.length], dx = b.x-a.x, dz=b.z-a.z;
    return [a.x,a.z,dx,dz,1/(dx*dx+dz*dz || 1)];
  }));
  for (let j = 0; j < height; j++) for (let i = 0; i < width; i++) {
    const x = minX + (i + .5) / width * (maxX-minX);
    const z = minZ + (j + .5) / height * (maxZ-minZ);
    let best = 64*64;
    for (const [ax,az,dx,dz,inv] of segments) {
      const xx = x-ax, zz=z-az, q=Math.max(0,Math.min(1,(xx*dx+zz*dz)*inv));
      const sx=xx-dx*q, sz=zz-dz*q, d=sx*sx+sz*sz;
      if(d<best) best=d;
    }
    field[j*width+i] = Math.round(255*Math.exp(-Math.sqrt(best)/13));
  }
  const depth = new T.DataTexture(field, width,height,T.RedFormat);
  depth.minFilter=depth.magFilter=T.LinearFilter; depth.needsUpdate=true;
  const uniforms = T.UniformsUtils.merge([T.UniformsLib.fog,{
    uDepth:{value:depth}, uClock:{value:0},uDark:{value:0},uCloud:{value:0},
    uDeep:{value:new T.Color('#4e7886')},uShore:{value:new T.Color('#91bcb5')}
  }]);
  uniforms.uDepth.value=depth;
  const material=new T.ShaderMaterial({
    fog:true,uniforms,
    vertexShader: `
      varying vec3 vWorld; 
      #include <fog_pars_vertex>
      void main() {
        vWorld=(modelMatrix*vec4(position,1.)).xyz;
        vec4 mvPosition=viewMatrix*vec4(vWorld,1.);
        gl_Position=projectionMatrix*mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader:`
      uniform sampler2D uDepth;
      uniform float uClock,uDark,uCloud;
      uniform vec3 uDeep,uShore;
      varying vec3 vWorld;
      #include <fog_pars_fragment>
      float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float noise2(vec2 p){
        vec2 i=floor(p), u=fract(p); u=u*u*(3.-2.*u);
        return mix(mix(hash(i),hash(i+vec2(1.,0.)),u.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),u.x),u.y);
      }
      void main() {
        vec2 p=vWorld.xz;
        vec2 uv=(p+vec2(380.,370.))/vec2(760.,620.);
        float shore=texture2D(uDepth,clamp(uv,0.,1.)).r;
        shore*=step(0.,uv.x)*step(uv.x,1.)*step(0.,uv.y)*step(uv.y,1.);
        float t=mod(uClock,2048.);
        float chop=noise2(p*vec2(.036,.105)+vec2(.055*t,0.));
        float angle=p.x*.35+p.y*1.43+7.4*noise2(p*.13)+.78*t;
        float fine=p.y*3.2+p.x*.97+6.7*noise2(p*vec2(.21,.094))+1.42*t;
        float wave=sin(angle)*cos(p.x*.075+p.y*.07+t*.15);
        float fade=1.-smoothstep(.42,2.3,fwidth(fine));
        float detail=sin(fine)*fade;
        vec3 eye=normalize(cameraPosition-vWorld);
        float glints=pow(max(0.,sin(angle)*.40+detail*.33+chop*.26),8.)*(.2+.8*fade);
        float sparkle=pow(max(detail,0.),14.)*smoothstep(.52,.9,chop)*.42;
        float horizon=pow(1.-max(eye.y,0.),3.);
        vec3 color=mix(uDeep,uShore,shore*.85);
        color+=vec3(.018,.027,.030)*(wave*.34+detail*.17+chop-.5);
        color+=vec3(.16,.18,.17)*(glints+sparkle)*(.68+.32*horizon)*(1.-uCloud*.6);
        color=mix(color,vec3(.46,.58,.62),horizon*.24);
        color=mix(color,vec3(.12,.185,.21)+color*.38,.35*uCloud);
        color=mix(color,vec3(.011,.029,.050)+color*.095
                        + vec3(.055,.08,.12)*glints,uDark*.96);
        gl_FragColor=vec4(color,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`
  });
  const ocean=new T.Mesh(new T.PlaneGeometry(9000,9000),material);
  ocean.name='海湾水体'; ocean.rotation.x=-Math.PI/2; ocean.position.y=-.18;
  group.add(ocean);
  return (time,night,weather)=>{
    uniforms.uClock.value=time; uniforms.uDark.value=night;
    uniforms.uCloud.value=weather==='rain'?1:weather==='cloud'?.54:0;
  };
}
