import * as THREE from 'three';
import type { MaterialPalette } from '../materials/toonMaterials';
import { SeededRNG, createAnimeLeafGeo, createBougainvilleaGeo, createTaperedTube } from '../utils/rng';
import { makeBougainvilleaBractCluster } from '../utils/builders';

/**
 * Extra bougainvillea cascades and fine flowering tendrils.  These read as the
 * magenta accents the street-corner needs against all the emerald green.
 */
export function buildFlowerDetails(mats: MaterialPalette): THREE.Group {
  const group = new THREE.Group();
  group.name = 'bougainvillea';
  const rng = new SeededRNG(4242);

  const bractGeo = makeBougainvilleaBractCluster(7, 0.4, 0.22, 9001);
  const leafGeo = createAnimeLeafGeo(0.19);

  interface Cascade {
    points: THREE.Vector3[];
    count: number;
    spread: number;
    normal: THREE.Vector3;
    tall: number;
  }

  const cascades: Cascade[] = [
    // The café's left front pier: a huge magenta spill visible from the hero angle.
    {
      points: [
        new THREE.Vector3(-5.55, 0.7, 1.27),
        new THREE.Vector3(-5.7, 2.2, 1.3),
        new THREE.Vector3(-5.35, 3.7, 1.33),
        new THREE.Vector3(-4.9, 4.7, 1.33),
        new THREE.Vector3(-4.35, 5.2, 1.3),
      ],
      count: 52,
      spread: 0.75,
      normal: new THREE.Vector3(0, 0, 1),
      tall: 1.8,
    },
    // A second flowering curtain above the broken storefront beam.
    {
      points: [
        new THREE.Vector3(-3.7, 3.35, 1.33),
        new THREE.Vector3(-3.25, 4.3, 1.33),
        new THREE.Vector3(-2.55, 5.1, 1.33),
        new THREE.Vector3(-1.7, 5.6, 1.3),
      ],
      count: 30,
      spread: 0.9,
      normal: new THREE.Vector3(0, 0, 1),
      tall: 1.4,
    },
    // Right facade, above the old vending machine.
    {
      points: [
        new THREE.Vector3(1.27, 0.65, -1.15),
        new THREE.Vector3(1.3, 2.05, -1.55),
        new THREE.Vector3(1.3, 3.2, -2.35),
        new THREE.Vector3(1.3, 4.1, -3.2),
      ],
      count: 42,
      spread: 0.8,
      normal: new THREE.Vector3(1, 0, 0),
      tall: 1.5,
    },
    // A small wild cascade over the snapped pedestrian bridge.
    {
      points: [
        new THREE.Vector3(3.2, 4.75, -3.75),
        new THREE.Vector3(4.3, 4.8, -3.75),
        new THREE.Vector3(5.4, 4.65, -3.75),
        new THREE.Vector3(6.35, 4.55, -3.75),
      ],
      count: 30,
      spread: 0.65,
      normal: new THREE.Vector3(0, 0, 1),
      tall: 1.1,
    },
  ];

  const bractMatrices: THREE.Matrix4[][] = [[], []];
  const leafMatrices: THREE.Matrix4[] = [];
  const dummy = new THREE.Object3D();
  const c = new THREE.Color();

  for (let ci = 0; ci < cascades.length; ci++) {
    const cas = cascades[ci];
    const curve = new THREE.CatmullRomCurve3(cas.points);
    const stemPts: THREE.Vector3[] = [];
    for (let s = 0; s <= 8; s++) stemPts.push(curve.getPointAt(s / 8));
    group.add(new THREE.Mesh(createTaperedTube(stemPts, 0.028, 0.008, 12, 4, 0.05, rng), mats.barkRoot));

    const tangent = new THREE.Vector3()
      .subVectors(cas.points[cas.points.length - 1], cas.points[0])
      .normalize();
    const side = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();

    for (let i = 0; i < cas.count; i++) {
      const t = rng.next();
      const base = curve.getPointAt(t);
      const p = base
        .clone()
        .addScaledVector(side, rng.range(-cas.spread, cas.spread))
        .addScaledVector(cas.normal, rng.range(0.02, 0.22));
      p.y += rng.range(-cas.tall * 0.32, cas.tall * 0.18) * Math.sin(t * Math.PI);
      // Some blossoms dangle below their vine, others sit on top.
      const dangling = rng.chance(0.33);
      dummy.position.copy(p);
      dummy.rotation.set(
        rng.range(-0.7, 0.7),
        rng.range(0, Math.PI * 2),
        rng.range(-0.5, 0.5)
      );
      const sc = rng.range(0.72, 1.35) * (dangling ? 0.85 : 1);
      dummy.scale.set(sc, sc * rng.range(0.7, 1.05), sc);
      dummy.updateMatrix();
      bractMatrices[i % 2].push(dummy.matrix.clone());

      // Add green leaves around the flower clusters.
      if (rng.chance(0.4)) {
        const lp = p
          .clone()
          .addScaledVector(side, rng.range(-0.3, 0.3))
          .addScaledVector(cas.normal, 0.03);
        dummy.position.copy(lp);
        dummy.rotation.set(rng.range(-0.7, 0.7), rng.range(0, Math.PI * 2), rng.range(-0.6, 0.6));
        const ls = rng.range(0.6, 1.35);
        dummy.scale.set(ls, ls, ls);
        dummy.updateMatrix();
        leafMatrices.push(dummy.matrix.clone());
      }
    }

    // A few drooping flower ropes at the bottom.
    for (let k = 0; k < 5; k++) {
      const base = curve.getPointAt(rng.range(0.15, 0.9));
      const drop = rng.range(0.35, 1.15);
      const pts = [
        base,
        base.clone().add(new THREE.Vector3(0, -drop * 0.55, 0)).addScaledVector(side, rng.range(-0.12, 0.12)),
        base.clone().add(new THREE.Vector3(0, -drop, 0)),
      ];
      group.add(new THREE.Mesh(createTaperedTube(pts, 0.012, 0.005, 5, 3), mats.barkRoot));
      for (let l = 1; l <= 3; l++) {
        dummy.position.copy(pts[0]).lerp(pts[2], l / 3.4);
        dummy.rotation.set(rng.range(-0.4, 0.4), rng.range(0, Math.PI * 2), rng.range(-0.4, 0.4));
        const s = rng.range(0.4, 0.8);
        dummy.scale.set(s, s, s);
        dummy.updateMatrix();
        bractMatrices[(l + k) % 2].push(dummy.matrix.clone());
      }
    }
  }

  for (let i = 0; i < 2; i++) {
    const inst = new THREE.InstancedMesh(
      bractGeo,
      i === 0 ? mats.bougainvilleaA : mats.bougainvilleaB,
      bractMatrices[i].length
    );
    bractMatrices[i].forEach((m, j) => {
      inst.setMatrixAt(j, m);
      c.setHSL(0.95 + rng.range(-0.02, 0.02), rng.range(0.12, 0.28), rng.range(0.82, 0.96));
      inst.setColorAt(j, c);
    });
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    inst.castShadow = true;
    inst.receiveShadow = true;
    group.add(inst);
  }

  const leafInst = new THREE.InstancedMesh(leafGeo, mats.leafVine, leafMatrices.length);
  leafMatrices.forEach((m, i) => leafInst.setMatrixAt(i, m));
  leafInst.instanceMatrix.needsUpdate = true;
  leafInst.castShadow = true;
  group.add(leafInst);

  // A small cluster of potted geraniums on the café steps for a friendly color note.
  for (let i = 0; i < 2; i++) {
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.15, 0.3, 12), mats.rustRed);
    pot.position.set(-3.2 + i * 0.65, 0.32, 1.55 + i * 0.4);
    pot.castShadow = true;
    group.add(pot);
    const bloom = new THREE.Mesh(createBougainvilleaGeo(0.16), mats.bougainvilleaB);
    bloom.position.copy(pot.position).add(new THREE.Vector3(0, 0.23, 0));
    bloom.scale.setScalar(1.5);
    group.add(bloom);
    const greenery = new THREE.Mesh(createAnimeLeafGeo(0.2), mats.leafFern);
    greenery.position.copy(pot.position).add(new THREE.Vector3(0.16, 0.2, 0));
    greenery.rotation.z = 1.3;
    group.add(greenery);
  }

  return group;
}
