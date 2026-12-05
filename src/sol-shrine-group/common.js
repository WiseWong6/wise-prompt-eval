import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
export { T };

export function rng(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

export function stage({ label, background, cameraPosition, target, size, orthographic = true, shadows = true, alpha = false, framing = () => [0,0], maxPolarAngle = Math.PI * 0.49 }) {
  const scene = new T.Scene();
  scene.background = alpha ? null : new T.Color(background);
  const renderer = new T.WebGLRenderer({ antialias: true, alpha, powerPreference: 'high-performance' });
  renderer.domElement.className = 'stage';
  renderer.domElement.setAttribute('aria-label', label);
  renderer.domElement.setAttribute('role', 'img');
  document.body.prepend(renderer.domElement);
  renderer.shadowMap.enabled = shadows;
  renderer.shadowMap.type = T.PCFShadowMap;
  const camera = orthographic
    ? new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 180)
    : new T.PerspectiveCamera(37, 1, 0.1, 180);
  camera.position.set(...cameraPosition);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(...target);
  controls.enableDamping = true;
  controls.enablePan = false;
  controls.minZoom = 0.67;
  controls.maxZoom = 2.6;
  controls.minDistance = 4;
  controls.maxDistance = 65;
  controls.maxPolarAngle = maxPolarAngle;
  controls.update();

  function resize() {
    const aspect = innerWidth / innerHeight;
    if (camera.isOrthographicCamera) {
      const radius = size * 0.5 * Math.max(1, 1.16 / aspect);
      const [x,y] = framing(aspect);
      camera.left = -radius * aspect + x;
      camera.right = radius * aspect + x;
      camera.top = radius + y;
      camera.bottom = -radius + y;
    } else {
      camera.aspect = aspect;
      const fittingFov = 2 * Math.atan(Math.tan(T.MathUtils.degToRad(37) / 2) * Math.max(1, 1.16 / aspect));
      camera.fov = T.MathUtils.radToDeg(fittingFov);
    }
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
    renderer.setSize(innerWidth, innerHeight, false);
  }
  addEventListener('resize', resize);
  resize();
  const still = new URLSearchParams(location.search).get('still');

  function start(update, draw = () => renderer.render(scene, camera)) {
    const begin = performance.now();
    function frame(time) {
      const elapsed = still === null ? Math.max(0, (time - begin) / 1000) : (+still || 0);
      controls.update();
      update(elapsed);
      draw();
      renderer.domElement.dataset.ready = 'true';
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }
  return { scene, renderer, camera, controls, start };
}

export function canvasTexture(width, height, draw, pixel = false) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d'));
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  if (pixel) {
    map.minFilter = T.NearestFilter;
    map.magFilter = T.NearestFilter;
    map.generateMipmaps = false;
  }
  return map;
}

export function modelLibrary() {
  const boxGeo = new T.BoxGeometry(1, 1, 1);
  const orbGeo = new T.IcosahedronGeometry(1, 1);
  const materials = new Map();
  const cylinders = new Map();
  const mat = (color) => {
    if (!materials.has(color)) materials.set(color, new T.MeshStandardMaterial({ color, roughness: 0.91 }));
    return materials.get(color);
  };
  function mesh(parent, geometry, material, x, y, z, cast = true) {
    const object = new T.Mesh(geometry, typeof material === 'object' ? material : mat(material));
    object.position.set(x, y, z);
    object.castShadow = cast;
    object.receiveShadow = true;
    parent.add(object);
    return object;
  }
  function group(parent, x = 0, y = 0, z = 0) {
    const g = new T.Group();
    g.position.set(x, y, z);
    parent.add(g);
    return g;
  }
  function box(parent, w, h, d, x, y, z, color, cast = true) {
    const b = mesh(parent, boxGeo, color, x, y, z, cast);
    b.scale.set(w, h, d);
    return b;
  }
  function pebble(parent, w, h, d, x, y, z, color, cast = true) {
    const p = mesh(parent, orbGeo, color, x, y, z, cast);
    p.scale.set(w, h, d);
    return p;
  }
  function cylinder(parent, top, bottom, height, x, y, z, color, sides = 12) {
    const key = `${top}/${bottom}/${height}/${sides}`;
    if (!cylinders.has(key)) {
      cylinders.set(key, new T.CylinderGeometry(top, bottom, height, sides));
    }
    return mesh(parent, cylinders.get(key), color, x, y, z);
  }
  function branch(parent, a, b, thickness, color, taper = 0.68) {
    const from = new T.Vector3(...a), to = new T.Vector3(...b);
    const middle = from.clone().lerp(to, 0.5);
    const pole = cylinder(parent, thickness * taper, thickness, 1, ...middle, color, 8);
    pole.scale.y = from.distanceTo(to);
    pole.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), to.sub(from).normalize());
    return pole;
  }
  function tube(parent, points, radius, color, closed = false) {
    const curve = new T.CatmullRomCurve3(points.map(p => new T.Vector3(...p)), closed);
    return mesh(parent, new T.TubeGeometry(curve, points.length * 4, radius, 6, closed), color, 0, 0, 0);
  }
  return { mesh, group, box, pebble, cylinder, branch, tube, mat };
}
