/* 最后一节车厢 · 三种机位、拖拽环绕与光学变焦 */
import * as THREE from 'three';
import { CAMERA_PRESETS } from './config.js';
import { clamp, damp } from './utils.js';

const TAU = Math.PI * 2;
const MIN_PITCH = 12 * (Math.PI / 180);
const MAX_PITCH = 65 * (Math.PI / 180);
const MIN_ZOOM = 0.65;
const MAX_ZOOM = 1.85;

function dampAngle(current, target, lambda, dt) {
  let diff = ((target - current + Math.PI) % TAU + TAU) % TAU - Math.PI;
  return current + diff * (1 - Math.exp(-lambda * dt));
}

export class CameraRig {
  constructor(camera, dom, opts = {}) {
    this.camera = camera;
    this.dom = dom;
    this.onManual = opts.onManual || (() => {});
    this.preset = 'diorama';
    this.aspect = window.innerWidth / window.innerHeight;
    this.time = 0;

    const p = CAMERA_PRESETS.diorama;
    this.cur = {
      target: new THREE.Vector3(...p.target),
      yaw: p.yaw,
      pitch: p.pitch,
      distance: p.distance,
      fov: p.fov,
    };
    this.desired = {
      target: new THREE.Vector3(...p.target),
      yaw: p.yaw,
      pitch: p.pitch,
      distance: p.distance,
      fov: p.fov,
    };
    this.yawOffset = 0;
    this.pitchOffset = 0;
    this.zoom = 1;
    this.zoomTarget = 1;
    this.manual = false;
    this.dragging = false;
    this.pointers = new Map();
    this.lastPinch = 0;
    this.followPos = new THREE.Vector3();
    this.followHeading = 0;
    this.followReady = false;
    this.enabled = true;
    this._bind();
  }

  _portrait() {
    return this.aspect < 0.78;
  }

  baseValues() {
    const p = CAMERA_PRESETS[this.preset];
    const portrait = this._portrait();
    let target;
    let yaw;
    let pitch;
    let distance;
    let fov;
    if (this.preset === 'follow' && this.followReady) {
      target = this.followPos.clone().add(new THREE.Vector3(0, 0.7, 0));
      // 固定从东南方跟随，避免穿进山坡
      yaw = 0.6;
      pitch = 0.47;
      distance = portrait ? 12.4 : 10.2;
      fov = portrait ? 44 : 36;
    } else {
      target = new THREE.Vector3(...p.target);
      yaw = p.yaw;
      pitch = p.pitch;
      distance = p.distance;
      fov = p.fov;
      if (portrait) {
        if (this.preset === 'diorama') {
          target.set(-1.1, 1.0, 1.2);
          yaw = 0.56;
          pitch = 0.66;
          distance = 18.6;
          fov = 48;
        } else if (this.preset === 'station') {
          distance *= 1.1;
          fov += 12;
          target.y += 0.12;
        } else {
          distance *= 1.16;
          fov += 10;
        }
      }
    }
    return { target, yaw, pitch, distance, fov };
  }

  setPreset(name) {
    if (!CAMERA_PRESETS[name]) return;
    this.preset = name;
    this.yawOffset = 0;
    this.pitchOffset = 0;
    this.zoomTarget = 1;
    this.manual = true;
    this.onManual('preset');
  }

  cyclePreset() {
    const order = ['diorama', 'follow', 'station'];
    const i = order.indexOf(this.preset);
    this.setPreset(order[(i + 1) % order.length]);
    return this.preset;
  }

  reset() {
    this.setPreset('diorama');
    this.zoomTarget = 1;
    this.zoom = 1;
  }

  setFollow(position, heading) {
    this.followPos.copy(position);
    this.followHeading = heading;
    this.followReady = true;
  }

  markManual() {
    if (!this.manual) {
      this.manual = true;
      this.onManual('drag');
    }
  }

  zoomBy(factor) {
    this.zoomTarget = clamp(this.zoomTarget * factor, MIN_ZOOM, MAX_ZOOM);
    this.markManual();
  }

  _bind() {
    const dom = this.dom;
    this._onPointerDown = (e) => {
      if (!this.enabled) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (this.pointers.size >= 2) return;
      try {
        dom.setPointerCapture(e.pointerId);
      } catch (_) {
        /* ignore */
      }
      this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      dom.focus({ preventScroll: true });
      if (this.pointers.size === 1) {
        this.dragging = true;
        this.lastX = e.clientX;
        this.lastY = e.clientY;
      } else if (this.pointers.size === 2) {
        this.dragging = false;
        const pts = [...this.pointers.values()];
        this.lastPinch = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        this.pinchZoom = this.zoomTarget;
      }
      e.preventDefault();
    };

    this._onPointerMove = (e) => {
      if (!this.enabled || !this.pointers.has(e.pointerId)) return;
      this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.pointers.size === 2) {
        const pts = [...this.pointers.values()];
        const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        if (this.lastPinch > 0) {
          const factor = dist / this.lastPinch;
          this.zoomTarget = clamp(this.pinchZoom * factor, MIN_ZOOM, MAX_ZOOM);
          this.markManual();
        }
        return;
      }
      if (!this.dragging) return;
      const dx = e.clientX - this.lastX;
      const dy = e.clientY - this.lastY;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
      this.yawOffset -= dx * 0.0062;
      this.pitchOffset += dy * 0.0048;
      const base = this.baseValues();
      this.pitchOffset = clamp(
        this.pitchOffset,
        MIN_PITCH - base.pitch,
        MAX_PITCH - base.pitch
      );
      this.markManual();
    };

