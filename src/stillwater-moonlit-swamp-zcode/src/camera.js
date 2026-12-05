// The camera behaves like a patient documentary operator: a small repertoire of
// long takes in the boat's own frame (behind the stern, low over the water, off
// the beam), cut between slowly, with a breath of hand-held drift. Dragging leans
// the view; left alone it settles back. Photo mode hands the framing over.
import * as THREE from 'three';
import { clamp, damp, easeInOut, lerp } from './util.js';

const DEG = Math.PI / 180;
const UP = new THREE.Vector3(0, 1, 0);

// Offsets are in boat space: x forward, y up, z starboard. Each shot travels from → to.
export const SHOTS = {
  emerge: { dur: 26, fov: 46, pos: [[10.5, 1.9, 11.5], [-12.6, 3.0, 0.9]], look: [[1.2, 1.1, 0], [0.6, 1.3, 0]] },
  chase: { dur: 28, fov: 46, pos: [[-13.8, 3.1, 1.7], [-10.8, 2.4, -0.9]], look: [[1.0, 2.5, 0], [2.2, 2.2, 0.2]] },
  low: { dur: 24, fov: 50, pos: [[-9.6, 0.95, 2.5], [-7.6, 0.8, -1.7]], look: [[3.0, 2.9, 0.2], [4.5, 2.6, -0.4]] },
  side: { dur: 24, fov: 44, pos: [[2.8, 1.7, 12.6], [-2.0, 2.0, 11.3]], look: [[-0.4, 2.1, 0], [0.5, 2.2, 0]] },
  bow: { dur: 22, fov: 44, pos: [[14.8, 2.6, -6.6], [11.2, 2.1, -5.2]], look: [[0.5, 2.0, 0], [0, 2.1, 0]] },
  gaze: { dur: 28, fov: 52, pos: [[-10.6, 1.15, 3.5], [-8.2, 1.05, 1.2]], look: [[7.0, -0.6, -1.0], [9.0, 0.2, -0.6]] },
  detail: { dur: 18, fov: 40, pos: [[-6.7, 2.3, 3.4], [-5.4, 1.9, 2.2]], look: [[-1.6, 1.2, 0], [-1.2, 1.0, 0]] },
  quarter: { dur: 24, fov: 46, pos: [[-9.4, 4.4, -9.8], [-11.8, 3.5, -7.6]], look: [[1.0, 2.3, 0], [1.6, 2.3, 0]] },
};
// Water carries most of the frame in these; they come round most often.
const BAG = ['chase', 'low', 'gaze', 'side', 'low', 'chase', 'gaze', 'bow', 'quarter', 'low', 'gaze', 'side', 'detail'];

const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const dampAngle = (cur, target, lambda, dt) => cur + wrapAngle(target - cur) * (1 - Math.exp(-lambda * dt));
const breathe = (t, a, b, c) => Math.sin(t * a) * 0.6 + Math.sin(t * b + 1.3) * 0.3 + Math.sin(t * c + 2.1) * 0.1;

const _v = new THREE.Vector3(), _t = new THREE.Vector3(), _m = new THREE.Matrix4();
const _q = new THREE.Quaternion(), _qy = new THREE.Quaternion(), _qp = new THREE.Quaternion(), _qt = new THREE.Quaternion();
const _fwd = new THREE.Vector3(), _right = new THREE.Vector3(), _axis = new THREE.Vector3();

