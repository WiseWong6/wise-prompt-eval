// 岩石岛 + 红白石砌灯塔 + 旋转光束（体积锥 + 聚光灯）+ 拍岸浪花
import * as THREE from 'three';
import { fbm3, makeSoftTexture, makeStoneTexture, mulberry32 } from './utils.js';

const rnd = mulberry32(88);

function buildIslandRock() {
  const geo = new THREE.CylinderGeometry(24, 47, 22, 64, 16);
  const p = geo.attributes.position;
  const colors = [];
  const cTop = new THREE.Color('#2b2e33');
  const cWet = new THREE.Color('#14161a');
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const n = fbm3(x * 0.09, y * 0.11, z * 0.09, 4);
    const n2 = fbm3(x * 0.28 + 40, y * 0.3, z * 0.28, 3);
    const r = Math.hypot(x, z);
    if (r > 0.1) {
      const scale = 1 + n * 0.34 + n2 * 0.12;
      x *= scale; z *= scale;
    }
    y += n2 * 2.2;
    if (y > 4.2) {
      // 顶部平台：起伏 + 边缘圆肩，避免平板感
      const shoulder = Math.min(1, Math.max(0, (r - 14) / 12));
      y = 4.2 + n * 1.3 + n2 * 0.8 - shoulder * shoulder * 3.4;
    }
    p.setXYZ(i, x, y, z);
    const wet = 1 - Math.min(1, Math.max(0, (y + 2) / 7));
    const c = cTop.clone().lerp(cWet, wet * 0.85);
    const v = 0.85 + n2 * 0.3;
    colors.push(c.r * v, c.g * v, c.b * v);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

export function createIsland(scene, waves, particles) {
  const group = new THREE.Group();
  scene.add(group);

  const rockMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.93, metalness: 0.04 });
  const rock = new THREE.Mesh(buildIslandRock(), rockMat);
  rock.position.y = 0;
  group.add(rock);

  // 水线附近的巨砾
  const boulderMat = new THREE.MeshStandardMaterial({ color: '#1e2126', roughness: 0.9, metalness: 0.05 });
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + rnd() * 0.5;
    const r = 40 + rnd() * 12;
    const g = new THREE.IcosahedronGeometry(2.5 + rnd() * 4, 1);
    const p = g.attributes.position;
    for (let v = 0; v < p.count; v++) {
      const x = p.getX(v), y = p.getY(v), z = p.getZ(v);
      const d = 1 + fbm3(x * 0.5 + i * 7, y * 0.5, z * 0.5) * 0.4;
      p.setXYZ(v, x * d, y * d * 0.75, z * d);
    }
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, boulderMat);
    m.position.set(Math.sin(a) * r, -1 + rnd() * 2.5, Math.cos(a) * r);
    m.rotation.y = rnd() * Math.PI;
    group.add(m);
  }
  // 远处小礁岛
  const skerry = new THREE.Mesh(new THREE.IcosahedronGeometry(11, 2), boulderMat);
  {
    const p = skerry.geometry.attributes.position;
    for (let v = 0; v < p.count; v++) {
      const x = p.getX(v), y = p.getY(v), z = p.getZ(v);
      const d = 1 + fbm3(x * 0.2 + 90, y * 0.2, z * 0.2) * 0.45;
      p.setXYZ(v, x * d, y * d * 0.55, z * d);
    }
    skerry.geometry.computeVertexNormals();
    skerry.position.set(85, -2.5, -55);
    group.add(skerry);
  }

  // ---------- 灯塔 ----------
  const tower = new THREE.Group();
  tower.position.y = 4.4;
  group.add(tower);

  const stoneWhite = makeStoneTexture('#e6e1d5', '#9a958a');
  stoneWhite.repeat.set(3, 1);
  const stoneRed = makeStoneTexture('#c4574a', '#7e3a30');
  stoneRed.repeat.set(3, 1);
  const whiteMat = new THREE.MeshStandardMaterial({ map: stoneWhite, roughness: 0.85, metalness: 0.02 });
  const redMat = new THREE.MeshStandardMaterial({ map: stoneRed, roughness: 0.85, metalness: 0.02 });
  const SEG = 6, SEG_H = 5;
  for (let i = 0; i < SEG; i++) {
    const rB = 3.3 - (i / SEG) * 1.0;
    const rT = 3.3 - ((i + 1) / SEG) * 1.0;
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rT, rB, SEG_H, 28), i % 2 === 0 ? whiteMat : redMat);
    m.position.y = SEG_H / 2 + i * SEG_H;
    tower.add(m);
  }
  // 门与暗窗
  const darkMat = new THREE.MeshStandardMaterial({ color: '#1a1d21', roughness: 0.7 });
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.0, 0.15), darkMat);
  door.position.set(0, 1.0, 3.25); tower.add(door);
  for (let i = 0; i < 3; i++) {
    const w = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.9, 0.12), darkMat);
    const a = i * 1.1 + 0.5;
    const r = 3.0 - i * 0.3;
    w.position.set(Math.sin(a) * r, 7 + i * 8, Math.cos(a) * r);
    w.rotation.y = a;
    tower.add(w);
  }

  const H = SEG * SEG_H; // 30
  const steel = new THREE.MeshStandardMaterial({ color: '#2e3134', roughness: 0.55, metalness: 0.6 });
  // 瞭望台
  const gallery = new THREE.Mesh(new THREE.CylinderGeometry(3.3, 3.0, 0.35, 28), steel);
  gallery.position.y = H + 0.17; tower.add(gallery);
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.15, 5), steel);
    post.position.set(Math.sin(a) * 3.15, H + 0.9, Math.cos(a) * 3.15);
    tower.add(post);
  }
  const rail = new THREE.Mesh(new THREE.TorusGeometry(3.15, 0.05, 6, 36), steel);
  rail.rotation.x = Math.PI / 2; rail.position.y = H + 1.45; tower.add(rail);

  // 灯室
  const lanternY = H + 1.9;
  const glassMat = new THREE.MeshStandardMaterial({
    color: '#3a3226', emissive: '#ffd9a0', emissiveIntensity: 2.6,
    roughness: 0.25, metalness: 0.1, transparent: true, opacity: 0.92,
  });
  const lantern = new THREE.Mesh(new THREE.CylinderGeometry(1.85, 1.85, 2.7, 16), glassMat);
  lantern.position.y = lanternY + 1.35; tower.add(lantern);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const mull = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.7, 0.1), steel);
    mull.position.set(Math.sin(a) * 1.85, lanternY + 1.35, Math.cos(a) * 1.85);
    tower.add(mull);
  }
  const lens = new THREE.Mesh(
    new THREE.CylinderGeometry(0.75, 0.75, 1.5, 12),
    new THREE.MeshStandardMaterial({ color: '#fff0d0', emissive: '#fff0d0', emissiveIntensity: 6 }),
  );
  lens.position.y = lanternY + 1.3; tower.add(lens);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(2.25, 1.7, 16), redMat);
  roof.position.y = lanternY + 3.55; tower.add(roof);
  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), steel);
  finial.position.y = lanternY + 4.6; tower.add(finial);
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.2, 5), steel);
  rod.position.y = lanternY + 5.2; tower.add(rod);

  // ---------- 旋转光束 ----------
  const beamGroup = new THREE.Group();
  const LANTERN_WORLD_Y = 4.4 + lanternY + 1.3;
  beamGroup.position.set(0, LANTERN_WORLD_Y, 0);
  group.add(beamGroup);

  const beamUniforms = { uTime: waves.time, uFlash: { value: 0 }, uIntensity: { value: 1 } };
  const beamMat = new THREE.ShaderMaterial({
    uniforms: beamUniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    fog: false,
    vertexShader: /* glsl */`
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vWp;
      void main(){
        vUv = uv;
        vNormal = normalize(mat3(modelMatrix) * normal);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWp = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */`
      uniform float uTime;
      uniform float uFlash;
      uniform float uIntensity;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vWp;
      float hash21(vec2 p){ p = fract(p * vec2(234.34, 435.345)); p += dot(p, p + 34.23); return fract(p.x * p.y); }
      float vnoise(vec2 p){
        vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
        return mix(mix(hash21(i), hash21(i+vec2(1,0)), f.x), mix(hash21(i+vec2(0,1)), hash21(i+vec2(1,1)), f.x), f.y);
      }
      void main(){
        float along = 1.0 - vUv.y;           // 0 灯室 → 1 远端
        vec3 V = normalize(cameraPosition - vWp);
        float face = pow(abs(dot(normalize(vNormal), V)), 1.7);
        float fade = pow(1.0 - along, 2.0);
        float streaks = 0.7 + 0.3 * vnoise(vec2(along * 46.0 - uTime * 3.0, vUv.x * 9.0));
        float a = face * fade * streaks * uIntensity * 0.14;
        vec3 col = vec3(1.0, 0.78, 0.48) * (1.0 + uFlash * 0.4);
        gl_FragColor = vec4(col, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const coneGeo = new THREE.CylinderGeometry(0.55, 25, 640, 24, 1, true);
  coneGeo.translate(0, -320, 0);
  const spots = [];
  for (const rot of [0, Math.PI]) {
    const holder = new THREE.Group();
    holder.rotation.y = rot;
    const cone = new THREE.Mesh(coneGeo, beamMat);
    cone.rotation.x = -Math.PI / 2; // 锥体指向 +Z
    cone.renderOrder = 3;
    cone.frustumCulled = false;
    holder.add(cone);
    const sp = new THREE.SpotLight('#ffd9a0', 950, 900, 0.052, 0.55, 1);
    sp.position.set(0, 0, 0);
    sp.target.position.set(0, -6, 320);
    holder.add(sp); holder.add(sp.target);
    spots.push(sp);
    beamGroup.add(holder);
  }
  // 灯室光晕
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: makeSoftTexture(128), color: '#ffd9a0',
    blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.85,
  }));
  glow.scale.set(16, 16, 1);
  beamGroup.add(glow);
  const lanternLight = new THREE.PointLight('#ffc37a', 60, 140, 1);
  beamGroup.add(lanternLight);

  // ---------- 拍岸浪花 ----------
  const splashPts = [];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    splashPts.push({ x: Math.sin(a) * 43, z: Math.cos(a) * 43, a, cd: rnd() * 2 });
  }
  const _p = new THREE.Vector3(), _o = new THREE.Vector3();

  function update(t, dt, storm) {
    beamGroup.rotation.y = t * (Math.PI * 2 / 12);
    beamUniforms.uIntensity.value = 0.75 + 0.45 * storm;
    for (const s of splashPts) {
      s.cd -= dt;
      const h = waves.height(s.x, s.z, t);
      if (h > 1.1 && s.cd <= 0 && Math.random() < 0.55) {
        s.cd = 1.1 + Math.random() * 2.4 / (0.4 + storm);
        _p.set(s.x, Math.max(h * 0.4, 0.3), s.z);
        _o.set(Math.sin(s.a), 0, Math.cos(s.a));
        particles.rockSplash(_p, _o);
      }
    }
    // 岩石常驻水雾
    if (Math.random() < 0.3 + storm * 0.5) {
      const s = splashPts[(Math.random() * splashPts.length) | 0];
      const h = waves.height(s.x, s.z, t);
      _p.set(s.x + (Math.random() - 0.5) * 6, Math.max(h, 0) + 1.5, s.z + (Math.random() - 0.5) * 6);
      particles.mist(_p, { x: 8, z: 3 });
    }
  }

  const beamDir = new THREE.Vector3();
  function getBeamDir() {
    const r = beamGroup.rotation.y;
    return beamDir.set(Math.sin(r), 0, Math.cos(r));
  }

  return {
    group, update, getBeamDir, spots, beamUniforms,
    lanternPos: new THREE.Vector3(0, LANTERN_WORLD_Y, 0),
  };
}