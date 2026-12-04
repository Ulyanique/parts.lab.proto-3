import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { BASE_CATALOG, RAW_PARTS } from "@/catalog";
import { buildPart, createManifoldKernel, SURFACE_PROCESSES, surfaceCode, surfaceProcess, type BuildDeps, type MeshData, type SurfaceProcess } from "@/engine";
import { assignSurface, setSurfaceTags, surfaceTags } from "@/engine/geometry";
import { meshesOf } from "../helpers/scene";

let deps: BuildDeps;
beforeAll(async () => {
  deps = { boolean: await createManifoldKernel() };
});

const build = (id: string, params: Record<string, unknown> = {}) => buildPart(BASE_CATALOG.parts[id], params, BASE_CATALOG, deps);

/** Площадь поверхности по процессам, мм². Код вершины одинаков у всех трёх вершин треугольника. */
function areaByProcess(meshes: MeshData[]): Partial<Record<SurfaceProcess | "none", number>> {
  const out: Partial<Record<SurfaceProcess | "none", number>> = {};
  const a = new THREE.Vector3(),
    b = new THREE.Vector3(),
    c = new THREE.Vector3();
  for (const m of meshes) {
    for (let t = 0; t < m.index.length; t += 3) {
      const [i, j, k] = [m.index[t], m.index[t + 1], m.index[t + 2]];
      expect(m.surface[i] === m.surface[j] && m.surface[j] === m.surface[k]).toBe(true);
      a.fromArray(m.position, 3 * i);
      b.fromArray(m.position, 3 * j);
      c.fromArray(m.position, 3 * k);
      const area = b.sub(a).cross(c.sub(a)).length() / 2;
      const key = surfaceProcess(m.surface[i]) ?? "none";
      out[key] = (out[key] ?? 0) + area;
    }
  }
  return out;
}

describe("коды процессов", () => {
  it("коды стабильны: порядок списка — часть контракта MeshData.surface", () => {
    expect(SURFACE_PROCESSES.slice(0, 12)).toEqual([
      "forged", "trimmed", "turned", "ground", "polished", "rolled", "tapped", "drawn", "stamped", "sheared", "molded", "milled",
    ]);
    expect(surfaceCode("forged")).toBe(1);
    expect(surfaceProcess(0)).toBeNull();
    for (const p of SURFACE_PROCESSES) expect(surfaceProcess(surfaceCode(p))).toBe(p);
  });
});

describe("разметка граней", () => {
  it("грани «под ключ», торцы, боковые и фаски тела вращения", () => {
    // Шестигранная призма s = 10 с фасками: торцы, грани и конусы.
    const g = new THREE.CylinderGeometry(5.774, 5.774, 4, 6).rotateX(Math.PI / 2).rotateZ(Math.PI / 6);
    assignSurface(g, { fallback: "turned", rules: { end: "forged" }, clipApothem: 5 });
    const tags = surfaceTags(g)!;
    const codes = new Set(tags);
    expect(codes).toEqual(new Set([surfaceCode("forged"), surfaceCode("trimmed")]));
  });

  it("без правил метки csg сохраняются, с правилами — заменяются по классам", () => {
    const g = new THREE.BoxGeometry(1, 1, 1);
    setSurfaceTags(g, new Uint8Array(12).fill(surfaceCode("tapped")));
    assignSurface(g, { fallback: "turned" });
    expect(new Set(surfaceTags(g))).toEqual(new Set([surfaceCode("tapped")]));
    assignSurface(g, { fallback: "turned", rules: { end: "ground" } });
    expect(new Set(surfaceTags(g))).toEqual(new Set([surfaceCode("tapped"), surfaceCode("ground")]));
  });

  it("булево ядро переносит метки каждого треугольника", () => {
    const box = new THREE.BoxGeometry(4, 4, 4);
    const hole = new THREE.CylinderGeometry(1, 1, 6, 48).rotateX(Math.PI / 2);
    setSurfaceTags(box, new Uint8Array(box.index!.count / 3).fill(surfaceCode("forged")));
    setSurfaceTags(hole, new Uint8Array(hole.index!.count / 3).fill(surfaceCode("tapped")));
    const r = deps.boolean.subtract(box, [hole]);
    const tags = surfaceTags(r)!;
    const pos = r.getAttribute("position");
    const idx = r.index!.array;
    expect(tags.length).toBe(idx.length / 3);
    for (let t = 0; t < tags.length; t++) {
      let rMax = 0;
      for (let k = 0; k < 3; k++) rMax = Math.max(rMax, Math.hypot(pos.getX(idx[3 * t + k]), pos.getY(idx[3 * t + k])));
      // Стенка отверстия — от цилиндра, всё остальное — от куба.
      expect(tags[t]).toBe(rMax < 1.01 ? surfaceCode("tapped") : surfaceCode("forged"));
    }
  });
});