export function createRig(camera) {
  const rig = {
    mode: 'drift',
    pos: new THREE.Vector3(),          // the boat's path, smoothed, without its bob
    yaw: 0,
    fwd: new THREE.Vector3(1, 0, 0),
    right: new THREE.Vector3(0, 0, 1),
    cam: new THREE.Vector3(),          // smoothed camera position
    shot: null,
    shotTime: 0,
    index: -1,
    side: 1,
    fov: 46,
    look: { yaw: 0, pitch: 0, dragging: false, idle: 99 },
    photo: { yaw: Math.PI, pitch: 0.1, fov: 40, dist: 12.5 },
    onCut: null,
    fit: 1,                          // widens the lens on tall, narrow screens so the horizontal view survives
    solidsNear: null,                  // (x, z, radius, fn) => void, for trunk avoidance
    clock: 0,
  };

  /** A shot's field of view is composed for a wide frame; `fit` stretches tan(vfov / 2) to keep its width. */
  rig.viewFov = (base) => (2 * Math.atan(Math.tan((base * DEG) / 2) * rig.fit)) / DEG;

  rig.toWorld = (out, x, y, z) => out.copy(rig.pos).addScaledVector(rig.fwd, x).addScaledVector(UP, y).addScaledVector(rig.right, z);

  rig.start = (name = 'emerge') => {
    rig.index = name === 'emerge' ? -1 : BAG.indexOf(name);
    rig.shot = SHOTS[name];
    rig.shotTime = 0;
    rig.fov = rig.shot.fov;
    rig.look.yaw = rig.look.pitch = 0;
    rig.side = name === 'side' ? rig.pickSide() : 1;
  };

  rig.next = (random = Math.random) => {
    rig.index = (rig.index + 1) % (BAG.length + 1);
    if (rig.index >= BAG.length) {
      // reshuffle the bag so the next round is a different edit
      for (let i = BAG.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [BAG[i], BAG[j]] = [BAG[j], BAG[i]];
      }
      rig.index = 0;
    }
    rig.shot = SHOTS[BAG[rig.index]];
    rig.shotTime = 0;
    rig.fov = rig.shot.fov;
    rig.look.yaw = rig.look.pitch = 0;
    rig.side = rig.pickSide();
    rig.onCut?.();
  };

  /** For beam shots: whichever bank has fewer trunks where the camera will be. */
  rig.pickSide = () => {
    if (!rig.solidsNear) return 1;
    const score = [0, 0];
    const [a, b] = rig.shot.pos;
    for (let k = 0; k <= 6; k++) {
      const p = k / 6, ahead = p * rig.shot.dur * 1.25;
      for (const side of [1, -1]) {
        const x = lerp(a[0], b[0], p) + ahead, z = lerp(a[2], b[2], p) * side;
        const w = rig.toWorld(_v, x, 0, z);
        rig.solidsNear(w.x, w.z, 2.6, (t) => {
          if (Math.hypot(t.x - w.x, t.z - w.z) < t.r + 1.7) score[side > 0 ? 0 : 1]++;
        });
      }
    }
    return score[0] <= score[1] ? 1 : -1;
  };

  rig.enterPhoto = () => {
    // adopt whatever the drift camera is looking at, then leave the operator behind
    const target = rig.toWorld(_t, 0.3, 1.25, 0);
    _v.copy(camera.position).sub(target);
    const len = _v.length();
    rig.photo.yaw = Math.atan2(_v.dot(rig.right), _v.dot(rig.fwd));
    rig.photo.pitch = clamp(Math.asin(_v.y / len), 0.03, 1.1);
    rig.photo.dist = len;
    rig.photo.fov = clamp(rig.fov, 18, 56);
    rig.photoReady = false;
    rig.mode = 'photo';
  };

  rig.exitPhoto = () => {
    rig.mode = 'drift';
    rig.look.yaw = rig.look.pitch = 0;
    rig.camReady = false;          // the operator's camera picks up where its shot is, not where the tripod stood
    rig.onCut?.();
  };

  /** Never inside a trunk: slide the camera out to the surface of any it has strayed into. */
  rig.avoidTrunks = () => {
    rig.solidsNear?.(rig.cam.x, rig.cam.z, 3.4, (tr) => {
      const dx = rig.cam.x - tr.x, dz = rig.cam.z - tr.z;
      const d = Math.hypot(dx, dz), min = tr.r * 0.82 + 0.95;
      if (d < min && d > 1e-4) {
        rig.cam.x = tr.x + (dx / d) * min;
        rig.cam.z = tr.z + (dz / d) * min;
      }
    });
  };

  /** dt = 0 holds the edit (pause) while the world keeps breathing. */
  rig.update = (dt, boat, elapsed) => {
    rig.clock = elapsed;
    if (!rig.started) {
      rig.started = true;
      rig.pos.set(boat.position.x, 0, boat.position.z);
      rig.yaw = boat.yaw;
    }
    rig.pos.x = damp(rig.pos.x, boat.position.x, 0.7, dt);
    rig.pos.z = damp(rig.pos.z, boat.position.z, 0.7, dt);
    rig.yaw = dampAngle(rig.yaw, boat.yaw, 0.55, dt);
    rig.fwd.set(Math.cos(rig.yaw), 0, -Math.sin(rig.yaw));
    rig.right.set(Math.sin(rig.yaw), 0, Math.cos(rig.yaw));

    if (dt > 0 && rig.mode === 'drift') {
      rig.shotTime += dt;
      if (rig.shotTime >= rig.shot.dur) rig.next();
    }

    // lean from dragging, springing home once the hand is away
    const look = rig.look;
    if (!look.dragging && look.idle > 2.2) {
      look.yaw = damp(look.yaw, 0, 1.5, dt);
      look.pitch = damp(look.pitch, 0, 1.5, dt);
    }
    if (dt > 0 && !look.dragging) look.idle += dt;

    const t = elapsed;
    if (rig.mode === 'photo') {
      const { yaw, pitch, dist } = rig.photo;
      const target = rig.toWorld(_t, 0.3, 1.25, 0);
      const reach = Math.cos(pitch) * dist;
      const desired = rig.toWorld(_v, 0.3 + Math.cos(yaw) * reach, Math.max(1.25 + Math.sin(pitch) * dist, 0.55), Math.sin(yaw) * reach);
      const k = 1 - Math.exp(-9 * Math.max(dt, 1 / 240));
      if (!rig.photoReady) {
        rig.cam.copy(desired);
        rig.photoReady = true;
        camera.fov = rig.viewFov(rig.photo.fov);
      } else {
        rig.cam.lerp(desired, k);
      }
      rig.avoidTrunks();
      camera.position.copy(rig.cam);
      camera.lookAt(target);
      camera.fov = damp(camera.fov, rig.viewFov(rig.photo.fov), 10, Math.max(dt, 1 / 240));
      camera.updateProjectionMatrix();
      return;
    }

    const s = rig.shot;
    const p = easeInOut(clamp(rig.shotTime / s.dur, 0, 1));
    const ox = lerp(s.pos[0][0], s.pos[1][0], p), oy = lerp(s.pos[0][1], s.pos[1][1], p);
    const oz = lerp(s.pos[0][2], s.pos[1][2], p) * (s === SHOTS.side ? rig.side : 1);
    const lx = lerp(s.look[0][0], s.look[1][0], p), ly = lerp(s.look[0][1], s.look[1][1], p);
    const lz = lerp(s.look[0][2], s.look[1][2], p) * (s === SHOTS.side ? rig.side : 1);
    rig.toWorld(_v, ox + breathe(t, 0.11, 0.17, 0.29) * 0.05, oy + breathe(t, 0.13, 0.19, 0.31) * 0.035, oz + breathe(t, 0.09, 0.21, 0.33) * 0.06);
    rig.toWorld(_t, lx + breathe(t, 0.08, 0.15, 0.26) * 0.12, ly + breathe(t, 0.07, 0.16, 0.27) * 0.09, lz + breathe(t, 0.06, 0.18, 0.24) * 0.12);

    if (dt > 0 || !rig.camReady) {
      const k = 1 - Math.exp(-5 * Math.max(dt, 1 / 240));
      if (!rig.camReady) camera.fov = rig.viewFov(rig.fov);   // no zoom-in from the previous lens on a cut
      rig.cam.lerp(_v, rig.camReady ? k : 1);
      rig.camReady = true;
    }
    rig.avoidTrunks();
    camera.position.copy(rig.cam);
    _m.lookAt(camera.position, _t, UP);
    _q.setFromRotationMatrix(_m);
    // yaw is a turn about the world's up (positive to the left), pitch a tilt about the turned camera's own right
    _qy.setFromAxisAngle(UP, look.yaw);
    _axis.set(1, 0, 0).applyQuaternion(_qt.copy(_qy).multiply(_q));
    _qp.setFromAxisAngle(_axis, look.pitch);
    camera.quaternion.copy(_qp).multiply(_qy).multiply(_q);
    camera.fov = damp(camera.fov, rig.viewFov(rig.fov), 6, Math.max(dt, 1 / 240));
    camera.updateProjectionMatrix();
  };

  /** Bearing of the view in degrees, clockwise from north (−Z). */
  rig.heading = () => {
    _v.set(0, 0, -1).applyQuaternion(camera.quaternion);
    return ((Math.atan2(_v.x, -_v.z) / DEG) + 360) % 360;
  };

  return rig;
}
