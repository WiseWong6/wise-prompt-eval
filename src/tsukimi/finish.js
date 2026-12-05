import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

// Keep a single multisampled beauty pass. Its depth gives thin ink creases without
// masking the warm glass or drawing silhouettes around every piece of rain.
export function createFinish(renderer, camera) {
  const floating = renderer.extensions.has('EXT_color_buffer_float');
  const type = floating ? THREE.HalfFloatType : THREE.UnsignedByteType;
  const beauty = new THREE.WebGLRenderTarget(1,1,{
    type, samples: Math.min(4,renderer.capabilities.maxSamples),
    depthTexture:new THREE.DepthTexture(1,1,THREE.UnsignedIntType)
  });
  const bufferA = new THREE.WebGLRenderTarget(1,1,{type,depthBuffer:false});
  const bufferB = bufferA.clone();
  const vertexShader='varying vec2 point; void main(){point=uv;gl_Position=vec4(position.xy,0.,1.);}';
  const blur=new THREE.ShaderMaterial({uniforms:{
    source:{value:null},stride:{value:new THREE.Vector2()},bright:{value:1}
  },vertexShader,depthTest:false,depthWrite:false,fragmentShader:`
    varying vec2 point;
    uniform sampler2D source;
    uniform vec2 stride; uniform float bright;
    vec3 sampleGlow(vec2 uv) {
      vec3 c=texture2D(source,uv).rgb;
      return mix(c, c*smoothstep(.48,1.14,max(c.g,max(c.r,c.b))),bright);
    }
    void main(){
      vec3 c=sampleGlow(point)*.22703;
      c+=(sampleGlow(point+stride*1.38462)+sampleGlow(point-stride*1.38462))*.31622;
      c+=(sampleGlow(point+stride*3.23077)+sampleGlow(point-stride*3.23077))*.07027;
      gl_FragColor=vec4(c,1.);
    }`
  });
  const finish=new THREE.ShaderMaterial({depthTest:false,depthWrite:false,uniforms:{
    source:{value:beauty.texture},depth:{value:beauty.depthTexture},glow:{value:bufferB.texture},
    pixel:{value:new THREE.Vector2()},near:{value:camera.near},far:{value:camera.far},
    pixelRatio:{value:1}
  },vertexShader,fragmentShader:`
    varying vec2 point;
    uniform sampler2D source,depth,glow;
    uniform vec2 pixel;
    uniform float near,far,pixelRatio;
    float distanceAt(vec2 at){
      float d=texture2D(depth,at).x;
      return near*far/(far-d*(far-near));
    }
    void main(){
      vec3 color=texture2D(source,point).rgb;
      float z=distanceAt(point);
      vec2 stepSize=pixel*clamp(pixelRatio,.95,1.4);
      float a=distanceAt(point+vec2(stepSize.x,0.)), b=distanceAt(point-vec2(stepSize.x,0.));
      float c=distanceAt(point+vec2(0.,stepSize.y)), d=distanceAt(point-vec2(0.,stepSize.y));
      float edge=max(max(a-z,b-z),max(c-z,d-z));
      float stroke=smoothstep(.0035*z,.041*z,edge);
      color=mix(color,vec3(.016,.021,.043),stroke*.38);
      // Screen-space contact shading on the far side of short depth steps.
      float occlusion=0.;
      for (int j=0;j<8;j++) {
        float angle=(float(j)+.2)*.785398;
        float delta=z-distanceAt(point+vec2(cos(angle),sin(angle))*stepSize*5.);
        occlusion+=smoothstep(.019,.16,delta)*(1.-smoothstep(.48,1.2,delta));
      }
      color*=1.-.023*occlusion;
      color+=texture2D(glow,point).rgb*.21;
      color=mix(color,color/(color+vec3(.64))*1.42,smoothstep(.65,2.3,max(color.r,max(color.g,color.b)))*.70);
      gl_FragColor=vec4(max(color,vec3(0.)),1.);
      #include <colorspace_fragment>
    }`
  });
  const quad=new FullScreenQuad(blur);
  function resize(w,h,dpr){
    const pw=Math.round(w*dpr),ph=Math.round(h*dpr);
    beauty.setSize(pw,ph);
    bufferA.setSize(Math.max(1,Math.round(pw/5)),Math.max(1,Math.round(ph/5)));
    bufferB.setSize(bufferA.width,bufferA.height);
    finish.uniforms.pixel.value.set(1/pw,1/ph);
    finish.uniforms.pixelRatio.value=dpr;
  }
  return {resize,render(scene){
    renderer.setRenderTarget(beauty);renderer.render(scene,camera);
    quad.material=blur;
    blur.uniforms.source.value=beauty.texture;blur.uniforms.bright.value=1;
    blur.uniforms.stride.value.set(1.65/bufferA.width,0);
    renderer.setRenderTarget(bufferA);quad.render(renderer);
    blur.uniforms.source.value=bufferA.texture;blur.uniforms.bright.value=0;
    blur.uniforms.stride.value.set(0,1.65/bufferA.height);
    renderer.setRenderTarget(bufferB);quad.render(renderer);
    quad.material=finish;renderer.setRenderTarget(null);quad.render(renderer);
  }};
}
