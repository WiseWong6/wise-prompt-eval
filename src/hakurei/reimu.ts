import * as THREE from 'three';
import { Materials } from './materials';
import { createToonMaterial, SharedUniforms } from './toon';
import { markSkipNormal } from './helpers';
import { GroundLitter } from './nature';

type Phase = 'idle' | 'sweep' | 'pause' | 'jumpPrep' | 'jumpAir' | 'jumpLand';
type LegMode = 'stand' | 'crouch' | 'tuck';

interface Pose {
  upperX: number;
  upperY: number;
  legMode: LegMode;
  skirtSway: number;
  bowSway: number;
  blink: boolean;
  hands: Array<[number, number]>;
  broomHead: [number, number];
  lean: number;
}

const FW = 76;
const FH = 88;
const SCALE = 4;
const PLANE_HEIGHT = 1.9;
const PLANE_WIDTH = (PLANE_HEIGHT * FW) / FH;

const C = {
  outline: '#392d35',
  hair: '#563b44',
  hairLight: '#77545d',
  hairDark: '#3c2a32',
  skin: '#f1d5ba',
  skinShade: '#ddb69b',
  red: '#c45153',
  redDark: '#9a383d',
  redLight: '#db6b69',
  bowRed: '#d25560',
  bowDark: '#8c343e',
  bowLight: '#ee838a',
  white: '#f4ecdb',
  whiteShade: '#d8cab3',
  gold: '#d4ad5e',
  eye: '#3a2933',
  mouth: '#a3585d',
  blush: '#dd9e92',
  shoe: '#af4045',
  sock: '#f2ebdd',
  straw: '#c8a978',
  strawDark: '#a2814e',
  wood: '#8d6546',
  woodDark: '#6c4a36',
};

