import * as THREE from 'three';
import type { ParsedIfcMesh } from '../bim/types';

/**
 * Construit un groupe Three.js à partir des géométries extraites par web-ifc.
 * Les matériaux sont mis en cache par couleur/opacité pour limiter les allocations GPU.
 */
export function buildIfcModelGroup(parsedMeshes: ParsedIfcMesh[]): THREE.Group {
  const group = new THREE.Group();
  group.name = 'IfcModel';

  const materialCache = new Map<string, THREE.MeshStandardMaterial>();
  const matrix = new THREE.Matrix4();

  for (const item of parsedMeshes) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(item.positions, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(item.normals, 3));
    geometry.setIndex(new THREE.BufferAttribute(item.indices, 1));
    geometry.computeBoundingSphere();

    const [r, g, b, a] = item.color;
    const matKey = `${r.toFixed(3)}-${g.toFixed(3)}-${b.toFixed(3)}-${a.toFixed(3)}`;

    let material = materialCache.get(matKey);
    if (!material) {
      const isTransparent = a < 0.99;
      material = new THREE.MeshStandardMaterial({
        color: new THREE.Color(r, g, b),
        opacity: a,
        transparent: isTransparent,
        roughness: 0.65,
        metalness: 0.08,
        side: THREE.DoubleSide,
        depthWrite: !isTransparent,
      });
      materialCache.set(matKey, material);
    }

    const mesh = new THREE.Mesh(geometry, material);
    mesh.userData.expressID = item.expressID;

    matrix.fromArray(item.flatTransformation);
    mesh.applyMatrix4(matrix);

    mesh.castShadow = a >= 0.99;
    mesh.receiveShadow = true;

    group.add(mesh);
  }

  return group;
}

export function disposeObject3D(root: THREE.Object3D): void {
  const materials = new Set<THREE.Material>();

  root.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.geometry.dispose();
      if (Array.isArray(child.material)) {
        child.material.forEach((m) => materials.add(m));
      } else if (child.material) {
        materials.add(child.material);
      }
    }
  });

  materials.forEach((m) => m.dispose());
}
