import * as THREE from 'three';
import { SPEC } from './constants.js';

export const MAX_RIPPLES = 12;
export const RIPPLE_SPEED = 0.82;
export const RIPPLE_LIFE = 8.4;

export const waveUniformSource = /* glsl */ `
  #define MAX_RIPPLES ${MAX_RIPPLES}
  #define RIPPLE_SPEED ${RIPPLE_SPEED.toFixed(4)}
  #define RIPPLE_LIFE ${RIPPLE_LIFE.toFixed(2)}
  uniform float uTime;
  uniform vec4 uRipples[MAX_RIPPLES];
  uniform int uRippleCount;
  uniform float uSloshAmp;
  uniform float uSloshPhase;
  uniform vec2 uSloshDir;

  float ripplePulse(vec2 p, out float glow) {
    glow = 0.0;
    float h = 0.0;
    for (int i = 0; i < MAX_RIPPLES; i++) {
      if (i >= uRippleCount) break;
      vec4 r = uRipples[i];
      float age = uTime - r.z;
      if (age < 0.0 || age > RIPPLE_LIFE) continue;
      vec2 dp = p - r.xy;
      float d = max(length(dp), 0.0001);
      float radius = 0.03 + age * RIPPLE_SPEED;
      float width = 0.135 + age * 0.055;
      float dr = d - radius;
      float x = dr / width;
      float bell = exp(-x * x);
      float env = smoothstep(0.0, 0.10, age) * exp(-age * 0.52);
      float wave = sin(dr * 4.6);
      h += r.w * env * bell * wave;
      float haloW = 0.026 + age * 0.020;
      glow += r.w * env * exp(-pow(dr / haloW, 2.0)) * 0.20;
    }
    return h;
  }

  vec2 rippleSlope(vec2 p, out float glow) {
    glow = 0.0;
    vec2 grad = vec2(0.0);
    for (int i = 0; i < MAX_RIPPLES; i++) {
      if (i >= uRippleCount) break;
      vec4 r = uRipples[i];
      float age = uTime - r.z;
      if (age < 0.0 || age > RIPPLE_LIFE) continue;
      vec2 dp = p - r.xy;
      float d = max(length(dp), 0.0001);
      float radius = 0.03 + age * RIPPLE_SPEED;
      float width = 0.135 + age * 0.055;
      float dr = d - radius;
      float x = dr / width;
      float bell = exp(-x * x);
      float env = smoothstep(0.0, 0.10, age) * exp(-age * 0.52);
      float wave = sin(dr * 4.6);
      float dWave = 4.6 * cos(dr * 4.6);
      float dBell = -2.0 * x / width * bell;
      float dhdd = env * (dWave * bell + wave * dBell);
      grad += r.w * dhdd * (dp / d);
      float haloW = 0.026 + age * 0.020;
      glow += r.w * env * exp(-pow(dr / haloW, 2.0)) * 0.20;
    }
    return grad;
  }

  vec2 ambientSlope(vec2 p, float t) {
    float t1 = p.x * 0.92 + p.y * 0.73 + t * 0.38;
    float t2 = p.x * 1.62 - p.y * 1.24 - t * 0.51;
    float t3 = p.x * 3.10 + p.y * 2.57 + t * 0.78;
    vec2 g = vec2(0.0);
    g += vec2(0.92, 0.73) * cos(t1) * 0.0042;
    g += vec2(1.62, -1.24) * cos(t2) * 0.0018;
    g += vec2(3.10, 2.57) * cos(t3) * 0.00065;
    float m1 = p.x * 8.4 - p.y * 6.1 + t * 1.15;
    float m2 = p.x * 14.2 + p.y * 11.3 - t * 1.41;
    g += vec2(8.4, -6.1) * cos(m1) * 0.00042;
    g += vec2(14.2, 11.3) * cos(m2) * 0.00022;
    return g;
  }

  vec2 sloshSlope(vec2 p) {
    if (uSloshAmp < 0.0001) return vec2(0.0);
    float a = dot(p, uSloshDir) * 1.43 + uSloshPhase;
    float b = dot(p, vec2(-uSloshDir.y, uSloshDir.x)) * 2.12 - uSloshPhase * 0.67;
    float amp = uSloshAmp * 0.0028;
    return uSloshDir * cos(a) * 1.43 * amp
         + vec2(-uSloshDir.y, uSloshDir.x) * cos(b) * 2.12 * amp * 0.45;
  }

  vec2 waterSlope(vec2 p, float t, out float glow) {
    vec2 g = ambientSlope(p, t);
    float rg = 0.0;
    g += rippleSlope(p, rg) * 1.15;
    glow = rg;
    g += sloshSlope(p);
    return g;
  }

  float causticNet(vec2 p, float t) {
    // Broad cells of concentrated light rather than thin filaments, so the
    // pattern reads as sun on a lake bed instead of cracks in ice.
    vec2 q = p * 0.85;
    q += vec2(
      sin(q.y * 0.62 + t * 0.18) * 0.42,
      cos(q.x * 0.55 - t * 0.16) * 0.44
    );
    float a = sin(q.x * 0.88 + q.y * 0.61 + t * 0.24);
    a += sin(q.x * 0.47 - q.y * 1.02 - t * 0.19);
    a += 0.35 * sin((q.x + q.y) * 1.55 + t * 0.29);
    float cell = pow(clamp(1.0 - abs(a) * 0.52, 0.0, 1.0), 2.6);
    float glow = smoothstep(0.35, 0.95, cell);
    return glow * 0.78 + cell * 0.22;
  }

  float sunPool(vec2 p, float t) {
    // The sun's own light pool drifts slowly across the basin, breathing with
    // the swell instead of sliding like a projected texture.
    vec2 c = vec2(2.35, 1.55) + vec2(sin(t * 0.071), cos(t * 0.053)) * 0.32;
    vec2 d = (p - c) * vec2(0.62, 0.95);
    float pool = exp(-dot(d, d) * 0.30);
    float ripple = 0.86 + 0.14 * sin(t * 0.42 + p.x * 0.5);
    return pool * ripple;
  }

  float sunCrest(vec2 p, float t) {
    float a = sin(p.x * 0.33 + p.y * 0.19 + t * 0.12) * 0.25 + 0.72;
    return smoothstep(0.55, 0.95, a);
  }
`;

