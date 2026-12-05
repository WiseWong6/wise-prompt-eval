import * as THREE from 'three';

export interface WaterUniforms {
  uTime: { value: number };
}

export function createWaterMaterial(uniforms: WaterUniforms): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: uniforms.uTime,
      uDeep: { value: new THREE.Color(0x4b8f89) },
      uShallow: { value: new THREE.Color(0xb9e0d2) },
      uHighlight: { value: new THREE.Color(0xfff4cf) },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vWorld;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uDeep;
      uniform vec3 uShallow;
      uniform vec3 uHighlight;
      varying vec2 vUv;
      varying vec3 vWorld;

      void main() {
        vec2 p = vWorld.xz;
        float rippleA = sin(p.x * 7.4 + uTime * 1.4) * cos(p.y * 6.2 - uTime * 1.05);
        float rippleB = sin((p.x + p.y) * 9.5 - uTime * 1.9);
        float rings = 0.0;
        vec2 drip = vec2(0.25, -0.12);
        float d = length(p - drip);
        float phase = fract(uTime * 0.34);
        rings += smoothstep(0.045, 0.0, abs(d - phase * 0.9)) * (1.0 - phase) * 0.7;

        float edge = smoothstep(0.0, 0.08, vUv.x) * smoothstep(0.0, 0.08, 1.0 - vUv.x)
                   * smoothstep(0.0, 0.08, vUv.y) * smoothstep(0.0, 0.08, 1.0 - vUv.y);
        float alpha = edge * (0.66 + rings * 0.18);
        vec3 col = mix(uDeep, uShallow, 0.42 + rippleA * 0.2 + rippleB * 0.1);
        col += uHighlight * (rings * 0.58 + max(rippleB, 0.0) * 0.09);
        col = pow(col, vec3(1.0 / 2.2));
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

export function createWaterStreamMaterial(uniforms: WaterUniforms): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: uniforms.uTime,
      uShallow: { value: new THREE.Color(0xcde9df) },
      uHighlight: { value: new THREE.Color(0xffffff) },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uShallow;
      uniform vec3 uHighlight;
      varying vec2 vUv;
      void main() {
        float bands = 0.68 + 0.22 * sin(vUv.y * 24.0 - uTime * 9.0) * sin(vUv.y * 7.0 + uTime * 3.2);
        float edge = smoothstep(0.0, 0.2, vUv.x) * smoothstep(0.0, 0.2, 1.0 - vUv.x);
        vec3 col = mix(uShallow, uHighlight, 0.28 + bands * 0.32);
        gl_FragColor = vec4(pow(col, vec3(1.0 / 2.2)), edge * 0.72 * bands);
      }
    `,
  });
}
