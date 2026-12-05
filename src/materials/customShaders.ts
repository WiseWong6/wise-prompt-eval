import * as THREE from 'three';
import { SharedAnimeUniforms } from './toonMaterials';

/**
 * Crystal-clear Japanese anime water shader (stream, pond, & interior shallow puddle)
 */
export function createAnimeWaterMaterial(
  shared: SharedAnimeUniforms,
  opts: {
    deepColor?: THREE.ColorRepresentation;
    shallowColor?: THREE.ColorRepresentation;
    opacity?: number;
    flowSpeed?: number;
    ripples?: boolean;
    sparkle?: number;
  } = {}
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: shared.uTime,
      uDeepColor: { value: new THREE.Color(opts.deepColor ?? 0x3db7b2) },
      uShallowColor: { value: new THREE.Color(opts.shallowColor ?? 0x9cf0e2) },
      uOpacity: { value: opts.opacity ?? 0.62 },
      uFlowSpeed: { value: opts.flowSpeed ?? 0.55 },
      uRipples: { value: opts.ripples ? 1.0 : 0.0 },
      uSparkle: { value: opts.sparkle ?? 1.0 },
      uSunDir: { value: new THREE.Vector3(0.55, 0.75, 0.36).normalize() },
    },
    vertexShader: `
      uniform float uTime;
      uniform float uFlowSpeed;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vNormal;

      void main() {
        vUv = uv;
        vec3 pos = position;
        float w1 = sin(pos.x * 3.4 + uTime * 2.1 * uFlowSpeed + pos.z * 2.2) * 0.012;
        float w2 = cos(pos.z * 4.1 - uTime * 1.7 * uFlowSpeed + pos.x * 1.8) * 0.010;
        pos.y += w1 + w2;
        vec4 wp = modelMatrix * vec4(pos, 1.0);
        vWorldPos = wp.xyz;
        vNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uDeepColor;
      uniform vec3 uShallowColor;
      uniform float uOpacity;
      uniform float uFlowSpeed;
      uniform float uRipples;
      uniform float uSparkle;
      uniform vec3 uSunDir;

      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vNormal;

      float wavePattern(vec2 p, float t) {
        float a = sin(p.x * 4.5 + t * 1.6) * cos(p.y * 4.2 - t * 1.3);
        float b = sin((p.x + p.y) * 6.2 - t * 2.1);
        float c = cos((p.x - p.y) * 5.0 + t * 1.4);
        return (a + b * 0.6 + c * 0.5) / 2.1;
      }

      void main() {
        vec2 wp = vWorldPos.xz;
        float t = uTime * max(uFlowSpeed, 0.25);

        // Anime cel caustic shimmer lines inside the water
        float w = wavePattern(wp * 0.95, t);
        float w2 = wavePattern(wp * 1.65 + vec2(2.3, -1.7), t * 1.25);
        float causticNet = smoothstep(0.42, 0.68, abs(w + w2 * 0.6));

        // Concentric droplet ripple rings (gentle dripping from above)
        float ring = 0.0;
        if (uRipples > 0.5) {
          vec2 c1 = vec2(-1.6, -1.2);
          vec2 c2 = vec2(3.8, 4.9);
          float d1 = length(wp - c1);
          float phase1 = fract(uTime * 0.26);
          ring += smoothstep(0.06, 0.0, abs(d1 - phase1 * 2.4)) * (1.0 - phase1);

          float d2 = length(wp - c2);
          float phase2 = fract(uTime * 0.22 + 0.53);
          ring += smoothstep(0.07, 0.0, abs(d2 - phase2 * 2.1)) * (1.0 - phase2);
        }

        // Edge Fresnel reflection
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float fresnel = pow(1.0 - clamp(dot(vec3(0.0, 1.0, 0.0), viewDir), 0.0, 1.0), 2.4);

        // Organic irregular shoreline mask (soft noisy contour instead of a rigid ellipse!)
        vec2 uvCentered = (vUv - 0.5) * 2.0;
        float ang = atan(uvCentered.y, uvCentered.x);
        float organicR = 0.86 + 0.08 * sin(ang * 3.0 + 0.7) + 0.06 * cos(ang * 5.0 - 1.1) + 0.04 * sin(ang * 7.0 + 2.3);
        float edgeDist = length(uvCentered) / organicR;
        float shoreFoam = smoothstep(0.84, 0.98, edgeDist) * (0.28 + 0.42 * smoothstep(0.0, 0.45, w));

        vec3 baseCol = mix(uShallowColor, uDeepColor, clamp(0.42 - edgeDist * 0.32 + fresnel * 0.32, 0.0, 1.0));

        // Sun sparkle dots on wave crests
        float crest = smoothstep(0.60, 0.84, w * 0.65 + w2 * 0.65) * uSparkle;
        vec3 sunGlow = vec3(1.0, 0.98, 0.86) * (crest * 0.76 + causticNet * 0.2 + ring * 0.42);

        vec3 col = baseCol + sunGlow + vec3(0.95, 1.0, 0.98) * (shoreFoam * 0.36 + fresnel * 0.2);
        float alpha = clamp(uOpacity + shoreFoam * 0.18 + crest * 0.32 + ring * 0.18 + fresnel * 0.15, 0.0, 0.9);

        // Soft organic feather so pond blends seamlessly into mossy tiles & cobblestones
        float outerMask = 1.0 - smoothstep(0.86, 1.0, edgeDist);
        vec3 srgbCol = pow(clamp(col * 0.94, 0.0, 1.0), vec3(1.0 / 2.2));
        gl_FragColor = vec4(srgbCol, alpha * outerMask);
      }
    `,
  });
}

