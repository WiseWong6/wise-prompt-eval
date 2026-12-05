import * as THREE from 'three';
import { GlowSpot, SteamEmitter } from './config';
import { MarketTextures } from './textures';
import { SwayItem } from './carts';

function srgb(c: number): string {
  return String(c);
}

const GLOW_VERT = /* glsl */ `
  attribute float aSize;
  attribute vec3 aColor;
  attribute float aStrength;
  attribute float aPhase;
  uniform float uTime;
  uniform float uPixelScale;
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    float flicker = 0.84 + 0.12 * sin(uTime * 1.7 + aPhase * 2.3) + 0.04 * sin(uTime * 6.1 + aPhase * 4.7);
    float breathe = 0.92 + 0.08 * sin(uTime * 0.32 + aPhase);
    vAlpha = aStrength * flicker * breathe;
    vColor = aColor;
    gl_PointSize = clamp(aSize * uPixelScale / max(0.35, -mv.z), 1.0, 260.0);
    gl_Position = projectionMatrix * mv;
  }
`;

const GLOW_FRAG = /* glsl */ `
  uniform sampler2D uMap;
  varying vec3 vColor;
  varying float vAlpha;

  vec3 linearToSrgb(vec3 col) {
    vec3 lo = col * 12.92;
    vec3 hi = 1.055 * pow(max(col, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055;
    return mix(lo, hi, step(vec3(0.0031308), col));
  }

  void main() {
    vec4 tex = texture2D(uMap, gl_PointCoord);
    float alpha = tex.a * vAlpha;
    if (alpha < 0.003) discard;
    vec3 color = linearToSrgb(vColor * 1.12);
    gl_FragColor = vec4(color * tex.rgb, alpha);
  }
`;

export class GlowField {
  readonly mesh: THREE.Points;
  private material: THREE.ShaderMaterial;

  constructor(spots: GlowSpot[], tex: MarketTextures) {
    const n = Math.max(1, spots.length);
    const positions = new Float32Array(n * 3);
    const colors = new Float32Array(n * 3);
    const sizes = new Float32Array(n);
    const strengths = new Float32Array(n);
    const phases = new Float32Array(n);
    const c = new THREE.Color();
    spots.forEach((s, i) => {
      positions[i * 3] = s.x;
      positions[i * 3 + 1] = s.y;
      positions[i * 3 + 2] = s.z;
      c.set(s.color);
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
      sizes[i] = s.size;
      strengths[i] = s.strength;
      phases[i] = s.phase;
    });

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geo.setAttribute('aStrength', new THREE.BufferAttribute(strengths, 1));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    geo.computeBoundingSphere();

    this.material = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uPixelScale: { value: 1400 },
        uMap: { value: tex.glow }
      },
      vertexShader: GLOW_VERT,
      fragmentShader: GLOW_FRAG,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthTest: false,
      depthWrite: false
    });
    this.mesh = new THREE.Points(geo, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 20;
    this.mesh.layers.set(1);
    this.mesh.name = 'glow-field';
  }

  setPixelScale(scale: number): void {
    this.material.uniforms.uPixelScale.value = scale;
  }

  update(time: number): void {
    this.material.uniforms.uTime.value = time;
  }
}

interface GroundSpot {
  x: number;
  z: number;
  w: number;
  d: number;
  color: number;
  strength: number;
  phase: number;
}

