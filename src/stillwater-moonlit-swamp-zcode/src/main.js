// STILLWATER — entry point. Wires the swamp together and runs the frame.
import * as THREE from 'three';
import { C, TUNE, color } from './config.js';
import { installFog, fogUniforms } from './fog.js';
import { makeSkyNoise, makeRippleNoise, makeBark, makeFrond, makeMoss, makePad, makeHullSkin, makeCabinPaint, makeDeck, makeWindow, makeNumber } from './textures.js';
import { createSky } from './sky.js';
import { Water } from './water.js';
import { createTrees, treeClock } from './trees.js';
import { createBoat } from './boat.js';
import { createLilyPads, createMist, createHummocks, waterClock } from './vegetation.js';
import { createWorld } from './world.js';
import { createRig, SHOTS } from './camera.js';
import { createPost } from './post.js';
import { createHud } from './hud.js';
import { createAmbience } from './audio.js';
import { createFlock, birdClock } from './birds.js';
import { createHeron } from './wildlife.js';
import { clamp } from './util.js';

const DEG = Math.PI / 180;
const $ = (sel) => document.querySelector(sel);
const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r()));
const params = new URLSearchParams(location.search);

function hasWebGL2() {
  try {
    return !!document.createElement('canvas').getContext('webgl2');
  } catch {
    return false;
  }
}

