import { describe, expect, it } from "vitest";
import { auditMesh, boxGeometry, extrudeGeometry, revolveGeometry, sphereGeometry } from "@/engine/geometry";
import { signedVolume } from "@/engine/geometry/topology/volume";

const closed = (g: ReturnType<typeof boxGeometry>) => auditMesh(g);

describe("тела вращения", () => {
  it("цилиндр: объём и замкнутость", () => {
    const g = revolveGeometry(
      [
        [0, 0],
        [5, 0],
        [5, 10],
        [0, 10],
      ],
      false,
      96
    );
    expect(signedVolume(g)).toBeCloseTo(Math.PI * 25 * 10, -1);
    expect(closed(g)).toMatchObject({ openEdges: 0, nonManifoldEdges: 0, degenerate: 0 });
  });

  it("замкнутый профиль, не касающийся оси, даёт кольцо", () => {
    const g = revolveGeometry(
      [
        [5, 0],
        [8, 0],
        [8, 4],
        [5, 4],
      ],
      true,
      96
    );
    expect(signedVolume(g)).toBeCloseTo(Math.PI * (64 - 25) * 4, -1);
    expect(closed(g).openEdges).toBe(0);
  });

  it("ограничение «под ключ» вписывает тело в шестигранник", () => {
    const g = revolveGeometry(
      [
        [0, 0],
        [20, 0],
        [20, 5],
        [0, 5],
      ],
      false,
      96,
      { sides: 6, af: 30, rot: 0, perSide: 16 }
    );
    const p = g.getAttribute("position").array as Float32Array;
    let maxX = 0;
    for (let i = 0; i < p.length; i += 3) maxX = Math.max(maxX, Math.abs(p[i]));
    expect(maxX).toBeCloseTo(15, 6);
    expect(closed(g).openEdges).toBe(0);
  });

  it("сфера", () => {
    const g = sphereGeometry(5, 48);
    expect(signedVolume(g)).toBeCloseTo((4 / 3) * Math.PI * 125, -1);
    expect(closed(g).openEdges).toBe(0);
  });
});

describe("простые тела", () => {
  it("параллелепипед", () => {
    const g = boxGeometry(2, 3, 4);
    expect(signedVolume(g)).toBeCloseTo(24, 10);
    expect(closed(g)).toMatchObject({ openEdges: 0, nonManifoldEdges: 0 });
  });

  it("выдавливание прямоугольника без фаски", () => {
    const g = extrudeGeometry({ shape: "rect", w: 10, h: 6, radius: 0, depth: 4, bevel: 0 });
    expect(signedVolume(g)).toBeCloseTo(240, 6);
    expect(closed(g).openEdges).toBe(0);
  });

  it("выдавливание «стадиона» с фаской", () => {
    const g = extrudeGeometry({ shape: "stadium", w: 20, h: 8, depth: 5, bevel: 0.5 });
    const expected = (8 * 12 + Math.PI * 16) * 5;
    expect(signedVolume(g)).toBeGreaterThan(expected * 0.97);
    expect(signedVolume(g)).toBeLessThan(expected);
    expect(closed(g).openEdges).toBe(0);
  });
});