const GROUND_VERT = /* glsl */ `
  attribute vec3 aColor;
  attribute float aStrength;
  attribute float aPhase;
  varying vec2 vUv;
  varying vec3 vColor;
  varying float vStrength;
  varying float vPhase;

  void main() {
    vUv = uv;
    vColor = aColor;
    vStrength = aStrength;
    vPhase = aPhase;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const GROUND_FRAG = /* glsl */ `
  uniform float uTime;
  varying vec2 vUv;
  varying vec3 vColor;
  varying float vStrength;
  varying float vPhase;

  vec3 linearToSrgb(vec3 col) {
    vec3 lo = col * 12.92;
    vec3 hi = 1.055 * pow(max(col, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055;
    return mix(lo, hi, step(vec3(0.0031308), col));
  }

  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    // 光池的低频呼吸与漂移，像有人在灯下走过
    p.x += 0.055 * sin(uTime * 0.17 + vPhase * 1.7);
    p.y += 0.04 * cos(uTime * 0.13 + vPhase * 2.1);
    float d = length(p * vec2(1.0, 0.84));
    float radial = smoothstep(1.0, 0.02, d);
    radial = pow(radial, 1.7);
    float pulse = 0.82 + 0.18 * sin(uTime * 0.24 + vPhase * 2.4);
    vec3 color = linearToSrgb(vColor * (radial * vStrength * pulse));
    gl_FragColor = vec4(color, radial * vStrength * pulse * 1.1);
  }
`;

export class GroundGlowField {
  readonly mesh: THREE.Mesh;
  private material: THREE.ShaderMaterial;

  constructor(spots: GroundSpot[]) {
    const geos: THREE.BufferGeometry[] = [];
    const c = new THREE.Color();
    for (const s of spots) {
      const g = new THREE.PlaneGeometry(s.w, s.d, 1, 1);
      g.rotateX(-Math.PI / 2);
      g.translate(s.x, 0.055, s.z);
      c.set(s.color);
      const n = g.attributes.position.count;
      const colors = new Float32Array(n * 3);
      const strengths = new Float32Array(n);
      const phases = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        colors[i * 3] = c.r;
        colors[i * 3 + 1] = c.g;
        colors[i * 3 + 2] = c.b;
        strengths[i] = s.strength;
        phases[i] = s.phase;
      }
      g.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
      g.setAttribute('aStrength', new THREE.BufferAttribute(strengths, 1));
      g.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
      geos.push(g);
    }
    const merged = mergeSimple(geos);
    this.material = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 } },
      vertexShader: GROUND_VERT,
      fragmentShader: GROUND_FRAG,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthTest: false,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    this.mesh = new THREE.Mesh(merged, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 10;
    this.mesh.layers.set(1);
    this.mesh.name = 'ground-glows';
  }

  update(time: number): void {
    this.material.uniforms.uTime.value = time;
  }
}

function mergeSimple(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  // 所有四边形属性一致，直接拼接，避免把 BufferGeometryUtils 带进热路径
  let total = 0;
  for (const g of geos) total += g.attributes.position.count;
  const positions = new Float32Array(total * 3);
  const uvs = new Float32Array(total * 2);
  const colors = new Float32Array(total * 3);
  const strengths = new Float32Array(total);
  const phases = new Float32Array(total);
  const indices: number[] = [];
  let vOff = 0;
  for (const g of geos) {
    const p = g.attributes.position;
    const uv = g.attributes.uv as THREE.BufferAttribute;
    const col = g.attributes.aColor as THREE.BufferAttribute;
    const st = g.attributes.aStrength as THREE.BufferAttribute;
    const ph = g.attributes.aPhase as THREE.BufferAttribute;
    positions.set(p.array as Float32Array, vOff * 3);
    uvs.set(uv.array as Float32Array, vOff * 2);
    colors.set(col.array as Float32Array, vOff * 3);
    strengths.set(st.array as Float32Array, vOff);
    phases.set(ph.array as Float32Array, vOff);
    const idx = g.index;
    if (idx) {
      for (let i = 0; i < idx.count; i++) indices.push(idx.getX(i) + vOff);
    } else {
      for (let i = 0; i < p.count; i++) indices.push(i + vOff);
    }
    vOff += p.count;
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  out.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
  out.setAttribute('aStrength', new THREE.BufferAttribute(strengths, 1));
  out.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
  out.setIndex(indices);
  out.computeBoundingSphere();
  return out;
}

interface Particle {
  alive: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  life: number;
  size: number;
  seed: number;
  color: THREE.Color;
}

const PARTICLE_VERT = /* glsl */ `
  attribute float aSize;
  attribute float aAlpha;
  attribute vec3 aColor;
  uniform float uPixelScale;
  varying float vAlpha;
  varying vec3 vColor;

  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vAlpha = aAlpha;
    vColor = aColor;
    gl_PointSize = clamp(aSize * uPixelScale / max(0.35, -mv.z), 1.0, 190.0);
    gl_Position = projectionMatrix * mv;
  }
