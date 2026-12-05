import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export function roundedBox(
  w: number,
  h: number,
  d: number,
  radius = 0.05,
  segments = 2
): THREE.BufferGeometry {
  return new RoundedBoxGeometry(w, h, d, segments, Math.min(radius, Math.min(w, h, d) * 0.28));
}

export function addBox(
  parent: THREE.Object3D,
  material: THREE.Material,
  w: number,
  h: number,
  d: number,
  x = 0,
  y = 0,
  z = 0,
  opts: {
    rx?: number;
    ry?: number;
    rz?: number;
    rounded?: number;
    cast?: boolean;
    receive?: boolean;
    name?: string;
  } = {}
): THREE.Mesh {
  const geo = opts.rounded ? roundedBox(w, h, d, opts.rounded, 2) : new THREE.BoxGeometry(w, h, d);
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.set(x, y, z);
  mesh.rotation.set(opts.rx ?? 0, opts.ry ?? 0, opts.rz ?? 0);
  mesh.castShadow = opts.cast ?? true;
  mesh.receiveShadow = opts.receive ?? true;
  if (opts.name) mesh.name = opts.name;
  parent.add(mesh);
  return mesh;
}

export function addCylinder(
  parent: THREE.Object3D,
  material: THREE.Material,
  radiusTop: number,
  radiusBottom: number,
  height: number,
  x = 0,
  y = 0,
  z = 0,
  radialSegments = 12,
  opts: {
    rx?: number;
    ry?: number;
    rz?: number;
    cast?: boolean;
    receive?: boolean;
    openEnded?: boolean;
    name?: string;
  } = {}
): THREE.Mesh {
  const geo = new THREE.CylinderGeometry(radiusTop, radiusBottom, height, radialSegments, 1, opts.openEnded ?? false);
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.set(x, y, z);
  mesh.rotation.set(opts.rx ?? 0, opts.ry ?? 0, opts.rz ?? 0);
  mesh.castShadow = opts.cast ?? true;
  mesh.receiveShadow = opts.receive ?? true;
  if (opts.name) mesh.name = opts.name;
  parent.add(mesh);
  return mesh;
}

export function addPlane(
  parent: THREE.Object3D,
  material: THREE.Material,
  w: number,
  h: number,
  x = 0,
  y = 0,
  z = 0,
  opts: {
    rx?: number;
    ry?: number;
    rz?: number;
    cast?: boolean;
    receive?: boolean;
    side?: THREE.Side;
  } = {}
): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(w, h);
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.set(x, y, z);
  mesh.rotation.set(opts.rx ?? 0, opts.ry ?? 0, opts.rz ?? 0);
  mesh.castShadow = opts.cast ?? false;
  mesh.receiveShadow = opts.receive ?? true;
  parent.add(mesh);
  return mesh;
}

