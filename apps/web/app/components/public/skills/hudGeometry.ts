import * as THREE from 'three';

/**
 * Creates a subtle curved cylindrical-arc backing plane and glowing edge outline
 * so each DOM HUD panel sits inside a true 3D curved glass frame.
 */
export function createCurvedHudFrame(
  width: number,
  height: number,
  curveDepth = 22,
  accentHex = 0x38bdf8,
): THREE.Group {
  const group = new THREE.Group();
  const segments = 12;

  const planeGeo = new THREE.PlaneGeometry(width, height, segments, 1);
  const pos = planeGeo.attributes.position;
  if (pos) {
    for (let i = 0; i < pos.count; i += 1) {
      const x = pos.getX(i);
      const normX = x / (width / 2);
      const zOffset = normX * normX * curveDepth;
      pos.setZ(i, zOffset);
    }
    pos.needsUpdate = true;
  }

  const glassMat = new THREE.MeshBasicMaterial({
    color: accentHex,
    transparent: true,
    opacity: 0.045,
    side: THREE.DoubleSide,
    depthWrite: false,
    depthTest: false,
  });
  const glassMesh = new THREE.Mesh(planeGeo, glassMat);
  glassMesh.position.z = -6;
  group.add(glassMesh);

  const railMaterial = new THREE.LineBasicMaterial({
    color: accentHex,
    transparent: true,
    opacity: 0.45,
    depthTest: false,
  });

  for (const ySign of [-1, 1]) {
    const points: THREE.Vector3[] = [];
    for (let s = 0; s <= segments; s += 1) {
      const t = (s / segments) * 2 - 1;
      const x = t * (width / 2);
      const z = t * t * curveDepth - 4;
      points.push(new THREE.Vector3(x, ySign * (height / 2 + 3), z));
    }
    const lineGeo = new THREE.BufferGeometry().setFromPoints(points);
    group.add(new THREE.Line(lineGeo, railMaterial));
  }

  return group;
}

/**
 * Creates ambient spatial particles behind the 3D HUD rig.
 */
export function createHudStarfield(count = 72, accentHex = 0x38bdf8): THREE.Points {
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    positions[i * 3] = (Math.random() - 0.5) * 1400;
    positions[i * 3 + 1] = (Math.random() - 0.5) * 620;
    positions[i * 3 + 2] = -180 - Math.random() * 340;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));

  const material = new THREE.PointsMaterial({
    color: accentHex,
    size: 2.2,
    transparent: true,
    opacity: 0.35,
    depthWrite: false,
    depthTest: false,
  });

  return new THREE.Points(geometry, material);
}

/**
 * Disposes all geometries and materials inside a Three.js scene.
 */
export function disposeSceneResources(root: THREE.Object3D | null) {
  if (!root) return;
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) {
      mesh.geometry.dispose();
    }
    if (mesh.material) {
      if (Array.isArray(mesh.material)) {
        mesh.material.forEach((m) => m.dispose());
      } else {
        mesh.material.dispose();
      }
    }
  });
}