`;

const PARTICLE_FRAG = /* glsl */ `
  varying float vAlpha;
  varying vec3 vColor;

  vec3 linearToSrgb(vec3 col) {
    vec3 lo = col * 12.92;
    vec3 hi = 1.055 * pow(max(col, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055;
    return mix(lo, hi, step(vec3(0.0031308), col));
  }

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }

  void main() {
    vec2 p = gl_PointCoord - 0.5;
    float d = length(p) * 2.0;
    // 手绘感的软圆：中心亮，边缘碎一点
    float soft = smoothstep(1.0, 0.05, d);
    soft *= 0.82 + 0.18 * hash(floor(gl_PointCoord * 13.0));
    float a = soft * vAlpha;
    if (a < 0.004) discard;
    gl_FragColor = vec4(linearToSrgb(vColor * (0.9 + soft * 0.2)), a);
  }
`;

class ParticleField {
  readonly mesh: THREE.Points;
  private material: THREE.ShaderMaterial;
  private particles: Particle[] = [];
  private emitters: SteamEmitter[] = [];
  private spawnAcc: number[] = [];
  private positions: Float32Array;
  private alphas: Float32Array;
  private sizes: Float32Array;
  private colors: Float32Array;
  private capacity: number;
  private randomSeed = 0;
  private additive: boolean;

  constructor(
    emitters: SteamEmitter[],
    tex: MarketTextures,
    capacity: number,
    additive: boolean
  ) {
    this.emitters = emitters;
    this.capacity = capacity;
    this.additive = additive;
    this.spawnAcc = emitters.map(() => Math.random());
    this.positions = new Float32Array(capacity * 3);
    this.alphas = new Float32Array(capacity);
    this.sizes = new Float32Array(capacity);
    this.colors = new Float32Array(capacity * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    geo.setAttribute('aAlpha', new THREE.BufferAttribute(this.alphas, 1));
    geo.setAttribute('aSize', new THREE.BufferAttribute(this.sizes, 1));
    geo.setAttribute('aColor', new THREE.BufferAttribute(this.colors, 3));
    geo.computeBoundingSphere();
    this.material = new THREE.ShaderMaterial({
      uniforms: {
        uPixelScale: { value: 1400 }
      },
      vertexShader: PARTICLE_VERT,
      fragmentShader: PARTICLE_FRAG,
      transparent: true,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      depthTest: false,
      depthWrite: false
    });
    this.mesh = new THREE.Points(geo, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = additive ? 18 : 14;
    this.mesh.layers.set(1);
    this.mesh.name = additive ? 'oil-sparks' : 'steam';
    for (let i = 0; i < capacity; i++) {
      this.particles.push({
        alive: false,
        x: 0,
        y: 0,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        age: 0,
        life: 1,
        size: 0.2,
        seed: Math.random() * 100,
        color: new THREE.Color(0xffffff)
      });
      this.positions[i * 3 + 1] = -100;
    }
  }

  setPixelScale(scale: number): void {
    this.material.uniforms.uPixelScale.value = scale;
  }

  spawn(emitterIndex: number): void {
    const emitter = this.emitters[emitterIndex];
    const slot = this.particles.findIndex((p) => !p.alive);
    if (slot < 0) return;
    const p = this.particles[slot];
    const seed = this.randomSeed++;
    const rand = (n: number) => {
      const v = Math.sin(seed * 12.9898 + n * 78.233) * 43758.5453;
      return v - Math.floor(v);
    };
    const angle = rand(1) * Math.PI * 2;
    const r = rand(2) * emitter.radius;
    p.alive = true;
    p.x = emitter.x + Math.cos(angle) * r;
    p.y = emitter.y + rand(3) * 0.08;
    p.z = emitter.z + Math.sin(angle) * r;
    p.vx = (rand(4) - 0.5) * emitter.drift;
    p.vy = emitter.rise * (0.55 + rand(5) * 0.75);
    p.vz = (rand(6) - 0.5) * emitter.drift;
    p.age = 0;
    p.life = emitter.kind === 'oil' ? 0.28 + rand(7) * 0.55 : 1.7 + rand(7) * 1.8;
    p.size = emitter.size * (0.7 + rand(8) * 0.9);
    p.seed = rand(9) * 6.28;
    p.color.set(emitter.color);
  }

  update(dt: number, time: number): void {
    const emitters = this.emitters;
    for (let e = 0; e < emitters.length; e++) {
      const em = emitters[e];
      this.spawnAcc[e] += dt * em.rate;
      while (this.spawnAcc[e] > 1) {
        this.spawnAcc[e] -= 1;
        this.spawn(e);
      }
    }
    const positions = this.positions;
    const alphas = this.alphas;
    const sizes = this.sizes;
    const colors = this.colors;
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (!p.alive) {
        alphas[i] = 0;
        sizes[i] = 0;
        positions[i * 3 + 1] = -100;
        continue;
      }
      p.age += dt;
      const t = p.age / p.life;
      if (t >= 1) {
        p.alive = false;
        alphas[i] = 0;
        sizes[i] = 0;
        positions[i * 3 + 1] = -100;
        continue;
      }
      p.x += p.vx * dt + Math.sin(time * 0.9 + p.seed) * dt * 0.06;
      p.y += p.vy * dt;
      p.z += p.vz * dt + Math.cos(time * 0.7 + p.seed) * dt * 0.04;
      p.vy *= 1 - 0.06 * dt;
      positions[i * 3] = p.x;
      positions[i * 3 + 1] = p.y;
      positions[i * 3 + 2] = p.z;
      const fade = this.additive
        ? Math.max(0, 1 - t) * Math.min(1, t * 8)
        : Math.sin(Math.min(1, t) * Math.PI) * 0.5;
      alphas[i] = fade;
      sizes[i] = p.size * (this.additive ? 1 - t * 0.3 : 0.7 + t * 1.7);
      colors[i * 3] = p.color.r;
      colors[i * 3 + 1] = p.color.g;
      colors[i * 3 + 2] = p.color.b;
    }
    (this.mesh.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (this.mesh.geometry.attributes.aAlpha as THREE.BufferAttribute).needsUpdate = true;
    (this.mesh.geometry.attributes.aSize as THREE.BufferAttribute).needsUpdate = true;
    (this.mesh.geometry.attributes.aColor as THREE.BufferAttribute).needsUpdate = true;
  }
}

export class SteamSystem {
  readonly group = new THREE.Group();
  private steam: ParticleField;
  private sparks: ParticleField;

  constructor(emitters: SteamEmitter[], tex: MarketTextures) {
    const soft = emitters.filter((e) => e.kind !== 'oil');
    const hot = emitters.filter((e) => e.kind === 'oil');
    this.steam = new ParticleField(soft, tex, 260, false);
    this.sparks = new ParticleField(hot, tex, 180, true);
    this.group.name = 'steam-and-sparks';
    this.group.add(this.steam.mesh, this.sparks.mesh);
    this.group.layers.set(1);
  }

  setPixelScale(scale: number): void {
    this.steam.setPixelScale(scale);
    this.sparks.setPixelScale(scale);
  }

  update(dt: number, time: number): void {
    this.steam.update(dt, time);
    this.sparks.update(dt, time);
  }
}

const DUST_VERT = /* glsl */ `
  attribute float aSize;
  attribute float aPhase;
  uniform float uTime;
  uniform float uPixelScale;
  varying float vAlpha;

  void main() {
    vec3 pos = position;
    pos.x += sin(uTime * 0.13 + aPhase) * 0.22;
    pos.y += sin(uTime * 0.17 + aPhase * 1.7) * 0.12;
    pos.z += cos(uTime * 0.11 + aPhase * 0.8) * 0.16;
    vec4 mv = modelViewMatrix * vec4(pos, 1.0);
    vAlpha = 0.25 + 0.75 * pow(0.5 + 0.5 * sin(uTime * 0.8 + aPhase * 3.1), 2.0);
    gl_PointSize = clamp(aSize * uPixelScale / max(0.35, -mv.z), 0.8, 10.0);
    gl_Position = projectionMatrix * mv;
  }
`;

const DUST_FRAG = /* glsl */ `
  varying float vAlpha;
  void main() {
    vec2 p = gl_PointCoord - 0.5;
    float a = smoothstep(0.5, 0.0, length(p));
    if (a < 0.01) discard;
    gl_FragColor = vec4(vec3(1.0, 0.83, 0.57), a * vAlpha * 0.38);
  }
`;

export class DustField {
  readonly mesh: THREE.Points;
  private material: THREE.ShaderMaterial;

  constructor(count = 130) {
    const positions = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const phases = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = -5.4 + Math.random() * 10.8;
      positions[i * 3 + 1] = 0.3 + Math.random() * 4.2;
      positions[i * 3 + 2] = -9 + Math.random() * 18;
      sizes[i] = 0.025 + Math.random() * 0.055;
      phases[i] = Math.random() * 6.28;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    this.material = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uPixelScale: { value: 1400 }
      },
      vertexShader: DUST_VERT,
      fragmentShader: DUST_FRAG,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthTest: false,
      depthWrite: false
    });
    this.mesh = new THREE.Points(geo, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 8;
    this.mesh.layers.set(1);
  }

  setPixelScale(scale: number): void {
    this.material.uniforms.uPixelScale.value = scale;
  }

  update(time: number): void {
    this.material.uniforms.uTime.value = time;
  }
}

export function animateSway(sway: SwayItem[], time: number): void {
  for (const item of sway) {
    const gust = 0.72 + 0.28 * Math.sin(time * 0.21 + item.phase * 0.7);
    item.mesh.rotation.x =
      item.baseRot.x + Math.sin(time * item.speed + item.phase) * item.ampX * gust;
    item.mesh.rotation.z =
      item.baseRot.z +
      Math.sin(time * item.speed * 1.37 + item.phase * 1.6) * item.ampZ * gust +
      Math.sin(time * item.speed * 2.3 + item.phase) * item.ampZ * 0.16;
  }
}

/* ---------------- 街尾偶尔经过的骑车剪影 ---------------- */

export class PassingCyclist {
  readonly group = new THREE.Group();
  private wheelFront = new THREE.Group();
  private wheelRear = new THREE.Group();
  private rider: THREE.Group;

  constructor() {
    this.group.name = 'passing-cyclist';
    this.group.visible = false;
    this.group.position.set(-7, 0.14, -9.02);
    const dark = new THREE.MeshLambertMaterial({ color: 0x242a30 });
    const darker = new THREE.MeshLambertMaterial({ color: 0x181c21 });
    const metal = new THREE.MeshLambertMaterial({ color: 0x5b5650 });
    const scarfMat = new THREE.MeshLambertMaterial({ color: 0x9a5a44 });
    const skin = new THREE.MeshLambertMaterial({ color: 0x8f654e });

    const wheel = (x: number): THREE.Group => {
      const g = new THREE.Group();
      g.position.set(x, 0.33, 0);
      const tire = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.025, 6, 18), darker);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.01, 4, 16), metal);
      g.add(tire, rim);
      for (let i = 0; i < 6; i++) {
        const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.46, 0.008), metal);
        spoke.rotation.z = (i / 6) * Math.PI;
        g.add(spoke);
      }
      this.group.add(g);
      return g;
    };
    this.wheelFront = wheel(-0.57);
    this.wheelRear = wheel(0.57);
    const tube = (a: THREE.Vector3, b: THREE.Vector3, r = 0.015, mat = metal) => {
      const dir = new THREE.Vector3().subVectors(b, a);
      const len = dir.length();
      const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 5), mat);
      m.position.copy(a).addScaledVector(dir, 0.5);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
      this.group.add(m);
    };
    const rear = new THREE.Vector3(0.57, 0.33, 0);
    const front = new THREE.Vector3(-0.57, 0.33, 0);
    const seat = new THREE.Vector3(0.08, 0.72, 0);
    const crank = new THREE.Vector3(0.05, 0.34, 0);
    const head = new THREE.Vector3(-0.36, 0.7, 0);
    tube(rear, seat);
    tube(seat, crank);
    tube(crank, rear);
    tube(seat, head);
    tube(head, front);
    tube(crank, head);
    tube(head, new THREE.Vector3(-0.4, 0.87, 0), 0.012);
    tube(new THREE.Vector3(-0.55, 0.9, -0.15), new THREE.Vector3(-0.55, 0.9, 0.15), 0.009, darker);
    const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.035, 0.12), dark);
    saddle.position.set(0.08, 0.75, 0);
    this.group.add(saddle);

    this.rider = new THREE.Group();
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.32, 3, 8), dark);
    torso.position.set(0.06, 1.0, 0);
    torso.rotation.z = -0.3;
    this.rider.add(torso);
    const hip = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), darker);
    hip.position.set(0.1, 0.79, 0);
    this.rider.add(hip);
    const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.12, 9, 7), skin);
    headMesh.position.set(-0.1, 1.22, 0);
    this.rider.add(headMesh);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.125, 9, 6, 0, Math.PI * 2, 0, Math.PI * 0.6), darker);
    cap.position.set(-0.1, 1.26, 0);
    this.rider.add(cap);
    const armL = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.03, 0.36, 6), dark);
    armL.position.set(-0.14, 1.02, 0.13);
    armL.rotation.z = 0.75;
    armL.rotation.x = 0.3;
    this.rider.add(armL);
    const armR = armL.clone();
    armR.position.z = -0.13;
    armR.rotation.x = -0.3;
    this.rider.add(armR);
    for (const z of [-0.07, 0.07]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.035, 0.42, 6), darker);
      leg.position.set(0.16, 0.58, z);
      leg.rotation.z = 0.55;
      this.rider.add(leg);
    }
    const scarfMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.4), scarfMat);
    scarfMesh.position.set(0.15, 1.13, 0);
    scarfMesh.rotation.y = Math.PI / 2;
    scarfMesh.rotation.z = 0.2;
    this.rider.add(scarfMesh);
    this.group.add(this.rider);

    this.group.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.castShadow = false;
        o.receiveShadow = false;
      }
    });
  }

  update(time: number): void {
    const cycle = 48;
    const local = time % cycle;
    const showStart = 6;
    const showEnd = 20;
    if (local < showStart || local > showEnd) {
      this.group.visible = false;
      return;
    }
    this.group.visible = true;
    const t = (local - showStart) / (showEnd - showStart);
    this.group.position.x = -7.2 + t * 14.4;
    this.group.position.y = 0.14;
    this.group.rotation.y = Math.PI;
    this.wheelFront.rotation.z = -time * 5.2;
    this.wheelRear.rotation.z = -time * 5.2;
    this.rider.position.y = Math.sin(time * 5.2) * 0.005;
  }
}
