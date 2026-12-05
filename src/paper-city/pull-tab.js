import * as THREE from 'three';

const origin = 3.12;
const travel = 2.16;
const z = 2.28;
const finger = 0.65;
const start = origin + 0.48;
const height = 0.075;

function tag() {
  const shape = new THREE.Shape();
  shape.moveTo(-0.21, -0.37);
  shape.lineTo(0.73, -0.37);
  shape.quadraticCurveTo(0.83, -0.37, 0.9, -0.3);
  shape.lineTo(1.05, -0.17);
  shape.quadraticCurveTo(1.11, -0.1, 1.11, 0);
  shape.quadraticCurveTo(1.11, 0.1, 1.05, 0.17);
  shape.lineTo(0.9, 0.3);
  shape.quadraticCurveTo(0.83, 0.37, 0.73, 0.37);
  shape.lineTo(-0.21, 0.37);
  shape.closePath();
  const hole = new THREE.Path();
  hole.absellipse(finger, 0, 0.205, 0.14, 0, Math.PI * 2, true);
  shape.holes.push(hole);
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: 0.027,
    bevelEnabled: false,
    curveSegments: 14,
  });
  geometry.rotateX(-Math.PI / 2);
  const material = (hex) => new THREE.MeshStandardMaterial({ color: hex, roughness: 1 });
  return new THREE.Mesh(geometry, [material('#bd7558'), material('#edd4ad')]);
}

export function createPullTab() {
  const group = new THREE.Group();
  const tip = new THREE.Group();
  group.add(tip);
  const head = tag();
  head.castShadow = true;
  head.receiveShadow = true;
  tip.add(head);
  const box = (parent, width, h, depth, x, y, localZ, color) => {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(width, h, depth),
      new THREE.MeshStandardMaterial({ color, roughness: 1 }),
    );
    mesh.position.set(x, y, localZ);
    mesh.receiveShadow = true;
    mesh.castShadow = h > 0.02;
    parent.add(mesh);
    return mesh;
  };
  const tail = box(group, 1, 0.023, 0.48, 0, height - 0.005, z, '#e2c7a1');
  // Two fine score marks on the handle and a small printed arrow pointing out of the book.
  for (const x of [-0.1, -0.05]) box(tip, 0.012, 0.002, 0.62, x, 0.029, 0, '#e8b79b');
  box(tip, 0.28, 0.002, 0.019, 0.21, 0.03, 0, '#f8ead0');
  for (const sign of [-1, 1]) {
    const dash = box(tip, 0.11, 0.002, 0.019, 0.31, 0.03, sign * 0.035, '#f8ead0');
    dash.rotation.y = sign * 0.64;
  }
  box(group, 0.15, 0.019, 0.76, origin, 0.037, z, '#a99678');
  box(group, 0.16, 0.018, 0.78, origin - 0.038, 0.051, z, '#f5e5c8');
  const center = new THREE.Vector3();
  const point = (p) => new THREE.Vector3(start + p * travel + finger, height + 0.03, z);
  return {
    group,
    point,
    update(p) {
      const x = start + p * travel;
      tip.position.set(x, height, z);
      const length = x - origin - 0.1;
      tail.scale.x = length;
      center.set(origin + length / 2, height - 0.003, z);
      tail.position.copy(center);
    },
  };
}
