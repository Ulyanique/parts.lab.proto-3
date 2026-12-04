import type * as THREE from "three";
import { setSurfaceTags, surfaceTags } from "../surface/tags";

/**
 * Удаляет треугольники с повторяющимися вершинами. Такие треугольники не имеют
 * площади и появляются, например, при схлопывании кольца вершин в точку на оси.
 * Удаление безопасно для замкнутости: вырожденный треугольник содержит ребро
 * в обеих ориентациях, то есть пару, которая гасит сама себя.
 *
 * Важно: нельзя удалять просто «маленькие» треугольники — это разрывает оболочку.
 */
export function dropDegenerate(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const idx = g.index!.array as ArrayLike<number>;
  const tags = surfaceTags(g);
  const out: number[] = [];
  const kept: number[] = [];
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t],
      b = idx[t + 1],
      c = idx[t + 2];
    if (a === b || b === c || a === c) continue;
    out.push(a, b, c);
    kept.push(t / 3);
  }
  if (out.length !== idx.length) {
    g.setIndex(out);
    // Метки процессов следуют за оставшимися треугольниками.
    if (tags) setSurfaceTags(g, Uint8Array.from(kept, (t) => tags[t]));
  }
  return g;
}