/**
 * Swaying water-reflection caustics projected onto interior ceiling & walls
 */
export function createCeilingCausticsMaterial(shared: SharedAnimeUniforms): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: shared.uTime,
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vWorldPos;

      float causticLayer(vec2 p, float t) {
        vec2 i = p;
        float c = 0.0;
        float inten = 0.06;
        for (int n = 0; n < 3; n++) {
          float fn = float(n + 1);
          float tt = t * (1.0 - 0.28 / fn);
          i = p + vec2(
            cos(tt - i.x) + sin(tt + i.y),
            sin(tt - i.y) + cos(tt + i.x)
          );
          c += 1.0 / max(length(vec2(p.x / (sin(i.x + tt) / inten), p.y / (cos(i.y + tt) / inten))), 0.15);
        }
        c /= 3.0;
        return pow(clamp(1.25 - pow(c, 0.55), 0.0, 1.0), 4.0);
      }

      void main() {
        vec2 p = vWorldPos.xz * 0.95 + vWorldPos.xy * 0.25;
        float t = uTime * 0.65;
        // Clean anime wavy ripple network
        float w1 = sin(p.x * 3.1 + t * 1.4 + sin(p.y * 2.4 - t * 1.1));
        float w2 = sin(p.y * 3.6 - t * 1.2 + cos(p.x * 2.8 + t * 0.9));
        float w3 = sin((p.x + p.y) * 2.7 + t * 1.05);
        float ridge = 1.0 - abs(w1 + w2 * 0.8 + w3 * 0.45) * 0.55;
        float net = smoothstep(0.56, 0.92, ridge);

        float c2 = causticLayer(p * 1.1, t * 0.9);
        float pattern = clamp(net * 0.72 + c2 * 0.45, 0.0, 1.0);

        // Soft fade toward borders of the ceiling patch
        vec2 edge = abs(vUv - 0.5) * 2.0;
        float mask = (1.0 - smoothstep(0.55, 1.0, edge.x)) * (1.0 - smoothstep(0.55, 1.0, edge.y));

        vec3 col = mix(vec3(0.45, 0.95, 0.88), vec3(1.0, 0.95, 0.72), net);
        float glow = pattern * mask * 0.52;
        gl_FragColor = vec4(col * glow, glow);
      }
    `,
  });
}

/**
 * Volumetric Tyndall God Ray shader with view-angle Fresnel edge fade
 */
export function createGodRayMaterial(
  shared: SharedAnimeUniforms,
  intensity = 0.24
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: shared.uTime,
      uIntensity: { value: intensity },
      uColorTop: { value: new THREE.Color(0xffe5ad) },
      uColorBot: { value: new THREE.Color(0xffb455) },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      varying vec3 vWorldPos;

      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormalView = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        vWorldPos = (modelMatrix * vec4(position, 1.0)).xyz;
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uIntensity;
      uniform vec3 uColorTop;
      uniform vec3 uColorBot;

      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      varying vec3 vWorldPos;

      void main() {
        // Soft cylindrical falloff so the shaft edge is always airy and never looks polygonal
        float facing = abs(dot(normalize(vNormalView), normalize(vViewDir)));
        float radialFade = smoothstep(0.02, 0.55, facing) * 0.72 + pow(facing, 2.2) * 0.36;

        // Smooth fade at top entry and bottom landing
        float topFade = smoothstep(1.0, 0.72, vUv.y);
        float botFade = smoothstep(0.0, 0.34, vUv.y);

        // Subtle anime light-streak striations drifting gently
        float streak1 = 0.64 + 0.36 * sin(vUv.x * 18.84 + uTime * 0.35 + vUv.y * 1.7);
        float streak2 = 0.78 + 0.22 * cos(vUv.x * 31.4 - uTime * 0.25 + vUv.y * 2.5);
        float shimmer = 0.9 + 0.1 * sin(uTime * 0.8 + vUv.x * 6.28);

        // Keep the volumetric weather inside the miniature: shafts dissolve as they
        // drift past the square plinth instead of painting wedges on the empty backdrop.
        float modelFade = 1.0 - smoothstep(7.4, 11.2, length(vWorldPos.xz - vec2(-0.2, -0.2)));
        float alpha = radialFade * topFade * botFade * streak1 * streak2 * shimmer * uIntensity * 0.55 * modelFade;
        vec3 col = pow(clamp(mix(uColorBot, uColorTop, vUv.y), 0.0, 1.0), vec3(1.0 / 2.2));
        gl_FragColor = vec4(col * alpha, alpha);
      }
    `,
  });
}