export function addBeamBetween(
  parent: THREE.Object3D,
  material: THREE.Material,
  from: THREE.Vector3,
  to: THREE.Vector3,
  radius: number,
  radialSegments = 8,
  tipRadius = radius
): THREE.Mesh {
  const direction = new THREE.Vector3().subVectors(to, from);
  const length = direction.length();
  const geo = new THREE.CylinderGeometry(tipRadius, radius, length, radialSegments, 1);
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.copy(from).addScaledVector(direction, 0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

export function setLayerRecursive(root: THREE.Object3D, layer: number): void {
  root.traverse((obj) => {
    obj.layers.set(layer);
    if ((obj as THREE.Mesh).isMesh) {
      const mesh = obj as THREE.Mesh;
      if (mesh.material instanceof THREE.Material) {
        // No-op; layer is enough for the render pipeline.
      }
    }
  });
}

export function markSkipNormal(root: THREE.Object3D): void {
  root.traverse((obj) => {
    obj.userData.skipNormal = true;
  });
}

export function addContactShadow(
  parent: THREE.Object3D,
  material: THREE.Material,
  x: number,
  z: number,
  radiusX: number,
  radiusZ: number,
  y = 0.125,
  opacity = 0.32
): THREE.Mesh {
  const mat = (material as THREE.MeshBasicMaterial).clone();
  mat.opacity = opacity;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(radiusX * 2, radiusZ * 2), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(x, y, z);
  mesh.renderOrder = 2;
  mesh.layers.set(1);
  parent.add(mesh);
  return mesh;
}

export function roundedRectShape(w: number, h: number, r: number): THREE.Shape {
  const shape = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  shape.moveTo(x + r, y);
  shape.lineTo(x + w - r, y);
  shape.quadraticCurveTo(x + w, y, x + w, y + r);
  shape.lineTo(x + w, y + h - r);
  shape.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  shape.lineTo(x + r, y + h);
  shape.quadraticCurveTo(x, y + h, x, y + h - r);
  shape.lineTo(x, y + r);
  shape.quadraticCurveTo(x, y, x + r, y);
  return shape;
}

export function irregularPatchShape(
  points: Array<[number, number]>,
  centerX = 0,
  centerZ = 0
): THREE.Shape {
  const shape = new THREE.Shape();
  points.forEach(([x, z], i) => {
    if (i === 0) shape.moveTo(centerX + x, centerZ + z);
    else shape.lineTo(centerX + x, centerZ + z);
  });
  shape.closePath();
  return shape;
}

export function mergeMeshes(
  parent: THREE.Object3D,
  meshes: THREE.Mesh[],
  material: THREE.Material,
  name = ''
): THREE.Mesh | null {
  if (!meshes.length) return null;
  parent.updateWorldMatrix(true, false);
  const inverse = new THREE.Matrix4().copy(parent.matrixWorld).invert();
  const geos: THREE.BufferGeometry[] = [];
  let castShadow = false;
  let receiveShadow = false;
  let renderOrder = 0;
  const layer = meshes[0].layers.mask;
  for (const mesh of meshes) {
    if (mesh.layers.mask !== layer) return null;
    mesh.updateWorldMatrix(true, false);
    const geo = mesh.geometry.clone();
    const local = new THREE.Matrix4().multiplyMatrices(inverse, mesh.matrixWorld);
    geo.applyMatrix4(local);
    // Keep a consistent position / normal / uv set for mergeGeometries.
    let kept = new THREE.BufferGeometry();
    const pos = geo.getAttribute('position');
    if (!pos) return null;
    kept.setAttribute('position', pos.clone());
    const nor = geo.getAttribute('normal');
    if (nor) kept.setAttribute('normal', nor.clone());
    else kept.computeVertexNormals();
    const uv = geo.getAttribute('uv');
    if (uv) kept.setAttribute('uv', uv.clone());
    else {
      const zeros = new Float32Array(pos.count * 2);
      kept.setAttribute('uv', new THREE.BufferAttribute(zeros, 2));
    }
    if (geo.index) kept.setIndex(geo.index.clone());
    // Mixing indexed and non-indexed input geometries is not supported by mergeGeometries.
    if (kept.index) kept = kept.toNonIndexed();
    geos.push(kept);
    castShadow = castShadow || mesh.castShadow;
    receiveShadow = receiveShadow || mesh.receiveShadow;
    renderOrder = Math.max(renderOrder, mesh.renderOrder);
  }
  const merged = mergeGeometries(geos, false);
  if (!merged) return null;
  for (const mesh of meshes) mesh.removeFromParent();
  const mesh = new THREE.Mesh(merged, material);
  mesh.name = name;
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  mesh.renderOrder = renderOrder;
  mesh.layers.mask = layer;
  parent.add(mesh);
  return mesh;
}

export function batchDirectMeshes(parent: THREE.Object3D): void {
  const byMaterial = new Map<THREE.Material, THREE.Mesh[]>();
  for (const child of [...parent.children]) {
    if (!(child as THREE.Mesh).isMesh) continue;
    const mesh = child as THREE.Mesh;
    if ((mesh as THREE.InstancedMesh).isInstancedMesh) continue;
    if (mesh.userData.noBatch) continue;
    if (Array.isArray(mesh.material)) continue;
    const list = byMaterial.get(mesh.material) ?? [];
    list.push(mesh);
    byMaterial.set(mesh.material, list);
  }
  let index = 0;
  for (const [material, meshes] of byMaterial) {
    if (meshes.length < 2) continue;
    mergeMeshes(parent, meshes, material, `batched-static-${index++}`);
  }
}

export function makeRibbonAlongProfile(
  profile: Array<{ z: number; y: number }>,
  x: number,
  width: number,
  thickness: number
): THREE.BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i < profile.length; i++) {
    const p = profile[i];
    positions.push(x - width / 2, p.y, p.z, x + width / 2, p.y, p.z);
    if (i < profile.length - 1) {
      const a = i * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
