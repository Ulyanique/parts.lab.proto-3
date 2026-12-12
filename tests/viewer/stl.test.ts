/**
 * Экспорт STL: файл, который уходит в слайсер или CAD, — замкнутая ориентированная оболочка
 * в миллиметрах, и её объём равен объёму из спецификации (масса считается по нему же).
 *
 * Проверка независима от движка: файл разбирается заново по байтам, вершины свариваются
 * по координатам, каждое ребро должно встречаться в обе стороны поровну. Так же считает
 * объём просмотрщик деталей mat.lab.proto-2 (`closedVolumeMm3`, LABS-017) — сверка
 * 2026-12-12 дала совпадение для всего каталога, см. EXCHANGE.
 */
import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { BASE_CATALOG } from "@/catalog";
import { buildPart, createManifoldKernel, type BuildDeps } from "@/engine";
import { sceneToGroup } from "@/viewer";
import { buildStl } from "@/viewer/export/exporters";

interface StlCheck {
  triangles: number;
  /** Рёбра, у которых число проходов «туда» не равно числу «обратно». */
  openEdges: number;
  volume: number;
  size: [number, number, number];
}

/** Разбор двоичного STL и проверка оболочки; сварка вершин с шагом 1e-4 мм. */
function checkStl(bytes: Uint8Array): StlCheck {
  const data = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const triangles = data.getUint32(80, true);
  expect(bytes.byteLength).toBe(84 + triangles * 50);
  const ids = new Map<string, number>();
  const balance = new Map<string, number>();
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  let vol6 = 0;
  const weld = (x: number, y: number, z: number): number => {
    const key = `${Math.round(x * 1e4)},${Math.round(y * 1e4)},${Math.round(z * 1e4)}`;
    let id = ids.get(key);
    if (id === undefined) ids.set(key, (id = ids.size));
    return id;
  };
  for (let t = 0; t < triangles; t++) {
    const o = 84 + t * 50 + 12; // нормаль грани пропускаем: её пересчитывают все читатели
    const v: number[][] = [];
    for (let k = 0; k < 3; k++) {
      const p = [0, 1, 2].map((c) => data.getFloat32(o + k * 12 + c * 4, true));
      p.forEach((x, c) => {
        expect(Number.isFinite(x)).toBe(true);
        min[c] = Math.min(min[c], x);
        max[c] = Math.max(max[c], x);
      });
      v.push(p);
    }
    const [a, b, c] = v;
    vol6 +=
      a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0]);
    const w = v.map((p) => weld(p[0], p[1], p[2]));
    if (w[0] === w[1] || w[1] === w[2] || w[0] === w[2]) continue; // вырожденный — не влияет на оболочку
    for (const [u, x] of [
      [w[0], w[1]],
      [w[1], w[2]],
      [w[2], w[0]],
    ]) {
      const key = u < x ? `${u},${x}` : `${x},${u}`;
      balance.set(key, (balance.get(key) ?? 0) + (u < x ? 1 : -1));
    }
  }
  let openEdges = 0;
  for (const n of balance.values()) if (n !== 0) openEdges++;
  return {
    triangles,
    openEdges,
    volume: vol6 / 6,
    size: [max[0] - min[0], max[1] - min[1], max[2] - min[2]],
  };
}

describe("STL: замкнутая оболочка в мм, объём как в спецификации", () => {
  let deps: BuildDeps;
  beforeAll(async () => {
    deps = { boolean: await createManifoldKernel() };
  });

  it("каждая деталь каталога с параметрами по умолчанию", () => {
    const problems: string[] = [];
    for (const [id, def] of Object.entries(BASE_CATALOG.parts)) {
      const r = buildPart(def, {}, BASE_CATALOG, deps);
      const root = sceneToGroup(r.scene);
      const s = checkStl(buildStl(root));
      const box = new THREE.Box3().setFromObject(root).getSize(new THREE.Vector3());
      const rel = Math.abs(s.volume - r.volume) / r.volume;
      if (s.openEdges) problems.push(`${id}: незамкнутых рёбер ${s.openEdges}`);
      if (!(rel < 1e-6)) problems.push(`${id}: объём STL ${s.volume} ≠ ${r.volume} мм³`);
      // Миллиметры и Z вверх — как у сцены CAD, без поворота и масштаба glTF.
      if (s.size.some((v, c) => Math.abs(v - box.getComponent(c)) > 1e-3)) problems.push(`${id}: габарит ${s.size}`);
    }
    expect(problems).toEqual([]);
  }, 120_000);

  it("отрицательный контроль: перевёрнутый треугольник даёт незамкнутые рёбра", () => {
    const r = buildPart(BASE_CATALOG.parts.iso7089, { size: "M10" }, BASE_CATALOG, deps);
    const bytes = buildStl(sceneToGroup(r.scene)).slice();
    expect(checkStl(bytes).openEdges).toBe(0);
    // Меняем местами 2-ю и 3-ю вершины первого треугольника.
    const second = bytes.slice(84 + 12 + 12, 84 + 12 + 24);
    bytes.copyWithin(84 + 12 + 12, 84 + 12 + 24, 84 + 12 + 36);
    bytes.set(second, 84 + 12 + 24);
    expect(checkStl(bytes).openEdges).toBe(3);
  });
});
