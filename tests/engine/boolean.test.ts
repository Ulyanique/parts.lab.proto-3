import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { BuildError } from "@/engine/errors";
import { auditMesh, boxGeometry, createManifoldKernel, sphereGeometry, type BooleanKernel } from "@/engine/geometry";
import { signedVolume } from "@/engine/geometry/topology/volume";

let kernel: BooleanKernel;

beforeAll(async () => {
  kernel = await createManifoldKernel();
});

describe("булево ядро manifold-3d", () => {
  it("разность: куб минус куб", () => {
    const a = boxGeometry(10, 10, 10);
    const b = boxGeometry(4, 4, 20);
    const r = kernel.subtract(a, [b]);
    expect(signedVolume(r)).toBeCloseTo(1000 - 160, 3);
    expect(auditMesh(r)).toMatchObject({ openEdges: 0, nonManifoldEdges: 0, invalid: 0 });
  });

  it("пересечение и объединение", () => {
    const a = boxGeometry(10, 10, 10);
    const b = boxGeometry(4, 4, 20);
    expect(signedVolume(kernel.intersect(a, [b]))).toBeCloseTo(160, 3);
    expect(signedVolume(kernel.union(a, [b]))).toBeCloseTo(1000 + 160, 3);
  });

  it("несколько вычитаемых тел за один вызов", () => {
    const r = kernel.subtract(boxGeometry(10, 10, 10), [boxGeometry(2, 2, 20), boxGeometry(2, 2, 20).translate(4, 0, 0)]);
    expect(signedVolume(r)).toBeCloseTo(1000 - 80, 3);
    expect(auditMesh(r).openEdges).toBe(0);
  });

  it("результат остаётся замкнутым после вычитания сферы", () => {
    const r = kernel.subtract(boxGeometry(10, 10, 10), [sphereGeometry(4, 32)]);
    expect(auditMesh(r)).toMatchObject({ openEdges: 0, nonManifoldEdges: 0 });
    expect(signedVolume(r)).toBeGreaterThan(700);
  });

  it("освобождает все объекты WASM, в том числе при ошибке в любом операнде", () => {
    const live = () => (kernel as unknown as { live: number }).live;
    const open = boxGeometry(1, 1, 1);
    open.setIndex(Array.from(open.index!.array).slice(3));
    kernel.subtract(boxGeometry(10, 10, 10), [boxGeometry(2, 2, 20), boxGeometry(2, 2, 20).translate(4, 0, 0)]);
    expect(live()).toBe(0);
    // Ошибка на третьем операнде: первые два уже созданы и должны освободиться.
    expect(() => kernel.subtract(boxGeometry(10, 10, 10), [boxGeometry(2, 2, 20), open])).toThrow(BuildError);
    expect(live()).toBe(0);
    // Пустой результат — ошибка после всех операций.
    expect(() => kernel.intersect(boxGeometry(1, 1, 1), [boxGeometry(1, 1, 1).translate(5, 0, 0)])).toThrow(BuildError);
    expect(live()).toBe(0);
  });

  it("отклоняет незамкнутое тело", () => {
    const open = boxGeometry(1, 1, 1);
    open.setIndex(Array.from(open.index!.array).slice(3));
    expect(() => kernel.subtract(open, [boxGeometry(2, 2, 2)])).toThrow(BuildError);
    expect(() => kernel.subtract(boxGeometry(2, 2, 2), [open])).toThrow(BuildError);
  });

  it("отклоняет вырожденные треугольники", () => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1], 3));
    g.setIndex([0, 1, 2, 0, 1, 3, 1, 2, 3, 2, 0, 3, 0, 0, 1]);
    expect(() => kernel.union(g, [boxGeometry(1, 1, 1)])).toThrow(BuildError);
  });

  it("сообщает о пустом результате", () => {
    expect(() => kernel.intersect(boxGeometry(1, 1, 1), [boxGeometry(1, 1, 1).translate(10, 0, 0)])).toThrow(BuildError);
  });
});
