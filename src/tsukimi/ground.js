import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { makeRoadPaint, makePaving, makeManhole } from './ground-art.js';

const PAVING = .13;
const FRONT = 2.4;
const SIDE = 3.55;
const CORNER = .77;

const waterNoise = /* glsl */ `
  float hash(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * .1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }
  float noiseAt(vec2 p) {
    vec2 grid = floor(p), f = fract(p);
    vec2 s = f*f*(3.0-2.0*f);
    return mix(mix(hash(grid), hash(grid+vec2(1,0)), s.x),
               mix(hash(grid+vec2(0,1)), hash(grid+vec2(1)), s.x), s.y);
  }
  vec3 wetReflection(vec2 uv, vec2 world, float wetness) {
    float direction = sin(world.x * .76 + world.y * 1.3);
    float disturbance = noiseAt(vec2(world.x * 2.2, world.y * 25.0 + time * .5));
    float wave = sin(world.y * 46.0 + world.x * 7.7 + time * 1.1);
    uv += vec2(.005 * (disturbance-.5) + .0011 * direction, .0022 * wave);
    vec2 radius = vec2(.0035, .0045) * (1.9 - wetness);
    vec3 reflection = texture2D(tDiffuse, uv).rgb * .28;
    reflection += (texture2D(tDiffuse, uv + radius).rgb + texture2D(tDiffuse, uv - radius).rgb) * .18;
    radius.y *= -1.;
    reflection += (texture2D(tDiffuse, uv + radius).rgb + texture2D(tDiffuse, uv - radius).rgb) * .18;
    return reflection;
  }
`;

const surfaceVertex = /* glsl */ `
  uniform mat4 textureMatrix;
  varying vec4 reflected;
  varying vec3 world;
  void main() {
    world = (modelMatrix * vec4(position, 1.)).xyz;
    reflected = textureMatrix * vec4(position.xy, 0., 1.);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
  }
`;