function waterFieldSample() {
  return /* glsl */ `
    uniform sampler2D uField;
    uniform vec4 uFieldRect;
    vec4 sampleField(vec2 p) {
      vec2 uv = vec2(
        (p.x - uFieldRect.x) / uFieldRect.z,
        (p.y - uFieldRect.y) / uFieldRect.w
      );
      return texture2D(uField, clamp(uv, vec2(0.001), vec2(0.999)));
    }
  `;
}

function applyColorSpace(source) {
  return source
    .replace('#include <tonemapping_fragment>', '')
    .replace('#include <colorspace_fragment>', '');
}

export function createWaterUniforms(fieldTexture) {
  return {
    uTime: { value: 0 },
    uRipples: {
      value: Array.from(
        { length: MAX_RIPPLES },
        () => new THREE.Vector4(0, 0, -100, 0)
      ),
    },
    uRippleCount: { value: 0 },
    uSloshAmp: { value: 0 },
    uSloshPhase: { value: 0 },
    uSloshDir: { value: new THREE.Vector2(0.8, 0.6).normalize() },
    uField: { value: fieldTexture },
    uFieldRect: {
      value: new THREE.Vector4(
        -SPEC.innerX,
        -SPEC.innerZ,
        SPEC.innerW,
        SPEC.innerD
      ),
    },
    uMaxDepth: { value: fieldTexture.userData.maxDepth || 0.86 },
    uShallow: { value: new THREE.Color('#6fbfb9') },
    uMid: { value: new THREE.Color('#2a7f9c') },
    uDeep: { value: new THREE.Color('#0b3f5c') },
    uFoam: { value: new THREE.Color('#d5ece7') },
    uSkyLow: { value: new THREE.Color('#8ba1a8') },
    uSkyHigh: { value: new THREE.Color('#d4e0e1') },
    uSunColor: { value: new THREE.Color('#fff2d8') },
    uSunDir: { value: new THREE.Vector3(-0.46, 0.78, 0.34).normalize() },
    uRingColor: { value: new THREE.Color('#c9f2e7') },
  };
}

