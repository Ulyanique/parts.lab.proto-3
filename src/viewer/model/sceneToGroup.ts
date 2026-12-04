import * as THREE from "three";
import type { MeshData, SceneNode } from "@/engine";

function toMesh(data: MeshData): THREE.Mesh {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(data.position, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(data.normal, 3));
  g.setAttribute("uv", new THREE.BufferAttribute(data.uv, 2));
  // Код технологического процесса: по нему шейдер выбирает микрорельеф (materials/surfaceShader).
  if (data.surface) g.setAttribute("surface", new THREE.BufferAttribute(data.surface, 1));
  g.setIndex(new THREE.BufferAttribute(data.index, 1));
  g.computeBoundingBox();
  g.computeBoundingSphere();
  // Материал назначит сцена модели по ключу `userData.mat`.
  return new THREE.Mesh(g);
}

/** Сцена движка (простые данные) → группа three.js. */
export function sceneToGroup(node: SceneNode): THREE.Group {
  const visit = (n: SceneNode): THREE.Object3D => {
    const o = n.mesh ? toMesh(n.mesh) : new THREE.Group();
    o.name = n.name;
    o.position.fromArray(n.position);
    o.quaternion.fromArray(n.quaternion);
    if (n.explode[0] !== 0 || n.explode[1] !== 0 || n.explode[2] !== 0) o.userData.explode = n.explode;
    if (n.material) o.userData.mat = n.material;
    for (const child of n.children) o.add(visit(child));
    return o;
  };
  const root = visit(node);
  return root instanceof THREE.Group ? root : new THREE.Group().add(root);
}
