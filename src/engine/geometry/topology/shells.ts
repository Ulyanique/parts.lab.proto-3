/**
 * Число оболочек (компонент связности по треугольникам) индексированной сетки, мм.
 *
 * Проверка открытых и неманифолдных рёбер не видит распада тела на несколько замкнутых
 * оболочек: сепаратор, рассечённый гнёздами насквозь, остаётся «замкнутым» (open = 0),
 * но это уже Z отдельных кусков. Приём из parts.lab.proto-2 (`countShells`, 2026-12-04):
 * union-find по вершинам, предварительно объединённым по сетке с шагом `tolerance`
 * (примитивы дублируют вершины на швах ради нормалей). Без three.js.
 */
export function countShells(positions: ArrayLike<number>, indices: ArrayLike<number>, tolerance = 1e-4): number {
  if (!Number.isFinite(tolerance) || tolerance <= 0) throw new Error("countShells: недопустимый допуск");
  const count = Math.floor(positions.length / 3);
  const ids = new Uint32Array(count);
  const cells = new Map<string, number>();
  for (let i = 0; i < count; i++) {
    const key = `${Math.round(positions[3 * i] / tolerance)},${Math.round(positions[3 * i + 1] / tolerance)},${Math.round(positions[3 * i + 2] / tolerance)}`;
    let id = cells.get(key);
    if (id === undefined) {
      id = cells.size;
      cells.set(key, id);
    }
    ids[i] = id;
  }

  const parent = new Uint32Array(cells.size);
  for (let i = 0; i < parent.length; i++) parent[i] = i;
  const find = (x: number): number => {
    while (parent[x] !== x) {
      parent[x] = parent[parent[x]];
      x = parent[x];
    }
    return x;
  };
  const used = new Uint8Array(cells.size);
  for (let t = 0; t + 2 < indices.length; t += 3) {
    const a = find(ids[indices[t]]);
    const b = find(ids[indices[t + 1]]);
    const c = find(ids[indices[t + 2]]);
    used[ids[indices[t]]] = used[ids[indices[t + 1]]] = used[ids[indices[t + 2]]] = 1;
    parent[b] = a;
    parent[find(c)] = a;
  }

  let shells = 0;
  for (let i = 0; i < parent.length; i++) if (used[i] && find(i) === i) shells++;
  return shells;
}