async function boot() {
  const canvas = $('#scene');
  const intro = $('#intro');
  const progress = (k) => {
    $('#introProgress').style.width = `${Math.round(k * 100)}%`;
  };

  if (!hasWebGL2()) {
    intro.classList.add('is-done');
    $('#fallback').hidden = false;
    return;
  }
  progress(0.06);
  await nextFrame();

  /* ------------------------------------------------------------ renderer & scene */

  const quality = params.get('q');
  const ratioCap = quality === 'low' ? 0.75 : 1.5;
  let pixelRatio = Math.min(window.devicePixelRatio || 1, ratioCap);
  let reflectionScale = 0.5;

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, stencil: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(pixelRatio);
  renderer.setSize(innerWidth, innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.95;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.info.autoReset = false;   // count the whole frame: mirror, shadows, scene, finishing

  const scene = new THREE.Scene();
  installFog(scene, { density: TUNE.fogDensity, height: TUNE.fogHeight, color: '#1f5a56' });
  const camera = new THREE.PerspectiveCamera(46, innerWidth / innerHeight, 0.35, 3200);
  scene.add(camera);

  const hemi = new THREE.HemisphereLight(color(C.hemiSky), color(C.hemiGround), 2.6);
  scene.add(hemi);
  const moonLight = new THREE.DirectionalLight(color(C.moonLight), 2.7);
  moonLight.castShadow = true;
  moonLight.shadow.mapSize.set(1024, 1024);
  Object.assign(moonLight.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, near: 24, far: 96 });
  moonLight.shadow.bias = -0.0004;
  moonLight.shadow.normalBias = 0.04;
  moonLight.shadow.radius = 4;
  scene.add(moonLight, moonLight.target);

  /* ------------------------------------------------------------ the swamp, painted */

  progress(0.16);
  await nextFrame();
  const skyNoise = makeSkyNoise();
  const rippleNoise = makeRippleNoise();
  const tex = {
    bark: makeBark(), frond: makeFrond(), moss: makeMoss(), pad: makePad(),
    hull: makeHullSkin('86'), cabin: makeCabinPaint(), deck: makeDeck(), window: makeWindow(), number: makeNumber('86'),
  };
  progress(0.4);
  await nextFrame();

  const sky = createSky(skyNoise);
  sky.uniforms.fogColor.value = scene.fog.color;   // one air for the water, the trees and the sky
  scene.add(sky.mesh);
  const water = new Water(rippleNoise);
  scene.add(water.mesh);

  const world = createWorld(TUNE.seed);
  progress(0.56);
  await nextFrame();

  const trees = createTrees({ bark: tex.bark, frond: tex.frond, moss: tex.moss }, { near: TUNE.nearLod, far: TUNE.farLod });
  trees.bakeImpostors(renderer, { hemi: hemi.intensity, hemiSky: hemi.color, hemiGround: hemi.groundColor, moon: moonLight.intensity, moonColor: moonLight.color });
  trees.setTrees(world.trees);
  trees.placeImpostors();
  scene.add(trees.group);
  progress(0.74);
  await nextFrame();

  const lilies = createLilyPads(tex.pad, world.pads);
  const mist = createMist(skyNoise, world.mist);
  const hummocks = createHummocks(world.hummocks);
  scene.add(lilies, mist, hummocks);
  water.hide.push(lilies);
  water.onReflection = (on) => sky.reflection(on);

  const boat = createBoat(tex);
  scene.add(boat.group);

  const flock = createFlock(7);
  scene.add(flock.mesh);
  const herons = world.heronStands.map((stand, i) => {
    const heron = createHeron(stand, i * 2.1);
    scene.add(heron.group);
    return heron;
  });

  const rig = createRig(camera);
  rig.solidsNear = world.solidsNear;

  const post = createPost(renderer, scene, camera);
  const audio = createAmbience();

  /* ------------------------------------------------------------ state */

  let time = 0;                 // never stops: water, mist, moss, clouds
  let simTime = 0;              // the drift; holds while paused
  let paused = false;
  let last = performance.now();
  let wantPhoto = false;
  let photoCount = 0;
  let frameMs = 16.7;
  let adaptTimer = 0;
  let foamTimer = 1;
  let ringTimer = 2.5;
  const foamScratch = [];
  const moonDir = new THREE.Vector3();
  let moonAz = 0;

  const setMoon = (az, dtSmooth) => {
    const el = TUNE.moonElevation;
    moonDir.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).normalize();
    fogUniforms.uMoonDir.value.copy(moonDir);
  };

  const updateBoat = (t) => {
    const u = (t * TUNE.boatSpeed / world.length) % 1;
    const p = world.curve.getPointAt(u), tan = world.curve.getTangentAt(u);
    boat.group.position.set(p.x, 0.028 * Math.sin(t * 0.42) + 0.018 * Math.sin(t * 0.71 + 1.2), p.z);
    boat.group.rotation.set(
      0.7 * DEG * Math.sin(t * 0.29 + 2.0) + 0.3 * DEG * Math.sin(t * 0.63 + 1.0),
      Math.atan2(-tan.z, tan.x) + 0.5 * DEG * Math.sin(t * 0.23 + 0.7),
      0.5 * DEG * Math.sin(t * 0.37 + 0.4) + 0.25 * DEG * Math.sin(t * 0.9),
      'YXZ',
    );
    boat.group.updateMatrixWorld();
    return boat.group.rotation.y;
  };

  const updateFoam = () => {
    const list = world.foamNear(camera.position.x, camera.position.z, water.uniforms.uFoam.value.length, foamScratch);
    water.uniforms.uFoam.value.forEach((f, i) => {
      const s = list[i];
      if (s) f.set(s.x, s.z, s.r, s.k);
      else f.w = 0;
    });
  };

  const updateLamps = () => {
    boat.lamps.forEach((lamp, i) => {
      _v.copy(lamp.pos).applyMatrix4(boat.group.matrixWorld);
      water.uniforms.uLampPos.value[i].set(_v.x, _v.y, _v.z, lamp.reach);
      water.uniforms.uLampCol.value[i].set(lamp.color.r, lamp.color.g, lamp.color.b, lamp.intensity);
    });
  };

  /* ------------------------------------------------------------ interface */

  const togglePause = () => {
    paused = !paused;
    hud.setPaused(paused);
  };
  const setPhoto = (on) => {
    if (on) rig.enterPhoto();
    else rig.exitPhoto();
    hud.setPhoto(on);
  };
  const capture = () => {
    if (rig.mode !== 'photo') return;
    wantPhoto = true;
  };
  const toggleFullscreen = () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen?.().catch(() => {});
  };
  const toggleSound = () => {
    hud.setSound(audio.toggle());
  };
  const hud = createHud({
    pause: togglePause,
    photo: () => setPhoto(rig.mode !== 'photo'),
    shutter: capture,
    fullscreen: toggleFullscreen,
    hideui: () => $('#hud').classList.toggle('is-hidden'),
    sound: toggleSound,
  });

  addEventListener('keydown', (e) => {
    if (e.repeat) return;
    switch (e.code) {
      case 'Space': e.preventDefault(); togglePause(); break;
      case 'KeyP': setPhoto(rig.mode !== 'photo'); break;
      case 'KeyH': $('#hud').classList.toggle('is-hidden'); break;
      case 'KeyF': toggleFullscreen(); break;
      case 'KeyM': toggleSound(); break;
      case 'Enter': capture(); break;
      case 'Escape': if (rig.mode === 'photo') setPhoto(false); break;
    }
  });

  // drag to look (or to orbit, in photo mode); wheel or pinch to zoom
  const pointers = new Map();
  const look = rig.look;
  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (rig.mode === 'drift') {
      look.dragging = true;
      look.idle = 0;
      document.body.classList.add('is-dragging');
    }
  });
  canvas.addEventListener('pointermove', (e) => {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.x = e.clientX;
    p.y = e.clientY;
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const spread = Math.hypot(a.x - b.x, a.y - b.y);
      if (look.spread) rig.photo.fov = clamp(rig.photo.fov * (look.spread / spread), 16, 58);
      look.spread = spread;
      return;
    }
    if (rig.mode === 'photo') {
      rig.photo.yaw += dx * 0.005;
      rig.photo.pitch = clamp(rig.photo.pitch + dy * 0.004, 0.0, 1.15);
    } else {
      // grab the world: it follows the finger, the view turns the other way
      look.yaw = clamp(look.yaw + dx * 0.0034, -1.5, 1.5);
      look.pitch = clamp(look.pitch + dy * 0.0028, -0.5, 0.62);
      look.idle = 0;
    }
  });
  const release = (e) => {
    pointers.delete(e.pointerId);
    look.spread = 0;
    if (pointers.size === 0) {
      look.dragging = false;
      look.idle = 0;
      document.body.classList.remove('is-dragging');
    }
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  canvas.addEventListener('wheel', (e) => {
    if (rig.mode !== 'photo') return;
    e.preventDefault();
    rig.photo.fov = clamp(rig.photo.fov * Math.exp(e.deltaY * 0.0012), 16, 58);
  }, { passive: false });

  /* ------------------------------------------------------------ sizing */

  const resize = () => {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    rig.fit = camera.aspect < 1.3 ? Math.min(1.3 / camera.aspect, 2.1) : 1;
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(innerWidth, innerHeight);
    post.setSize(innerWidth, innerHeight);
    water.setSize(innerWidth, innerHeight, pixelRatio, reflectionScale);
  };
  addEventListener('resize', resize);
  resize();

  // On a slow machine, give up resolution before giving up the sixty
  const adapt = (dt) => {
    if (quality) return;
    adaptTimer += dt;
    if (adaptTimer < 2.5) return;
    adaptTimer = 0;
    if (frameMs > 19.5 && pixelRatio > 0.8) {
      pixelRatio = Math.max(0.8, pixelRatio - 0.25);
      if (pixelRatio <= 1) reflectionScale = 0.4;
      resize();
    } else if (frameMs < 12.5 && pixelRatio < ratioCap) {
      pixelRatio = Math.min(ratioCap, pixelRatio + 0.25);
      reflectionScale = 0.5;
      resize();
    }
  };

  /* ------------------------------------------------------------ frame */

  const _v = new THREE.Vector3();
  let fpsAcc = 0, fpsFrames = 0, fpsTimer = 0;

  const frame = (now) => {
    const rawDt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    const dt = Math.max(rawDt, 1 / 240);
    renderer.info.reset();
    frameMs = frameMs * 0.94 + (rawDt * 1000) * 0.06 || rawDt * 1000;
    time += dt;
    if (!paused) simTime += dt;

    treeClock.uTime.value = time;
    waterClock.uTime.value = time;
    sky.time(time);
    water.uniforms.uTime.value = time;

    const boatYaw = updateBoat(simTime);

    // The moon keeps to the water ahead: it follows the channel's heading, slowly,
    // and wanders a little either side so the light is not always dead centre.
    const heading = Math.atan2(Math.cos(boatYaw), Math.sin(boatYaw));
    const want = heading + 0.4 * Math.sin(simTime * (Math.PI * 2 / 230)) + 0.06;
    if (!moonAz) moonAz = want;
    moonAz += Math.atan2(Math.sin(want - moonAz), Math.cos(want - moonAz)) * (1 - Math.exp(-dt / 14));
    setMoon(moonAz);
    moonLight.position.copy(boat.group.position).addScaledVector(moonDir, 60);
    moonLight.target.position.copy(boat.group.position);
    moonLight.target.updateMatrixWorld();

    rig.update(paused ? 0 : dt, { position: boat.group.position, yaw: boatYaw }, time);
    if (rig.mode === 'photo') hud.setFocal(12 / Math.tan((camera.fov * DEG) / 2));

    trees.update(camera.position);
    water.mesh.position.set(camera.position.x, 0, camera.position.z);
    water.uniforms.uBoatPos.value.copy(boat.group.position);
    water.uniforms.uBoatFwd.value.set(Math.cos(boatYaw), 0, -Math.sin(boatYaw));
    if (!paused) {
      birdClock.uTime.value = time;
      flock.update(dt, boat.group.position, water.uniforms.uBoatFwd.value);
      for (const heron of herons) heron.update(dt, simTime, boat.group.position, water.uniforms.uBoatFwd.value);
    }
    water.uniforms.uAspect.value = camera.aspect;
    water.uniforms.uDistort.value = (1 / Math.tan((camera.fov * DEG) / 2)) * 0.82;
    updateLamps();

    foamTimer -= dt;
    if (foamTimer <= 0) {
      foamTimer = 0.14;
      updateFoam();
    }
    ringTimer -= dt;
    if (ringTimer <= 0) {
      // a drop lets go of the moss somewhere ahead
      ringTimer = 1.4 + Math.random() * 3.4;
      _v.set(0, 0, -1).applyQuaternion(camera.quaternion);
      const a = (Math.random() - 0.5) * 1.1, reach = 4 + Math.random() * 20;
      const cs = Math.cos(a), sn = Math.sin(a);
      water.addRing(camera.position.x + (_v.x * cs - _v.z * sn) * reach, camera.position.z + (_v.x * sn + _v.z * cs) * reach, 0.5 + Math.random() * 0.8);
    }

    hud.setBearing(rig.heading());
    hud.tick(dt, time);
    fpsAcc += rawDt; fpsFrames++; fpsTimer += rawDt;
    if (fpsTimer > 0.5) {
      hud.setFps(fpsAcc > 0 ? fpsFrames / fpsAcc : 0);
      fpsAcc = 0; fpsFrames = 0; fpsTimer = 0;
    }
    adapt(rawDt);

    renderer.shadowMap.needsUpdate = true;
    water.renderReflection(renderer, scene, camera);
    post.render(dt, time);

    if (wantPhoto) {
      wantPhoto = false;
      canvas.toBlob((blob) => {
        if (!blob) return;
        photoCount += 1;
        hud.setPhotoCount(photoCount);
        hud.flash();
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `STILLWATER_苍鹭湾_${String(photoCount).padStart(2, '0')}.png`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      }, 'image/png');
    }
    requestAnimationFrame(frame);
  };

  /* ------------------------------------------------------------ opening */

  const shotName = params.get('shot');
  const seekTo = Number(params.get('t') ?? 0);
  // The opening shot is composed around a clearing at the start of the run; a capture that
  // seeks elsewhere without naming a shot begins on the chase instead.
  rig.start(shotName && shotName in SHOTS ? shotName : seekTo > 0 ? 'chase' : 'emerge');
  if (seekTo > 0) {
    simTime = seekTo;
    time = seekTo;
    const yaw = updateBoat(simTime);
    rig.started = false;
    rig.update(0, { position: boat.group.position, yaw }, time);
    for (let i = 0; i < 8; i++) rig.update(1 / 60, { position: boat.group.position, yaw }, time + i / 60);
    // ?shot=name[&p=0..1] freezes an edit at a point in its travel; the opening keeps real-time pacing
    if (rig.mode === 'drift' && shotName && shotName in SHOTS) rig.shotTime = shotName === 'emerge' ? seekTo : Number(params.get('p') ?? 0.4) * rig.shot.dur;
    water.clearRings();
  }
  if (params.get('look')) {
    const [y, p] = params.get('look').split(',').map(Number);
    look.yaw = y; look.pitch = p; look.idle = -1e9;
  }
  if (params.get('photo') === '1') {
    setPhoto(true);
    // ?orbit=yaw,pitch&dist=m&fov=deg place the photo-mode camera for scripted captures
    if (params.get('orbit')) [rig.photo.yaw, rig.photo.pitch] = params.get('orbit').split(',').map(Number);
    if (params.get('dist')) rig.photo.dist = Number(params.get('dist'));
    if (params.get('fov')) rig.photo.fov = Number(params.get('fov'));
  }

  requestAnimationFrame(frame);
  await nextFrame();
  await nextFrame();
  intro.classList.add('is-done');
  progress(1);
  hud.show();
  if (params.get('ui') === '0') $('#hud').classList.add('is-hidden');
  hud.setSound(false);
  // ?instant=1 skips the fade from black and the discovery card (for scripted captures)
  if (params.get('instant') === '1') post.reveal(true);
  else {
    post.reveal();
    hud.discover(3.4, 8);
  }

  // A quiet handle for scripted captures and the curious.
  window.__stillwater = {
    get ready() { return true; },
    // internals, for diagnosis from the console
    debug: { THREE, scene, renderer, camera, water, boat, sky, post, trees, mist, lilies, rig, world, herons, flock, audio },
    seek(t) {
      simTime = t;
      updateBoat(simTime);
      rig.started = false;
      rig.camReady = false;
      rig.update(0, { position: boat.group.position, yaw: boat.group.rotation.y }, time);
    },
    shot(name) { rig.start(name); },
    next() { rig.next(() => 0.3); },
    look(yaw, pitch) { look.yaw = yaw; look.pitch = pitch; look.idle = -1e9; },
    photo: setPhoto,
    birds() {
      // send a flock across the sky now
      flock.launch(boat.group.position, water.uniforms.uBoatFwd.value);
    },
    pause(on = true) { if (on !== paused) togglePause(); },
    stats() {
      const i = renderer.info;
      return { calls: i.render.calls, triangles: i.render.triangles, programs: i.programs?.length, fps: Math.round(1000 / frameMs), pixelRatio, reflectionScale, trees: world.trees.length, pads: world.pads.length };
    },
  };
}

boot().catch((err) => {
  console.error(err);
  $('#intro').classList.add('is-done');
  $('#fallback').hidden = false;
  $('#fallback p').textContent = 'Something went wrong while lighting the lamps. ' + err.message;
});
