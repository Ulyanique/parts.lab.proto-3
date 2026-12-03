import * as THREE from "three";
import type { MeshData, SceneNode } from "@/engine";
import { sceneToGroup } from "@/viewer";

/** Все сетки дерева сцены. */
export function meshesOf(node: SceneNode): MeshData[] {
  return [...(node.mesh ? [node.mesh] : []), ...node.children.flatMap(meshesOf)];
}

/** Габариты сцены с учётом преобразований узлов, мм. */
export function boundsOf(node: SceneNode): THREE.Box3 {
  return new THREE.Box3().setFromObject(sceneToGroup(node));
}

/** Число узлов дерева. */
export function countNodes(node: SceneNode): number {
  return 1 + node.children.reduce((sum, child) => sum + countNodes(child), 0);
}
