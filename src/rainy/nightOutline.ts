import * as THREE from 'three';

/**
 * 雨夜版描边后处理：深度 + 法线 Roberts-Cross 描边，
 * 空像素处直接绘制手绘感的夜空背景（深靛蓝 + 城市光雾）。
 */
export class NightOutlinePipeline {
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
      depthTexture,
    });

    this.normalTarget = new THREE.WebGLRenderTarget(rw, rh, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      depthBuffer: true,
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
        uCameraFar: { value: 200.0 },
        uOutlineColor: { value: new THREE.Color(0x070a12) },
        uEdgeStrength: { value: 1.0 },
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
        uniform float uEdgeStrength;

        in vec2 vUv;
        out vec4 fragColor;

        float linearizeDepth(float d) {
          float z = d * 2.0 - 1.0;
          return (2.0 * uCameraNear * uCameraFar) / (uCameraFar + uCameraNear - z * (uCameraFar - uCameraNear));
        }

        vec3 animeToneMap(vec3 x) {
          x *= 1.2;
          vec3 a = x * (2.51 * x + 0.03);
          vec3 b = x * (2.43 * x + 0.59) + 0.14;
          return clamp(a / b, 0.0, 1.0);
        }

        vec3 linearToSrgb(vec3 c) {
          return pow(max(c, vec3(0.0)), vec3(1.0 / 2.2));
        }

        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
        }

        void main() {
          vec4 baseCol = texture(tColor, vUv);
          float rawDepth = texture(tDepth, vUv).r;
          gl_FragDepth = rawDepth;

          if (rawDepth >= 0.9994) {
            vec2 uv = vUv;
            float aspect = uResolution.x / max(uResolution.y, 1.0);
            float y = 1.0 - uv.y;

            vec3 cTop = vec3(0.020, 0.030, 0.058);
            vec3 cUpper = vec3(0.040, 0.060, 0.104);
            vec3 cHorizon = vec3(0.112, 0.136, 0.196);
            vec3 cLow = vec3(0.028, 0.036, 0.056);

            vec3 bg = mix(cLow, cHorizon, smoothstep(0.0, 0.42, y));
            bg = mix(bg, cUpper, smoothstep(0.30, 0.74, y));
            bg = mix(bg, cTop, smoothstep(0.62, 1.0, y));

            // 城市光雾：低处一抹暖玫瑰色，被雨云揉开
            vec2 glowPos = vec2(0.44, 0.4);
            float gd = length((uv - glowPos) * vec2(aspect * 0.8, 1.0));
            float haze = exp(-gd * gd * 7.0) * 0.13 + exp(-gd * gd * 1.9) * 0.05;
            bg += vec3(0.30, 0.20, 0.26) * haze;

            // 雨云带
            float cloudA = exp(-pow((uv.x - 0.22) * 2.6, 2.0) - pow((uv.y - 0.72) * 9.0, 2.0));
            float cloudB = exp(-pow((uv.x - 0.78) * 3.1, 2.0) - pow((uv.y - 0.62) * 7.5, 2.0));
            float cloud = (cloudA * 0.085 + cloudB * 0.06) * smoothstep(0.25, 0.85, y);
            bg = mix(bg, vec3(0.16, 0.19, 0.27), cloud);

            // 云隙间极淡的光斑
            float glimmer = smoothstep(0.996, 1.0, hash(floor(uv * uResolution * 0.22)));
            bg += vec3(0.24, 0.30, 0.40) * glimmer * smoothstep(0.6, 0.98, y) * 0.35;

            float vig = smoothstep(1.15, 0.25, length((uv - 0.5) * vec2(1.02, 0.92)));
            bg *= mix(0.82, 1.0, vig);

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
          float depthEdge = smoothstep(0.055, 0.20, depthDiff / max(dCenter * 0.085, 0.07));

          vec3 n0 = texture(tNormal, vUv + vec2(-texel.x, -texel.y)).rgb * 2.0 - 1.0;
          vec3 n1 = texture(tNormal, vUv + vec2( texel.x,  texel.y)).rgb * 2.0 - 1.0;
          vec3 n2 = texture(tNormal, vUv + vec2( texel.x, -texel.y)).rgb * 2.0 - 1.0;
          vec3 n3 = texture(tNormal, vUv + vec2(-texel.x,  texel.y)).rgb * 2.0 - 1.0;

          vec3 nd1 = n0 - n1;
          vec3 nd2 = n2 - n3;
          float normalDiff = sqrt(dot(nd1, nd1) + dot(nd2, nd2));
          float normalEdge = smoothstep(0.40, 0.86, normalDiff);

          float edge = clamp(max(depthEdge * 0.72, normalEdge * 0.30), 0.0, 0.8) * uEdgeStrength;

          vec3 mapped = linearToSrgb(animeToneMap(baseCol.rgb));
          mapped = mapped * 0.985 + 0.012;

          vec3 inkSrgb = linearToSrgb(uOutlineColor);
          vec3 softInk = mix(inkSrgb, mapped * 0.30, 0.42);
          vec3 outRgb = mix(mapped, softInk, edge);

          float lum = dot(outRgb, vec3(0.299, 0.587, 0.114));
          outRgb = clamp(mix(vec3(lum), outRgb, 1.12), 0.0, 1.0);

          // 冷影 / 暖光分离调色
          outRgb *= mix(vec3(0.94, 0.99, 1.06), vec3(1.05, 1.0, 0.93), smoothstep(0.18, 0.85, lum));
          outRgb = clamp((outRgb - 0.5) * 1.06 + 0.5, 0.0, 1.0);

          float vig = smoothstep(1.02, 0.26, length((vUv - 0.5) * vec2(1.06, 0.94)));
          outRgb *= mix(0.72, 1.0, vig);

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
    camera: THREE.PerspectiveCamera
  ): void {
    this.postMat.uniforms.uCameraNear.value = camera.near;
    this.postMat.uniforms.uCameraFar.value = camera.far;

    camera.layers.set(0);
    renderer.autoClear = true;
    renderer.setRenderTarget(this.colorTarget);
    renderer.clear(true, true, true);
    renderer.render(scene, camera);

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

    camera.layers.set(1);
    renderer.autoClear = false;
    renderer.render(scene, camera);
    renderer.autoClear = true;
    camera.layers.enableAll();
  }
}
