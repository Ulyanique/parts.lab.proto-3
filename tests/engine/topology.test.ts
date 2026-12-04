import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { boxGeometry, sphereGeometry } from "@/engine/geometry";
import { auditMesh, auditMeshData, type MeshAudit } from "@/engine/geometry/topology/audit";
import fixtures from "../fixtures/topology-fixtures.json";
import { cleanBooleanResult, cleanRaw } from "@/engine/geometry/topology/clean";
import { dropDegenerate } from "@/engine/geometry/topology/degenerate";
import { orientOutward } from "@/engine/geometry/topology/orient";
import { signedVolume } from "@/engine/geometry/topology/volume";
import { weld } from "@/engine/geometry/topology/weld";

function triangles(g: THREE.BufferGeometry): number[][] {
  const idx = g.index!.array;
  const out: number[][] = [];
  for (let i = 0; i < idx.length; i += 3) out.push([idx[i], idx[i + 1], idx[i + 2]]);
  return out;
}

describe("weld", () => {
  it("сваривает совпадающие вершины и индексирует сетку", () => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0], 3));
    const w = weld(g);
    expect(w.index).not.toBeNull();
    expect(w.getAttribute("position").count).toBe(3);
    // Сварка меняет только вершины: дубликаты треугольников удаляет dropDegenerate.
    expect(triangles(w)).toEqual([[0, 1, 2], [0, 1, 2]]);
  });

  it("не сваривает вершины, различающиеся другими атрибутами", () => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0], 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, -1], 3));
    expect(weld(g).getAttribute("position").count).toBe(3);
  });
});

describe("dropDegenerate", () => {
  it("удаляет треугольники с повторяющимися вершинами", () => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 0, 1, 2, 1, 1]);
    expect(triangles(dropDegenerate(g))).toEqual([[0, 1, 2]]);
  });

  it("не разрывает замкнутую оболочку", () => {
    const box = boxGeometry(1, 1, 1);
    const before = box.index!.count;
    box.setIndex([...box.index!.array, 0, 0, 1]);
    const cleaned = dropDegenerate(box);
    expect(cleaned.index!.count).toBe(before);
    expect(auditMesh(cleaned).openEdges).toBe(0);
  });
});

describe("orientOutward", () => {
  it("переворачивает оболочку с отрицательным объёмом", () => {
    const box = boxGeometry(1, 1, 1);
    expect(signedVolume(box)).toBeCloseTo(1, 10);
    const idx = box.index!.array as Uint32Array;
    for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];
    expect(signedVolume(box)).toBeCloseTo(-1, 10);
    expect(signedVolume(orientOutward(box))).toBeCloseTo(1, 10);
  });
});

describe("auditMesh", () => {
  it("считает замкнутую сетку замкнутой", () => {
    expect(auditMesh(boxGeometry(2, 3, 4))).toMatchObject({ openEdges: 0, nonManifoldEdges: 0, degenerate: 0, invalid: 0 });
    expect(auditMesh(sphereGeometry(5, 24))).toMatchObject({ openEdges: 0, nonManifoldEdges: 0 });
  });

  it("находит дыры и вырожденные треугольники", () => {
    const box = boxGeometry(1, 1, 1);
    box.setIndex(Array.from(box.index!.array).slice(3));
    expect(auditMesh(box).openEdges).toBe(3);

    const sphere = sphereGeometry(5, 24);
    const before = sphere.index!.count;
    sphere.setIndex([...sphere.index!.array, 0, 0, 1]);
    const audit = auditMesh(sphere);
    expect(audit.degenerate).toBe(1);
    expect(audit.triangles).toBe(before / 3 + 1);
  });

  it("находит нечисловые координаты", () => {
    const box = boxGeometry(1, 1, 1);
    (box.getAttribute("position").array as Float32Array)[0] = NaN;
    expect(auditMesh(box).invalid).toBe(1);
  });
});

describe("cleanRaw и cleanBooleanResult", () => {
  it("cleanRaw сваривает, удаляет вырожденные треугольники и ориентирует наружу", () => {
    const g = new THREE.BufferGeometry();
    // Две грани тетраэдра с повторяющимися вершинами и общей гранью.
    g.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1], 3));
    g.setIndex([0, 1, 2, 0, 1, 3, 1, 2, 3, 2, 0, 3, 0, 0, 1]);
    const clean = cleanRaw(g);
    expect(clean.index!.count / 3).toBe(4);
    expect(auditMesh(clean)).toMatchObject({ openEdges: 0, nonManifoldEdges: 0, degenerate: 0 });
    expect(signedVolume(clean)).toBeCloseTo(1 / 6, 10);
  });

  it("cleanBooleanResult не сваривает вершины", () => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0], 3));
    g.setIndex([0, 1, 2]);
    expect(cleanBooleanResult(g).getAttribute("position").count).toBe(3);
  });
});

describe("общие примеры топологии parts.lab (topology-fixtures/v1)", () => {
  interface Case {
    id: string;
    positions: number[];
    indices: number[];
    expected: Partial<MeshAudit>;
    weldedExpected?: Partial<MeshAudit>;
  }
  const { schemaVersion, units, cases } = fixtures as { schemaVersion: string; units: string; cases: Case[] };

  it("версия формата и единицы", () => {
    expect(schemaVersion).toBe("parts.lab.topology-fixtures/v1");
    expect(units).toBe("mm");
  });

  it.each(cases.map((c) => [c.id, c] as const))("%s", (_id, c) => {
    expect(auditMeshData(c.positions, c.indices)).toMatchObject(c.expected);
    // Объединение вершин по сетке — отдельная диагностика: тонкая, но реальная грань при нём схлопывается.
    if (c.weldedExpected) expect(auditMeshData(c.positions, c.indices, 1e-4)).toMatchObject(c.weldedExpected);
  });

  it("отклоняет отрицательный допуск", () => {
    expect(() => auditMeshData([], [], -1)).toThrow();
  });
});
