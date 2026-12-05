import * as THREE from 'three';

/**
 * Screen-space anime ink pass.
 *
 * 1. Render the opaque scene (and the pixel heroine) to a linear HDR target.
 * 2. Render view normals to a second target, skipping billboarded / alpha art.
 * 3. Composite with a hand-painted sky, soft depth + crease ink, and cel grade.
 * 4. Render transparent atmosphere (petals, glows, shadow blobs) with correct depth.
 */
export class AnimeOutlinePipeline {
  private colorTarget: THREE.WebGLRenderTarget;
  private normalTarget: THREE.WebGLRenderTarget;
  private normalOverride: THREE.MeshNormalMaterial;
  private postScene: THREE.Scene;
  private postCamera: THREE.OrthographicCamera;
  private postMat: THREE.ShaderMaterial;
  private skipNormal: THREE.Object3D[] = [];
  private hadVisibility: boolean[] = [];

  constructor(width: number, height: number, dpr: number, maxSamples = 4) {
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
      samples: Math.max(0, Math.min(4, maxSamples)),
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
        uCameraFar: { value: 120.0 },
        uTime: { value: 0 },
        uOutlineColor: { value: new THREE.Color(0x393135) },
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
        uniform float uTime;
        uniform vec3 uOutlineColor;

        in vec2 vUv;
        out vec4 fragColor;

        float linearizeDepth(float d) {
          float z = d * 2.0 - 1.0;
          return (2.0 * uCameraNear * uCameraFar) / (uCameraFar + uCameraNear - z * (uCameraFar - uCameraNear));
        }

        vec3 animeToneMap(vec3 x) {
          x *= 1.04;
          vec3 a = x * (2.51 * x + 0.03);
          vec3 b = x * (2.43 * x + 0.59) + 0.14;
          return clamp(a / b, 0.0, 1.0);
        }

        vec3 linearToSrgb(vec3 c) {
          return pow(max(c, vec3(0.0)), vec3(1.0 / 2.2));
        }

        float hash21(vec2 p) {
          p = fract(p * vec2(123.34, 345.45));
          p += dot(p, p + 34.345);
          return fract(p.x * p.y);
        }

        float vnoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float a = hash21(i);
          float b = hash21(i + vec2(1.0, 0.0));
          float c = hash21(i + vec2(0.0, 1.0));
          float d = hash21(i + vec2(1.0, 1.0));
          return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
        }

        float fbm(vec2 p) {
          float v = 0.0;
          float a = 0.5;
          for (int i = 0; i < 4; i++) {
            v += vnoise(p) * a;
            p *= 2.03;
            a *= 0.5;
          }
          return v;
        }

        float softEllipse(vec2 uv, vec2 c, vec2 r, float softness) {
          vec2 p = (uv - c) / r;
          float d = length(p);
          return 1.0 - smoothstep(1.0 - softness, 1.0 + softness, d);
        }

