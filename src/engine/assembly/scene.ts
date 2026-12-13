import type * as THREE from "three";
import type { SceneNode, Vec3 } from "../types";

/** Пустой узел-группа. */
export function groupNode(name: string, explode: Vec3 = [0, 0, 0]): SceneNode {
  return { name, position: [0, 0, 0], quaternion: [0, 0, 0, 1], explode, material: null, mesh: null, children: [] };
}

/** Узел-сетка: данные берутся из подготовленной геометрии, материал — по ключу каталога. */
export function meshNode(geometry: THREE.BufferGeometry, name: string, material: string): SceneNode {
  const attr = (n: string) => (geometry.getAttribute(n).array as Float32Array).slice();
  const index = geometry.index!.array;
  const node = groupNode(name);
  node.material = material;
  node.mesh = {
    position: attr("position"),
    normal: attr("normal"),
    uv: attr("uv"),
    surface: (geometry.getAttribute("surface")?.array as Uint8Array | undefined)?.slice() ?? new Uint8Array(geometry.getAttribute("position").count),
    index: index instanceof Uint32Array ? index.slice() : Uint32Array.from(index),
  };
  return node;
}

/**
 * Глубокая копия дерева. Массивы сеток не копируются: экземпляры одного компонента
 * разделяют данные, каждый из них получает собственное положение.
 */
export function cloneScene(node: SceneNode): SceneNode {
  return {
    ...node,
    position: [...node.position],
    quaternion: [...node.quaternion],
    explode: [...node.explode],
    children: node.children.map(cloneScene),
  };
}

/** Буферы всех сеток дерева — для передачи между потоками без копирования. */
export function meshBuffers(node: SceneNode, out: Set<ArrayBufferLike> = new Set()): Set<ArrayBufferLike> {
  if (node.mesh) {
    out.add(node.mesh.position.buffer);
    out.add(node.mesh.normal.buffer);
    out.add(node.mesh.uv.buffer);
    out.add(node.mesh.surface.buffer);
    out.add(node.mesh.index.buffer);
  }
  node.children.forEach((child) => meshBuffers(child, out));
  return out;
}