export function createWaterSurface(uniforms) {
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: true,
    side: THREE.FrontSide,
    blending: THREE.NormalBlending,
    uniforms,
    vertexShader: /* glsl */ `
      varying vec3 vWorld;
      varying vec2 vP;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.0);
        vWorld = world.xyz;
        vP = world.xz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      ${waveUniformSource}
      ${waterFieldSample()}
      uniform float uMaxDepth;
      uniform vec3 uShallow;
      uniform vec3 uMid;
      uniform vec3 uDeep;
      uniform vec3 uFoam;
      uniform vec3 uSkyLow;
      uniform vec3 uSkyHigh;
      uniform vec3 uSunColor;
      uniform vec3 uSunDir;
      uniform vec3 uRingColor;
      varying vec3 vWorld;
      varying vec2 vP;

      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }

      void main() {
        vec4 field = sampleField(vP);
        float mask = field.r;
        if (mask < 0.24) discard;
        float depthT = clamp(field.g, 0.0, 1.0);
        float shoreT = 1.0 - smoothstep(0.0, 0.045, depthT);

        float ringGlow = 0.0;
        vec2 slope = waterSlope(vP, uTime, ringGlow);
        float surfaceRiffle = sin(vP.x * 8.9 - vP.y * 6.2 + uTime * 1.08) * 0.00026
                            + sin(vP.x * 15.3 + vP.y * 11.7 - uTime * 1.44) * 0.00012;
        slope += vec2(0.0, surfaceRiffle);
        vec3 N = normalize(vec3(-slope.x * 0.55, 1.0, -slope.y * 0.55));

        vec3 V = normalize(cameraPosition - vWorld);
        float ndv = clamp(dot(N, V), 0.0, 1.0);
        float fres = pow(1.0 - ndv, 3.05);

        // Still, clear lake water. Most of the colour is the water body's own;
        // the bed only shows through in the pale shelf near the shore.
        vec3 col = mix(uShallow, uMid, smoothstep(0.03, 0.62, depthT));
        col = mix(col, uDeep, smoothstep(0.62, 1.0, depthT));
        // In the shallows the water keeps its own pale mineral colour. The
        // bed shows through only as a faint, cool undertone; the result must
        // never read as a white ring painted around the lake.
        col = mix(col, uShallow * 0.90, shoreT * 0.22);
        col = mix(col, vec3(0.26, 0.33, 0.31), shoreT * 0.10);

        // Sky reflection: a cool veil, stronger at grazing angles, kept low so
        // the lake never turns milky or slate-grey.
        vec3 R = reflect(-V, N);
        float skyT = smoothstep(-0.05, 0.85, R.y);
        vec3 sky = mix(uSkyLow, uSkyHigh, skyT);
        float reflectAmt = 0.05 + fres * 0.34;
        col = mix(col, sky, reflectAmt * 0.20);

        // No hard specular streak: it would read as a drawn line on a still
        // surface. Sunlight arrives as drifting pools of light within the
        // water instead, computed below from the same wave slope. A few soft
        // glints ride the ripple crests and fade quickly.

        // Fine sunlight, refracted through the ripples onto the bed and seen
        // through the surface. It follows the wave slope, so the pattern moves
        // with the water rather than sliding over it.
        float pool = sunPool(vP, uTime);
        float web = causticNet(vP * 1.20 + slope * 2.8, uTime * 0.72);
        float web2 = causticNet(vP * 2.10 - slope * 1.9 + vec2(4.1, -2.3), uTime * 0.55 + 2.0);
        float dapple = web * 0.60 + web2 * 0.40;
        float shallowLight = 0.35 + shoreT * 0.65;
        col += vec3(0.36, 0.47, 0.40) * dapple * shallowLight * (0.10 + pool * 0.26) * 0.55;

        // Ripples: fine bright crests, a quiet halo, and a soft inner shadow.
        vec3 ringCol = uRingColor;
        float ring = clamp(ringGlow, 0.0, 1.6);
        col += ringCol * ring * (0.30 + fres * 0.20);
        col += vec3(0.10, 0.20, 0.19) * ring * 0.12;

        float alpha = mix(0.80, 0.96, smoothstep(0.02, 0.50, depthT));
        alpha += fres * 0.10;
        alpha += ring * 0.02;
        alpha *= smoothstep(0.24, 0.62, mask);
        alpha = clamp(alpha, 0.22, 0.97);
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(SPEC.innerW, SPEC.innerD, 128, 96).rotateX(-Math.PI / 2),
    mat
  );
  mesh.position.y = SPEC.waterY;
  mesh.renderOrder = 18;
  mesh.name = 'lake-surface';
  return mesh;
}

export function createWaterFrontUniforms(surfaceUniforms) {
  return {
    uTime: surfaceUniforms.uTime,
    uField: surfaceUniforms.uField,
    uFieldRect: surfaceUniforms.uFieldRect,
    uShallow: { value: new THREE.Color('#93d0ca') },
    uMid: { value: new THREE.Color('#2c7f9b') },
    uDeep: { value: new THREE.Color('#093a54') },
    uSkyHigh: surfaceUniforms.uSkyHigh,
    uSunColor: surfaceUniforms.uSunColor,
    uSunDir: surfaceUniforms.uSunDir,
    uWaterY: { value: SPEC.waterY },
    uFrontZ: { value: SPEC.innerZ },
    uSpanX: { value: new THREE.Vector2(-2.02, 4.72) },
  };
}

export function createWaterFrontGeometry(field) {
  const span = field.frontWaterSpan();
  const n = 150;
  const positions = [];
  const bottoms = [];
  const depths = [];
  const indices = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const x = THREE.MathUtils.lerp(span.x0, span.x1, t);
    const bed = field.sampleHeight(x, SPEC.innerZ - 0.018);
    const bottom = Math.max(SPEC.strataBottom + 0.02, Math.min(SPEC.waterY - 0.015, bed));
    const depth = SPEC.waterY - bottom;
    positions.push(x, SPEC.waterY, SPEC.innerZ + 0.0055);
    positions.push(x, bottom, SPEC.innerZ + 0.0055);
    bottoms.push(bottom, bottom);
    depths.push(depth, depth);
    if (i < n) {
      const a = i * 2;
      indices.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('aBottom', new THREE.Float32BufferAttribute(bottoms, 1));
  g.setAttribute('aDepth', new THREE.Float32BufferAttribute(depths, 1));
  g.setIndex(indices);
  g.computeBoundingSphere();
  g.userData.span = span;
  return g;
}

export function createWaterFrontMaterial(uniforms) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: true,
    side: THREE.DoubleSide,
    uniforms,
    vertexShader: /* glsl */ `
      attribute float aBottom;
      attribute float aDepth;
      varying vec3 vWorld;
      varying float vBottom;
      varying float vDepth;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.0);
        vWorld = world.xyz;
        vBottom = aBottom;
        vDepth = aDepth;
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform float uTime;
      uniform float uWaterY;
      uniform vec2 uSpanX;
      uniform vec3 uShallow;
      uniform vec3 uMid;
      uniform vec3 uDeep;
      uniform vec3 uSkyHigh;
      uniform vec3 uSunColor;
      varying vec3 vWorld;
      varying float vBottom;
      varying float vDepth;

      void main() {
        // Height inside the water body, measured from the lake surface down.
        // This is deliberately independent of the bed profile so the cut always
        // reads as one continuous body of water, with the bed simply ending it.
        float depthHere = clamp((uWaterY - vWorld.y) / max(vDepth, 0.001), 0.0, 1.0);
        float localY = 1.0 - depthHere;

        // A cut through clear water: a thin pale lens right under the
        // surface, a saturated blue body, and an ink-blue base. The gradient
        // is quick at the top so the pale band stays a highlight, not a slab.
        vec3 col = mix(uShallow * 0.92, uMid, smoothstep(0.03, 0.34, depthHere));
        col = mix(col, uDeep, smoothstep(0.40, 0.96, depthHere));

        float topBand = smoothstep(0.014, 0.0, depthHere);
        col += uSkyHigh * topBand * 0.004;

        float baseBand = smoothstep(0.82, 1.0, depthHere);
        col *= 1.0 - baseBand * 0.12;

        // A soft, wide reflection of the studio soffit travels down the face.
        float sheen = exp(-pow((vWorld.x * 0.20 + localY * 0.55 - 0.72) / 0.19, 2.0));
        col += vec3(0.018, 0.030, 0.029) * sheen * (0.5 + topBand * 0.5);
        float sheen2 = exp(-pow((vWorld.x * 0.10 - localY * 0.30 + 0.18) / 0.07, 2.0));
        col += vec3(0.016, 0.028, 0.027) * sheen2;

        float edgeX = min(vWorld.x - uSpanX.x, uSpanX.y - vWorld.x);
        float sideGloss = exp(-pow(edgeX / 0.07, 2.0));
        col += vec3(0.040, 0.062, 0.060) * sideGloss;

        // Faint, coherent mineral haze suspended in the body of water.
        float haze = sin(vWorld.x * 2.1 + vWorld.y * 3.4 + uTime * 0.10)
                   * sin(vWorld.y * 5.2 - vWorld.x * 1.3 + 1.7);
        col += vec3(0.010, 0.017, 0.016) * clamp(haze, 0.0, 1.0);

        float alpha = mix(0.93, 0.997, smoothstep(0.02, 0.30, depthHere));
        alpha *= smoothstep(0.0, 0.02, depthHere);
        alpha = clamp(alpha + topBand * 0.02, 0.35, 0.92);
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

export function createCausticTerrainMaterial({
  uniforms,
  map,
  bumpMap,
  envMap,
}) {
  // The bump map is intentionally omitted: at this scale its per-pixel
  // gradients read as cloudy blotches through the water. Surface relief comes
  // from the geometry and the albedo grain instead.
  const material = new THREE.MeshStandardMaterial({
    map,
    color: '#ffffff',
    roughness: 0.94,
    metalness: 0.0,
    vertexColors: true,
    envMap,
    envMapIntensity: 0.24,
    side: THREE.FrontSide,
  });

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uRipples = uniforms.uRipples;
    shader.uniforms.uRippleCount = uniforms.uRippleCount;
    shader.uniforms.uSloshAmp = uniforms.uSloshAmp;
    shader.uniforms.uSloshPhase = uniforms.uSloshPhase;
    shader.uniforms.uSloshDir = uniforms.uSloshDir;
    shader.uniforms.uField = uniforms.uField;
    shader.uniforms.uFieldRect = uniforms.uFieldRect;
    shader.uniforms.uMaxDepth = uniforms.uMaxDepth;
    shader.uniforms.uWaterLevel = { value: SPEC.waterY };

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vCausticWorld;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vCausticWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        ${waveUniformSource}
        ${waterFieldSample()}
        uniform float uMaxDepth;
        uniform float uWaterLevel;
        varying vec3 vCausticWorld;

        float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float fbmish(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash2(i), hash2(i + vec2(1.0, 0.0)), f.x),
                     mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), f.x), f.y);
        }

        float causticCoolMask(vec2 p) {
          vec4 f = sampleField(p);
          return f.r;
        }`
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        // The lake bed is fine silt, not the dusty regolith above the shore.
        // Left alone, the surface dust map reads as mud clouds through the
        // water, so underwater fragments get a smooth, pale mineral colour
        // with only a whisper of the grain.
        // The dry/wet boundary is derived from world height, not from a
        // per-vertex flag: a per-vertex flag alternates triangle by triangle
        // along a diagonal shoreline and reads as a stitched zipper.
        float uw = smoothstep(uWaterLevel - 0.004, uWaterLevel - 0.115, vCausticWorld.y);
        if (uw > 0.01) {
          vec3 silt = mix(vec3(0.300, 0.330, 0.310), vec3(0.385, 0.400, 0.362),
                          fbmish(vCausticWorld.xz * 0.55));
          silt *= 0.94 + hash2(floor(vCausticWorld.xz * 9.0)) * 0.10;
          diffuseColor.rgb = mix(diffuseColor.rgb, silt, uw * 0.88);
        }
        // A narrow damp band along the waterline. Doing this per fragment,
        // rather than per vertex, keeps the shoreline smooth instead of
        // stepping along the terrain grid.
        float damp = 1.0 - smoothstep(0.0, 0.045, vCausticWorld.y - uWaterLevel);
        float above = smoothstep(-0.004, 0.006, vCausticWorld.y - uWaterLevel);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.80 + vec3(0.035, 0.030, 0.020), damp * above * 0.55);`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        float uwCaustic = smoothstep(uWaterLevel - 0.01, uWaterLevel - 0.14, vCausticWorld.y);
        if (uwCaustic > 0.02) {
          vec2 cp = vCausticWorld.xz;
          vec4 f = sampleField(cp);
          float mask = smoothstep(0.10, 0.55, f.r);
          float depthT = clamp(f.g, 0.0, 1.0);
          float ringGlow = 0.0;
          vec2 slope = waterSlope(cp, uTime, ringGlow);
          vec2 shifted = cp + slope * 3.1;
          float c1 = causticNet(shifted * 1.15, uTime * 0.90);
          float c2 = causticNet(shifted * 2.10 + vec2(2.0, -1.0), uTime * 0.66 + 2.0);
          float caustic = c1 * 0.65 + c2 * 0.46;
          float shelfLight = smoothstep(0.01, 0.20, depthT) * (0.44 + (1.0 - depthT) * 0.56);
          float fadeDeep = 1.0 - smoothstep(0.72, 1.0, depthT) * 0.55;
          float pool = sunPool(cp, uTime);
          vec3 cCol = vec3(0.56, 0.65, 0.58);
          totalEmissiveRadiance += cCol * caustic * mask * shelfLight * fadeDeep * (0.075 + pool * 0.085);
          totalEmissiveRadiance += vec3(0.22, 0.31, 0.28) * clamp(ringGlow, 0.0, 1.4) * mask * 0.03 * uwCaustic;
        }`
      );
  };
  material.customProgramCacheKey = () => 'moon-caustic-terrain-v1';
  return material;
}

export function createStrataMaterial(topHeightsUniform) {
  return new THREE.ShaderMaterial({
    transparent: false,
    depthWrite: true,
    side: THREE.DoubleSide,
    uniforms: {
      uTopHeights: topHeightsUniform,
      uSunDir: { value: new THREE.Vector3(-0.46, 0.78, 0.34).normalize() },
      uSunColor: { value: new THREE.Color('#d8d8ca') },
      uSky: { value: new THREE.Color('#879aa3') },
      uGround: { value: new THREE.Color('#30383c') },
      uTime: { value: 0 },
      uFrontness: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      attribute float aTop;
      varying vec3 vWorld;
      varying vec3 vNormalW;
      varying float vTop;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.0);
        vWorld = world.xyz;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        vTop = aTop;
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uSky;
      uniform vec3 uGround;
      uniform float uTime;
      uniform float uFrontness;
      varying vec3 vWorld;
      varying vec3 vNormalW;
      varying float vTop;

      float hash(float n) { return fract(sin(n * 127.1) * 43758.5453); }
      float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash2(i), hash2(i + vec2(1.0, 0.0)), f.x),
          mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }

      vec3 palette(float n) {
        // Linear-light stone colours: warm grey, grey-brown, blue-grey,
        // pale siltstone and a thin carbonaceous bed.
        vec3 warmGray = vec3(0.238, 0.218, 0.190);
        vec3 blueGray = vec3(0.166, 0.200, 0.212);
        vec3 brown = vec3(0.184, 0.158, 0.128);
        vec3 chalk = vec3(0.330, 0.318, 0.288);
        vec3 dark = vec3(0.075, 0.094, 0.101);
        vec3 iron = vec3(0.206, 0.176, 0.148);
        int id = int(mod(n, 11.0));
        vec3 c = warmGray;
        if (id == 1) c = blueGray;
        else if (id == 2) c = brown;
        else if (id == 3) c = chalk;
        else if (id == 4) c = warmGray * 0.84;
        else if (id == 5) c = dark;
        else if (id == 6) c = blueGray * 1.10;
        else if (id == 7) c = iron;
        else if (id == 8) c = chalk * 0.90;
        else if (id == 9) c = blueGray * 0.90;
        else if (id == 10) c = warmGray * 1.14;
        // Each bed has its own faint mineral drift.
        c *= 0.90 + hash(n * 4.13 + 8.7) * 0.20;
        return c;
      }

      void main() {
        vec3 N = normalize(vNormalW);
        if (!gl_FrontFacing) N = -N;
        vec3 V = normalize(cameraPosition - vWorld);
        float facing = clamp(dot(N, V), 0.0, 1.0);
        float fres = pow(1.0 - facing, 2.25);

        // The layers tilt very gently through the block, with local drag folds
        // and a fine burr along each seam.
        float fold = sin(vWorld.x * 0.23 + vWorld.z * 0.16) * 0.062;
        fold += sin(vWorld.x * 0.66 - vWorld.z * 0.41 + 1.9) * 0.026;
        fold += sin(vWorld.x * 1.53 + vWorld.z * 0.91 + 0.4) * 0.009;
        fold += (noise(vWorld.xz * 0.64 + vec2(3.1, -1.7)) - 0.5) * 0.12;
        float s = (vWorld.y + fold) / 0.258;
        float layer = floor(s);
        float f = fract(s);
        float seamWidth = 0.042 + hash(layer * 2.7) * 0.030;
        float edgeDist = min(f, 1.0 - f);
        float aa = fwidth(s) + 0.0001;
        float seam = 1.0 - smoothstep(seamWidth * 0.42, seamWidth + aa, edgeDist);
        float seamLight = (1.0 - smoothstep(seamWidth * 0.75, seamWidth + 0.018 + aa, edgeDist))
                        * smoothstep(seamWidth * 0.32, 0.0 + aa, edgeDist);

        vec3 c = palette(layer);
        float grainN = noise(vWorld.xy * 11.4 + vWorld.zz * 4.3);
        float grainN2 = noise(vWorld.zy * 31.0 - vWorld.xy * 8.1);
        c *= 0.86 + grainN * 0.30;
        c += (grainN2 - 0.5) * vec3(0.030, 0.028, 0.023);

        // Fine internal laminae make the broad beds feel sedimentary rather
        // than painted. They are deliberately quieter than the bed seams.
        float laminae = sin(s * 27.0 + noise(vWorld.xz * 0.8) * 2.7);
        c *= 0.955 + laminae * 0.035;
        c = mix(c, vec3(0.016, 0.019, 0.020), seam * 0.88);
        c += vec3(0.065, 0.060, 0.050) * seamLight * 0.22;

        // A few pale calcite veins wander across the beds.
        vec2 vp = vWorld.xz * 0.65 + vWorld.y * 0.35;
        float vein = sin(vWorld.y * 2.2 + vWorld.x * 1.1 + vWorld.z * 0.7)
                   * sin(vWorld.y * 5.1 - vWorld.x * 0.8 + 2.2);
        float veinLine = smoothstep(0.90, 0.995, vein) * (1.0 - smoothstep(0.0, 0.16, abs(vWorld.x - vWorld.z * 0.3)));
        c += vec3(0.12, 0.12, 0.09) * veinLine * 0.22;

        // The top lip catches a small wedge of dust and fills with shadow.
        float belowTop = max(0.0, vTop - vWorld.y);
        float topDust = 1.0 - smoothstep(0.0, 0.085, belowTop);
        c = mix(c, vec3(0.275, 0.270, 0.245), topDust * 0.45);

        // Flat directional light with a little cool ambient; both direction
        // and intensity move subtly from face to face.
        vec3 L = normalize(uSunDir);
        float ndl = max(dot(N, L), 0.0);
        float sky = clamp(N.y * 0.5 + 0.5, 0.0, 1.0);
        vec3 lit = c * (uSky * (0.42 + sky * 0.16) + uSunColor * ndl * 1.02);
        lit += c * uGround * (1.0 - sky) * 0.30;

        // The exposed face is a polished cut: a tiny clearcoat sheen, no metal.
        lit += uSky * fres * 0.020;
        lit += uSunColor * pow(max(dot(reflect(-V, N), L), 0.0), 112.0) * 0.045;
        lit += vec3(0.030, 0.035, 0.037) * pow(max(dot(reflect(-V, N), normalize(vec3(0.2, 0.8, 0.5))), 0.0), 12.0);

        gl_FragColor = vec4(lit, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

export function createResinMaterial(envMap) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
    blending: THREE.NormalBlending,
    uniforms: {
      uTime: { value: 0 },
      uSky: { value: new THREE.Color('#d9e6e7') },
      uWarm: { value: new THREE.Color('#fff0cf') },
      uEdge: { value: new THREE.Color('#b9dbd8') },
      uSunDir: { value: new THREE.Vector3(-0.46, 0.78, 0.34).normalize() },
      uEnv: { value: envMap },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorld;
      varying vec3 vN;
      varying vec3 vView;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.0);
        vWorld = world.xyz;
        vN = normalize(mat3(modelMatrix) * normal);
        vView = normalize(cameraPosition - vWorld);
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform float uTime;
      uniform vec3 uSky;
      uniform vec3 uWarm;
      uniform vec3 uEdge;
      uniform vec3 uSunDir;
      varying vec3 vWorld;
      varying vec3 vN;
      varying vec3 vView;

      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }

      void main() {
        vec3 N = normalize(vN);
        vec3 V = normalize(vView);
        float ndv = clamp(abs(dot(N, V)), 0.0, 1.0);
        float fres = pow(1.0 - ndv, 2.6);

        float micro = noise(vWorld.xz * 2.7 + vWorld.y * 1.2) * 0.5
                    + noise(vWorld.xy * 7.2 - vWorld.z * 1.7) * 0.26;
        N = normalize(N + vec3(micro * 0.018, 0.0, micro * 0.014));

        vec3 R = reflect(-V, N);
        vec3 col = mix(uEdge, uSky, smoothstep(-0.2, 0.8, R.y));
        col = mix(col, uWarm, smoothstep(0.2, 0.95, R.y) * 0.26);

        // No sharp specular highlight on the shell. On the rounded bevel such
        // a highlight resolves into a bright stripe that reads as a line
        // drawn across the landscape. A very broad, low-order term gives the
        // resin its sheen without ever becoming an edge.
        float soft = pow(max(dot(R, normalize(uSunDir)), 0.0), 1.6);
        col += uWarm * soft * 0.020;
        col += vec3(0.10, 0.13, 0.12) * 0.012;

        // Broad, dilute polish streaks along the long cast faces.
        float streak = smoothstep(0.64, 0.96, noise(vec2(vWorld.x * 1.4 + vWorld.z * 0.3, vWorld.y * 6.4)));
        col += vec3(0.14, 0.18, 0.17) * streak * (0.02 + fres * 0.035);

        float topness = smoothstep(0.55, 0.98, abs(N.y));
        float lowTint = smoothstep(0.0, 0.55, 1.0 - abs(N.y)) * smoothstep(2.4, 0.4, vWorld.y);
        // The resin is a real volume: its side walls need enough presence to
        // read as thickness, but never enough to fog the strata behind them.
        float sideFace = smoothstep(0.35, 0.95, 1.0 - abs(N.y));
        float alpha = 0.030 + fres * 0.16 + soft * 0.010 + topness * 0.030
                    + sideFace * (0.040 + fres * 0.030);
        alpha += streak * 0.010;
        alpha = clamp(alpha, 0.022, 0.32);
        col = mix(col, uEdge * 0.78, lowTint * 0.26 + sideFace * 0.06);

        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

export function createGroundMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uA: { value: new THREE.Color('#121d23') },
      uB: { value: new THREE.Color('#26353c') },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorld;
      varying vec2 vUv;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.0);
        vWorld = world.xyz;
        vUv = uv;
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform vec3 uA;
      uniform vec3 uB;
      varying vec3 vWorld;
      varying vec2 vUv;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f*f*(3.0-2.0*f);
        return mix(mix(hash(i), hash(i+vec2(1.0,0.0)), f.x),
                   mix(hash(i+vec2(0.0,1.0)), hash(i+vec2(1.0,1.0)), f.x), f.y);
      }
      void main() {
        float r = length(vWorld.xz);
        float fade = 1.0 - smoothstep(12.0, 44.0, r);
        if (fade < 0.004) discard;
        vec2 p = vWorld.xz;
        float macro = noise(p * 0.22);
        float grain = noise(p * 2.1) - 0.5;
        vec3 col = mix(uA, uB, smoothstep(0.2, 0.9, macro) * 0.15);
        col += grain * 0.008;
        float alpha = fade * (0.38 + macro * 0.12);
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}