function createWetRoad(root, renderer) {
  const mirrorSize = renderer.domElement.clientWidth < 600 ? 384 : 640;
  const shader = {
    name: 'Rain-polished asphalt',
    uniforms: {
      color: { value: new THREE.Color() }, time: { value: 0 }, roadPaint: { value: null },
      tDiffuse: { value: null }, textureMatrix: { value: null }
    },
    vertexShader: surfaceVertex,
    fragmentShader: /* glsl */ `
      varying vec4 reflected;
      varying vec3 world;
      uniform float time;
      uniform sampler2D tDiffuse, roadPaint;
      ${waterNoise}
      void main() {
        vec2 p = world.xz;
        float pool = .53 * noiseAt(p * vec2(.63, .94)) +
                     .31 * noiseAt(p * vec2(1.25, 2.7)) +
                     .16 * noiseAt(p * vec2(2.7, 6.5));
        float wet = smoothstep(.31, .66, pool);
        float grain = noiseAt(p*vec2(128.,101.))-.5;
        vec3 paint = texture2D(roadPaint, vec2(p.x, -p.y)/13.50+.5).rgb;
        float markings = smoothstep(.11,.29,max(paint.r,paint.g));
        vec3 reflection = wetReflection(reflected.xy/reflected.w, p, wet);
        float viewAngle = 1.-clamp(normalize(cameraPosition-world).y,0.,1.);
        float film = mix(.16,.5,wet) + .14 * viewAngle;
        vec3 base = paint * mix(1.18,.83,wet) * (1.+grain*.17);
        base += vec3(.006,.009,.018) * wet;
        gl_FragColor = vec4(base + reflection * film * (1.-.42*markings),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  };
  const road = new Reflector(new THREE.PlaneGeometry(13.45,13.45), {
    shader, textureWidth:mirrorSize, textureHeight:mirrorSize, clipBias:.0015, multisample:0
  });
  road.name = 'Wet asphalt';
  road.userData.dynamic = true;
  road.rotation.x = -Math.PI / 2;
  road.position.y = .001;
  if (!renderer.extensions.has('EXT_color_buffer_float')) {
    road.getRenderTarget().texture.type = THREE.UnsignedByteType;
  }
  road.material.uniforms.roadPaint.value = makeRoadPaint();
  root.add(road);
  return road;
}

function pavementShape() {
  const xmin = -6.70, zmin = -6.70;
  const shape = new THREE.Shape();
  shape.moveTo(xmin, -zmin);
  shape.lineTo(xmin, -FRONT);
  shape.lineTo(SIDE-CORNER,-FRONT);
  shape.absarc(SIDE-CORNER,-FRONT+CORNER,CORNER,-Math.PI/2,0,false);
  shape.lineTo(SIDE,-zmin);
  shape.closePath();
  return shape;
}

function material(color, roughness=.78, metalness=0) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

export function createGround(scene, renderer) {
  const root = new THREE.Group();
  root.name = 'Street and stepped base';
  scene.add(root);
  const ink = material(0x192a36,.45,.26);
  const trim = material(0x687d80,.43,.38);
  const curbStone = material(0x9aa5aa);
  const castIron = material(0x4b5965,.5,.35);
  const slot = material(0x15212e);
  const parkingPaint = material(0xb7bbac,.77);
  const brass = material(0xb58e54,.6,.14);
  const darkBrass = material(0xa78957,.58,.15);
  const unitBox = new THREE.BoxGeometry(1,1,1);
  const place = (geometry, mat, x,y,z) => {
    const mesh = new THREE.Mesh(geometry,mat);
    mesh.position.set(x,y,z);
    mesh.receiveShadow = true;
    root.add(mesh);
    return mesh;
  };
  const box = (x,y,z,w,h,d,mat) => {
    const mesh = place(unitBox,mat,x,y,z);
    mesh.scale.set(w,h,d);
    return mesh;
  };
  const slab = (size, height, top, radius, mat) =>
    place(new RoundedBoxGeometry(size,height,size,2,radius),mat,0,top-height/2,0);
  // Shadow reveal between the two bevels keeps the base legible in a dark room.
  slab(13.41,.13,-.679,.047,ink);
  slab(13.32,.086,-.598,.025,slot);
  slab(13.38,.021,-.599,.009,trim);
  slab(13.50,.60,-.002,.045,material(0x2a414e,.59,.13));

  const road = createWetRoad(root,renderer);
  const shape = pavementShape();
  const sidewalk = new THREE.ExtrudeGeometry(shape,{depth:.129,bevelEnabled:false,curveSegments:18});
  const stone = material(0xd9e0e0);
  stone.map = makePaving();
  const pavement = place(sidewalk,[stone,curbStone],0,.001,0);
  pavement.rotation.x = -Math.PI/2;

  // Thin film on the pavement shares the asphalt's view. Hide it while capturing that view.
  const shared = road.material.uniforms;
  const gloss = new THREE.Mesh(new THREE.ShapeGeometry(shape,20),new THREE.ShaderMaterial({
    name:'Wet sidewalk film', uniforms:shared, vertexShader:surfaceVertex, depthWrite:false,
    transparent:true,
    fragmentShader: /* glsl */ `
      varying vec4 reflected;
      varying vec3 world;
      uniform sampler2D tDiffuse;
      uniform float time;
      ${waterNoise}
      void main() {
        float film = smoothstep(.22,.8,noiseAt(world.xz*vec2(1.1,2.4)));
        vec3 reflectedColor = wetReflection(reflected.xy/reflected.w, world.xz, film);
        gl_FragColor = vec4(reflectedColor,.14 + .21 * film);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  }));
  gloss.rotation.x = -Math.PI/2;
  gloss.position.y = .131;
  gloss.renderOrder = 1;
  gloss.userData.dynamic = true;
  root.add(gloss);

  const renderReflection = road.onBeforeRender;
  const lastCamera = new THREE.Matrix4(), lastProjection = new THREE.Matrix4();
  let lastReflection = -Infinity;
  road.onBeforeRender = function (renderer,scene,camera,...args) {
    if (scene.overrideMaterial) return;
    const elapsed = shared.time.value;
    const still = lastCamera.equals(camera.matrixWorld) && lastProjection.equals(camera.projectionMatrix);
    if (still && elapsed >= lastReflection && elapsed-lastReflection < 1/12) return;
    lastCamera.copy(camera.matrixWorld);
    lastProjection.copy(camera.projectionMatrix);
    lastReflection = elapsed;
    gloss.visible = false;
    // Its underside would occlude the shop when seen from the pavement film's virtual camera.
    pavement.visible = false;
    try { renderReflection.call(road,renderer,scene,camera,...args); }
    finally { gloss.visible = pavement.visible = true; }
  };

  // Individual curb stones follow the tangent of the rounded street corner.
  function curbRun(points) {
    for (let i=1; i<points.length; i++) {
      const [x1,z1] = points[i-1], [x2,z2] = points[i];
      const dx=x2-x1, dz=z2-z1;
      const stone = box((x1+x2)/2,.064,(z1+z2)/2,Math.hypot(dx,dz)-.013,.14,.117,curbStone);
      stone.rotation.y = -Math.atan2(dz,dx);
    }
  }
  const curb = [];
  for(let i=0;i<=12;i++) curb.push([-6.7 + (SIDE-CORNER+6.7)*i/12,FRONT-.035]);
  for(let i=1;i<=6;i++){
    const a = Math.PI/2 - i*Math.PI/12;
    curb.push([SIDE-CORNER + (CORNER-.035)*Math.cos(a),FRONT-CORNER + (CORNER-.035)*Math.sin(a)]);
  }
  for(let i=1;i<=11;i++) curb.push([SIDE-.035,FRONT-CORNER+(-6.7-FRONT+CORNER)*i/11]);
  curbRun(curb);

  // Tactile warning tiles sit on the line of the crossing, with raised studs and a recessed joint.
  const studGeometry = new THREE.CylinderGeometry(.018,.022,.012,7);
  for(let i=0;i<5;i++){
    const x = .81+i*.39, z = 2.11;
    box(x,PAVING+.008,z,.385,.017,.379,darkBrass);
    for(let r=0;r<5;r++) for(let c=0;c<5;c++)
      place(studGeometry,brass,x+(r-2)*.073,.155,z+(c-2)*.073);
  }

  // Flush drainage channels and slotted storm grates, including their two end bolts.
  box((-6.66+2.77)/2,.0045,2.47,9.43,.008,.092,slot);
  box(3.62,.0045,(-6.66+1.64)/2,.092,.008,8.30,slot);
  const bolts = new THREE.CylinderGeometry(.013,.013,.008,8);
  function grate(x,z,angle){
    const unit = new THREE.Group();
    unit.position.set(x,.008,z);
    unit.rotation.y = angle;
    root.add(unit);
    function part(px,py,pz,w,h,d,m) {
      const mesh = new THREE.Mesh(unitBox,m);
      mesh.position.set(px,py,pz); mesh.scale.set(w,h,d);
      unit.add(mesh);
    }
    part(0,.003,0,.79,.008,.22,slot);
    for(const side of [-1,1]) part(0,.008,side*.1,.79,.016,.021,castIron);
    for(let i=0;i<15;i++) part(-.373+i*.053,.012,0,.022,.012,.195,castIron);
    part(0,.018,.023,.77,.008,.014,castIron);
    for(const i of [-1,1]){
      const bolt = new THREE.Mesh(bolts,trim);
      bolt.position.set(.355*i,.021,-.077); unit.add(bolt);
    }
  }
  grate(-4.10,2.53,0); grate(2.25,2.53,0);
  grate(3.68,-2.40,Math.PI/2); grate(3.68,-5.88,Math.PI/2);

  // The shallow rear delivery bay fits a Japanese kei van parallel to the wall.
  box(-1.70,.139,-6.37,3.7,.009,.048,parkingPaint);
  for(const x of [-3.55,.15]) box(x,.139,-5.65,.05,.009,1.48,parkingPaint);
  for(const x of [-3.27,-.13]) box(x,.139,-4.92,.55,.009,.048,parkingPaint);
  box(-3.35,.208,-5.67,.14,.15,.88,curbStone);
  const roadIron = new THREE.MeshStandardMaterial({map:makeManhole(),roughness:.48,metalness:.23});
  const manhole = place(new THREE.CircleGeometry(.417,64),roadIron,-2.17,.013,4.02);
  manhole.rotation.x = -Math.PI/2;
  const ring = place(new THREE.TorusGeometry(.424,.014,6,48),castIron,-2.17,.015,4.02);
  ring.rotation.x = -Math.PI/2;
  return { update(t) { shared.time.value = t; } };
}
