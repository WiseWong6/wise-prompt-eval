import * as THREE from 'three';
import { createArchitecture } from './buildings.js';
import { createBook } from './book.js';
import { pageContactShadows } from './contact.js';
import { createPullTab } from './pull-tab.js';

function grain() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 192;
  const ctx = canvas.getContext('2d');
  let state = 63714;
  const random = () => ((state = (Math.imul(state, 1664525) + 1013904223) | 0) >>> 0) / 4294967296;
  const data = ctx.createImageData(192, 192);
  for (let i = 0; i < data.data.length; i += 4) {
    data.data[i] = 80;
    data.data[i + 1] = 66;
    data.data[i + 2] = 48;
    data.data[i + 3] = Math.floor(random() ** 3 * 21);
  }
  ctx.putImageData(data, 0, 0);
  ctx.lineWidth = 0.45;
  for (let i = 0; i < 1100; i++) {
    const x = random() * 192,
      y = random() * 192;
    ctx.strokeStyle = random() < 0.65 ? 'rgba(109,87,58,.10)' : 'rgba(248,242,220,.2)';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + random() * 3, y + (random() - 0.45) * 1.8);
    ctx.stroke();
  }
  return canvas.toDataURL();
}

function contactShadow() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 320;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#4e371d';
  ctx.shadowColor = '#4e371d';
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 0;
  ctx.fillRect(39, 36, 434, 249);
  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(14.0, 8.6),
    new THREE.MeshBasicMaterial({
      map: texture,
      opacity: 0.22,
      transparent: true,
      depthWrite: false,
    }),
  );
  m.rotation.x = -Math.PI / 2;
  m.position.set(0.06, -0.392, 0.1);
  return m;
}

export function createScene(canvas) {
  document.documentElement.style.setProperty('--grain', 'url(' + grain() + ')');
  const render = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: 'low-power',
  });
  render.setClearColor(0xffffff, 0);
  render.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  render.shadowMap.enabled = true;
  render.shadowMap.type = THREE.VSMShadowMap;
  render.shadowMap.autoUpdate = false;
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-8, 8, 5, -5, 0.1, 90);
  const city = createArchitecture(),
    book = createBook(),
    tab = createPullTab();
  scene.add(book.group, city.group, tab.group, contactShadow());
  const table = new THREE.Mesh(
    new THREE.PlaneGeometry(140, 140),
    new THREE.ShadowMaterial({ color: 0x684e36, opacity: 0.28, depthWrite: false }),
  );
  table.rotation.x = -Math.PI / 2;
  table.position.y = -0.395;
  table.renderOrder = 1;
  // The tabletop receives the model's shadow. Its reverse face keeps the
  // variance shadow pass from imprinting the light's frustum on the flat desk.
  table.material.shadowSide = THREE.BackSide;
  table.receiveShadow = true;
  scene.add(table);
  const key = new THREE.DirectionalLight('#fff5e8', 2.35);
  key.position.set(-6.5, 10, 4.75);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, {
    left: -8.5,
    right: 8.5,
    top: 7.25,
    bottom: -7.25,
    near: 0.5,
    far: 28,
  });
  key.shadow.bias = -0.00024;
  key.shadow.normalBias = 0.004;
  key.shadow.blurSamples = 14;
  key.shadow.radius = 7.5;
  scene.add(key);
  scene.add(new THREE.HemisphereLight('#f4f7ff', '#dbcebf', 1.38));
  const edge = new THREE.DirectionalLight('#e7f4fc', 0.5);
  edge.position.set(5, 5, -6);
  scene.add(edge);

  const contact = pageContactShadows(scene, city.group, book.group, tab.group);
  const target = canvas.parentElement.querySelector('#physical-target');
  const leader = canvas.parentElement.querySelector('#leader');
  let p = 0,
    width = 1,
    height = 1,
    yaw = 0,
    pitch = 0,
    frame = 0,
    shadowDirty = true;
  function pointAt(value) {
    const v = tab.point(value).project(camera);
    return { x: ((1 + v.x) * width) / 2, y: ((1 - v.y) * height) / 2 };
  }
  function placeHandle() {
    const a = pointAt(p),
      end = pointAt(1),
      start = pointAt(0);
    const tipWidth = Math.max(62, Math.hypot(end.x - start.x, end.y - start.y) * 0.65);
    target.style.width = tipWidth + 'px';
    target.style.left = a.x + 'px';
    target.style.top = a.y + 'px';
    const flip = width - a.x < (width < 500 ? 83 : 123);
    leader.style.left = a.x + (flip ? -8 : 4) + 'px';
    leader.style.top = Math.min(a.y + 12, height - (width < 500 ? 61 : 75)) + 'px';
    leader.style.transform = flip ? 'scaleX(-1)' : 'none';
    leader.lastElementChild.style.transform = flip ? 'scaleX(-1) rotate(5deg)' : 'rotate(-6deg)';
    leader.hidden = p > 0.995;
  }
  function draw() {
    frame = 0;
    if (shadowDirty) {
      contact(render);
      render.shadowMap.needsUpdate = true;
      shadowDirty = false;
    }
    render.render(scene, camera);
  }
  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(draw);
  };
  function layout() {
    const portrait = width / height < 1.05;
    const tight = width < 620;
    const azimuth = ((portrait ? 42 : 23) * Math.PI) / 180 + yaw;
    const elevation = ((portrait ? 43 : 28) * Math.PI) / 180 + pitch;
    const at = new THREE.Vector3(0, 0.96, 0);
    const dir = new THREE.Vector3(
      Math.sin(azimuth) * Math.cos(elevation),
      Math.sin(elevation),
      Math.cos(azimuth) * Math.cos(elevation),
    );
    camera.position.copy(at).addScaledVector(dir, 24);
    camera.up.set(0, 1, 0);
    camera.lookAt(at);
    const frustum = Math.max(((portrait ? 14.4 : 16.8) * height) / width, tight ? 6.7 : 8.7);
    const fw = (frustum * width) / height;
    // The upper-left area of the table is kept clear for the printed title.
    const cx = portrait ? 0.5 : 0.543;
    const cy = portrait ? 0.565 : 0.518;
    camera.left = -fw * cx;
    camera.right = fw * (1 - cx);
    camera.top = frustum * cy;
    camera.bottom = -frustum * (1 - cy);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    placeHandle();
    schedule();
  }
  function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    if (!width || !height) return;
    render.setSize(width, height, false);
    layout();
  }
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(canvas);
  canvas.addEventListener('webglcontextrestored', () => {
    shadowDirty = true;
    schedule();
  });
  resize();
  return {
    update(value) {
      p = value;
      book.update(value);
      city.update(value);
      tab.update(value);
      placeHandle();
      shadowDirty = true;
      schedule();
    },
    pointAt,
    orbit(dx, dy) {
      yaw = THREE.MathUtils.clamp(yaw - dx * 0.006, -0.65, 0.73);
      pitch = THREE.MathUtils.clamp(pitch + dy * 0.004, -0.14, 0.3);
      layout();
    },
    resetView() {
      yaw = 0;
      pitch = 0;
      layout();
    },
  };
}
