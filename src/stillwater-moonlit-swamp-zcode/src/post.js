// Image finishing, in one small chain:  scene (HDR) → glow → final
// The glow only carries what is *over* its threshold (soft knee, threshold
// subtracted, fireflies clamped), so a broad sheet of bright water stays put while
// the moon, the lamp bulbs and the windows bloom. The final pass does exposure,
// the ACES curve, the sRGB transfer and the grade: greens muted, magenta kept,
// teal shadows, a soft vignette, fine grain, a whisper of chromatic aberration.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

const QUAD_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
  }
`;

const EXTRACT = /* glsl */ `
  uniform sampler2D tSrc;
  uniform vec2 uTexel;
  uniform float uThreshold;
  uniform float uKnee;
  varying vec2 vUv;
  void main() {
    vec3 c = texture2D( tSrc, vUv + uTexel * vec2( -1.0, -1.0 ) ).rgb
           + texture2D( tSrc, vUv + uTexel * vec2(  1.0, -1.0 ) ).rgb
           + texture2D( tSrc, vUv + uTexel * vec2( -1.0,  1.0 ) ).rgb
           + texture2D( tSrc, vUv + uTexel * vec2(  1.0,  1.0 ) ).rgb;
    c *= 0.25;
    // anything that is not a finite, sane colour (a NaN fails every comparison) is dropped
    if ( !( c.r >= 0.0 && c.g >= 0.0 && c.b >= 0.0 ) ) c = vec3( 0.0 );
    c = min( c, vec3( 12.0 ) );
    float l = max( c.r, max( c.g, c.b ) );
    float over = max( l - uThreshold, 0.0 );
    float w = smoothstep( uThreshold, uThreshold + uKnee, l ) * over / max( l, 1e-4 );
    gl_FragColor = vec4( min( c * w, vec3( 40.0 ) ), 1.0 );
  }
`;

const BLUR = /* glsl */ `
  uniform sampler2D tSrc;
  uniform vec2 uStep;
  varying vec2 vUv;
  void main() {
    vec3 sum = texture2D( tSrc, vUv ).rgb * 0.227027;
    sum += ( texture2D( tSrc, vUv + uStep * 1.384615 ).rgb + texture2D( tSrc, vUv - uStep * 1.384615 ).rgb ) * 0.316216;
    sum += ( texture2D( tSrc, vUv + uStep * 3.230769 ).rgb + texture2D( tSrc, vUv - uStep * 3.230769 ).rgb ) * 0.070270;
    gl_FragColor = vec4( sum, 1.0 );
  }
`;

const FINAL = /* glsl */ `
  uniform sampler2D tDiffuse;
  uniform sampler2D tGlow0;
  uniform sampler2D tGlow1;
  uniform sampler2D tGlow2;
  uniform float uExposure;
  uniform float uGlow;
  uniform float uTime;
  uniform float uFade;
  uniform float uGrain;
  uniform float uVignette;
  varying vec2 vUv;

  // Three.js's ACES fit, so the look matches what the scene was lit for
  vec3 aces( vec3 color ) {
    const mat3 inlet = mat3( vec3( 0.59719, 0.07600, 0.02840 ), vec3( 0.35458, 0.90834, 0.13383 ), vec3( 0.04823, 0.01566, 0.83777 ) );
    const mat3 outlet = mat3( vec3( 1.60475, -0.10208, -0.00327 ), vec3( -0.53108, 1.10813, -0.07276 ), vec3( -0.07367, -0.00605, 1.07602 ) );
    color = inlet * color;
    vec3 a = color * ( color + 0.0245786 ) - 0.000090537;
    vec3 b = color * ( 0.983729 * color + 0.4329510 ) + 0.238081;
    return clamp( outlet * ( a / b ), 0.0, 1.0 );
  }
  vec3 toSRGB( vec3 c ) {
    return mix( pow( max( c, vec3( 0.0 ) ), vec3( 0.41666 ) ) * 1.055 - 0.055, c * 12.92, vec3( lessThanEqual( c, vec3( 0.0031308 ) ) ) );
  }

  void main() {
    vec2 c = vUv - 0.5;
    // tight halo first; the wide levels only whisper, or they veil the trees around the moon
    vec3 glow = texture2D( tGlow0, vUv ).rgb * 0.55 + texture2D( tGlow1, vUv ).rgb * 0.22 + texture2D( tGlow2, vUv ).rgb * 0.12;
    // a whisper of lens: the channels part company towards the corners
    vec2 ca = c * dot( c, c ) * 0.0030;
    vec3 hdr;
    hdr.r = texture2D( tDiffuse, vUv + ca ).r + glow.r * uGlow;
    hdr.g = texture2D( tDiffuse, vUv ).g + glow.g * uGlow;
    hdr.b = texture2D( tDiffuse, vUv - ca ).b + glow.b * uGlow;
    if ( !( hdr.r >= 0.0 && hdr.g >= 0.0 && hdr.b >= 0.0 ) ) hdr = vec3( 0.0 );
    vec3 col = toSRGB( aces( min( hdr, vec3( 64.0 ) ) * uExposure / 0.6 ) );

    float l = dot( col, vec3( 0.2126, 0.7152, 0.0722 ) );
    float green = clamp( ( col.g - max( col.r, col.b ) ) * 4.0 + 0.35, 0.0, 1.0 );
    col = mix( vec3( l ), col, mix( 0.94, 0.58, green ) );
    col += vec3( 0.008, 0.02, 0.03 ) * pow( 1.0 - l, 2.0 );
    col *= mix( vec3( 1.0 ), vec3( 1.02, 0.985, 1.015 ), l );
    col = mix( col, col * col * ( 3.0 - 2.0 * col ), 0.07 );

    float vig = 1.0 - uVignette * smoothstep( 0.34, 1.05, length( c * vec2( 1.0, 0.9 ) ) * 1.3 );
    col *= vig;
    float grain = fract( sin( dot( gl_FragCoord.xy + mod( uTime * 61.0, 97.0 ), vec2( 127.1, 311.7 ) ) ) * 43758.5453 ) - 0.5;
    col += grain * uGrain * ( 1.25 - l );

    gl_FragColor = vec4( col * uFade, 1.0 );
  }