    this._endPointer = (e) => {
      if (!this.pointers.has(e.pointerId)) return;
      this.pointers.delete(e.pointerId);
      try {
        dom.releasePointerCapture(e.pointerId);
      } catch (_) {
        /* ignore */
      }
      if (this.pointers.size === 1) {
        const [p] = [...this.pointers.values()];
        this.lastX = p.x;
        this.lastY = p.y;
        this.dragging = true;
        this.lastPinch = 0;
      } else if (this.pointers.size === 0) {
        this.dragging = false;
        this.lastPinch = 0;
      }
    };
    dom.addEventListener('pointerdown', this._onPointerDown);
    dom.addEventListener('pointermove', this._onPointerMove);
    dom.addEventListener('pointerup', this._endPointer);
    dom.addEventListener('pointercancel', this._endPointer);
    dom.addEventListener('lostpointercapture', this._endPointer);
    dom.addEventListener('contextmenu', (e) => e.preventDefault());

    this._onWheel = (e) => {
      if (!this.enabled) return;
      if (e.ctrlKey || e.metaKey) return; // 保留浏览器缩放快捷键
      e.preventDefault();
      let delta = e.deltaY;
      if (e.deltaMode === 1) delta *= 16;
      else if (e.deltaMode === 2) delta *= 100;
      delta = clamp(delta, -160, 160);
      const factor = Math.exp(-delta * 0.00135);
      this.zoomTarget = clamp(this.zoomTarget * factor, MIN_ZOOM, MAX_ZOOM);
      this.markManual();
    };
    dom.addEventListener('wheel', this._onWheel, { passive: false });

    dom.addEventListener('dblclick', () => {
      this.reset();
    });

    dom.addEventListener('keydown', (e) => {
      if (!this.enabled) return;
      let used = true;
      switch (e.key) {
        case 'ArrowLeft':
          this.yawOffset += 0.085;
          break;
        case 'ArrowRight':
          this.yawOffset -= 0.085;
          break;
        case 'ArrowUp':
          this.pitchOffset = clamp(
            this.pitchOffset + 0.05,
            MIN_PITCH - this.baseValues().pitch,
            MAX_PITCH - this.baseValues().pitch
          );
          break;
        case 'ArrowDown':
          this.pitchOffset = clamp(
            this.pitchOffset - 0.05,
            MIN_PITCH - this.baseValues().pitch,
            MAX_PITCH - this.baseValues().pitch
          );
          break;
        case '+':
        case '=':
          this.zoomBy(1.09);
          break;
        case '-':
        case '_':
          this.zoomBy(1 / 1.09);
          break;
        default:
          used = false;
      }
      if (used) {
        e.preventDefault();
        this.markManual();
      }
    });
  }

  update(dt, elapsed) {
    this.time = elapsed;
    if (!this.enabled) return;
    const base = this.baseValues();
    const portrait = this._portrait();

    this.zoom = damp(this.zoom, this.zoomTarget, 3.4, dt);
    const baseFov = base.fov;
    const fov = clamp(
      THREE.MathUtils.radToDeg(
        2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(baseFov) / 2) / this.zoom)
      ),
      8,
      86
    );

    // 未被用户接管时，摄像机会进行几乎察觉不到的呼吸式漂移
    let driftYaw = 0;
    let driftPitch = 0;
    if (!this.manual) {
      driftYaw = Math.sin(elapsed * 0.083) * 0.010 + Math.sin(elapsed * 0.037 + 1.2) * 0.004;
      driftPitch = Math.sin(elapsed * 0.061 + 2.1) * 0.0035;
    }

    const targetLambda = this.preset === 'follow' ? 2.6 : 3.0;
    this.cur.target.lerp(base.target, 1 - Math.exp(-targetLambda * dt));
    this.cur.yaw = dampAngle(
      this.cur.yaw,
      base.yaw + this.yawOffset + driftYaw,
      3.4,
      dt
    );
    const wantedPitch = clamp(base.pitch + this.pitchOffset + driftPitch, MIN_PITCH, MAX_PITCH);
    this.cur.pitch = damp(this.cur.pitch, wantedPitch, 3.2, dt);
    this.cur.distance = damp(this.cur.distance, base.distance, 2.6, dt);
    this.cur.fov = damp(this.cur.fov, fov, 4.0, dt);

    const p = this.cur;
    this.camera.position.set(
      p.target.x + Math.sin(p.yaw) * Math.cos(p.pitch) * p.distance,
      p.target.y + Math.sin(p.pitch) * p.distance,
      p.target.z + Math.cos(p.yaw) * Math.cos(p.pitch) * p.distance
    );
    this.camera.lookAt(p.target);
    if (Math.abs(this.camera.fov - p.fov) > 0.001) {
      this.camera.fov = p.fov;
      this.camera.updateProjectionMatrix();
    }
  }

  resize(w, h) {
    this.aspect = w / h;
    this.camera.aspect = this.aspect;
    this.camera.updateProjectionMatrix();
  }

  getState() {
    return {
      preset: this.preset,
      yaw: this.cur.yaw,
      pitch: this.cur.pitch,
      distance: this.cur.distance,
      fov: this.cur.fov,
      zoom: this.zoom,
      manual: this.manual,
    };
  }
}
