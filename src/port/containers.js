import * as THREE from 'three';
import { BLOCK, CONTAINER_COLORS, YARD, mulberry32 } from './constants.js';
import { applyContainerFaceUVs, makeContainerAtlas, makeSoftBlobTexture } from './textures.js';

const CORNER_MAT = new THREE.MeshStandardMaterial({
  color: '#343b38',
  roughness: 0.54,
  metalness: 0.48,
});

export function createContainerLibrary() {
  const atlas = makeContainerAtlas();
  const material = new THREE.MeshStandardMaterial({
    map: atlas.texture,
    bumpMap: atlas.texture,
    bumpScale: 0.022,
    roughness: 0.47,
    metalness: 0.28,
    envMapIntensity: 0.82,
  });

  const geo40 = new THREE.BoxGeometry(YARD.length40, YARD.containerHeight, YARD.containerWidth);
  applyContainerFaceUVs(geo40, atlas, '40ft');
  const geo20 = new THREE.BoxGeometry(YARD.length20, YARD.containerHeight, YARD.containerWidth);
  applyContainerFaceUVs(geo20, atlas, '20ft');

  const cornerGeo = new THREE.BoxGeometry(0.06, 0.035, 0.052);
  return { atlas, material, geo40, geo20, cornerGeo };
}

function makeColor(hex, r) {
  const c = new THREE.Color(hex);
  c.offsetHSL((r() - 0.5) * 0.018, (r() - 0.5) * 0.06, (r() - 0.5) * 0.055);
  return c;
}

function pickColorIndex(r, avoidA = -1, avoidB = -1) {
  for (let i = 0; i < 14; i++) {
    const idx = Math.floor(r() * CONTAINER_COLORS.length);
    if (idx !== avoidA && idx !== avoidB) return idx;
  }
  return Math.floor(r() * CONTAINER_COLORS.length);
}

function addYardContactShadows(group, stacks) {
  const tex = makeSoftBlobTexture();
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    color: '#1e2b28',
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
    toneMapped: false,
  });
  const geo = new THREE.PlaneGeometry(1, 1);
  geo.rotateX(-Math.PI / 2);
  const mesh = new THREE.InstancedMesh(geo, mat, stacks.length);
  const dummy = new THREE.Object3D();
  stacks.forEach((s, i) => {
    dummy.position.set(s.x, BLOCK.quayY + 0.007, s.z);
    dummy.rotation.set(0, s.yaw, 0);
    dummy.scale.set(s.length + 0.30, 1, YARD.containerWidth + 0.30);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  });
  mesh.instanceMatrix.needsUpdate = true;
  mesh.renderOrder = 2;
  mesh.frustumCulled = false;
  mesh.name = 'yard-contact-shadows';
  group.add(mesh);
}

function createInstancedContainers(lib, placements, name, extraOptions = {}) {
  const group = new THREE.Group();
  group.name = name;
  const r = mulberry32(extraOptions.seed || 44012);

  for (const type of ['40ft', '20ft']) {
    const items = placements.filter((p) => p.type === type);
    if (!items.length) continue;
    const geo = type === '40ft' ? lib.geo40 : lib.geo20;
    const mesh = new THREE.InstancedMesh(geo, lib.material, items.length);
    mesh.name = `${name}-${type}`;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    const dummy = new THREE.Object3D();
    for (let i = 0; i < items.length; i++) {
      const p = items[i];
      dummy.position.set(p.x, p.y, p.z);
      dummy.rotation.set(0, p.yaw || 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, p.color);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    group.add(mesh);
  }

  // Four dark corner castings per box make the miniature read as stacked steel.
  const cornerCount = placements.length * 4;
  if (cornerCount > 0) {
    const corners = new THREE.InstancedMesh(lib.cornerGeo, CORNER_MAT, cornerCount);
    corners.name = `${name}-corner-castings`;
    corners.castShadow = true;
    corners.receiveShadow = false;
    corners.frustumCulled = false;
    const dummy = new THREE.Object3D();
    let k = 0;
    for (const p of placements) {
      const length = p.type === '20ft' ? YARD.length20 : YARD.length40;
      const hh = YARD.containerHeight / 2;
      const yaw = p.yaw || 0;
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const lx = sx * (length / 2 - 0.035);
          const lz = sz * (YARD.containerWidth / 2 - 0.035);
          dummy.position.set(
            p.x + lx * Math.cos(yaw) + lz * Math.sin(yaw),
            p.y + hh + 0.012,
            p.z - lx * Math.sin(yaw) + lz * Math.cos(yaw)
          );
          dummy.rotation.set(0, yaw, 0);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          corners.setMatrixAt(k++, dummy.matrix);
        }
      }
    }
    corners.count = k;
    corners.instanceMatrix.needsUpdate = true;
    group.add(corners);
  }

  // A handful of tie rods and lashing eyes at the front faces of tall stacks.
  const rodMat = new THREE.MeshStandardMaterial({
    color: '#63665c',
    roughness: 0.5,
    metalness: 0.55,
  });
  const rodGeo = new THREE.BoxGeometry(0.012, 0.3, 0.012);
  const rods = [];
  for (const p of placements) {
    if (p.tier > 0 && r() < 0.28) {
      const length = p.type === '20ft' ? YARD.length20 : YARD.length40;
      rods.push({ x: p.x, y: p.y, z: p.z, length, yaw: p.yaw || 0 });
    }
  }
  if (rods.length) {
    const rodMesh = new THREE.InstancedMesh(rodGeo, rodMat, rods.length * 2);
    rodMesh.frustumCulled = false;
    const dummy = new THREE.Object3D();
    let k = 0;
    for (const p of rods) {
      for (const s of [-1, 1]) {
        const lx = s * (p.length / 2 - 0.025);
        const lz = YARD.containerWidth / 2 + 0.007;
        dummy.position.set(
          p.x + lx * Math.cos(p.yaw) + lz * Math.sin(p.yaw),
          p.y - 0.015,
          p.z - lx * Math.sin(p.yaw) + lz * Math.cos(p.yaw)
        );
        dummy.rotation.set(0, p.yaw, 0);
        dummy.updateMatrix();
        rodMesh.setMatrixAt(k++, dummy.matrix);
      }
    }
    rodMesh.instanceMatrix.needsUpdate = true;
    rodMesh.castShadow = true;
    group.add(rodMesh);
  }

  if (extraOptions.contactShadows) {
    addYardContactShadows(group, extraOptions.contactShadows);
  }
  return group;
}