function clamp(v: number, a: number, b: number): number {
  return Math.max(a, Math.min(b, v));
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export class Reimu {
  readonly root = new THREE.Group();
  readonly sprite: THREE.Mesh;
  readonly shadow: THREE.Mesh;
  readonly landingRing: THREE.Mesh;
  readonly dust: THREE.Sprite[] = [];
  readonly dustState: Array<{ life: number; max: number; vx: number; vy: number; vz: number; base: number }> = [];
  private artCanvas: HTMLCanvasElement;
  private artCtx: CanvasRenderingContext2D;
  private tintCanvas: HTMLCanvasElement;
  private tintCtx: CanvasRenderingContext2D;
  private finalCanvas: HTMLCanvasElement;
  private finalCtx: CanvasRenderingContext2D;
  private displayCanvas: HTMLCanvasElement;
  private displayCtx: CanvasRenderingContext2D;
  private texture: THREE.CanvasTexture;
  private material: THREE.MeshLambertMaterial;
  private shadowMat: THREE.MeshBasicMaterial;
  private ringMat: THREE.MeshBasicMaterial;
  private spots: Array<{ x: number; z: number }>;
  private spotIndex = 0;
  private phase: Phase = 'idle';
  private phaseT = 0;
  private strokeDuration = 0.8;
  private round = 0;
  private facing: 1 | -1 = 1;
  private jumpFrom = new THREE.Vector3();
  private jumpTo = new THREE.Vector3();
  private jumpGroundFrom = 0;
  private jumpGroundTo = 0;
  private jumpHeight = 0;
  private lastFrameKey = '';
  private texTimer = 0;
  private pushTimer = 0;
  private time = 0;
  private getGround: (x: number, z: number) => number;
  private litter: GroundLitter;
  private dustPool = 12;
  private dustIndex = 0;

  constructor(
    scene: THREE.Scene,
    mats: Materials,
    shared: SharedUniforms,
    getGround: (x: number, z: number) => number,
    litter: GroundLitter
  ) {
    this.getGround = getGround;
    this.litter = litter;
    this.spots = [
      { x: 3.9, z: 4.15 },
      { x: 4.35, z: 2.95 },
      { x: 2.95, z: 3.35 },
      { x: 3.55, z: 5.7 },
      { x: 2.65, z: 5.9 },
      { x: 4.25, z: 5.25 },
    ];

    this.artCanvas = document.createElement('canvas');
    this.artCanvas.width = FW;
    this.artCanvas.height = FH;
    this.artCtx = this.artCanvas.getContext('2d')!;
    this.artCtx.imageSmoothingEnabled = false;

    this.tintCanvas = document.createElement('canvas');
    this.tintCanvas.width = FW;
    this.tintCanvas.height = FH;
    this.tintCtx = this.tintCanvas.getContext('2d')!;

    this.finalCanvas = document.createElement('canvas');
    this.finalCanvas.width = FW;
    this.finalCanvas.height = FH;
    this.finalCtx = this.finalCanvas.getContext('2d')!;
    this.finalCtx.imageSmoothingEnabled = false;

    this.displayCanvas = document.createElement('canvas');
    this.displayCanvas.width = FW * SCALE;
    this.displayCanvas.height = FH * SCALE;
    this.displayCtx = this.displayCanvas.getContext('2d')!;
    this.displayCtx.imageSmoothingEnabled = false;

    this.texture = new THREE.CanvasTexture(this.displayCanvas);
    this.texture.magFilter = THREE.NearestFilter;
    this.texture.minFilter = THREE.NearestFilter;
    this.texture.generateMipmaps = false;
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.needsUpdate = true;

    this.material = createToonMaterial(shared, {
      map: this.texture,
      transparent: true,
      alphaTest: 0.22,
      side: THREE.DoubleSide,
      rimStrength: 0.035,
      coolShadow: 0.06,
      interiorLift: 0.14,
      emissive: 0x181112,
      emissiveIntensity: 0.2,
    });
    this.material.depthWrite = true;
    this.material.depthTest = true;

    const plane = new THREE.PlaneGeometry(PLANE_WIDTH, PLANE_HEIGHT);
    this.sprite = new THREE.Mesh(plane, this.material);
    this.sprite.position.y = PLANE_HEIGHT / 2;
    this.sprite.castShadow = false;
    this.sprite.receiveShadow = false;
    this.sprite.frustumCulled = false;
    this.root.add(this.sprite);
    scene.add(this.root);
    markSkipNormal(this.root);

    // Grounded blob shadow, deliberately separate from the lit sprite.
    this.shadowMat = mats.blobShadow.clone();
    this.shadowMat.opacity = 0.56;
    this.shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.22, 0.8), this.shadowMat);
    this.shadow.rotation.x = -Math.PI / 2;
    this.shadow.renderOrder = 2;
    this.shadow.layers.set(1);
    scene.add(this.shadow);

    // Small landing ring, barely visible.
    this.ringMat = new THREE.MeshBasicMaterial({
      color: 0xffe7b9,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.landingRing = new THREE.Mesh(new THREE.RingGeometry(0.28, 0.34, 24), this.ringMat);
    this.landingRing.rotation.x = -Math.PI / 2;
    this.landingRing.layers.set(1);
    this.landingRing.renderOrder = 3;
    scene.add(this.landingRing);

    const dustMap = mats.glow.map;
    for (let i = 0; i < this.dustPool; i++) {
      const mat = new THREE.SpriteMaterial({
        map: dustMap,
        color: 0xd8c8ad,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.NormalBlending,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.layers.set(1);
      sprite.scale.setScalar(0.18);
      sprite.renderOrder = 6;
      scene.add(sprite);
      this.dust.push(sprite);
      this.dustState.push({ life: 0, max: 0.6, vx: 0, vy: 0, vz: 0, base: 0.18 });
    }

    // Initial placement and pose.
    const p = this.spots[0];
    const g = this.getGround(p.x, p.z);
    this.root.position.set(p.x, g, p.z);
    this.shadow.position.set(p.x, g + 0.012, p.z);
    this.redraw(true);

    // Start with a short breathing beat, then sweep.
    this.phase = 'idle';
    this.phaseT = 0;
  }

  update(time: number, dt: number, camera: THREE.Camera): void {
    this.time = time;
    this.phaseT += dt;
    let jumpOffset = 0;
    let targetGround = this.getGround(this.root.position.x, this.root.position.z);

    if (this.phase === 'idle') {
      if (this.phaseT > 1.05) {
        this.phase = 'sweep';
        this.phaseT = 0;
        this.round = 0;
      }
    } else if (this.phase === 'sweep') {
      const stroke = Math.min(2, Math.floor(this.phaseT / this.strokeDuration));
      if (this.phaseT > this.strokeDuration * 3) {
        this.phase = 'pause';
        this.phaseT = 0;
        this.facing = (this.facing * -1) as 1 | -1;
      }
      // Broom physically nudges the leaf litter during the low arc of each stroke.
      if (this.phase === 'sweep') {
        const local = this.phaseT - stroke * this.strokeDuration;
        const p = local / this.strokeDuration;
        if (p > 0.18 && p < 0.84) {
          this.pushTimer += dt;
          if (this.pushTimer > 0.075) {
            this.pushTimer = 0;
            const tipX = this.root.position.x + this.facing * 1.02;
            const tipZ = this.root.position.z + 0.15;
            this.litter.pushAt(tipX, tipZ, this.facing, 0.16, 1.2, 0.9);
            if (Math.random() < 0.55) this.spawnDust(tipX, tipZ);
          }
        }
      }
    } else if (this.phase === 'pause') {
      if (this.phaseT > (this.round === 0 ? 0.92 : 0.7)) {
        if (this.round === 0) {
          this.round = 1;
          this.phase = 'sweep';
          this.phaseT = 0;
        } else {
          this.beginJump();
        }
      }
    } else if (this.phase === 'jumpPrep') {
      if (this.phaseT > 0.28) {
        this.phase = 'jumpAir';
        this.phaseT = 0;
      }
    } else if (this.phase === 'jumpAir') {
      const p = clamp(this.phaseT / 0.62, 0, 1);
      const e = easeInOutCubic(p);
      this.root.position.x = THREE.MathUtils.lerp(this.jumpFrom.x, this.jumpTo.x, e);
      this.root.position.z = THREE.MathUtils.lerp(this.jumpFrom.z, this.jumpTo.z, e);
      this.jumpHeight = Math.sin(p * Math.PI) * 0.62 + Math.sin(p * Math.PI * 2) * 0.035;
      jumpOffset = Math.max(0, this.jumpHeight);
      targetGround = THREE.MathUtils.lerp(this.jumpGroundFrom, this.jumpGroundTo, e);
      if (p >= 1) {
        this.phase = 'jumpLand';
        this.phaseT = 0;
        this.spotIndex = (this.spotIndex + 1) % this.spots.length;
        this.jumpHeight = 0;
        this.landingRing.position.set(this.root.position.x, targetGround + 0.014, this.root.position.z);
        this.ringMat.opacity = 0.46;
        this.landingRing.scale.setScalar(0.65);
        this.spawnLandingDust();
      }
    } else if (this.phase === 'jumpLand') {
      targetGround = this.getGround(this.root.position.x, this.root.position.z);
      if (this.phaseT > 0.3) {
        this.phase = 'idle';
        this.phaseT = 0;
        this.round = 0;
      }
    }

    // Feet lock to terrain; in the air the root follows the parabolic arc.
    if (this.phase === 'jumpAir') {
      this.root.position.y = this.getGround(this.root.position.x, this.root.position.z) + jumpOffset;
    } else {
      this.root.position.y = this.getGround(this.root.position.x, this.root.position.z);
    }

    // Camera-facing billboard with a tiny lateral lean.
    const dx = camera.position.x - this.root.position.x;
    const dz = camera.position.z - this.root.position.z;
    this.root.rotation.y = Math.atan2(dx, dz);

    // Breathing / weight shift / skirt rhythm, all restrained.
    const breathing = Math.sin(time * 1.65 + 0.4);
    let leanAngle = Math.sin(time * 0.87 + 0.2) * 0.009;
    let squashX = 1 + breathing * 0.006;
    let squashY = 1 - breathing * 0.004;
    if (this.phase === 'sweep') {
      const strokeT = (this.phaseT % this.strokeDuration) / this.strokeDuration;
      leanAngle += Math.sin(strokeT * Math.PI) * 0.028 * this.facing;
      squashX = 1.006;
      squashY = 1.004;
    } else if (this.phase === 'jumpPrep') {
      const p = clamp(this.phaseT / 0.28, 0, 1);
      squashX = 1 + p * 0.09;
      squashY = 1 - p * 0.12;
    } else if (this.phase === 'jumpAir') {
      const p = clamp(this.phaseT / 0.62, 0, 1);
      squashX = 1 - Math.sin(p * Math.PI) * 0.035;
      squashY = 1 + Math.sin(p * Math.PI) * 0.055;
    } else if (this.phase === 'jumpLand') {
      const p = clamp(this.phaseT / 0.3, 0, 1);
      const k = Math.sin(p * Math.PI) * 0.08;
      squashX = 1 + k;
      squashY = 1 - k * 1.15;
    }
    this.root.scale.set(this.facing * squashX, squashY, 1);
    this.root.rotation.z = leanAngle;

    // Shadow stays on the ground and grows softer with jump height.
    const ground = this.getGround(this.root.position.x, this.root.position.z);
    this.shadow.position.set(this.root.position.x, ground + 0.012, this.root.position.z);
    const h = Math.max(0, this.root.position.y - ground);
    this.shadow.scale.setScalar(1 + h * 1.0);
    this.shadowMat.opacity = 0.56 / (1 + h * 1.8);
    this.shadowMat.needsUpdate = true;

    // Landing ring expands and fades.
    if (this.ringMat.opacity > 0.001) {
      this.ringMat.opacity = Math.max(0, this.ringMat.opacity - dt * 1.2);
      this.landingRing.scale.multiplyScalar(1 + dt * 2.2);
      this.landingRing.position.y = this.getGround(this.landingRing.position.x, this.landingRing.position.z) + 0.014;
    }

    this.updateDust(dt);
    this.redraw(false);
  }

  private beginJump(): void {
    this.phase = 'jumpPrep';
    this.phaseT = 0;
    this.jumpFrom.copy(this.root.position);
    const next = this.spots[(this.spotIndex + 1) % this.spots.length];
    this.jumpTo.set(next.x, 0, next.z);
    this.jumpGroundFrom = this.getGround(this.jumpFrom.x, this.jumpFrom.z);
    this.jumpGroundTo = this.getGround(next.x, next.z);
    const travel = next.x - this.jumpFrom.x;
    if (Math.abs(travel) > 0.08) this.facing = travel > 0 ? 1 : -1;
    this.jumpHeight = 0;
    this.phaseT = 0;
  }

  private spawnDust(x: number, z: number): void {
    const index = this.dustIndex++ % this.dustPool;
    const sprite = this.dust[index];
    const state = this.dustState[index];
    const g = this.getGround(x, z);
    sprite.position.set(x + (Math.random() - 0.5) * 0.2, g + 0.07, z + (Math.random() - 0.5) * 0.16);
    sprite.scale.setScalar(0.1 + Math.random() * 0.1);
    state.life = 0;
    state.max = 0.45 + Math.random() * 0.3;
    state.vx = (Math.random() - 0.5) * 0.3;
    state.vy = 0.2 + Math.random() * 0.25;
    state.vz = (Math.random() - 0.5) * 0.25;
    (sprite.material as THREE.SpriteMaterial).opacity = 0.3;
    state.base = 0.18;
  }

  private spawnLandingDust(): void {
    for (let i = 0; i < 5; i++) {
      this.spawnDust(this.root.position.x + (Math.random() - 0.5) * 0.4, this.root.position.z + (Math.random() - 0.5) * 0.35);
    }
  }

  private updateDust(dt: number): void {
    for (let i = 0; i < this.dust.length; i++) {
      const state = this.dustState[i];
      if (state.life >= state.max) {
        (this.dust[i].material as THREE.SpriteMaterial).opacity = 0;
        continue;
      }
      state.life += dt;
      const t = state.life / state.max;
      this.dust[i].position.x += state.vx * dt;
      this.dust[i].position.y += state.vy * dt;
      this.dust[i].position.z += state.vz * dt;
      state.vy -= 0.25 * dt;
      const scale = state.base + t * 0.3;
      this.dust[i].scale.setScalar(scale);
      (this.dust[i].material as THREE.SpriteMaterial).opacity = (1 - t) * 0.27;
    }
  }

  private getPose(): Pose {
    const bob = Math.sin(this.time * 1.65 + 0.4) >= 0 ? 0 : 1;
    const sway = Math.sin(this.time * 1.2) >= 0 ? 1 : -1;
    const blink = this.phase === 'idle' && (this.time % 4.9) > 4.64;
    if (this.phase === 'sweep') {
      const stroke = Math.min(2, Math.floor(this.phaseT / this.strokeDuration));
      const local = (this.phaseT - stroke * this.strokeDuration) / this.strokeDuration;
      let frame = 0;
      if (local < 0.22) frame = 0;
      else if (local < 0.5) frame = 1;
      else if (local < 0.76) frame = 2;
      else frame = 3;
      const poses: Pose[] = [
        {
          upperX: -1,
          upperY: 0,
          legMode: 'stand',
          skirtSway: -1,
          bowSway: -1,
          blink: false,
          hands: [[22, 54], [52, 51]],
          broomHead: [62, 73],
          lean: -1,
        },
        {
          upperX: 1,
          upperY: 0,
          legMode: 'stand',
          skirtSway: 1,
          bowSway: 1,
          blink: false,
          hands: [[23, 56], [55, 54]],
          broomHead: [66, 75],
          lean: 2,
        },
        {
          upperX: 2,
          upperY: 1,
          legMode: 'stand',
          skirtSway: 1,
          bowSway: 1,
          blink: false,
          hands: [[24, 57], [51, 60]],
          broomHead: [60, 76],
          lean: 3,
        },
        {
          upperX: 1,
          upperY: 0,
          legMode: 'stand',
          skirtSway: 0,
          bowSway: 0,
          blink: false,
          hands: [[22, 54], [53, 57]],
          broomHead: [63, 74],
          lean: 1,
        },
      ];
      return poses[frame];
    }
    if (this.phase === 'jumpPrep') {
      return {
        upperX: 0,
        upperY: 1,
        legMode: 'crouch',
        skirtSway: 0,
        bowSway: -1,
        blink: false,
        hands: [[23, 55], [52, 56]],
        broomHead: [62, 73],
        lean: 0,
      };
    }
    if (this.phase === 'jumpAir') {
      return {
        upperX: 0,
        upperY: -1,
        legMode: 'tuck',
        skirtSway: 0,
        bowSway: 1,
        blink: false,
        hands: [[24, 50], [49, 51]],
        broomHead: [60, 68],
        lean: 0,
      };
    }
    if (this.phase === 'jumpLand') {
      return {
        upperX: 0,
        upperY: 2,
        legMode: 'crouch',
        skirtSway: 1,
        bowSway: 1,
        blink: false,
        hands: [[23, 57], [51, 58]],
        broomHead: [62, 74],
        lean: 0,
      };
    }
    // Idle breathing frames.
    return {
      upperX: 0,
      upperY: bob,
      legMode: 'stand',
      skirtSway: sway,
      bowSway: sway,
      blink,
      hands: [[22, 55], [52, 55]],
      broomHead: [63, 72],
      lean: 0,
    };
  }

  private redraw(force: boolean): void {
    const pose = this.getPose();
    const phaseKey = this.phase === 'sweep' ? Math.floor(this.phaseT / this.strokeDuration) : 0;
    const key = `${this.phase}-${phaseKey}-${pose.upperY}-${pose.skirtSway}-${pose.bowSway}-${pose.blink ? 1 : 0}`;
    if (!force && key === this.lastFrameKey) return;
    this.lastFrameKey = key;
    const ctx = this.artCtx;
    ctx.clearRect(0, 0, FW, FH);
    this.drawArt(pose);
    this.compose();
    this.texture.needsUpdate = true;
  }

  private drawArt(p: Pose): void {
    const ctx = this.artCtx;
    const ux = p.upperX;
    const uy = p.upperY;
    const r = (x: number, y: number, w: number, h: number, color: string) => {
      ctx.fillStyle = color;
      ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
    };
    const line = (x0: number, y0: number, x1: number, y1: number, thick: number, color: string) => {
      ctx.fillStyle = color;
      const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
      for (let i = 0; i <= steps; i++) {
        const t = steps === 0 ? 0 : i / steps;
        const x = Math.round(THREE.MathUtils.lerp(x0, x1, t));
        const y = Math.round(THREE.MathUtils.lerp(y0, y1, t));
        ctx.fillRect(x - Math.floor(thick / 2), y - Math.floor(thick / 2), thick, thick);
      }
    };
    const trap = (
      y0: number,
      y1: number,
      xTop: number,
      wTop: number,
      xBottom: number,
      wBottom: number,
      color: string
    ) => {
      ctx.fillStyle = color;
      const rows = Math.max(1, Math.round(y1 - y0));
      for (let i = 0; i < rows; i++) {
        const t = rows <= 1 ? 0 : i / (rows - 1);
        const x = Math.round(THREE.MathUtils.lerp(xTop, xBottom, t));
        const w = Math.round(THREE.MathUtils.lerp(wTop, wBottom, t));
        ctx.fillRect(x, Math.round(y0) + i, Math.max(1, w), 1);
      }
    };

    // Back hair and long side locks.
    r(21, 14 + uy, 30, 29, C.hairDark);
    r(19, 20 + uy, 34, 18, C.hairDark);
    r(18, 25 + uy, 5, 25, C.hairDark);
    r(51, 24 + uy, 5, 26, C.hairDark);
    r(23, 13 + uy, 26, 5, C.hair);
    r(20, 18 + uy, 6, 25, C.hair);
    r(50, 18 + uy, 5, 26, C.hair);
    // Bow tails behind the head.
    r(46, 17 + uy, 4, 10, C.redDark);
    r(57, 16 + uy, 3, 9, C.redDark);

    // Legs and shoes. Feet stay pinned to the sprite bottom except in the air.
    if (p.legMode === 'tuck') {
      r(29, 69, 5, 7, C.sock);
      r(38, 69, 5, 7, C.sock);
      r(27, 76, 8, 5, C.shoe);
      r(37, 76, 8, 5, C.shoe);
      r(27, 80, 8, 1, C.redDark);
      r(37, 80, 8, 1, C.redDark);
    } else {
      const crouch = p.legMode === 'crouch' ? 3 : 0;
      r(29, 71 + crouch, 5, 9 - crouch, C.sock);
      r(38, 71 + crouch, 5, 9 - crouch, C.sock);
      r(27, 80, 8, 5, C.shoe);
      r(37, 80, 8, 5, C.shoe);
      r(27, 85, 8, 1, C.redDark);
      r(37, 85, 8, 1, C.redDark);
      r(30, 82, 2, 1, C.whiteShade);
      r(40, 82, 2, 1, C.whiteShade);
    }

    // Flared red skirt with a clean white hem.
    const skirtTop = 52 + uy;
    const skirtBottom = (p.legMode === 'crouch' ? 72 : 70) + uy;
    const sway = p.skirtSway;
    trap(skirtTop, skirtBottom, 27 + ux, 18, 21 + ux + sway, 29, C.red);
    trap(skirtBottom - 3, skirtBottom, 22 + ux + sway, 27, 21 + ux + sway, 29, C.white);
    r(30 + ux, skirtTop + 5, 2, skirtBottom - skirtTop - 8, C.redDark);
    r(43 + ux, skirtTop + 8, 1, skirtBottom - skirtTop - 11, C.redLight);
    r(36 + ux + sway, skirtBottom - 2, 6, 1, C.whiteShade);

    // White detached sleeves are placed at the sides, before the torso, so the
    // red miko vest remains legible instead of being swallowed by white cloth.
    const [leftHandX, leftHandY] = p.hands[0];
    const [rightHandX, rightHandY] = p.hands[1];
    const leftShoulderX = 28 + ux;
    const rightShoulderX = 44 + ux;
    const shoulderY = 43 + uy;
    line(leftShoulderX, shoulderY, leftHandX, leftHandY, 4, C.white);
    line(leftShoulderX, shoulderY + 1, leftHandX, leftHandY + 1, 1, C.whiteShade);
    line(rightShoulderX, shoulderY, rightHandX, rightHandY, 5, C.white);
    line(rightShoulderX, shoulderY + 1, rightHandX, rightHandY + 1, 1, C.whiteShade);
    // Wide cuff blocks.
    r(leftShoulderX - 1, shoulderY - 1, 5, 3, C.white);
    r(rightShoulderX - 2, shoulderY - 1, 6, 3, C.white);

    // Torso / red vest with white trim, collar and yellow ascot.
    trap(41 + uy, 54 + uy, 29 + ux, 15, 27 + ux, 19, C.red);
    r(29 + ux, 41 + uy, 15, 3, C.white);
    r(28 + ux, 44 + uy, 2, 8, C.white);
    r(43 + ux, 44 + uy, 2, 8, C.white);
    r(35 + ux, 42 + uy, 3, 4, C.gold);
    r(36 + ux, 46 + uy, 2, 4, C.gold);
    r(29 + ux, 45 + uy, 2, 7, C.redDark);
    r(41 + ux, 45 + uy, 2, 7, C.redLight);

    // Head and ears.
    r(24, 22 + uy, 24, 15, C.skin);
    r(26, 37 + uy, 20, 3, C.skin);
    r(30, 40 + uy, 12, 2, C.skin);
    r(23, 28 + uy, 2, 5, C.skinShade);
    r(47, 28 + uy, 2, 5, C.skinShade);
    r(30, 40 + uy, 12, 2, C.skinShade);

    // Stepped fringe.
    r(22, 18 + uy, 28, 4, C.hair);
    r(23, 22 + uy, 6, 6, C.hair);
    r(30, 20 + uy, 4, 5, C.hair);
    r(36, 22 + uy, 5, 5, C.hair);
    r(43, 20 + uy, 7, 8, C.hair);
    r(26, 23 + uy, 3, 3, C.hair);
    r(25, 16 + uy, 12, 2, C.hairLight);
    r(38, 17 + uy, 6, 1, C.hairLight);
    r(19, 24 + uy, 4, 17, C.hair);
    r(50, 24 + uy, 3, 18, C.hair);
    r(20, 44 + uy, 2, 7, C.hairDark);
    r(51, 42 + uy, 2, 8, C.hairDark);

    // Face details.
    if (p.blink) {
      r(29, 31 + uy, 4, 1, C.eye);
      r(40, 31 + uy, 4, 1, C.eye);
    } else {
      r(29, 29 + uy, 4, 5, C.eye);
      r(40, 29 + uy, 4, 5, C.eye);
      r(30, 30 + uy, 1, 2, '#f9f2e4');
      r(41, 30 + uy, 1, 2, '#f9f2e4');
      r(32, 32 + uy, 1, 1, '#6d4952');
      r(43, 32 + uy, 1, 1, '#6d4952');
    }
    r(35, 36 + uy, 3, 1, C.mouth);
    r(25, 35 + uy, 3, 1, C.blush);
    r(45, 35 + uy, 3, 1, C.blush);
    // Small white collar bow.
    r(33, 41 + uy, 2, 2, C.white);
    r(38, 41 + uy, 2, 2, C.white);

    // Huge candy-red bow, built from stepped pixel loops so it reads as a bow
    // instead of a rectangular red block.
    const bx = p.bowSway;
    const by = uy;
    // Dark backing + bright center gives each loop a readable edge even when
    // the sprite is seen over the shrine's vermilion pillars.
    // left loop
    r(43 + bx, 4 + by, 9, 4, C.bowDark);
    r(41 + bx, 6 + by, 14, 8, C.bowDark);
    r(43 + bx, 13 + by, 10, 5, C.bowDark);
    r(47 + bx, 17 + by, 5, 2, C.bowDark);
    r(45 + bx, 6 + by, 7, 2, C.bowRed);
    r(43 + bx, 8 + by, 11, 5, C.bowRed);
    r(45 + bx, 13 + by, 8, 3, C.bowRed);
    // right loop
    r(60 + bx, 4 + by, 9, 4, C.bowDark);
    r(63 + bx, 6 + by, 11, 8, C.bowDark);
    r(62 + bx, 13 + by, 10, 5, C.bowDark);
    r(63 + bx, 17 + by, 5, 2, C.bowDark);
    r(62 + bx, 6 + by, 8, 2, C.bowRed);
    r(63 + bx, 8 + by, 9, 5, C.bowRed);
    r(63 + bx, 13 + by, 7, 3, C.bowRed);
    // knot
    r(53 + bx, 8 + by, 8, 9, C.bowDark);
    r(54 + bx, 9 + by, 6, 7, C.bowRed);
    r(55 + bx, 10 + by, 4, 4, C.bowLight);
    r(44 + bx, 5 + by, 3, 1, C.bowLight);
    r(63 + bx, 5 + by, 3, 1, C.bowLight);
    r(47 + bx, 18 + by, 5, 6, C.bowDark);
    r(58 + bx, 18 + by, 4, 5, C.bowDark);

    // Broom: handle from the right hand to a broad straw head on the ground.
    const bristleBottom = p.legMode === 'tuck' ? 80 : 84;
    line(rightHandX, rightHandY, p.broomHead[0], p.broomHead[1], 3, C.woodDark);
    line(rightHandX, rightHandY - 1, p.broomHead[0], p.broomHead[1] - 1, 1, C.wood);
    r(p.broomHead[0] - 3, p.broomHead[1] - 3, 7, 5, C.redDark);
    trap(p.broomHead[1], bristleBottom, p.broomHead[0] - 4, 8, p.broomHead[0] - 9, 20, C.straw);
    for (let i = 0; i < 9; i++) {
      const t = i / 8;
      const tipX = p.broomHead[0] - 8 + t * 18;
      const color = i % 2 === 0 ? C.strawDark : '#b8965f';
      line(p.broomHead[0] - 2 + t * 4, p.broomHead[1] + 1, tipX, bristleBottom, 1, color);
    }
    r(p.broomHead[0] - 4, p.broomHead[1] + 1, 9, 3, C.redDark);
    r(p.broomHead[0] - 3, p.broomHead[1] + 4, 7, 1, C.strawDark);

    // Hands and red wrist ribbons.
    r(leftHandX - 1, leftHandY - 1, 4, 4, C.skin);
    r(leftHandX - 1, leftHandY + 2, 4, 1, C.skinShade);
    r(rightHandX - 1, rightHandY - 1, 4, 4, C.skin);
    r(rightHandX - 1, rightHandY + 2, 4, 1, C.skinShade);
    const leftCuffX = THREE.MathUtils.lerp(leftShoulderX, leftHandX, 0.8);
    const leftCuffY = THREE.MathUtils.lerp(shoulderY, leftHandY, 0.8);
    r(leftCuffX - 2, leftCuffY - 1, 4, 2, C.redDark);
    const rightCuffX = THREE.MathUtils.lerp(rightShoulderX, rightHandX, 0.8);
    const rightCuffY = THREE.MathUtils.lerp(shoulderY, rightHandY, 0.8);
    r(rightCuffX - 2, rightCuffY - 1, 4, 2, C.redDark);
  }

  private compose(): void {
    const tint = this.tintCtx;
    tint.clearRect(0, 0, FW, FH);
    tint.drawImage(this.artCanvas, 0, 0);
    tint.globalCompositeOperation = 'source-in';
    tint.fillStyle = C.outline;
    tint.fillRect(0, 0, FW, FH);
    tint.globalCompositeOperation = 'source-over';
    tint.globalAlpha = 1;

    const final = this.finalCtx;
    final.clearRect(0, 0, FW, FH);
    final.globalAlpha = 0.62;
    for (const [dx, dy] of [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ] as Array<[number, number]>) {
      final.drawImage(this.tintCanvas, dx, dy);
    }
    final.globalAlpha = 0.12;
    for (const [dx, dy] of [
      [-2, 0],
      [2, 0],
      [0, -2],
      [0, 2],
    ] as Array<[number, number]>) {
      final.drawImage(this.tintCanvas, dx, dy);
    }
    final.globalAlpha = 1;
    final.drawImage(this.artCanvas, 0, 0);

    this.displayCtx.clearRect(0, 0, FW * SCALE, FH * SCALE);
    this.displayCtx.imageSmoothingEnabled = false;
    this.displayCtx.drawImage(this.finalCanvas, 0, 0, FW * SCALE, FH * SCALE);
  }
}
