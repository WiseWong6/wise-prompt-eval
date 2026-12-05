import * as THREE from 'three';

/**
 * 夜市版描边后处理。场景先渲染到 HalfFloat 颜色缓冲，再渲染法线，
 * 在合成阶段用深度 / 法线 Roberts-Cross 提取轮廓，同时把冷蓝夜色和
 * 一点点暖色光雾画在模型背后。比起给每个小物件套壳描边，这样更干净。
 */
export class MarketOutline {
  private colorTarget: THREE.WebGLRenderTarget;
  private normalTarget: THREE.WebGLRenderTarget;
  private normalOverride: THREE.MeshNormalMaterial;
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
      depthTexture
    });
    this.normalTarget = new THREE.WebGLRenderTarget(rw, rh, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      depthBuffer: true
    });
    this.normalOverride = new THREE.MeshNormalMaterial({ side: THREE.DoubleSide });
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
        uCameraFar: { value: 220 },
        uOutlineColor: { value: new THREE.Color(0x090a0d) },
        uEdgeStrength: { value: 1.0 },
        uExposure: { value: 1.0 }
      },
      vertexShader: /* glsl */ `
        out vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = vec4(position.xy, 0.0, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        precision highp float;

        uniform sampler2D tColor;
        uniform sampler2D tDepth;
        uniform sampler2D tNormal;
        uniform vec2 uResolution;
        uniform float uCameraNear;
        uniform float uCameraFar;
        uniform vec3 uOutlineColor;
        uniform float uEdgeStrength;
        uniform float uExposure;

        in vec2 vUv;
        out vec4 fragColor;

        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
        }

        float linearizeDepth(float d) {
          float z = d * 2.0 - 1.0;
          return (2.0 * uCameraNear * uCameraFar) / (uCameraFar + uCameraNear - z * (uCameraFar - uCameraNear));
        }

        vec3 animeToneMap(vec3 x) {
          x *= uExposure;
          vec3 a = x * (2.51 * x + 0.03);
          vec3 b = x * (2.43 * x + 0.59) + 0.14;
          return clamp(a / b, 0.0, 1.0);
        }

        vec3 linearToSrgb(vec3 c) {
          vec3 lo = c * 12.92;
          vec3 hi = 1.055 * pow(max(c, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055;
          return mix(lo, hi, step(vec3(0.0031308), c));
        }

        vec3 skyColor(vec2 uv) {
          float aspect = uResolution.x / max(uResolution.y, 1.0);
          float y = 1.0 - uv.y;
          vec3 top = vec3(0.005, 0.011, 0.030);
          vec3 upper = vec3(0.012, 0.030, 0.070);
          vec3 horizon = vec3(0.024, 0.056, 0.105);
          vec3 low = vec3(0.020, 0.030, 0.048);

          vec3 sky = mix(low, horizon, smoothstep(0.0, 0.44, y));
          sky = mix(sky, upper, smoothstep(0.34, 0.78, y));
          sky = mix(sky, top, smoothstep(0.72, 1.0, y));

          // 只有模型背后透出一点暖雾，天空本身仍然是冷蓝的
          vec2 p = uv - vec2(0.5, 0.42);
          float halo = exp(-pow(length(p * vec2(0.88, 1.5)) * 2.4, 2.0));
          sky += vec3(0.15, 0.070, 0.030) * halo * 0.34;
          vec2 p2 = uv - vec2(0.5, 0.20);
          float halo2 = exp(-pow(length(p2 * vec2(1.3, 3.1)) * 2.7, 2.0));
          sky += vec3(0.12, 0.062, 0.034) * halo2 * 0.72;

          // 极淡的云带与星点：足够让背景有层次，不抢模型
          float cloudA = exp(-pow((uv.x - 0.18) * 2.7, 2.0) - pow((uv.y - 0.77) * 10.0, 2.0));
          float cloudB = exp(-pow((uv.x - 0.82) * 3.4, 2.0) - pow((uv.y - 0.65) * 8.0, 2.0));
          sky = mix(sky, vec3(0.030, 0.049, 0.083), (cloudA * 0.14 + cloudB * 0.09));
          float stars = step(0.9982, hash(floor(uv * uResolution * 0.5)));
          stars *= smoothstep(0.4, 0.9, y);
          sky += vec3(0.28, 0.36, 0.52) * stars * 0.16;

          float vig = smoothstep(1.1, 0.22, length((uv - 0.5) * vec2(1.06, 0.94)));
          sky *= mix(0.74, 1.0, vig);
          return sky;
        }

        void main() {
          vec4 baseCol = texture(tColor, vUv);
          float rawDepth = texture(tDepth, vUv).r;
          gl_FragDepth = rawDepth;

          if (rawDepth >= 0.9994) {
            vec3 bg = linearToSrgb(skyColor(vUv));
            float grain = hash(gl_FragCoord.xy) - 0.5;
            bg += grain / 240.0;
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
          float depthEdge = smoothstep(0.045, 0.19, depthDiff / max(dCenter * 0.08, 0.065));

          vec3 n0 = texture(tNormal, vUv + vec2(-texel.x, -texel.y)).rgb * 2.0 - 1.0;
          vec3 n1 = texture(tNormal, vUv + vec2( texel.x,  texel.y)).rgb * 2.0 - 1.0;
          vec3 n2 = texture(tNormal, vUv + vec2( texel.x, -texel.y)).rgb * 2.0 - 1.0;
          vec3 n3 = texture(tNormal, vUv + vec2(-texel.x,  texel.y)).rgb * 2.0 - 1.0;
          vec3 nd1 = n0 - n1;
          vec3 nd2 = n2 - n3;
          float normalDiff = sqrt(dot(nd1, nd1) + dot(nd2, nd2));
          float normalEdge = smoothstep(0.46, 0.92, normalDiff);

          float edge = clamp(max(depthEdge * 0.68, normalEdge * 0.27), 0.0, 0.72) * uEdgeStrength;

          vec3 mapped = linearToSrgb(animeToneMap(baseCol.rgb));
          mapped = mapped * 0.985 + 0.012;

          vec3 ink = linearToSrgb(uOutlineColor);
          vec3 softInk = mix(ink, mapped * 0.22, 0.35);
          vec3 outRgb = mix(mapped, softInk, edge);

          float lum = dot(outRgb, vec3(0.299, 0.587, 0.114));
          // 夜色里保留一点冷蓝的暗部，但把灯光周围推向琥珀色
          outRgb *= mix(vec3(0.87, 0.95, 1.12), vec3(1.075, 1.01, 0.88), smoothstep(0.14, 0.80, lum));
          outRgb = clamp((outRgb - 0.5) * 1.055 + 0.5, 0.0, 1.0);
          outRgb = mix(vec3(lum), outRgb, 1.08);

          float vig = smoothstep(1.05, 0.30, length((vUv - 0.5) * vec2(1.02, 0.95)));
          outRgb *= mix(0.72, 1.0, vig);

          float dither = hash(gl_FragCoord.xy) - 0.5;
          outRgb += dither / 255.0;

          fragColor = vec4(outRgb, 1.0);
        }
      `
    });

    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.postMat);
    this.postScene.add(quad);
  }

  setExposure(v: number): void {
    this.postMat.uniforms.uExposure.value = v;
  }

  setEdgeStrength(v: number): void {
    this.postMat.uniforms.uEdgeStrength.value = v;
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
    afterColor?: () => void
  ): void {
    this.postMat.uniforms.uCameraNear.value = camera.near;
    this.postMat.uniforms.uCameraFar.value = camera.far;

    camera.layers.set(0);
    renderer.autoClear = true;
    renderer.setRenderTarget(this.colorTarget);
    renderer.clear(true, true, true);
    renderer.render(scene, camera);
    afterColor?.();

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

    renderer.setRenderTarget(null);
    renderer.autoClear = true;
    renderer.clear(true, true, true);
    renderer.render(this.postScene, this.postCamera);

    // 灯光光晕与蒸汽是后期叠加的，放在描边之后直接画到屏幕上
    camera.layers.set(1);
    renderer.autoClear = false;
    renderer.render(scene, camera);
    renderer.autoClear = true;
    camera.layers.enableAll();
  }
}
