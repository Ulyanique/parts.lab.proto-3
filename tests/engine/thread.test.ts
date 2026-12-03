import { describe, expect, it } from "vitest";
import { BuildError } from "@/engine/errors";
import { auditMesh, fitThreadResolution, threadGeometry, threadTurns } from "@/engine/geometry";
import { threadBoundaryLoops, threadIndices } from "@/engine/geometry/primitives/threadGrid";
import { signedVolume } from "@/engine/geometry/topology/volume";
import type { V2 } from "@/engine/geometry";

const PROFILE: V2[] = [
  [0, 1.23],
  [0.1, 1.23],
  [0.22, 1.5],
  [0.28, 1.5],
  [0.4, 1.23],
];

/** Независимая проверка: контуры границы, найденные перебором направленных рёбер. */
function scanBoundaryLoops(index: ArrayLike<number>, vertexCount: number): number[][] {
  const key = (a: number, b: number) => a * vertexCount + b;
  const edges = new Set<number>();
  for (let t = 0; t < index.length; t += 3) for (let e = 0; e < 3; e++) edges.add(key(index[t + e], index[t + ((e + 1) % 3)]));
  const next = new Map<number, number>();
  for (let t = 0; t < index.length; t += 3) {
    for (let e = 0; e < 3; e++) {
      const a = index[t + e];
      const b = index[t + ((e + 1) % 3)];
      if (!edges.has(key(b, a))) next.set(a, b);
    }
  }
  const seen = new Set<number>();
  const loops: number[][] = [];
  for (const start of next.keys()) {
    if (seen.has(start)) continue;
    const loop: number[] = [];
    let a: number | undefined = start;
    while (a !== undefined && !seen.has(a)) {
      seen.add(a);
      loop.push(a);
      a = next.get(a);
    }
    loops.push(loop);
  }
  return loops;
}

const rotate = (loop: number[]) => {
  const i = loop.indexOf(Math.min(...loop));
  return [...loop.slice(i), ...loop.slice(0, i)].join(",");
};

describe("винтовая сетка", () => {
  it("контуры границы совпадают с найденными перебором рёбер", () => {
    for (const [N, turns, m] of [
      [8, 3, 5],
      [30, 12, 5],
      [16, 4, 3],
      [12, 2, 5],
      [64, 2, 5],
    ]) {
      const K = turns * m + 1;
      const scanned = scanBoundaryLoops(threadIndices(N, K, m), N * K).map(rotate).sort();
      const analytic = threadBoundaryLoops(N, K, m).map(rotate).sort();
      expect(analytic, `N=${N} K=${K} m=${m}`).toEqual(scanned);
    }
  });

  it("число витков покрывает участок с запасом по шагу с каждого конца", () => {
    // Запас: один полный шаг за каждым концом участка плюс виток, перекрывающий фаску.
    for (const [pitch, z0, z1] of [
      [1, 0, 10],
      [0.5, -30, -0.22],
      [2, -7.3, -0.4],
      [0.75, 5, 5.2],
    ]) {
      const turns = threadTurns(pitch, z0, z1);
      // Не меньше трёх витков: при двух витках контуры границы касаются в одной вершине.
      expect(turns).toBeGreaterThanOrEqual(3);
      expect(turns * pitch, `${pitch} ${z0}…${z1}`).toBeGreaterThanOrEqual(z1 - z0 + 2 * pitch);
      expect((turns - 1) * pitch, `${pitch} ${z0}…${z1}`).toBeLessThan(z1 - z0 + 2 * pitch);
    }
  });
});

describe("threadGeometry", () => {
  it("строит замкнутое тело положительного объёма", () => {
    const g = threadGeometry({ profile: PROFILE, pitch: 0.5, z0: -30, z1: -0.22, nTheta: 32 });
    expect(auditMesh(g)).toMatchObject({ openEdges: 0, nonManifoldEdges: 0, degenerate: 0, invalid: 0 });
    expect(signedVolume(g)).toBeGreaterThan(0);
  });

  it("замыкает короткий участок и участок в один шаг", () => {
    for (const [z0, z1] of [
      [-4, -2.2],
      [-0.5, 0],
      [-1, 1],
    ]) {
      const g = threadGeometry({ profile: PROFILE, pitch: 0.5, z0, z1, nTheta: 24 });
      expect(auditMesh(g).openEdges, `${z0}…${z1}`).toBe(0);
    }
  });

  it("левая резьба — зеркальное тело того же объёма", () => {
    const right = threadGeometry({ profile: PROFILE, pitch: 1, z0: -10, z1: 0, nTheta: 32 });
    const left = threadGeometry({ profile: PROFILE, pitch: 1, z0: -10, z1: 0, nTheta: 32, left: true });
    expect(signedVolume(left)).toBeCloseTo(signedVolume(right), 6);
    const p = left.getAttribute("position").array as Float32Array;
    const q = right.getAttribute("position").array as Float32Array;
    expect(p[1]).toBeCloseTo(-q[1], 6);
    expect(auditMesh(left).openEdges).toBe(0);
  });
});

describe("fitThreadResolution", () => {
  it("сохраняет запрошенное число секторов, если бюджет позволяет", () => {
    expect(fitThreadResolution({ turns: 10, profilePoints: 5, requested: 64 })).toBe(64);
  });

  it("упрощает длинную резьбу до бюджета", () => {
    const n = fitThreadResolution({ turns: 800, profilePoints: 5, requested: 64 });
    expect(n).toBe(30);
    expect(800 * 5 * 2 * n).toBeLessThanOrEqual(240_000);
  });

  it("отклоняет резьбу, которую нельзя упростить без потери формы", () => {
    expect(() => fitThreadResolution({ turns: 100_000, profilePoints: 5, requested: 64 })).toThrow(BuildError);
  });
});