        vec3 paintedSky(vec2 uv) {
          float aspect = uResolution.x / max(uResolution.y, 1.0);
          float y = uv.y;

          vec3 cTop = vec3(0.49, 0.67, 0.68);
          vec3 cUpper = vec3(0.67, 0.81, 0.78);
          vec3 cHorizon = vec3(0.965, 0.888, 0.742);
          vec3 cLow = vec3(0.81, 0.875, 0.80);

          vec3 bg = mix(cLow, cHorizon, smoothstep(0.0, 0.32, y));
          bg = mix(bg, cUpper, smoothstep(0.26, 0.67, y));
          bg = mix(bg, cTop, smoothstep(0.63, 1.0, y));

          // Warm morning halo, low behind the shrine roof.
          vec2 sunPos = vec2(0.29, 0.57);
          float sunD = length((uv - sunPos) * vec2(aspect * 1.05, 1.0));
          float halo = exp(-sunD * sunD * 9.2) * 0.115 + exp(-sunD * sunD * 2.6) * 0.06;
          bg += vec3(1.0, 0.79, 0.48) * halo;
          bg += vec3(1.0, 0.92, 0.72) * exp(-sunD * sunD * 80.0) * 0.13;

          // Two thin, slow cloud banks. They wrap around the screen, never steal focus.
          float driftA = uTime * 0.0023;
          float driftB = uTime * 0.00145;

          vec2 cA = vec2(fract(0.14 + driftA * 0.24) * 1.38 - 0.19, 0.642);
          vec2 cB = vec2(fract(0.68 + driftA * 0.18) * 1.34 - 0.17, 0.716);
          vec2 cC = vec2(fract(0.44 + driftB * 0.22) * 1.42 - 0.21, 0.60);
          vec2 cD = vec2(fract(0.88 + driftB * 0.16) * 1.36 - 0.18, 0.795);
          vec2 cE = vec2(fract(0.31 + driftA * 0.12) * 1.42 - 0.21, 0.845);
          vec2 cF = vec2(fract(0.74 + driftB * 0.2) * 1.38 - 0.19, 0.675);

          float cloudA = softEllipse(uv, cA, vec2(0.22, 0.015), 0.8);
          float cloudB = softEllipse(uv, cB, vec2(0.18, 0.012), 0.84);
          float cloudC = softEllipse(uv, cC, vec2(0.26, 0.011), 0.84);
          float cloudD = softEllipse(uv, cD, vec2(0.14, 0.009), 0.88);
          float cloudE = softEllipse(uv, cE, vec2(0.16, 0.008), 0.88);
          float cloudF = softEllipse(uv, cF, vec2(0.15, 0.008), 0.9);

          vec2 nUv = vec2(uv.x * 2.6 + uTime * 0.0016, uv.y * 7.0);
          float textureN = fbm(nUv);
          float textureN2 = fbm(nUv * 1.8 + vec2(4.2, 1.1));
          float wisp = cloudA * 0.72 + cloudB * 0.56 + cloudC * 0.44 + cloudD * 0.34 + cloudE * 0.28 + cloudF * 0.26;
          wisp *= 0.72 + textureN * 0.34 + textureN2 * 0.18;
          float horizonFade = smoothstep(0.48, 0.58, y) * smoothstep(0.97, 0.72, y);
          wisp *= horizonFade;
          vec3 cloudTint = mix(vec3(0.88, 0.945, 0.925), vec3(1.0, 0.988, 0.95), smoothstep(0.52, 0.82, y));
          bg = mix(bg, cloudTint, clamp(wisp * 0.92, 0.0, 0.54));

          // Very faint distant mountain wash at the very bottom, read as painted scenery.
          float mountain = smoothstep(0.18, 0.055, y) * (0.55 + 0.45 * fbm(vec2(uv.x * 3.1, 1.5)));
          bg = mix(bg, vec3(0.61, 0.70, 0.66), mountain * 0.09);

          // Light wash and paper grain.
          float wash = smoothstep(1.25, 0.2, length((uv - vec2(0.5, 0.52)) * vec2(0.92, 0.78)));
          bg *= mix(0.935, 1.035, wash);
          float grain = hash21(gl_FragCoord.xy * 1.13) - 0.5;
          bg += grain / 255.0;

          return bg;
        }