export function buildYardContainers(lib) {
  const r = mulberry32(771294);
  const blocks = [
    { x0: -5.86, x1: -3.3 },
    { x0: -2.62, x1: 0.18 },
    { x0: 2.36, x1: 5.72 },
  ];
  const placements = [];
  const stacks = [];
  const rowTallBias = [0.05, 0.16, 0.04];

  blocks.forEach((block, blockIndex) => {
    YARD.rowsZ.forEach((rowZ, rowIndex) => {
      let x = block.x0 + r() * 0.04;
      let previousColor = -1;
      while (x < block.x1 - 0.48) {
        // Occasional breathing room between stacks.
        if (r() < 0.07 && x > block.x0 + 0.6) {
          x += 0.25 + r() * 0.3;
          continue;
        }
        const is20 = r() < 0.26;
        const length = is20 ? YARD.length20 : YARD.length40;
        if (x + length > block.x1 + 0.05) break;
        if (r() < 0.055) {
          x += length + 0.05;
          continue;
        }

        let height = 1 + Math.floor(Math.pow(r(), 1.25) * 4);
        if (r() < 0.16) height = Math.min(height + 1, 4);
        if (height > 2 && rowIndex === 2 && r() < 0.22) height -= 1;
        height = Math.max(1, Math.min(4, height));
        // The right-hand block opens toward the water with lower stacks.
        if (blockIndex === 2 && rowIndex === 0 && r() < 0.82) height = Math.min(height, 2);

        const baseYaw = (r() - 0.5) * 0.035;
        const baseX = x + length / 2;
        const baseZ = rowZ + (r() - 0.5) * 0.05;
        const baseJitterX = (r() - 0.5) * 0.018;
        let colorIdx = pickColorIndex(r, previousColor);
        previousColor = colorIdx;
        const stackColor = CONTAINER_COLORS[colorIdx];
        const startTier = 0;

        for (let tier = 0; tier < height; tier++) {
          if (tier > 0 && r() < 0.24) {
            colorIdx = pickColorIndex(r, colorIdx);
          }
          const colorHex = tier === 0 ? stackColor : CONTAINER_COLORS[colorIdx];
          placements.push({
            type: is20 ? '20ft' : '40ft',
            x: baseX + baseJitterX + (r() - 0.5) * 0.007,
            z: baseZ + (r() - 0.5) * 0.007,
            y: BLOCK.quayY + tier * YARD.containerHeight + YARD.containerHeight / 2 + 0.003,
            yaw: baseYaw + (r() - 0.5) * 0.004,
            color: makeColor(colorHex, r),
            tier,
          });
        }

        stacks.push({
          x: baseX + baseJitterX,
          z: baseZ,
          yaw: baseYaw,
          length,
          height,
        });
        x += length + 0.085 + r() * 0.055;
      }
    });
  });

  // A single 20ft box, set slightly askew and apart from the block, suggests
  // an active yard rather than a showroom arrangement. It stands in the clear
  // lane between the two crane rails so that no faces overlap or z-fight with
  // the neighbouring stacks.
  placements.push({
    type: '20ft',
    x: 5.05,
    z: -2.06,
    y: BLOCK.quayY + YARD.containerHeight / 2 + 0.003,
    yaw: -0.11,
    color: makeColor('#d0923b', r),
    tier: 0,
  });
  stacks.push({ x: 5.05, z: -2.06, yaw: -0.11, length: YARD.length20, height: 1 });

  const group = createInstancedContainers(lib, placements, 'yard-containers', {
    contactShadows: stacks,
    seed: 12033,
  });
  group.userData.placements = placements;
  group.userData.stacks = stacks;
  return group;
}

export function buildShipContainers(lib, placements) {
  return createInstancedContainers(lib, placements, 'ship-containers', { seed: 33391 });
}
