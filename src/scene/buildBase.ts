import * as THREE from 'three';
import { MaterialPalette } from '../materials/toonMaterials';
import { SeededRNG, createOrganicBlob, createTaperedTube, createAnimeLeafGeo, enableShadows, fbm2D } from '../utils/rng';

export interface BaseBuildResult {
  group: THREE.Group;
  getPondFloorY: (x: number, z: number) => number;
}

/**
 * Compute smooth organic recessed height for the street spring creek & clear pond
 * in the front-right street corner (x in [1.6, 7.9], z in [2.6, 7.9]).
 */
export function computeRoadElevation(x: number, z: number): number {
  // Main clear pond basin centered near (4.5, 5.1)
  const dxP = (x - 4.55) / 2.25;
  const dzP = (z - 5.15) / 1.85;
  const wobble =
    (fbm2D(x * 0.65 + 4.1, z * 0.65 - 2.7, 3) - 0.5) * 0.42;
  const dPond = Math.sqrt(dxP * dxP + dzP * dzP) + wobble;
  const pondDepth = dPond < 1.0 ? -0.58 * Math.pow(1 - dPond * dPond, 1.35) : 0;

  // Narrow spring stream channel flowing from manhole (2.4, 3.6) into pond (4.2, 4.8)
  const t1 = THREE.MathUtils.clamp(
    ((x - 2.35) * 1.85 + (z - 3.55) * 1.25) / (1.85 * 1.85 + 1.25 * 1.25),
    0,
    1
  );
  const cx1 = 2.35 + t1 * 1.85 + Math.sin(t1 * Math.PI) * 0.25;
  const cz1 = 3.55 + t1 * 1.25 - Math.sin(t1 * Math.PI) * 0.18;
  const distStream1 = Math.hypot(x - cx1, z - cz1);
  const stream1Depth =
    distStream1 < 0.72 ? -0.34 * Math.pow(1 - distStream1 / 0.72, 1.5) : 0;

  // Outflow trickle channel from pond (5.8, 5.3) to front-right plinth edge (8.0, 5.7)
  const t2 = THREE.MathUtils.clamp(
    ((x - 5.6) * 2.4 + (z - 5.25) * 0.45) / (2.4 * 2.4 + 0.45 * 0.45),
    0,
    1
  );
  const cx2 = 5.6 + t2 * 2.4;
  const cz2 = 5.25 + t2 * 0.45 + Math.sin(t2 * Math.PI * 1.5) * 0.14;
  const distStream2 = Math.hypot(x - cx2, z - cz2);
  const stream2Depth =
    distStream2 < 0.58 ? -0.26 * Math.pow(1 - distStream2 / 0.58, 1.5) : 0;

  return Math.min(pondDepth, stream1Depth, stream2Depth);
}