/**
 * Stylized translucent shattered anime window glass with diagonal shine
 */
export function createAnimeGlassMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTint: { value: new THREE.Color(0xcff3f0) },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormalView = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uTint;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewDir;

      void main() {
        float fresnel = pow(1.0 - abs(dot(normalize(vNormalView), normalize(vViewDir))), 2.0);
        float band = smoothstep(0.38, 0.42, vUv.x + vUv.y * 0.65) - smoothstep(0.49, 0.53, vUv.x + vUv.y * 0.65);
        float band2 = smoothstep(0.60, 0.63, vUv.x + vUv.y * 0.65) - smoothstep(0.66, 0.69, vUv.x + vUv.y * 0.65);
        vec3 col = mix(uTint, vec3(1.0, 0.99, 0.92), clamp(band * 0.8 + band2 * 0.55 + fresnel * 0.5, 0.0, 1.0));
        float alpha = clamp(0.12 + fresnel * 0.2 + band * 0.2 + band2 * 0.14, 0.0, 0.56);
        gl_FragColor = vec4(pow(clamp(col, 0.0, 1.0), vec3(1.0 / 2.2)), alpha);
      }
    `,
  });
}

/**
 * Delicate anime flowing waterfall trickle shader for the plinth cutaway overflow
 */
export function createAnimeWaterfallMaterial(shared: SharedAnimeUniforms): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: shared.uTime,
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
      varying vec2 vUv;

      void main() {
        // Horizontal ribbon taper (slightly narrower as water drops)
        float widthMask = 1.0 - smoothstep(0.28 + vUv.y * 0.16, 0.5, abs(vUv.x - 0.5));
        // Downward-scrolling crisp anime water streaks
        float flow = vUv.y * 5.0 + uTime * 3.4;
        float s1 = smoothstep(0.25, 0.78, sin(vUv.x * 26.0 + sin(flow) * 0.9) * 0.5 + 0.5);
        float s2 = smoothstep(0.35, 0.85, sin(flow * 1.6 + vUv.x * 16.0) * 0.5 + 0.5);
        // Foam crest at top lip & feathery mist fade at bottom
        float topFoam = smoothstep(0.82, 0.98, vUv.y);
        float botFade = smoothstep(0.0, 0.28, vUv.y);
        float topFade = smoothstep(1.0, 0.94, vUv.y);

        vec3 aqua = vec3(0.42, 0.86, 0.84);
        vec3 foam = vec3(0.96, 1.0, 0.98);
        vec3 col = mix(aqua, foam, clamp(s1 * s2 * 0.65 + topFoam * 0.8, 0.0, 1.0));
        float alpha = widthMask * botFade * topFade * (0.48 + s1 * 0.25 + topFoam * 0.25);
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.85));
      }
    `,
  });
}

