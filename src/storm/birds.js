// 海鸟：在风中艰难飞行的鸥群（剪影 + 扑翼 + 阵风偏移）
import * as THREE from 'three';
import { mulberry32 } from './utils.js';

const rnd = mulberry32(555);

export function createBirds(scene) {
  const mat = new THREE.MeshBasicMaterial({ color: '#20242a', side: THREE.DoubleSide });
  const birds = [];
  const N = 7;
  for (let i = 0; i < N; i++) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.ConeGeometry(0.16, 1.0, 5), mat);
    body.rotation.x = Math.PI / 2;
    g.add(body);
    const wingGeo = new THREE.BufferGeometry();
    wingGeo.setAttribute('position', new THREE.Float32BufferAttribute([
      0, 0, 0.25, 1.35, 0.05, -0.1, 0.15, 0, -0.45,
    ], 3));
    wingGeo.computeVertexNormals();
    const wL = new THREE.Mesh(wingGeo, mat);
    const wR = new THREE.Mesh(wingGeo, mat);
    wR.scale.x = -1;
    g.add(wL); g.add(wR);
    g.scale.setScalar(0.9 + rnd() * 0.5);
    scene.add(g);
    birds.push({
      g, wL, wR,
      cx: (rnd() - 0.5) * 160, cz: (rnd() - 0.5) * 160,
      r: 22 + rnd() * 45, h: 12 + rnd() * 22,
      w: (0.12 + rnd() * 0.16) * (rnd() > 0.5 ? 1 : -1),
      ph: rnd() * Math.PI * 2,
      flapF: 3.2 + rnd() * 2.4,
      glide: 0,
    });
  }
  const _prev = new THREE.Vector3();
  function update(t, dt, windVec, storm) {
    for (const b of birds) {
      b.glide -= dt;
      if (b.glide < -3 - rnd() * 4) b.glide = 0.6 + rnd() * 1.2; // 间歇滑翔
      const a = b.ph + t * b.w;
      const gust = Math.sin(t * 0.7 + b.ph * 3) * (2 + storm * 5);
      const x = b.cx + Math.cos(a) * b.r + windVec.x * gust * 0.35;
      const z = b.cz + Math.sin(a) * b.r + windVec.z * gust * 0.35;
      const y = b.h + Math.sin(t * 0.5 + b.ph) * 2.5 + gust * 0.4;
      _prev.copy(b.g.position);
      b.g.position.set(x, y, z);
      if (dt > 0 && _prev.lengthSq() > 0) {
        const dir = b.g.position.clone().sub(_prev);
        if (dir.lengthSq() > 1e-8) {
          b.g.rotation.y = Math.atan2(dir.x, dir.z);
          b.g.rotation.z = Math.sin(t * 0.9 + b.ph) * 0.25;
        }
      }
      const effort = b.glide > 0 ? 0.12 : 0.75 + storm * 0.35;
      const flap = Math.sin(t * b.flapF * Math.PI * 2 + b.ph) * effort;
      b.wL.rotation.z = flap;
      b.wR.rotation.z = -flap;
    }
  }
  return { update };
}