import * as THREE from 'three';
import { RNG } from './textures';

export interface MotesAnimated {
  object: THREE.Points;
  data: Array<{
    bx: number;
    by: number;
    bz: number;
    phase: number;
    radius: number;
    speed: number;
  }>;
}

export function buildMotes(): MotesAnimated {
  const rng = new RNG(81023);
  const count = 64;
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const data: MotesAnimated['data'] = [];
  for (let i = 0; i < count; i++) {
    const x = rng.range(-7.8, 7.8);
    const z = rng.range(-7.0, 7.8);
    const y = rng.range(0.6, 5.6);
    positions[i * 3] = x;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = z;
    const gold = rng.chance(0.55);
    const c = gold ? new THREE.Color(0xffe0a2) : new THREE.Color(0xc9e8d4);
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
    sizes[i] = rng.range(0.035, 0.095);
    data.push({
      bx: x,
      by: y,
      bz: z,
      phase: rng.range(0, Math.PI * 2),
      radius: rng.range(0.1, 0.65),
      speed: rng.range(0.08, 0.24),
    });
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.setAttribute('size', new THREE.BufferAttribute(sizes, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      attribute float size;
      varying vec3 vColor;
      varying float vFlicker;
      uniform float uTime;
      void main() {
        vColor = color;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        float flicker = 0.6 + 0.4 * sin(uTime * 1.15 + position.x * 2.1 + position.z * 1.7);
        vFlicker = flicker;
        gl_PointSize = size * 320.0 / max(-mv.z, 0.1);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      varying vec3 vColor;
      varying float vFlicker;
      void main() {
        vec2 p = gl_PointCoord - 0.5;
        float d = length(p);
        float a = smoothstep(0.5, 0.05, d) * 0.52 * vFlicker;
        vec3 c = pow(vColor, vec3(1.0 / 2.2));
        gl_FragColor = vec4(c, a);
      }
    `,
    uniforms: {
      uTime: { value: 0 },
    },
    vertexColors: true,
  });
  const points = new THREE.Points(geo, mat);
  points.layers.set(1);
  points.frustumCulled = false;
  points.renderOrder = 7;
  return { object: points, data };
}

export function updateMotes(motes: MotesAnimated, time: number): void {
  const pos = motes.object.geometry.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < motes.data.length; i++) {
    const d = motes.data[i];
    pos.setXYZ(
      i,
      d.bx + Math.sin(time * d.speed + d.phase) * d.radius,
      d.by + Math.sin(time * d.speed * 0.63 + d.phase * 1.7) * 0.34 + Math.sin(time * 0.21 + i) * 0.04,
      d.bz + Math.cos(time * d.speed * 0.78 + d.phase * 0.8) * d.radius
    );
  }
  pos.needsUpdate = true;
  (motes.object.material as THREE.ShaderMaterial).uniforms.uTime.value = time;
}
