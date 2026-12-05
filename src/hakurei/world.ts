import * as THREE from 'three';
import { Materials } from './materials';
import { SharedUniforms } from './toon';
import { buildBase, yardHeightAt } from './base';
import { buildShrine, ShrineAnimated } from './shrine';
import { buildProps, PropsAnimated } from './props';
import { buildNature, NatureAnimated, updateNature } from './nature';
import { buildMotes, MotesAnimated, updateMotes } from './motes';
import { Reimu } from './reimu';

export interface World {
  root: THREE.Group;
  update: (time: number, dt: number, camera: THREE.Camera) => void;
  skipNormalRoots: THREE.Object3D[];
  reimu: Reimu;
  shrine: ShrineAnimated;
  props: PropsAnimated;
  nature: NatureAnimated;
}

export function buildWorld(mats: Materials, shared: SharedUniforms): World {
  const root = new THREE.Group();
  root.name = 'hakurei-shrine-diorama';

  const base = buildBase(mats);
  root.add(base.group);

  const getGround = (x: number, z: number) => {
    // Platform surfaces are solid under the shrine; everything else is yard.
    if (
      Math.abs(x) <= 5.58 &&
      z <= 1.72 &&
      z >= -6.7
    ) {
      return 1.045;
    }
    return yardHeightAt(x, z, base.layout);
  };

  const shrine = buildShrine(mats);
  root.add(shrine.group);

  const props = buildProps(mats, shared);
  root.add(props.group);

  const nature = buildNature(mats, shared, getGround);
  root.add(nature.group);

  const motes = buildMotes();
  root.add(motes.object);

  const reimu = new Reimu(root, mats, shared, getGround, nature.litter);

  // A few warm bounce accents on the veranda and under the deep eave.
  const verandaGlow = new THREE.PointLight(0xffc27a, 0.85, 5.2, 1.8);
  verandaGlow.position.set(0, 2.4, 0.2);
  verandaGlow.castShadow = false;
  root.add(verandaGlow);

  const interiorGlow = shrine.interiorLight;

  let lastUpdate = 0;
  const update = (time: number, dt: number, camera: THREE.Camera) => {
    lastUpdate = time;
    shared.uTime.value = time;

    // Shide, ema, and sacred bell rope: small, overlapping, hand-animated rhythms.
    for (const s of shrine.shide) {
      s.pivot.rotation.z = Math.sin(time * 1.35 + s.phase) * s.amp;
      s.pivot.rotation.x = Math.cos(time * 0.92 + s.phase * 1.7) * s.amp * 0.45;
    }
    for (const s of props.shide) {
      s.pivot.rotation.z = Math.sin(time * 1.52 + s.phase) * s.amp;
      s.pivot.rotation.x = Math.cos(time * 1.05 + s.phase) * s.amp * 0.5;
    }

    shrine.bellRope.rotation.z = Math.sin(time * 0.92) * 0.012;
    shrine.bellRope.rotation.x = Math.cos(time * 0.63) * 0.007;

    for (const e of props.ema) {
      if (e.axis === 'x') e.pivot.rotation.x = Math.sin(time * 1.05 + e.phase) * e.amp;
      else e.pivot.rotation.z = Math.sin(time * 1.17 + e.phase) * e.amp;
    }
    props.omikuji.rotation.z = Math.sin(time * 0.8 + 1.2) * 0.014;

    // Lantern flicker stays comfortably below "video game blinking".
    for (const lantern of shrine.lanterns) {
      const flicker = 0.86 + Math.sin(time * 1.7 + lantern.phase) * 0.06 + Math.sin(time * 3.1 + lantern.phase * 2.2) * 0.035;
      lantern.light.intensity = lantern.baseIntensity * flicker;
      lantern.material.emissiveIntensity = 0.52 + flicker * 0.13;
      lantern.glow.material.opacity = 0.37 + flicker * 0.12;
    }
    for (const lantern of props.lanterns) {
      const flicker = 0.88 + Math.sin(time * 1.83 + lantern.phase) * 0.07 + Math.sin(time * 3.3 + lantern.phase) * 0.025;
      lantern.light.intensity = lantern.baseIntensity * flicker;
      lantern.material.emissiveIntensity = 0.68 + flicker * 0.16;
      lantern.glow.material.opacity = 0.3 + flicker * 0.1;
    }
    interiorGlow.intensity = 2.05 + Math.sin(time * 0.83) * 0.09;
    verandaGlow.intensity = 1.15 + Math.sin(time * 0.41 + 1.1) * 0.06;

    updateNature(nature, mats, time, dt, getGround);
    updateMotes(motes, time);
    reimu.update(time, dt, camera);
  };

  return {
    root,
    update,
    skipNormalRoots: [reimu.root, ...nature.skipNormal],
    reimu,
    shrine,
    props,
    nature,
  };
}
