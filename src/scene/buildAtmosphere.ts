import * as THREE from 'three';
import { SharedAnimeUniforms } from '../materials/toonMaterials';
import { createGodRayMaterial } from '../materials/customShaders';
import { SeededRNG, setLayerRecursive } from '../utils/rng';

export interface AtmosphereResult {
  transparentGroup: THREE.Group;
  update: (elapsed: number, camera: THREE.Camera) => void;
}

/**
 * Procedural soft radial glow sprite for golden dust motes
 */
function createDustTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0, 'rgba(255, 252, 224, 1.0)');
  g.addColorStop(0.35, 'rgba(255, 236, 162, 0.72)');
  g.addColorStop(1, 'rgba(255, 220, 120, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Procedural delicate feathery dandelion fluff seed (蒲公英绒毛) sprite
 */
function createDandelionTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 128, 128);

  // Soft golden-white halo around the fluff crown
  const halo = ctx.createRadialGradient(64, 48, 4, 64, 48, 44);
  halo.addColorStop(0, 'rgba(255, 255, 245, 0.92)');
  halo.addColorStop(0.5, 'rgba(255, 249, 222, 0.32)');
  halo.addColorStop(1, 'rgba(255, 245, 200, 0.0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, 128, 128);

  // Delicate feathery pappus bristles fanning upward like a tiny umbrella
  ctx.strokeStyle = 'rgba(255, 254, 246, 0.95)';
  ctx.lineCap = 'round';
  ctx.lineWidth = 2.2;
  for (let i = 0; i < 16; i++) {
    const a = (i / 15) * Math.PI * 1.15 - Math.PI * 1.075;
    const len = 26 + (i % 2) * 7;
    ctx.beginPath();
    ctx.moveTo(64, 52);
    ctx.lineTo(64 + Math.cos(a) * len, 52 + Math.sin(a) * len);
    ctx.stroke();
  }

  // Slender stem & tiny golden-brown achene seed at the bottom
  ctx.strokeStyle = 'rgba(248, 242, 220, 0.88)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(64, 52);
  ctx.lineTo(64, 96);
  ctx.stroke();

  ctx.fillStyle = 'rgba(218, 186, 122, 0.95)';
  ctx.beginPath();
  ctx.ellipse(64, 102, 4.2, 8.5, 0, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

export function buildAtmosphere(
  shared: SharedAnimeUniforms,
  sunPosition: THREE.Vector3
): AtmosphereResult {
  const transparentGroup = new THREE.Group();
  const rng = new SeededRNG(909);

  // Direction light travels: from sun toward origin
  const lightDir = sunPosition.clone().normalize().negate();
  const up = new THREE.Vector3(0, 1, 0);
  // Quaternion aligning cylinder's -Y axis along lightDir (so cylinder top faces the sun!)
  const shaftQuat = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, -1, 0),
    lightDir
  );

  // =========================================================================
  // 1. CLEAR VOLUMETRIC TYNDALL GOD RAYS (数道清晰的丁达尔光柱)
  // =========================================================================
  interface ShaftSpec {
    /** Landing point on floor/props where the beam hits */
    target: THREE.Vector3;
    length: number;
    rTop: number;
    rBot: number;
    intensity: number;
  }

  const shafts: ShaftSpec[] = [
    // Hero shaft: from the canopy gap, through the broken storefront, to the café floor.
    { target: new THREE.Vector3(-2.35, 0.28, 1.05), length: 7.2, rTop: 0.34, rBot: 1.15, intensity: 0.44 },
    // Cool gold shaft spilling over the piano corner.
    { target: new THREE.Vector3(-0.85, 0.34, -0.4), length: 6.7, rTop: 0.3, rBot: 0.95, intensity: 0.4 },
    // Broad shaft onto the front sidewalk and mossy planters.
    { target: new THREE.Vector3(-4.4, 0.22, 3.7), length: 6.4, rTop: 0.32, rBot: 1.15, intensity: 0.32 },
    // Leaf-gap shaft over the pond, catching floating dust and petals.
    { target: new THREE.Vector3(4.6, 0.0, 4.9), length: 6.8, rTop: 0.28, rBot: 0.95, intensity: 0.28 },
    // Hero exterior shaft falling through the open street corner, fully visible against the asphalt.
    { target: new THREE.Vector3(1.2, 0.1, 2.85), length: 7.1, rTop: 0.3, rBot: 1.15, intensity: 0.4 },
    // A quiet ray through the upper floor, visible behind the tree.
    { target: new THREE.Vector3(-4.0, 3.25, -3.7), length: 5.5, rTop: 0.24, rBot: 0.7, intensity: 0.24 },
    // Two crisp late-afternoon columns falling onto the empty crossing.
    { target: new THREE.Vector3(2.85, 0.12, 4.35), length: 5.6, rTop: 0.24, rBot: 0.88, intensity: 0.4 },
    { target: new THREE.Vector3(-1.55, 0.16, 4.95), length: 5.0, rTop: 0.2, rBot: 0.76, intensity: 0.34 },
  ];

  const beamGlowTexture = createDustTexture();
  for (const s of shafts) {
    const geo = new THREE.CylinderGeometry(s.rTop, s.rBot, s.length, 26, 1, true);
    const mat = createGodRayMaterial(shared, s.intensity * 2.5);
    const mesh = new THREE.Mesh(geo, mat);
    // Place cylinder center halfway up from target back toward the sun
    const center = s.target.clone().addScaledVector(lightDir, -s.length * 0.5);
    mesh.position.copy(center);
    mesh.quaternion.copy(shaftQuat);
    setLayerRecursive(mesh, 1);
    mesh.renderOrder = 4;
    transparentGroup.add(mesh);

    // A soft pool where the column lands, so the light feels grounded.
    const pool = new THREE.Mesh(
      new THREE.PlaneGeometry(s.rBot * 1.55, s.rBot * 1.55),
      new THREE.MeshBasicMaterial({
        map: beamGlowTexture,
        color: 0xffdf9f,
        transparent: true,
        opacity: 0.15,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(s.target.x, s.target.y + 0.035, s.target.z);
    setLayerRecursive(pool, 1);
    pool.renderOrder = 3;
    transparentGroup.add(pool);
  }


  // A warm interior haze veil that sells the luminous 'secret base' beyond the shop frame.
  const veilTexture = createDustTexture();
  const veil = new THREE.Mesh(
    new THREE.PlaneGeometry(7.4, 4.8),
    new THREE.MeshBasicMaterial({
      map: veilTexture,
      color: 0xffdf9c,
      transparent: true,
      opacity: 0.16,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  veil.position.set(-2.35, 2.0, -5.82);
  veil.renderOrder = 2;
  setLayerRecursive(veil, 1);
  transparentGroup.add(veil);

  const thresholdGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(6.8, 3.2),
    new THREE.MeshBasicMaterial({
      map: veilTexture,
      color: 0xffe2a4,
      transparent: true,
      opacity: 0.05,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  thresholdGlow.position.set(-2.4, 1.5, 1.18);
  thresholdGlow.renderOrder = 2;
  setLayerRecursive(thresholdGlow, 1);
  transparentGroup.add(thresholdGlow);

  // =========================================================================
  // 2. FLOATING GOLDEN DUST MOTES (光柱中漂浮的细小尘埃)
  // =========================================================================
  const dustCount = 260;
  const dustBase = new Float32Array(dustCount * 3);
  const dustPositions = new Float32Array(dustCount * 3);
  const dustSeeds = new Float32Array(dustCount * 3);

  for (let i = 0; i < dustCount; i++) {
    // Concentrate 75% inside the bright ruined interior & god rays, 25% across the sunlit corner
    const inBuilding = i < dustCount * 0.75;
    const x = inBuilding ? rng.range(-5.5, 1.5) : rng.range(-5.5, 6.8);
    const y = inBuilding ? rng.range(0.6, 8.8) : rng.range(0.5, 9.5);
    const z = inBuilding ? rng.range(-5.5, 1.5) : rng.range(-5.5, 6.8);
    dustBase[i * 3] = x;
    dustBase[i * 3 + 1] = y;
    dustBase[i * 3 + 2] = z;
    dustPositions[i * 3] = x;
    dustPositions[i * 3 + 1] = y;
    dustPositions[i * 3 + 2] = z;
    dustSeeds[i * 3] = rng.range(0, Math.PI * 2);
    dustSeeds[i * 3 + 1] = rng.range(0.35, 0.95);
    dustSeeds[i * 3 + 2] = rng.range(0.18, 0.55);
  }

  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
  const dustMat = new THREE.PointsMaterial({
    map: createDustTexture(),
    color: 0xfff3b8,
    size: 0.115,
    transparent: true,
    opacity: 0.56,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
  });
  const dustPoints = new THREE.Points(dustGeo, dustMat);
  setLayerRecursive(dustPoints, 1);
  transparentGroup.add(dustPoints);

  // =========================================================================
  // 3. FLOATING DANDELION FLUFF SEEDS (漂浮的蒲公英绒毛)
  // =========================================================================
  const fluffCount = 58;
  const fluffBase = new Float32Array(fluffCount * 3);
  const fluffPos = new Float32Array(fluffCount * 3);
  const fluffSeed = new Float32Array(fluffCount * 3);

  for (let i = 0; i < fluffCount; i++) {
    const x = rng.range(-6.2, 6.8);
    const y = rng.range(0.8, 9.2);
    const z = rng.range(-6.2, 6.8);
    fluffBase[i * 3] = x;
    fluffBase[i * 3 + 1] = y;
    fluffBase[i * 3 + 2] = z;
    fluffPos[i * 3] = x;
    fluffPos[i * 3 + 1] = y;
    fluffPos[i * 3 + 2] = z;
    fluffSeed[i * 3] = rng.range(0, Math.PI * 2);
    fluffSeed[i * 3 + 1] = rng.range(0.25, 0.65);
    fluffSeed[i * 3 + 2] = rng.range(0.45, 1.15);
  }

  const fluffGeo = new THREE.BufferGeometry();
  fluffGeo.setAttribute('position', new THREE.BufferAttribute(fluffPos, 3));
  const fluffMat = new THREE.PointsMaterial({
    map: createDandelionTexture(),
    color: 0xffffff,
    size: 0.54,
    transparent: true,
    opacity: 0.94,
    depthWrite: false,
    sizeAttenuation: true,
  });
  const fluffPoints = new THREE.Points(fluffGeo, fluffMat);
  setLayerRecursive(fluffPoints, 1);
  transparentGroup.add(fluffPoints);

  // =========================================================================
  // 4. GENTLY DRIFTING SUNLIT LEAVES & BOUGAINVILLEA PETALS
  // =========================================================================
  interface DriftingPetal {
    mesh: THREE.Mesh;
    x0: number;
    z0: number;
    yStart: number;
    speed: number;
    phase: number;
    sway: number;
  }
  const petals: DriftingPetal[] = [];
  const petalGeo = new THREE.PlaneGeometry(0.16, 0.1);
  const leafPetalMat = new THREE.MeshBasicMaterial({
    color: 0x9ef064,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.92,
  });
  const pinkPetalMat = new THREE.MeshBasicMaterial({
    color: 0xff80ae,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.92,
  });

  for (let i = 0; i < 24; i++) {
    const mesh = new THREE.Mesh(
      petalGeo,
      i % 3 === 0 ? pinkPetalMat : leafPetalMat
    );
    setLayerRecursive(mesh, 1);
    transparentGroup.add(mesh);
    petals.push({
      mesh,
      x0: rng.range(-5.8, 5.8),
      z0: rng.range(-5.8, 5.8),
      yStart: rng.range(6.8, 10.5),
      speed: rng.range(0.28, 0.56),
      phase: rng.range(0, 12),
      sway: rng.range(0.55, 1.25),
    });
  }


  // =========================================================================
  // 4b. CAMERA-FACING LIGHT SHAFTS (the unmistakable anime Tyndall columns)
  // =========================================================================
  interface BeamSpec {
    top: THREE.Vector3;
    bottom: THREE.Vector3;
    widthTop: number;
    widthBottom: number;
    intensity: number;
    color: THREE.Color;
  }
  const beamSpecs: BeamSpec[] = [
    {
      top: new THREE.Vector3(-2.0, 8.2, 4.9),
      bottom: new THREE.Vector3(0.65, 0.25, 1.95),
      widthTop: 0.66,
      widthBottom: 2.35,
      intensity: 0.46,
      color: new THREE.Color(0xffd27f),
    },
    {
      top: new THREE.Vector3(3.3, 7.6, 2.2),
      bottom: new THREE.Vector3(5.4, 0.3, 4.6),
      widthTop: 0.48,
      widthBottom: 1.7,
      intensity: 0.34,
      color: new THREE.Color(0xffdc96),
    },
    {
      top: new THREE.Vector3(-1.3, 7.4, -0.3),
      bottom: new THREE.Vector3(-2.4, 0.35, -3.8),
      widthTop: 0.38,
      widthBottom: 1.25,
      intensity: 0.32,
      color: new THREE.Color(0xffe8ae),
    },
  ];

  function makeBeamGeometry(wTop: number, wBottom: number): THREE.BufferGeometry {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([
      -wBottom * 0.5, -0.5, 0,
       wBottom * 0.5, -0.5, 0,
      -wTop * 0.5, 0.5, 0,
       wTop * 0.5, 0.5, 0,
    ], 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute([
      0, 0, 1, 0, 0, 1, 1, 1,
    ], 2));
    geo.setIndex([0, 1, 2, 1, 3, 2]);
    geo.computeVertexNormals();
    return geo;
  }

  const beamMeshes: { mesh: THREE.Mesh; top: THREE.Vector3; bottom: THREE.Vector3; baseIntensity: number }[] = [];
  for (const spec of beamSpecs) {
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      depthTest: true,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: shared.uTime,
        uIntensity: { value: spec.intensity },
        uColor: { value: spec.color },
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
        uniform float uIntensity;
        uniform vec3 uColor;
        varying vec2 vUv;

        void main() {
          float horizontal = smoothstep(0.0, 0.16, vUv.x)
                           * (1.0 - smoothstep(0.84, 1.0, vUv.x));
          float lengthFade = smoothstep(0.0, 0.14, vUv.y)
                           * (1.0 - smoothstep(0.8, 1.0, vUv.y));
          float streak = 0.74
                       + 0.14 * sin(vUv.x * 21.0 + uTime * 0.22)
                       + 0.1 * sin(vUv.x * 47.0 - vUv.y * 8.0 - uTime * 0.15);
          float core = 1.0 - abs(vUv.x - 0.5) * 1.1;
          float alpha = horizontal * lengthFade * max(0.0, streak) * (0.48 + 0.52 * max(0.0, core)) * uIntensity;
          gl_FragColor = vec4(pow(uColor.rgb, vec3(1.0 / 2.2)) * alpha, alpha);
        }
      `,
    });
    const mesh = new THREE.Mesh(makeBeamGeometry(spec.widthTop, spec.widthBottom), mat);
    setLayerRecursive(mesh, 1);
    mesh.renderOrder = 5;
    mesh.frustumCulled = false;
    transparentGroup.add(mesh);
    beamMeshes.push({ mesh, top: spec.top.clone(), bottom: spec.bottom.clone(), baseIntensity: spec.intensity });
  }

  // Silence unused `up` warning
  void up;

  const update = (elapsed: number, camera: THREE.Camera) => {
    // Billboard the light shafts around their beam axes so they read from any orbit angle.
    for (const beam of beamMeshes) {
      const mid = beam.top.clone().add(beam.bottom).multiplyScalar(0.5);
      const yAxis = beam.top.clone().sub(beam.bottom).normalize();
      const toCam = camera.position.clone().sub(mid).normalize();
      const xAxis = new THREE.Vector3().crossVectors(yAxis, toCam);
      if (xAxis.lengthSq() < 0.00001) continue;
      xAxis.normalize();
      const zAxis = new THREE.Vector3().crossVectors(xAxis, yAxis).normalize();
      const rot = new THREE.Matrix4().makeBasis(xAxis, yAxis, zAxis);
      beam.mesh.quaternion.setFromRotationMatrix(rot);
      beam.mesh.position.copy(mid);
      beam.mesh.scale.set(1, beam.top.distanceTo(beam.bottom), 1);
      // These are painterly 2D light curtains: fade them out when the view moves
      // behind the building, where a true sun shaft would not be visible.
      const frontDir = new THREE.Vector3(0.35, 0.15, 0.92).normalize();
      const facing = toCam.dot(frontDir);
      const fade = THREE.MathUtils.smoothstep(facing, -0.08, 0.48);
      const material = beam.mesh.material as THREE.ShaderMaterial;
      material.uniforms.uIntensity.value = beam.baseIntensity * fade;
    }

    // Animate golden dust motes lazily rising & swirling inside the god rays
    const dAttr = dustGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < dustCount; i++) {
      const ph = dustSeeds[i * 3];
      const sp = dustSeeds[i * 3 + 1];
      const amp = dustSeeds[i * 3 + 2];
      const bx = dustBase[i * 3];
      const by = dustBase[i * 3 + 1];
      const bz = dustBase[i * 3 + 2];
      const yCycle = ((by - 0.5 + elapsed * 0.14 * sp) % 8.4) + 0.5;
      dAttr.setXYZ(
        i,
        bx + Math.sin(elapsed * sp + ph) * amp,
        yCycle,
        bz + Math.cos(elapsed * sp * 0.85 + ph) * amp
      );
    }
    dAttr.needsUpdate = true;

    // Animate delicate dandelion fluff drifting gently across the afternoon breeze
    const fAttr = fluffGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < fluffCount; i++) {
      const ph = fluffSeed[i * 3];
      const sp = fluffSeed[i * 3 + 1];
      const amp = fluffSeed[i * 3 + 2];
      const bx = fluffBase[i * 3];
      const by = fluffBase[i * 3 + 1];
      const bz = fluffBase[i * 3 + 2];
      const xDrift = ((bx + 7 + elapsed * 0.24 * sp) % 14) - 7;
      fAttr.setXYZ(
        i,
        xDrift + Math.sin(elapsed * 0.7 + ph) * amp * 0.5,
        by + Math.sin(elapsed * 0.65 + ph * 1.4) * 0.55,
        bz + Math.cos(elapsed * 0.55 + ph) * amp * 0.65
      );
    }
    fAttr.needsUpdate = true;

    // Animate drifting sunlit leaves & pink bougainvillea petals
    for (const p of petals) {
      const cycle = ((elapsed * p.speed + p.phase) % 9.0) / 9.0;
      const y = THREE.MathUtils.lerp(p.yStart, 0.45, cycle);
      p.mesh.position.set(
        p.x0 + Math.sin(elapsed * 1.15 + p.phase) * p.sway,
        y,
        p.z0 + Math.cos(elapsed * 0.9 + p.phase) * p.sway * 0.85
      );
      p.mesh.rotation.set(
        elapsed * 1.4 + p.phase,
        elapsed * 1.1 + p.phase * 0.5,
        Math.sin(elapsed * 1.8 + p.phase) * 0.9
      );
    }
  };

  return { transparentGroup, update };
}