`;

/** Thresholded, blurred, subsampled glow. Renders into its own targets; swaps nothing. */
class GlowPass extends Pass {
  constructor() {
    super();
    this.needsSwap = false;
    this.extract = new THREE.ShaderMaterial({
      uniforms: { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uThreshold: { value: 1.0 }, uKnee: { value: 0.7 } },
      vertexShader: QUAD_VERT, fragmentShader: EXTRACT, depthTest: false, depthWrite: false,
    });
    this.blur = new THREE.ShaderMaterial({
      uniforms: { tSrc: { value: null }, uStep: { value: new THREE.Vector2() } },
      vertexShader: QUAD_VERT, fragmentShader: BLUR, depthTest: false, depthWrite: false,
    });
    this.quad = new FullScreenQuad(this.extract);
    this.seed = null;      // where the thresholded scene lands
    this.levels = [];      // three ever-coarser ping-pong pairs
  }

  setSize(width, height) {
    this.seed?.dispose();
    for (const level of this.levels) for (const t of [level.a, level.b]) t.dispose();
    this.seed = null;
    this.levels = [];
    for (let i = 0; i < 3; i++) {
      const w = Math.max(1, Math.round(width / (4 << i))), h = Math.max(1, Math.round(height / (4 << i)));
      const make = () => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false });
      if (i === 0) this.seed = make();
      this.levels.push({ a: make(), b: make(), w, h });
    }
    this.extract.uniforms.uTexel.value.set(1 / width, 1 / height);
  }

  render(renderer, _writeBuffer, readBuffer) {
    const q = this.quad;
    const run = (material, target) => {
      q.material = material;
      renderer.setRenderTarget(target);
      q.render(renderer);
    };
    this.extract.uniforms.tSrc.value = readBuffer.texture;
    run(this.extract, this.seed);
    // Two separable iterations a level. Each level starts from the one before it,
    // so it doubles as a downsample. Nothing is ever read and written at once.
    let input = this.seed;
    for (const level of this.levels) {
      for (let i = 0; i < 2; i++) {
        this.blur.uniforms.tSrc.value = input.texture;
        this.blur.uniforms.uStep.value.set(1 / level.w, 0);
        run(this.blur, level.a);
        this.blur.uniforms.tSrc.value = level.a.texture;
        this.blur.uniforms.uStep.value.set(0, 1 / level.h);
        run(this.blur, level.b);
        input = level.b;
      }
    }
  }
}

export function createPost(renderer, scene, camera) {
  const size = renderer.getDrawingBufferSize(new THREE.Vector2());
  // MSAA on the scene target keeps rails, reeds and rigging calm
  const target = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, target);
  composer.addPass(new RenderPass(scene, camera));
  const glow = new GlowPass();
  composer.addPass(glow);
  const final = new ShaderPass({
    uniforms: {
      tDiffuse: { value: null },
      tGlow0: { value: null },
      tGlow1: { value: null },
      tGlow2: { value: null },
      uExposure: { value: 1.1 },
      uGlow: { value: 0.85 },
      uTime: { value: 0 },
      uFade: { value: 1 },
      uGrain: { value: 0.026 },
      uVignette: { value: 0.32 },
    },
    vertexShader: QUAD_VERT,
    fragmentShader: FINAL,
  });
  composer.addPass(final);

  let fade = 1;          // 1 = clear, 0 = black
  let dip = 0;           // seconds left in a cut's dip to black

  return {
    composer,
    glow,
    final,
    setSize(w, h) {
      composer.setSize(w, h);   // forwards to every pass, glow included
    },
    /** From black on first light. */
    reveal(instant = false) {
      fade = instant ? 1 : 0;
    },
    /** A quick breath of darkness so an edit reads as a cut, not a jump. */
    cut() {
      dip = 0.7;
    },
    render(dt, time) {
      if (fade < 1) fade = Math.min(1, fade + dt / 3.2);
      let f = fade;
      if (dip > 0) {
        dip = Math.max(0, dip - dt);
        const k = 1 - dip / 0.7;
        f *= k < 0.32 ? 1 - (k / 0.32) * 0.92 : 0.08 + ((k - 0.32) / 0.68) * 0.92;
      }
      const u = final.uniforms;
      u.tGlow0.value = glow.levels[0].b.texture;
      u.tGlow1.value = glow.levels[1].b.texture;
      u.tGlow2.value = glow.levels[2].b.texture;
      u.uFade.value = f;
      u.uTime.value = time;
      composer.render(dt);
    },
  };
}