export function buildDioramaBase(mats: MaterialPalette): BaseBuildResult {
  const group = new THREE.Group();
  const rng = new SeededRNG(101);
  const half = 8.0;
  const baseDepth = 2.25;

  // 1. Main square cutaway soil/concrete plinth body with displaced top road surface
  // Build the 4 vertical side walls + bottom cap cleanly with exact alignment to road edge elevation
  const seg = 64;
  const roadGeo = new THREE.PlaneGeometry(half * 2, half * 2, seg, seg);
  roadGeo.rotateX(-Math.PI / 2);
  const rPos = roadGeo.attributes.position;
  for (let i = 0; i < rPos.count; i++) {
    const x = rPos.getX(i);
    const z = rPos.getZ(i);
    const dip = computeRoadElevation(x, z);
    // Subtle road surface unevenness near cracks
    const micro =
      dip < -0.02 ? 0 : (fbm2D(x * 0.5 + 1.2, z * 0.5 + 3.4, 2) - 0.5) * 0.04;
    rPos.setY(i, dip + micro);
  }
  roadGeo.computeVertexNormals();
  const roadMesh = new THREE.Mesh(roadGeo, mats.asphalt);
  roadMesh.receiveShadow = true;
  roadMesh.castShadow = false;
  group.add(roadMesh);

  // Build 4 sculpted cutaway side skirts that hug the exact top road contour down to y = -baseDepth
  const buildSideWall = (
    axis: 'x' | 'z',
    sign: 1 | -1
  ): THREE.Mesh => {
    const cols = seg;
    const rows = 8;
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    for (let r = 0; r <= rows; r++) {
      const vt = r / rows; // 0 = top, 1 = bottom
      for (let c = 0; c <= cols; c++) {
        const ut = c / cols;
        const coord = -half + ut * (half * 2);
        const x = axis === 'x' ? sign * half : coord;
        const z = axis === 'z' ? sign * half : coord;
        const topY = computeRoadElevation(x, z);
        const y = THREE.MathUtils.lerp(topY, -baseDepth, vt);

        // Slight sculptural rock/concrete cutaway relief in middle strata, clean square corners
        const edgeFade = Math.sin(ut * Math.PI) * Math.sin(vt * Math.PI);
        const relief = (fbm2D(coord * 0.8 + sign * 5, vt * 4.5, 3) - 0.5) * 0.16 * edgeFade;
        const px = axis === 'x' ? x + sign * relief : x;
        const pz = axis === 'z' ? z + sign * relief : z;

        positions.push(px, y, pz);
        uvs.push(ut, 1 - vt);
      }
    }

    const stride = cols + 1;
    const flip = (axis === 'z' && sign === -1) || (axis === 'x' && sign === 1);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const a = r * stride + c;
        const b = (r + 1) * stride + c;
        const d = r * stride + (c + 1);
        const e = (r + 1) * stride + (c + 1);
        if (flip) {
          indices.push(a, d, b, b, d, e);
        } else {
          indices.push(a, b, d, b, e, d);
        }
      }
    }

    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    g.setIndex(indices);
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, mats.plinthStrata);
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  };

  group.add(buildSideWall('z', 1));
  group.add(buildSideWall('z', -1));
  group.add(buildSideWall('x', 1));
  group.add(buildSideWall('x', -1));

  // Clean bottom plate cap of the square miniature diorama base
  const bottomPlate = new THREE.Mesh(
    new THREE.PlaneGeometry(half * 2, half * 2),
    mats.soilDark
  );
  bottomPlate.rotation.x = Math.PI / 2;
  bottomPlate.position.y = -baseDepth;
  group.add(bottomPlate);

  // Thin crisp dark beveled base trim along very bottom for collectible model finish
  const bottomTrim = new THREE.Mesh(
    new THREE.BoxGeometry(half * 2 + 0.08, 0.14, half * 2 + 0.08),
    mats.soilDark
  );
  bottomTrim.position.y = -baseDepth - 0.05;
  group.add(bottomTrim);

  // 2. Sculpted broken overhanging asphalt chunks & exposed concrete blocks along all 4 plinth edges
  const addEdgeCutawayDetails = (axis: 'x' | 'z', sign: 1 | -1) => {
    for (let i = 0; i < 16; i++) {
      const coord = -half + 0.55 + (i / 15) * (half * 2 - 1.1) + rng.range(-0.22, 0.22);
      const x = axis === 'x' ? sign * half : coord;
      const z = axis === 'z' ? sign * half : coord;
      const topY = computeRoadElevation(x, z);
      if (topY < -0.15) continue; // keep waterfall outlet clean

      // Broken asphalt lip slab slightly jutting out
      const slabW = rng.range(0.55, 1.35);
      const slabH = rng.range(0.11, 0.2);
      const slabD = rng.range(0.2, 0.36);
      const chunk = new THREE.Mesh(
        new THREE.BoxGeometry(
          axis === 'x' ? slabD : slabW,
          slabH,
          axis === 'z' ? slabD : slabW
        ),
        rng.chance(0.65) ? mats.asphalt : mats.concreteBroken
      );
      chunk.position.set(
        axis === 'x' ? x + sign * 0.05 : x,
        topY - slabH * 0.45,
        axis === 'z' ? z + sign * 0.05 : z
      );
      chunk.rotation.set(
        rng.range(-0.08, 0.08),
        rng.range(-0.08, 0.08),
        rng.range(-0.08, 0.08)
      );
      group.add(chunk);

      // Broken concrete foundation block in upper strata (y ~ -0.35..-0.9)
      if (rng.chance(0.7)) {
        const bw = rng.range(0.45, 1.05);
        const bh = rng.range(0.32, 0.58);
        const bd = rng.range(0.16, 0.32);
        const block = new THREE.Mesh(
          new THREE.BoxGeometry(
            axis === 'x' ? bd : bw,
            bh,
            axis === 'z' ? bd : bw
          ),
          mats.concreteBroken
        );
        block.position.set(
          axis === 'x' ? x + sign * 0.06 : x,
          rng.range(-0.82, -0.38),
          axis === 'z' ? z + sign * 0.06 : z
        );
        block.rotation.set(rng.range(-0.06, 0.06), rng.range(-0.1, 0.1), rng.range(-0.06, 0.06));
        group.add(block);
      }

      // Exposed bent rusty rebar rods sticking out of the concrete cross-section!
      if (rng.chance(0.62)) {
        const count = rng.int(2, 4);
        for (let k = 0; k < count; k++) {
          const offset = (k - (count - 1) / 2) * 0.16;
          const ry = rng.range(-0.78, -0.32);
          const len = rng.range(0.28, 0.65);
          const p0 = new THREE.Vector3(
            axis === 'x' ? x - sign * 0.06 : x + offset,
            ry,
            axis === 'z' ? z - sign * 0.06 : z + offset
          );
          const p1 = new THREE.Vector3(
            axis === 'x' ? x + sign * len * 0.55 : x + offset + rng.range(-0.08, 0.08),
            ry + rng.range(-0.06, 0.04),
            axis === 'z' ? z + sign * len * 0.55 : z + offset + rng.range(-0.08, 0.08)
          );
          const p2 = new THREE.Vector3(
            axis === 'x' ? x + sign * len : x + offset + rng.range(-0.18, 0.18),
            ry - rng.range(0.08, 0.24),
            axis === 'z' ? z + sign * len : z + offset + rng.range(-0.18, 0.18)
          );
          const rebarGeo = createTaperedTube([p0, p1, p2], 0.026, 0.022, 8, 5);
          const rebar = new THREE.Mesh(rebarGeo, mats.rebarRust);
          group.add(rebar);
        }
      }
    }

    // Exposed severed underground concrete/rusted sewer & water pipes in cutaway wall
    for (let p = 0; p < 2; p++) {
      const coord = rng.range(-5.5, 5.5);
      const radius = rng.range(0.18, 0.3);
      const pipe = new THREE.Mesh(
        new THREE.CylinderGeometry(radius, radius, 0.45, 14, 1, true),
        p === 0 ? mats.concreteDark : mats.rustDark
      );
      const pipeInner = new THREE.Mesh(
        new THREE.CircleGeometry(radius * 0.84, 12),
        mats.soilDark
      );
      if (axis === 'x') {
        pipe.rotation.z = Math.PI / 2;
        pipe.position.set(sign * (half + 0.08), rng.range(-1.35, -0.92), coord);
        pipeInner.rotation.y = sign > 0 ? Math.PI / 2 : -Math.PI / 2;
        pipeInner.position.set(sign * (half + 0.06), pipe.position.y, coord);
      } else {
        pipe.rotation.x = Math.PI / 2;
        pipe.position.set(coord, rng.range(-1.35, -0.92), sign * (half + 0.08));
        pipeInner.rotation.y = sign > 0 ? 0 : Math.PI;
        pipeInner.position.set(coord, pipe.position.y, sign * (half + 0.06));
      }
      group.add(pipe, pipeInner);
    }
  };

  addEdgeCutawayDetails('z', 1);
  addEdgeCutawayDetails('z', -1);
  addEdgeCutawayDetails('x', 1);
  addEdgeCutawayDetails('x', -1);

  // 3. Gnarled tree roots & cascading vine tendrils hanging down over the square plinth side walls!
  const addPlinthRootsAndVines = (axis: 'x' | 'z', sign: 1 | -1, count: number) => {
    for (let i = 0; i < count; i++) {
      const coord = rng.range(-7.1, 7.1);
      const x0 = axis === 'x' ? sign * (half - 0.35) : coord;
      const z0 = axis === 'z' ? sign * (half - 0.35) : coord;
      if (computeRoadElevation(x0, z0) < -0.15) continue;

      const isRoot = rng.chance(0.55);
      const dropDepth = rng.range(1.1, 2.35);
      const pts: THREE.Vector3[] = [];
      const steps = 6;
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        const out = t === 0 ? -0.35 : 0.08 + Math.sin(t * Math.PI) * 0.22;
        const lateral = Math.sin(t * Math.PI * 2 + i) * rng.range(0.15, 0.45);
        const py = t === 0 ? 0.05 : -t * dropDepth;
        pts.push(
          new THREE.Vector3(
            axis === 'x' ? sign * (half + out) : coord + lateral,
            py,
            axis === 'z' ? sign * (half + out) : coord + lateral
          )
        );
      }

      const geo = createTaperedTube(
        pts,
        isRoot ? rng.range(0.09, 0.18) : 0.035,
        isRoot ? 0.025 : 0.014,
        14,
        6,
        0.18,
        rng
      );
      const mesh = new THREE.Mesh(geo, isRoot ? mats.barkRoot : mats.mossDeep);
      group.add(mesh);

      // Add cute clustered stylized vine leaves clinging to the dangling tendrils
      if (!isRoot || rng.chance(0.5)) {
        const leafCount = rng.int(5, 11);
        const curve = new THREE.CatmullRomCurve3(pts);
        for (let l = 1; l <= leafCount; l++) {
          const p = curve.getPointAt(l / (leafCount + 0.5));
          const leaf = new THREE.Mesh(
            createAnimeLeafGeo(rng.range(0.14, 0.26)),
            rng.chance(0.45) ? mats.leafCanopyLight : mats.leafVine
          );
          leaf.scale.set(1.2, 0.5, 0.9);
          leaf.position.copy(p).add(
            new THREE.Vector3(
              axis === 'x' ? sign * 0.08 : rng.range(-0.14, 0.14),
              rng.range(-0.08, 0.08),
              axis === 'z' ? sign * 0.08 : rng.range(-0.14, 0.14)
            )
          );
          leaf.rotation.set(rng.range(0, 3), rng.range(0, 3), rng.range(0, 3));
          group.add(leaf);
        }
      }
    }
  };

  addPlinthRootsAndVines('z', 1, 8);
  addPlinthRootsAndVines('x', 1, 8);
  addPlinthRootsAndVines('z', -1, 7);
  addPlinthRootsAndVines('x', -1, 7);

  // 4. L-Shaped Raised Corner Sidewalk (x in [-7.65, 2.3], z in [-7.65, 2.3]) with chamfered corner!
  const swShape = new THREE.Shape();
  // Shape is in XY, we extrude along +Z then rotateX(-PI/2) so shape Y -> -Z
  // Wait: let's map shape (sx, sy) -> world (x = sx, z = -sy)
  // World region: x in [-7.85, 2.25], z in [-7.85, 2.25], with rounded front-right corner at (2.25, 2.25)
  // In shape coords: sx in [-7.85, 2.25], sy in [-2.25, 7.85], corner at (2.25, -2.25)
  swShape.moveTo(-7.85, 7.85);
  swShape.lineTo(2.25, 7.85);
  swShape.lineTo(2.25, -1.15);
  swShape.quadraticCurveTo(2.25, -2.25, 1.15, -2.25);
  swShape.lineTo(-7.85, -2.25);
  swShape.closePath();

  const swGeo = new THREE.ExtrudeGeometry(swShape, {
    depth: 0.24,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.03,
    bevelSegments: 2,
  });
  swGeo.rotateX(-Math.PI / 2);
  // Normalize sidewalk top UVs for nice square stone tiles
  const swUv = swGeo.attributes.uv;
  for (let i = 0; i < swUv.count; i++) {
    swUv.setXY(i, swUv.getX(i) * 0.14, swUv.getY(i) * 0.14);
  }
  const sidewalkMesh = new THREE.Mesh(swGeo, mats.sidewalk);
  sidewalkMesh.position.y = 0.0;
  group.add(sidewalkMesh);

  // Individual carved stone curb blocks lining the L-corner sidewalk
  for (let x = -7.4; x <= 1.0; x += 0.92) {
    const curb = new THREE.Mesh(
      new THREE.BoxGeometry(0.86, 0.27, 0.24),
      mats.curb
    );
    curb.position.set(x, 0.135, 2.26);
    curb.rotation.set(rng.range(-0.02, 0.02), rng.range(-0.02, 0.02), rng.range(-0.03, 0.03));
    group.add(curb);
  }
  for (let z = -7.4; z <= 1.0; z += 0.92) {
    const curb = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.27, 0.86),
      mats.curb
    );
    curb.position.set(2.26, 0.135, z);
    curb.rotation.set(rng.range(-0.03, 0.03), rng.range(-0.02, 0.02), rng.range(-0.02, 0.02));
    group.add(curb);
  }

  // Japanese yellow tactile paving strip (点字ブロック) wrapping neatly around the street corner!
  for (let x = -6.2; x <= 1.4; x += 0.48) {
    if (rng.chance(0.14)) continue; // some broken/missing tiles
    const tile = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.025, 0.34),
      mats.tactileYellow
    );
    tile.position.set(x, 0.265, 1.88);
    tile.rotation.y = rng.range(-0.03, 0.03);
    group.add(tile);
  }
  for (let z = -5.8; z <= 1.4; z += 0.48) {
    if (rng.chance(0.14)) continue;
    const tile = new THREE.Mesh(
      new THREE.BoxGeometry(0.34, 0.025, 0.42),
      mats.tactileYellow
    );
    tile.position.set(1.88, 0.265, z);
    tile.rotation.y = rng.range(-0.03, 0.03);
    group.add(tile);
  }

  // Opposite-side small ruined street curb island at front-left outer corner (adds strong street corner enclosure!)
  const outerCurb = new THREE.Mesh(
    new THREE.BoxGeometry(3.8, 0.22, 1.25),
    mats.sidewalk
  );
  outerCurb.position.set(-5.95, 0.11, 7.25);
  group.add(outerCurb);

  // 5. Faded Japanese crosswalk stripes (横断歩道) & road markings on the street corner
  // Front (+Z) crosswalk
  for (let i = 0; i < 6; i++) {
    const z = 3.05 + i * 0.72;
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(2.1, 0.016, 0.36),
      mats.crosswalkWhite
    );
    stripe.position.set(-1.35, 0.012, z);
    stripe.rotation.y = rng.range(-0.015, 0.015);
    group.add(stripe);
  }
  // Stop line on +Z road
  const stopLineZ = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.016, 4.4),
    mats.crosswalkWhite
  );
  stopLineZ.position.set(-3.1, 0.012, 5.0);
  group.add(stopLineZ);

  // Right (+X) road center dashed white line
  for (let i = 0; i < 4; i++) {
    const z = -6.8 + i * 2.1;
    const dash = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.016, 1.15),
      mats.crosswalkWhite
    );
    dash.position.set(5.1, 0.012, z);
    group.add(dash);
  }

  // 6. Lush velvety moss mounds along sidewalk seams, road cracks & diorama rim
  const mossSpots: [number, number, number, number][] = [
    [-7.1, 0.25, 2.1, 0.7],
    [-4.8, 0.25, 2.2, 0.55],
    [-2.1, 0.25, 2.15, 0.5],
    [1.6, 0.25, 2.1, 0.65],
    [2.15, 0.25, -0.4, 0.55],
    [2.15, 0.25, -3.2, 0.65],
    [2.15, 0.25, -6.2, 0.8],
    [-6.6, 0.2, 6.8, 0.85],
    [-4.2, 0.04, 6.9, 0.7],
    [6.6, 0.04, -5.8, 0.8],
    [6.9, 0.04, 1.5, 0.6],
    [1.6, 0.02, 5.8, 0.65],
    [6.8, 0.02, 6.8, 0.85],
    [-7.3, 0.25, -4.5, 0.75],
    [-4.4, 0.25, -7.2, 0.8],
  ];
  mossSpots.forEach(([mx, my, mz, mr], idx) => {
    const blob = new THREE.Mesh(
      createOrganicBlob(mr, mr * 0.34, mr * 0.85, 2, 0.26, idx + 10),
      idx % 3 === 0 ? mats.mossBright : mats.mossLush
    );
    blob.position.set(mx, my, mz);
    blob.rotation.y = rng.range(0, Math.PI * 2);
    group.add(blob);
  });

  enableShadows(group, true, true);
  // Keep main road from self-shadow acne by only receiving shadows cleanly
  roadMesh.castShadow = false;

  return {
    group,
    getPondFloorY: computeRoadElevation,
  };
}