describe("процессы на деталях каталога", () => {
  it.each(Object.keys(RAW_PARTS))("%s: у каждой поверхности задан процесс", (id) => {
    const areas = areaByProcess(meshesOf(build(id).scene));
    expect(areas.none ?? 0).toBe(0);
  });

  it("гайка ISO 4032 M12: грани обрезаны, торцы и фаски высажены, резьба нарезана метчиком", () => {
    const areas = areaByProcess(meshesOf(build("iso4032", { size: "M12" }).scene));
    // Шесть граней s/√3 × m за вычетом угловых фасок 30°.
    const flats = 6 * (18 / Math.sqrt(3)) * 10.8;
    expect(areas.trimmed! / flats).toBeGreaterThan(0.8);
    expect(areas.trimmed! / flats).toBeLessThan(1.0);
    expect(areas.forged).toBeGreaterThan(0);
    expect(areas.tapped).toBeGreaterThan(Math.PI * 10.1 * 10.8);
    expect(Object.keys(areas).sort()).toEqual(["forged", "tapped", "trimmed"]);
  });

  it("болт ISO 4014 M12×60: точение — только фаска и торец конца стержня", () => {
    const areas = areaByProcess(meshesOf(build("iso4014", { size: "M12", l: 60 }).scene));
    expect(Object.keys(areas).sort()).toEqual(["drawn", "forged", "rolled", "trimmed", "turned"]);
    // Гладкий стержень l − b = 30 мм вместе с участком под головкой. Каждое тело замкнуто,
    // поэтому к боковой поверхности добавляются два внутренних торца стержня πd²/4.
    const shank = Math.PI * 12 * 30 + 2 * Math.PI * 36;
    expect(areas.drawn! / shank).toBeGreaterThan(0.95);
    expect(areas.drawn! / shank).toBeLessThan(1.05);
    // Торец и фаска конца плюс внутренний торец тела резьбы: не больше двух кругов диаметром d с запасом на конус.
    expect(areas.turned!).toBeLessThan(2 * Math.PI * 6 * 6 * 1.3);
  });

  it("шайба ISO 7089 M12: плоскости — прокат, кромки — вырубка", () => {
    const areas = areaByProcess(meshesOf(build("iso7089", { size: "M12" }).scene));
    const faces = 2 * (Math.PI / 4) * (24 * 24 - 13 * 13);
    const edges = Math.PI * (24 + 13) * 2.5;
    // Фаски кромок тоже относятся к вырубке и отнимают площадь у плоскостей.
    expect(areas.stamped! / faces).toBeGreaterThan(0.8);
    expect(areas.stamped! / faces).toBeLessThan(1);
    expect(areas.sheared! / edges).toBeGreaterThan(1);
    expect((areas.stamped! + areas.sheared!) / (faces + edges)).toBeGreaterThan(0.9);
    expect(Object.keys(areas).sort()).toEqual(["sheared", "stamped"]);
  });

  it("подшипник 6205: кольца шлифованы, шарики полированы, сепаратор формован", () => {
    const areas = areaByProcess(meshesOf(build("iso15_6000", { size: "6205" }).scene));
    expect(Object.keys(areas).sort()).toEqual(["ground", "molded", "polished"]);
  });
});
