import type * as THREE from "three";

/**
 * Отчёт о топологии сетки. Поля и их смысл совпадают с переносимым аудитом proto-4
 * (`src/engine/topology/audit.ts`, набор примеров `parts.lab.topology-fixtures/v1`).
 */
export interface MeshAudit {
  triangles: number;
  /** Число уникальных рёбер. */
  edges: number;
  /** Рёбра, принадлежащие ровно одному треугольнику, — дыры в оболочке. */
  openEdges: number;
  /** Рёбра, принадлежащие более чем двум треугольникам. */
  nonManifoldEdges: number;
  /** Рёбра с двумя треугольниками, обходящими их в одном направлении, — перевёрнутые грани. */
  inconsistentWindingEdges: number;
  /** Треугольники с повторяющимися вершинами или точно нулевой площадью. */
  degenerate: number;
  /** Повторы одного и того же треугольника (независимо от порядка вершин). */
  duplicateTriangles: number;
  /** Нечисловые координаты, индексы вне диапазона, длина буфера не кратна трём. */
  invalid: number;
}

/**
 * Переносимый аудит индексированной сетки (мм), без three.js.
 * При `tolerance = 0` проверяется топология как она есть; при `tolerance > 0` вершины
 * предварительно объединяются по сетке с этим шагом. Это диагностика, а не ремонт.
 */
export function auditMeshData(positions: ArrayLike<number>, indices: ArrayLike<number>, tolerance = 0): MeshAudit {
  if (!Number.isFinite(tolerance) || tolerance < 0) throw new Error("auditMesh: недопустимый допуск");
  const report: MeshAudit = {
    triangles: Math.floor(indices.length / 3),
    edges: 0,
    openEdges: 0,
    nonManifoldEdges: 0,
    inconsistentWindingEdges: 0,
    degenerate: 0,
    duplicateTriangles: 0,
    invalid: 0,
  };
  if (positions.length % 3 || indices.length % 3) report.invalid++;

  const ids = vertexIds(positions, tolerance, report);
  const count = ids.length;
  const edges = new Map<string, { count: number; direction: number }>();
  const faces = new Set<string>();

  for (let t = 0; t + 2 < indices.length; t += 3) {
    const raw = [indices[t], indices[t + 1], indices[t + 2]];
    if (raw.some((i) => !Number.isInteger(i) || i < 0 || i >= count)) {
      report.invalid++;
      continue;
    }
    const [a, b, c] = raw.map((i) => ids[i]);
    if (a === b || b === c || a === c || zeroArea(positions, raw)) {
      report.degenerate++;
      continue;
    }
    const face = [a, b, c].sort((u, v) => u - v).join(",");
    if (faces.has(face)) report.duplicateTriangles++;
    faces.add(face);
    for (const [u, v] of [
      [a, b],
      [b, c],
      [c, a],
    ]) {
      const key = u < v ? `${u},${v}` : `${v},${u}`;
      const edge = edges.get(key) ?? { count: 0, direction: 0 };
      edge.count++;
      edge.direction += u < v ? 1 : -1;
      edges.set(key, edge);
    }
  }

  report.edges = edges.size;
  for (const edge of edges.values()) {
    if (edge.count === 1) report.openEdges++;
    else if (edge.count > 2) report.nonManifoldEdges++;
    else if (edge.direction !== 0) report.inconsistentWindingEdges++;
  }
  return report;
}

/**
 * Аудит геометрии three.js. По умолчанию вершины объединяются с шагом 1e-4 мм:
 * примитивы proto-3 дублируют вершины на швах ради нормалей, и без объединения
 * каждый шов выглядел бы дырой.
 */
export function auditMesh(g: THREE.BufferGeometry, tolerance = 1e-4): MeshAudit {
  const positions = g.getAttribute("position").array as ArrayLike<number>;
  const indices = g.index ? (g.index.array as ArrayLike<number>) : sequential(positions.length / 3);
  return auditMeshData(positions, indices, tolerance);
}

/** Номер вершины после объединения по сетке; заодно считает нечисловые координаты. */
function vertexIds(p: ArrayLike<number>, tolerance: number, report: MeshAudit): Uint32Array {
  const count = Math.floor(p.length / 3);
  const ids = new Uint32Array(count);
  const cells = new Map<string, number>();
  for (let i = 0; i < count; i++) {
    const x = p[3 * i],
      y = p[3 * i + 1],
      z = p[3 * i + 2];
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) report.invalid++;
    if (!tolerance) {
      ids[i] = i;
      continue;
    }
    const key = `${Math.round(x / tolerance)},${Math.round(y / tolerance)},${Math.round(z / tolerance)}`;
    let id = cells.get(key);
    if (id === undefined) {
      id = cells.size;
      cells.set(key, id);
    }
    ids[i] = id;
  }
  return ids;
}

/** Точно нулевая площадь (векторное произведение рёбер равно нулю). */
function zeroArea(p: ArrayLike<number>, [a, b, c]: number[]): boolean {
  const ux = p[3 * b] - p[3 * a],
    uy = p[3 * b + 1] - p[3 * a + 1],
    uz = p[3 * b + 2] - p[3 * a + 2];
  const vx = p[3 * c] - p[3 * a],
    vy = p[3 * c + 1] - p[3 * a + 1],
    vz = p[3 * c + 2] - p[3 * a + 2];
  return uy * vz - uz * vy === 0 && uz * vx - ux * vz === 0 && ux * vy - uy * vx === 0;
}

function sequential(n: number): Uint32Array {
  return Uint32Array.from({ length: n }, (_, i) => i);
}
