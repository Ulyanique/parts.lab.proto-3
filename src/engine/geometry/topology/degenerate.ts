import * as THREE from "three";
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
    dropUnused(g);
  }
  return g;
}

/**
 * Удаляет вершины, на которые не ссылается ни один треугольник (остаются от удалённых вырожденных).
 * Они не рисуются, но попадают в экспорт: у вершин вырожденного треугольника нулевая нормаль,
 * и GLTFExporter предупреждает о ненормированных нормалях (найдено glTF-проверкой, сепаратор 6205).
 */
export function dropUnused(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const idx = g.index!.array as ArrayLike<number>;
  const count = g.getAttribute("position").count;
  const remap = new Int32Array(count).fill(-1);
  let next = 0;
  for (let k = 0; k < idx.length; k++) if (remap[idx[k]] < 0) remap[idx[k]] = next++;
  if (next === count) return g;
  for (const [name, attr] of Object.entries(g.attributes)) {
    const a = attr as THREE.BufferAttribute;
    const size = a.itemSize;
    const src = a.array;
    const dst = new (src.constructor as new (n: number) => typeof src)(next * size);
    for (let v = 0; v < count; v++) {
      const to = remap[v];
      if (to < 0) continue;
      for (let c = 0; c < size; c++) dst[to * size + c] = src[v * size + c];
    }
    g.setAttribute(name, new THREE.BufferAttribute(dst, size, a.normalized));
  }
  g.setIndex(Array.from(idx, (i) => remap[i]));
  return g;
}
