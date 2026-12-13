import type * as THREE from "three";

/**
 * Коды технологических процессов по треугольникам индексированной геометрии.
 *
 * Хранятся вне `userData`: `BufferGeometry.clone()` копирует `userData` через JSON и испортил бы
 * типизированный массив. Поэтому каждая операция, которая создаёт новую геометрию или меняет
 * число треугольников, переносит метки явно (`dropDegenerate`, массивы, булево ядро, `finalizeGeometry`).
 */
const store = new WeakMap<THREE.BufferGeometry, Uint8Array>();

export function surfaceTags(g: THREE.BufferGeometry): Uint8Array | undefined {
  return store.get(g);
}

export function setSurfaceTags(g: THREE.BufferGeometry, tags: Uint8Array | undefined): void {
  if (tags) store.set(g, tags);
  else store.delete(g);
}

/** Переносит метки на копию геометрии с тем же порядком треугольников. */
export function copySurfaceTags(from: THREE.BufferGeometry, to: THREE.BufferGeometry): THREE.BufferGeometry {
  const t = store.get(from);
  if (t) store.set(to, t.slice());
  return to;
}

export function triangleCount(g: THREE.BufferGeometry): number {
  return g.index ? g.index.count / 3 : g.getAttribute("position").count / 3;
}