/**
 * Luminous clean Japanese anime afternoon studio sky dome backdrop
 */
export function createAnimeSkyMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uZenith: { value: new THREE.Color(0x6ec9e2) },
      uHorizon: { value: new THREE.Color(0xeef5e2) },
      uNadir: { value: new THREE.Color(0xc5e4dc) },
      uSunDir: { value: new THREE.Vector3(15.5, 22, 10.5).normalize() },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uZenith;
      uniform vec3 uHorizon;
      uniform vec3 uNadir;
      uniform vec3 uSunDir;
      varying vec3 vDir;

      void main() {
        vec3 d = normalize(vDir);
        float up = clamp(d.y, 0.0, 1.0);
        float down = clamp(-d.y, 0.0, 1.0);

        vec3 col = mix(uHorizon, uZenith, pow(up, 0.52));
        col = mix(col, uNadir, pow(down, 0.45));

        // Soft warm golden Makoto-Shinkai afternoon sun glow in upper sky
        float sunDot = max(dot(d, uSunDir), 0.0);
        col += vec3(1.0, 0.92, 0.68) * (pow(sunDot, 5.0) * 0.26 + pow(sunDot, 32.0) * 0.3);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

/**
 * Post-processing Depth + Normal Roberts-Cross Anime Outline renderer
 * Preserves hardware depth via gl_FragDepth so transparent Layer 1 FX
 * (water, god rays, caustics, dust, dandelion fluff) render cleanly on top
 * with exact occlusion and zero outline artifacts.
 */
export class AnimeOutlinePipeline {
  private colorTarget: THREE.WebGLRenderTarget;
  private normalTarget: THREE.WebGLRenderTarget;
  private normalOverride: THREE.MeshNormalMaterial;
  private depthOnlyOverride: THREE.MeshBasicMaterial;
  private postScene: THREE.Scene;
  private postCamera: THREE.OrthographicCamera;
  private postMat: THREE.ShaderMaterial;

  constructor(width: number, height: number, dpr: number) {
    const rw = Math.max(1, Math.floor(width * dpr));
    const rh = Math.max(1, Math.floor(height * dpr));

    const depthTexture = new THREE.DepthTexture(rw, rh);
    depthTexture.type = THREE.UnsignedIntType;

    this.colorTarget = new THREE.WebGLRenderTarget(rw, rh, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      type: THREE.HalfFloatType,
      depthBuffer: true,
      depthTexture,
    });

    this.normalTarget = new THREE.WebGLRenderTarget(rw, rh, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      depthBuffer: true,
    });

    this.normalOverride = new THREE.MeshNormalMaterial({
      side: THREE.DoubleSide,
    });

    this.depthOnlyOverride = new THREE.MeshBasicMaterial({
      colorWrite: false,
      depthWrite: true,
      depthTest: true,
      side: THREE.DoubleSide,
    });

    this.postScene = new THREE.Scene();
    this.postCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    this.postMat = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        tColor: { value: this.colorTarget.texture },
        tDepth: { value: this.colorTarget.depthTexture },
        tNormal: { value: this.normalTarget.texture },
        uResolution: { value: new THREE.Vector2(rw, rh) },
        uCameraNear: { value: 0.2 },
        uCameraFar: { value: 160.0 },
        uOutlineColor: { value: new THREE.Color(0x283a35) },
      },
      vertexShader: `
        out vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = vec4(position.xy, 0.0, 1.0);
        }
      `,
      fragmentShader: `
        precision highp float;

        uniform sampler2D tColor;
        uniform sampler2D tDepth;
        uniform sampler2D tNormal;
        uniform vec2 uResolution;
        uniform float uCameraNear;
        uniform float uCameraFar;
        uniform vec3 uOutlineColor;

        in vec2 vUv;
        out vec4 fragColor;

        float linearizeDepth(float d) {
          float z = d * 2.0 - 1.0;
          return (2.0 * uCameraNear * uCameraFar) / (uCameraFar + uCameraNear - z * (uCameraFar - uCameraNear));
        }

        vec3 animeToneMap(vec3 x) {
          // Soft ACES-inspired anime curve that preserves luminous emerald & warm gold highlights
          x *= 1.06;
          vec3 a = x * (2.51 * x + 0.03);
          vec3 b = x * (2.43 * x + 0.59) + 0.14;
          return clamp(a / b, 0.0, 1.0);
        }

        vec3 linearToSrgb(vec3 c) {
          return pow(max(c, vec3(0.0)), vec3(1.0 / 2.2));
        }

        void main() {
          vec4 baseCol = texture(tColor, vUv);
          float rawDepth = texture(tDepth, vUv).r;
          // Copy exact opaque depth into default framebuffer for Layer 1 transparent passes
          gl_FragDepth = rawDepth;

          // Painted screen-space backdrop for the collectible model.  Keeping the
          // backdrop out of the ACES tone mapper preserves the intended turquoise
          // and warm-cream gradient instead of washing it to near-white.
          if (rawDepth >= 0.9994) {
            vec2 uv = vUv;
            float aspect = uResolution.x / max(uResolution.y, 1.0);
            vec3 cTop = vec3(0.42, 0.64, 0.66);
            vec3 cUpper = vec3(0.65, 0.82, 0.78);
            vec3 cHorizon = vec3(0.955, 0.875, 0.72);
            vec3 cLow = vec3(0.76, 0.84, 0.77);

            float y = 1.0 - uv.y;
            vec3 bg = mix(cLow, cHorizon, smoothstep(0.0, 0.34, y));
            bg = mix(bg, cUpper, smoothstep(0.25, 0.68, y));
            bg = mix(bg, cTop, smoothstep(0.58, 1.0, y));

            // Warm sun haze low and behind the tree crown.
            vec2 haloPos = vec2(0.61, 0.20);
            float hd = length((uv - haloPos) * vec2(aspect, 1.0));
            float halo = exp(-hd * hd * 9.5) * 0.2 + exp(-hd * hd * 2.5) * 0.08;
            bg += vec3(1.0, 0.78, 0.46) * halo;

            // Two soft cloud banks painted in screen space for a storybook feel.
            float cloudA = exp(-pow((uv.x - 0.18) * 3.0, 2.0) - pow((uv.y - 0.25) * 10.0, 2.0));
            float cloudB = exp(-pow((uv.x - 0.84) * 3.6, 2.0) - pow((uv.y - 0.33) * 8.0, 2.0));
            float cloudGlow = (cloudA * 0.10 + cloudB * 0.075) * smoothstep(0.55, 0.15, uv.y);
            bg = mix(bg, vec3(1.0, 0.97, 0.87), cloudGlow);

            // Gentle corner vignette ties the backdrop to the model lighting.
            float vig = smoothstep(1.1, 0.28, length((uv - 0.5) * vec2(1.0, 0.9)));
            bg *= mix(0.91, 1.0, vig);

            // Very subtle paper grain.
            float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
            bg += grain / 255.0;

            fragColor = vec4(bg, 1.0);
            return;
          }

          vec2 texel = 0.95 / uResolution;

          float d0 = linearizeDepth(texture(tDepth, vUv + vec2(-texel.x, -texel.y)).r);
          float d1 = linearizeDepth(texture(tDepth, vUv + vec2( texel.x,  texel.y)).r);
          float d2 = linearizeDepth(texture(tDepth, vUv + vec2( texel.x, -texel.y)).r);
          float d3 = linearizeDepth(texture(tDepth, vUv + vec2(-texel.x,  texel.y)).r);

          float dCenter = linearizeDepth(rawDepth);
          float depthDiff = sqrt((d0 - d1) * (d0 - d1) + (d2 - d3) * (d2 - d3));
          float depthEdge = smoothstep(0.075, 0.25, depthDiff / max(dCenter * 0.09, 0.08));

          vec3 n0 = texture(tNormal, vUv + vec2(-texel.x, -texel.y)).rgb * 2.0 - 1.0;
          vec3 n1 = texture(tNormal, vUv + vec2( texel.x,  texel.y)).rgb * 2.0 - 1.0;
          vec3 n2 = texture(tNormal, vUv + vec2( texel.x, -texel.y)).rgb * 2.0 - 1.0;
          vec3 n3 = texture(tNormal, vUv + vec2(-texel.x,  texel.y)).rgb * 2.0 - 1.0;

          vec3 nd1 = n0 - n1;
          vec3 nd2 = n2 - n3;
          float normalDiff = sqrt(dot(nd1, nd1) + dot(nd2, nd2));
          float normalEdge = smoothstep(0.44, 0.88, normalDiff);

          // Combine cleanly: crisp silhouette edges, softer internal crease lines
          float edge = clamp(max(depthEdge * 0.68, normalEdge * 0.32), 0.0, 0.72);

          vec3 mapped = linearToSrgb(animeToneMap(baseCol.rgb));

          // Warm dark-olive-slate anime ink color modulated by local albedo so edges feel delicate & crisp
          vec3 inkSrgb = linearToSrgb(uOutlineColor);
          vec3 softInk = mix(inkSrgb, mapped * 0.36, 0.34);
          vec3 outRgb = mix(mapped, softInk, edge);

          // Gentle anime color vibrancy lift
          float lum = dot(outRgb, vec3(0.299, 0.587, 0.114));
          outRgb = clamp(mix(vec3(lum), outRgb, 1.1), 0.0, 1.0);

          // Soft warm/cool split-tone: golden sunlit areas, cooler teal shade.
          outRgb *= mix(vec3(0.965, 1.012, 1.02), vec3(1.035, 1.005, 0.965), smoothstep(0.22, 0.82, lum));
          // A breath of contrast and vignette, like a hand-painted animation celscape.
          outRgb = clamp((outRgb - 0.5) * 1.035 + 0.5, 0.0, 1.0);
          float vig = smoothstep(0.98, 0.28, length((vUv - 0.5) * vec2(1.08, 0.95)));
          outRgb *= mix(0.79, 1.0, vig);

          // Very fine dithering prevents banding in the soft anime sky.
          float dither = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
          outRgb += dither / 255.0;

          fragColor = vec4(outRgb, 1.0);
        }
      `,
    });

    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.postMat);
    this.postScene.add(quad);
  }

  setOutlineColor(color: THREE.ColorRepresentation): void {
    this.postMat.uniforms.uOutlineColor.value.set(color);
  }

  resize(width: number, height: number, dpr: number): void {
    const rw = Math.max(1, Math.floor(width * dpr));
    const rh = Math.max(1, Math.floor(height * dpr));
    this.colorTarget.setSize(rw, rh);
    this.normalTarget.setSize(rw, rh);
    this.postMat.uniforms.uResolution.value.set(rw, rh);
  }

  render(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    skyMesh?: THREE.Mesh | null
  ): void {
    this.postMat.uniforms.uCameraNear.value = camera.near;
    this.postMat.uniforms.uCameraFar.value = camera.far;

    // 1. Render Layer 0 solids + sky to colorTarget (captures exact opaque depth)
    camera.layers.set(0);
    renderer.autoClear = true;
    renderer.setRenderTarget(this.colorTarget);
    renderer.clear(true, true, true);
    renderer.render(scene, camera);

    // 2. Render Layer 0 solids (no sky) normals to normalTarget
    if (skyMesh) skyMesh.visible = false;
    const prevOverride = scene.overrideMaterial;
    const prevBg = scene.background;
    scene.overrideMaterial = this.normalOverride;
    scene.background = null;
    renderer.setRenderTarget(this.normalTarget);
    renderer.setClearColor(0x8080ff, 1);
    renderer.clear(true, true, true);
    renderer.render(scene, camera);
    scene.overrideMaterial = prevOverride;
    scene.background = prevBg;
    if (skyMesh) skyMesh.visible = true;

    // 3. Render fullscreen Anime Outline Composite onto screen, preserving gl_FragDepth
    renderer.setRenderTarget(null);
    renderer.autoClear = true;
    renderer.clear(true, true, true);
    renderer.render(this.postScene, this.postCamera);

    // 4. Render Layer 1 transparent atmospheric/water/glass/particle FX with exact depth occlusion
    camera.layers.set(1);
    renderer.autoClear = false;
    renderer.render(scene, camera);
    renderer.autoClear = true;
    camera.layers.enableAll();
  }
}
