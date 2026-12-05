import * as THREE from 'three';

// Looking up from the page records the nearest card surface at each point.
// Two sampling radii add a soft contact band without baking a fixed open pose.
export function pageContactShadows(scene, architecture, book, tab) {
  const enable = (object) =>
    object.traverse((child) => {
      if (child.isMesh) child.layers.enable(2);
    });
  enable(architecture);
  enable(tab);
  for (const leaf of book.children) {
    if (!leaf.isGroup) continue;
    for (const mechanism of leaf.children) if (mechanism.isGroup) enable(mechanism);
  }
  const map = new THREE.WebGLRenderTarget(512, 320, {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
  });
  const cam = new THREE.OrthographicCamera(-7, 7, 4.375, -4.375, 0.1, 8);
  cam.position.set(0, -2, 0);
  cam.up.set(0, 0, 1);
  cam.lookAt(0, 0, 0);
  cam.layers.set(2);
  const distances = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    vertexShader:
      'varying float height; void main(){vec4 w=modelMatrix*vec4(position,1.);height=w.y;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader:
      'varying float height; void main(){float d=exp(-max(height,0.)*1.4);gl_FragColor=vec4(d,d,d,1.);}',
  });
  const surface = new THREE.Mesh(
    new THREE.PlaneGeometry(11.82, 6.78),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { mask: { value: map.texture } },
      vertexShader:
        'varying vec2 st; void main(){vec4 w=modelMatrix*vec4(position,1.);st=w.xz/vec2(14.,8.75)+.5;gl_Position=projectionMatrix*viewMatrix*w;}',
      fragmentShader: `uniform sampler2D mask;varying vec2 st;
      void main(){
        float shade=texture2D(mask,st).r*.08;
        for(int i=0;i<28;i++){
          float n=float(i)+.5;
          float t=n/28.;
          vec2 v=vec2(cos(n*2.39996),sin(n*2.39996));
          shade+=texture2D(mask,st+v*mix(.015,.235,t*t)/vec2(14.,8.75)).r*(.92/28.);
        }
        gl_FragColor=vec4(.115,.085,.052,shade*.41);
        #include <colorspace_fragment>
      }`,
    }),
  );
  surface.rotation.x = -Math.PI / 2;
  surface.position.y = -0.006;
  surface.renderOrder = 2;
  scene.add(surface);
  return (renderer) => {
    const previous = renderer.getRenderTarget();
    const clear = renderer.getClearColor(new THREE.Color()),
      alpha = renderer.getClearAlpha();
    scene.overrideMaterial = distances;
    renderer.setClearColor(0, 0);
    renderer.setRenderTarget(map);
    renderer.render(scene, cam);
    scene.overrideMaterial = null;
    renderer.setRenderTarget(previous);
    renderer.setClearColor(clear, alpha);
  };
}
