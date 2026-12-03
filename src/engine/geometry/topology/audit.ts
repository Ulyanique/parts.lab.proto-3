import type * as THREE from "three";

export interface MeshAudit {
  triangles: number;
  /** Рёбра, принадлежащие ровно одному треугольнику, — дыры в оболочке. */
  openEdges: number;
  /** Рёбра, принадлежащие более чем двум треугольникам. */
  nonManifoldEdges: number;
  /** Треугольники с повторяющимися вершинами. */
  degenerate: number;
  /** Нечисловые координаты. */
  invalid: number;
}

/**
 * Проверка замкнутости сетки: вершины свариваются по сетке с шагом 1e-4 мм,
 * затем каждое ребро должно встречаться ровно в двух треугольниках.
 */
export function auditMesh(g: THREE.BufferGeometry, tolerance = 1e-4): MeshAudit {
  const p = g.getAttribute("position").array as ArrayLike<number>;
  const idx = g.index ? (g.index.array as ArrayLike<number>) : null;
  const count = p.length / 3;
  const ids = new Int32Array(count);
  const map = new Map<string, number>();
  let invalid = 0;
  for (let i = 0; i < count; i++) {
    const x = p[i * 3],
      y = p[i * 3 + 1],
      z = p[i * 3 + 2];
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) invalid++;
    const key = `${Math.round(x / tolerance)},${Math.round(y / tolerance)},${Math.round(z / tolerance)}`;
    let id = map.get(key);
    if (id === undefined) {
      id = map.size;
      map.set(key, id);
    }
    ids[i] = id;
  }
  const edges = new Map<string, number>();
  const add = (a: number, b: number) => {
    const key = a < b ? `${a}_${b}` : `${b}_${a}`;
    edges.set(key, (edges.get(key) ?? 0) + 1);
  };
  let degenerate = 0;
  const nt = idx ? idx.length / 3 : count / 3;
  for (let t = 0; t < nt; t++) {
    const a = ids[idx ? idx[t * 3] : t * 3];
    const b = ids[idx ? idx[t * 3 + 1] : t * 3 + 1];
    const c = ids[idx ? idx[t * 3 + 2] : t * 3 + 2];
    if (a === b || b === c || a === c) {
      degenerate++;
      continue;
    }
    add(a, b);
    add(b, c);
    add(c, a);
  }
  let openEdges = 0,
    nonManifoldEdges = 0;
  edges.forEach((n) => {
    if (n === 1) openEdges++;
    else if (n !== 2) nonManifoldEdges++;
  });
  return { triangles: nt, openEdges, nonManifoldEdges, degenerate, invalid };
}
