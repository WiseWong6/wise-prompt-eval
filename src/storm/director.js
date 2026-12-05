// 镜头导演：四组电影机位自动巡航；任何输入交还玩家（轨道环绕），3 秒无输入恢复自动。
import * as THREE from 'three';
import { clamp, damp, lerp, smoothstep } from './utils.js';

export const SHOT_NAMES = ['掠海低机位', '船尾追拍', '灯塔广角', '驾驶台翼桥'];
const SHOT_DUR = 16;
const BLEND = 3;
const FOVS = [62, 50, 55, 66];

export function createDirector(camera, waves, ship, island) {
  const mode = { auto: true, sub: 'shot' }; // sub: 'shot' | 'orbit' | 'debug'
  let shotIndex = 0;
  let shotTimer = 0;
  let blendT = 1;
  const blendFrom = { pos: new THREE.Vector3(), target: new THREE.Vector3(), fov: 60 };
  const cur = { pos: new THREE.Vector3(240, 12, 60), target: new THREE.Vector3(190, 4, 0), fov: 62 };
  const orbit = { theta: 0, phi: 1.1, radius: 70, target: new THREE.Vector3() };
  let lastInput = -10;
  let shake = 0;
  let debugPos = null, debugTarget = null;
  let now = 0;

  const _p = new THREE.Vector3(), _t = new THREE.Vector3(), _v = new THREE.Vector3();
  const _m = new THREE.Vector3(), _perp = new THREE.Vector3();

  function shotDesired(i, t, outPos, outTarget) {
    const S = ship.state;
    if (i === 0) {
      // 掠海低机位：船从镜头前驶过，浪在镜头前升起
      outPos.copy(S.pos).addScaledVector(S.fwd, 62).addScaledVector(S.right, 17 + Math.sin(t * 0.07) * 7);
      outPos.y = waves.height(outPos.x, outPos.z, t) + 2.1;
      outTarget.copy(S.pos).add(_v.set(0, 4.5, 0));
    } else if (i === 1) {
      // 船尾追拍
      outPos.copy(S.pos).addScaledVector(S.fwd, -50).addScaledVector(S.right, Math.sin(t * 0.05) * 10);
      outPos.y = Math.max(waves.height(outPos.x, outPos.z, t) + 3, S.y + 13.5);
      outTarget.copy(S.pos).addScaledVector(S.fwd, 10).add(_v.set(0, 5, 0));
    } else if (i === 2) {
      // 灯塔广角：船与灯塔同框（距离随两者间距自适应，保证都在画框内）
      _m.copy(S.pos).lerp(island.lanternPos, 0.5);
      const sep = Math.max(S.pos.distanceTo(island.lanternPos), 60);
      _perp.set(-S.pos.z, 0, S.pos.x).normalize();
      const ang = Math.sin(t * 0.04) * 0.14;
      _perp.applyAxisAngle(_v.set(0, 1, 0), ang);
      const D = (sep * 0.95 + 55) * clamp(1.6 / Math.max(camera.aspect, 0.4), 1, 2.3);
      outPos.copy(_m).addScaledVector(_perp, D).add(_v.set(0, 18 + sep * 0.10, 0));
      outPos.y = Math.max(outPos.y, waves.height(outPos.x, outPos.z, t) + 6);
      outTarget.copy(_m).add(_v.set(0, 10, 0));
    } else {
      // 驾驶台翼桥：随船运动，望向船头破浪
      _v.set(4.5, 7.4, -5.2).applyMatrix4(ship.group.matrixWorld);
      outPos.copy(_v);
      outTarget.copy(S.pos).addScaledVector(S.fwd, 150).add(_v.set(0, 1.5, 0));
    }
  }

  function captureBlend() {
    blendFrom.pos.copy(cur.pos);
    blendFrom.target.copy(cur.target);
    blendFrom.fov = cur.fov;
    blendT = 0;
  }

  function captureOrbit() {
    orbit.target.copy(cur.target);
    _v.copy(cur.pos).sub(cur.target);
    orbit.radius = clamp(_v.length(), 10, 450);
    orbit.theta = Math.atan2(_v.x, _v.z);
    orbit.phi = Math.acos(clamp(_v.y / Math.max(_v.length(), 1e-3), -1, 1));
    orbit.phi = clamp(orbit.phi, 0.12, 1.5);
  }

  function notifyInput() {
    lastInput = now;
    if (mode.auto) {
      mode.auto = false;
      mode.sub = 'orbit';
      captureOrbit();
    }
    if (mode.sub === 'debug') { mode.sub = 'orbit'; captureOrbit(); }
  }

  function setShot(i) {
    shotIndex = clamp(i, 0, 3) | 0;
    shotTimer = 0;
    captureBlend();
    if (mode.auto) { mode.auto = false; }
    mode.sub = 'shot';
    lastInput = now;
  }

  function drag(dx, dy) {
    notifyInput();
    if (mode.sub !== 'orbit') { mode.sub = 'orbit'; captureOrbit(); }
    orbit.theta -= dx * 0.005;
    orbit.phi = clamp(orbit.phi - dy * 0.004, 0.12, 1.5);
  }

  function wheel(dy) {
    notifyInput();
    if (mode.sub !== 'orbit') { mode.sub = 'orbit'; captureOrbit(); }
    orbit.radius = clamp(orbit.radius * Math.exp(dy * 0.0012), 8, 450);
  }

  function addShake(a) { shake = Math.min(shake + a, 1.2); }

  function update(dt, t, storm) {
    now = t;
    // 3 秒无输入 → 恢复自动巡航
    if (!mode.auto && mode.sub !== 'debug' && t - lastInput > 3) {
      mode.auto = true;
      mode.sub = 'shot';
      captureBlend();
    }
    if (mode.auto) {
      shotTimer += dt;
      if (shotTimer > SHOT_DUR) {
        shotTimer = 0;
        shotIndex = (shotIndex + 1) % 4;
        captureBlend();
      }
    }

    if (mode.sub === 'debug' && debugPos) {
      cur.pos.copy(debugPos);
      cur.target.copy(debugTarget);
      cur.fov = damp(cur.fov, 55, 3, dt);
    } else if (!mode.auto && mode.sub === 'orbit') {
      // 手动环绕：焦点缓慢跟随船
      orbit.target.lerp(_v.copy(ship.state.pos).add(_t.set(0, 5, 0)), 1 - Math.exp(-0.5 * dt));
      const sp = Math.sin(orbit.phi), cp = Math.cos(orbit.phi);
      _p.set(
        orbit.target.x + orbit.radius * sp * Math.sin(orbit.theta),
        orbit.target.y + orbit.radius * cp,
        orbit.target.z + orbit.radius * sp * Math.cos(orbit.theta),
      );
      _p.y = Math.max(_p.y, waves.height(_p.x, _p.z, t) + 0.8);
      cur.pos.lerp(_p, 1 - Math.exp(-10 * dt));
      cur.target.lerp(orbit.target, 1 - Math.exp(-10 * dt));
      cur.fov = damp(cur.fov, 55, 3, dt);
    } else {
      // 自动 / 按键机位：沿机位路径 + 转场混合
      blendT = Math.min(1, blendT + dt / BLEND);
      const k = smoothstep(0, 1, blendT);
      shotDesired(shotIndex, t, _p, _t);
      if (k < 1) {
        _p.lerpVectors(blendFrom.pos, _p, k);
        _t.lerpVectors(blendFrom.target, _t, k);
      }
      // 手持感微漂移
      _p.x += Math.sin(t * 0.53) * 0.14;
      _p.y += Math.sin(t * 0.71 + 1.3) * 0.12;
      _t.x += Math.sin(t * 0.47 + 2.1) * 0.1;
      _p.y = Math.max(_p.y, waves.height(_p.x, _p.z, t) + 0.7);
      const lam = shotIndex === 3 ? 12 : 3.2;
      cur.pos.lerp(_p, 1 - Math.exp(-lam * dt));
      cur.target.lerp(_t, 1 - Math.exp(-lam * dt));
      cur.fov = damp(cur.fov, lerp(blendFrom.fov, FOVS[shotIndex], k), 2.5, dt);
    }

    // 拍浪震屏
    shake *= Math.exp(-3.5 * dt);
    if (shake > 0.002) {
      cur.pos.x += (Math.random() - 0.5) * shake * 0.5;
      cur.pos.y += (Math.random() - 0.5) * shake * 0.4;
    }

    camera.position.copy(cur.pos);
    camera.lookAt(cur.target);
    if (Math.abs(camera.fov - cur.fov) > 0.01) {
      camera.fov = cur.fov;
      camera.updateProjectionMatrix();
    }
  }

  return {
    update, notifyInput, setShot, drag, wheel, addShake,
    setCamera(p, t) {
      mode.auto = false; mode.sub = 'debug';
      debugPos = new THREE.Vector3(...p);
      debugTarget = new THREE.Vector3(...t);
      lastInput = now;
    },
    forceAuto() { mode.auto = true; mode.sub = 'shot'; captureBlend(); lastInput = -10; },
    get info() {
      return {
        auto: mode.auto,
        shot: shotIndex,
        shotName: SHOT_NAMES[shotIndex],
        mode: mode.auto ? '自动巡航' : (mode.sub === 'orbit' ? '手动环绕' : '手动机位'),
      };
    },
  };
}