        void main() {
          vec4 baseCol = texture(tColor, vUv);
          float rawDepth = texture(tDepth, vUv).r;
          gl_FragDepth = rawDepth;

          if (rawDepth >= 0.9994) {
            fragColor = vec4(paintedSky(vUv), 1.0);
            return;
          }

          vec2 texel = 0.92 / uResolution;

          float d0 = linearizeDepth(texture(tDepth, vUv + vec2(-texel.x, -texel.y)).r);
          float d1 = linearizeDepth(texture(tDepth, vUv + vec2( texel.x,  texel.y)).r);
          float d2 = linearizeDepth(texture(tDepth, vUv + vec2( texel.x, -texel.y)).r);
          float d3 = linearizeDepth(texture(tDepth, vUv + vec2(-texel.x,  texel.y)).r);

          float dCenter = linearizeDepth(rawDepth);
          float depthDiff = sqrt((d0 - d1) * (d0 - d1) + (d2 - d3) * (d2 - d3));
          float depthEdge = smoothstep(0.052, 0.19, depthDiff / max(dCenter * 0.085, 0.08));

          vec3 n0 = texture(tNormal, vUv + vec2(-texel.x, -texel.y)).rgb * 2.0 - 1.0;
          vec3 n1 = texture(tNormal, vUv + vec2( texel.x,  texel.y)).rgb * 2.0 - 1.0;
          vec3 n2 = texture(tNormal, vUv + vec2( texel.x, -texel.y)).rgb * 2.0 - 1.0;
          vec3 n3 = texture(tNormal, vUv + vec2(-texel.x,  texel.y)).rgb * 2.0 - 1.0;

          vec3 nd1 = n0 - n1;
          vec3 nd2 = n2 - n3;
          float normalDiff = sqrt(dot(nd1, nd1) + dot(nd2, nd2));
          float normalEdge = smoothstep(0.55, 0.96, normalDiff);

          float edge = clamp(max(depthEdge * 0.7, normalEdge * 0.2), 0.0, 0.66);

          vec3 mapped = linearToSrgb(animeToneMap(baseCol.rgb));
          vec3 inkSrgb = linearToSrgb(uOutlineColor);
          vec3 softInk = mix(inkSrgb, mapped * 0.34, 0.35);
          vec3 outRgb = mix(mapped, softInk, edge);

          // Gentle cel vibrancy + warm sun / cool shade split tone.
          float lum = dot(outRgb, vec3(0.299, 0.587, 0.114));
          outRgb = clamp(mix(vec3(lum), outRgb, 1.07), 0.0, 1.0);
          outRgb *= mix(vec3(0.965, 1.012, 1.022), vec3(1.035, 1.004, 0.962), smoothstep(0.25, 0.82, lum));
          outRgb = clamp((outRgb - 0.5) * 1.028 + 0.5, 0.0, 1.0);

          float vig = smoothstep(1.02, 0.27, length((vUv - 0.5) * vec2(1.06, 0.94)));
          outRgb *= mix(0.82, 1.0, vig);

          float dither = hash21(gl_FragCoord.xy) - 0.5;
          outRgb += dither / 255.0;

          fragColor = vec4(outRgb, 1.0);
        }
      `,
    });

    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.postMat);
    this.postScene.add(quad);
  }

  setSkipNormal(objects: THREE.Object3D[]): void {
    this.skipNormal = objects;
    this.hadVisibility = objects.map(() => true);
  }

  setTime(t: number): void {
    this.postMat.uniforms.uTime.value = t;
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
    camera: THREE.PerspectiveCamera
  ): void {
    this.postMat.uniforms.uCameraNear.value = camera.near;
    this.postMat.uniforms.uCameraFar.value = camera.far;

    // 1. Linear color + depth
    camera.layers.set(0);
    renderer.autoClear = true;
    renderer.setRenderTarget(this.colorTarget);
    renderer.clear(true, true, true);
    renderer.render(scene, camera);

    // 2. View normals, with hand-drawn sprites hidden so they don't make rectangles of ink.
    this.hadVisibility = this.skipNormal.map((o) => o.visible);
    for (const o of this.skipNormal) o.visible = false;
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
    this.skipNormal.forEach((o, i) => {
      o.visible = this.hadVisibility[i];
    });

    // 3. Composite the painted sky, color, and inks to the screen.
    renderer.setRenderTarget(null);
    renderer.autoClear = true;
    renderer.clear(true, true, true);
    renderer.render(this.postScene, this.postCamera);

    // 4. Transparent atmosphere / glow / shadow blobs with exact depth.
    camera.layers.set(1);
    renderer.autoClear = false;
    renderer.render(scene, camera);
    renderer.autoClear = true;
    camera.layers.enableAll();
  }
}
