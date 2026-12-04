import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { BASE_CATALOG } from "@/catalog";
import { auditMesh, buildPart, createManifoldKernel, type BuildDeps, type Catalog, type PartDef } from "@/engine";
import { boundsOf, meshesOf } from "../helpers/scene";

let deps: BuildDeps;

beforeAll(async () => {
  deps = { boolean: await createManifoldKernel() };
});

function build(id: string, params: Record<string, any> = {}, catalog: Catalog = BASE_CATALOG) {
  const def = catalog.parts[id];
  if (!def) throw new Error(`нет детали ${id}`);
  return buildPart(def, params, catalog, deps);
}

describe("построение деталей каталога", () => {
  it.each([
    ["iso4014", { size: "M12", l: 60 }],
    ["iso4017", { size: "M8", l: 40 }],
    ["iso4032", { size: "M12" }],
    ["iso4035", { size: "M10" }],
    ["iso4762", { size: "M8", l: 30 }],
    ["iso7089", { size: "M12" }],
    ["iso2338", { size: "8", l: 40 }],
    ["iso8734", { dn: "20", l: 200, kind: "C1" }],
    ["iso773", { size: "8", l: 40 }],
    ["iso15_6000", { size: "6205" }],
    ["iso15_nu", { size: "NU206" }],
    ["ball", { d: 5 }],
    ["roller", { d: 10, l: 14 }],
  ])("%s: замкнутые тела, масса и обозначение", (id, params) => {
    const r = build(id, params);
    expect(r.mass).toBeGreaterThan(0);
    expect(r.volume).toBeGreaterThan(0);
    expect(r.triangles).toBeGreaterThan(0);
    expect(r.designation.length).toBeGreaterThan(0);
    expect(r.bom.length).toBeGreaterThan(0);
    expect(r.bom.reduce((s, b) => s + b.mass * b.qty, 0)).toBeCloseTo(r.mass, 6);
    for (const mesh of meshesOf(r.scene)) {
      expect(mesh.position.length / 3).toBe(mesh.normal.length / 3);
      expect(mesh.position.length / 3).toBe(mesh.uv.length / 2);
      expect(mesh.index.length % 3).toBe(0);
      for (let i = 0; i < mesh.position.length; i++) expect(Number.isFinite(mesh.position[i])).toBe(true);
    }
  });

  it("болт: габариты, резьба и масса по геометрии", () => {
    const r = build("iso4014", { size: "M12", l: 60 });
    const size = boundsOf(r.scene).getSize(new THREE.Vector3());
    // Модель строится вдоль оси Z: длина l, высота головки k = 7,5, размер под ключ s = 18.
    expect(size.z).toBeCloseTo(60 + 7.5, 1);
    expect(size.x).toBeCloseTo(18, 1);
    expect(size.y).toBeCloseTo(18 / Math.cos(Math.PI / 6), 3);
    expect(r.designation).toBe("Болт M12×60 – 8.8 ISO 4014");
    expect(r.dims.map((d) => d.id)).toEqual(["d", "P", "s", "k", "dw", "e", "bt", "l", "r"]);
    // Масса стального болта M12×60 — около 65 г.
    expect(r.mass).toBeGreaterThan(55);
    expect(r.mass).toBeLessThan(75);
  });

  it("гайка: тело с резьбой без самопересечений", () => {
    const r = build("iso4032", { size: "M12" });
    expect(r.designation).toBe("Гайка M12 – 8 ISO 4032");
    expect(r.triangles).toBeGreaterThan(2000);
    expect(r.mass).toBeCloseTo(15.3, 0);
  });

  it("подшипник: компоненты, разнесение и спецификация", () => {
    const r = build("iso15_6000", { size: "6205" });
    expect(r.bom.length).toBeGreaterThanOrEqual(4);
    expect(r.bom.some((b) => b.qty > 1)).toBe(true);
    const exploded = JSON.stringify(r.scene);
    expect(exploded).toContain('"explode":[0,0,');
  });

  it("шар: объём близок к аналитическому", () => {
    const r = build("ball", { Dw: 10 });
    expect(r.volume).toBeCloseTo((4 / 3) * Math.PI * 125, -1);
  });

  it("короткий болт M30: фаска не выходит за длину, тело замкнуто", () => {
    const r = build("iso4014", { size: "M30", l: 4 });
    const size = boundsOf(r.scene).getSize(new THREE.Vector3());
    expect(size.z).toBeCloseTo(4 + 18.7, 3);
    expect(size.x).toBeCloseTo(46, 3);
    expect(size.y).toBeCloseTo(46 / Math.cos(Math.PI / 6), 3);
    expect(r.warnings.some((w) => w.includes("вне стандартного диапазона"))).toBe(true);
  });

  it("неизвестный материал: предупреждение и плотность стали", () => {
    const catalog: Catalog = { ...BASE_CATALOG, materials: {} };
    const r = build("iso7089", { size: "M12" }, catalog);
    expect(r.warnings.some((w) => w.includes("Неизвестный материал"))).toBe(true);
    expect(r.mass).toBeCloseTo((r.volume * 7850) / 1e6, 6);
  });

  it("параметры вне стандартного диапазона дают предупреждение", () => {
    const r = build("iso4014", { size: "M12", l: 300 });
    expect(r.warnings.some((w) => w.includes("Длина l"))).toBe(true);
  });

  it("дочерняя деталь получает параметры из аргументов", () => {
    const def: PartDef = {
      id: "asm",
      children: [
        { ref: "iso4032", args: { size: "'M10'" }, at: [0, 0, 0] },
        { ref: "iso4032", args: { size: "'M10'" }, at: [0, 0, 20] },
      ],
    };
    const r = buildPart(def, undefined, BASE_CATALOG, deps);
    expect(r.bom).toHaveLength(1);
    expect(r.bom[0].qty).toBe(2);
    expect(r.triangles).toBe(2 * build("iso4032", { size: "M10" }).triangles);
  });

  it("отсутствующая дочерняя деталь — понятная ошибка", () => {
    expect(() => buildPart({ id: "asm", children: [{ ref: "nope" }] }, undefined, BASE_CATALOG, deps)).toThrow(/Не найдена деталь/);
  });
});

describe("замкнутость сеток", () => {
  it.each([
    ["iso4014", { size: "M30", l: 4 }],
    ["iso4014", { size: "M12", l: 60 }],
    ["iso4032", { size: "M12" }],
    ["iso4762", { size: "M8", l: 30 }],
    ["iso7089", { size: "M22" }],
    ["iso7089", { size: "M27" }],
    // Все детали каталога с параметрами по умолчанию.
    ...Object.keys(BASE_CATALOG.parts).map((id) => [id, {}] as [string, Record<string, unknown>]),
  ])("%s %j: сетка замкнута и согласованно ориентирована", (id, params) => {
    const r = build(id, params);
    for (const mesh of meshesOf(r.scene)) {
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.BufferAttribute(mesh.position, 3));
      g.setIndex(new THREE.BufferAttribute(mesh.index, 1));
      const audit = auditMesh(g);
      expect(audit.openEdges, id).toBe(0);
      expect(audit.nonManifoldEdges, id).toBe(0);
      expect(audit.degenerate, id).toBe(0);
      expect(audit.inconsistentWindingEdges, id).toBe(0);
      expect(audit.duplicateTriangles, id).toBe(0);
      expect(audit.invalid, id).toBe(0);
    }
  });
});

describe("расширение каталога", () => {
  it("шайба ISO 7089 M22: размеры из таблицы, объём кольца без фаски — верхняя граница", () => {
    const r = build("iso7089", { size: "M22" });
    expect(r.designation).toBe("Шайба M22 – 200HV ISO 7089");
    const ring = (Math.PI / 4) * (39 ** 2 - 23 ** 2) * 3;
    expect(r.volume).toBeLessThanOrEqual(ring + 1e-6);
    expect(r.volume).toBeGreaterThan(ring * 0.97);
  });
});

describe("DIN 934 против ISO 4032", () => {
  it("M16 (равные s): разница объёмов = сечение гайки × разница высот", () => {
    // Сечение: шестигранник s = 24 минус отверстие с резьбой (D₁ плюс половина профиля до D).
    const hex = (Math.sqrt(3) / 2) * 24 ** 2;
    const d1 = 16 - 1.0825 * 2;
    const hole = (Math.PI / 4) * d1 ** 2 + ((Math.PI / 4) * (16 ** 2 - d1 ** 2)) / 2;
    const iso = build("iso4032", { size: "M16" });
    const din = build("din934", { size: "M16" });
    const perMm = (iso.volume - din.volume) / (14.8 - 13);
    expect(Math.abs(perMm / (hex - hole) - 1)).toBeLessThan(0.03);
  });

  it("M12: s = 19 по DIN, m = 10", () => {
    const r = build("din934", { size: "M12" });
    expect(r.designation).toBe("Гайка DIN 934 – M12 – 8");
    const dim = (id: string) => r.dims.find((d) => d.id === id)?.value;
    expect(dim("s")).toBe("19");
    expect(dim("m")).toBe("10");
    expect(r.warnings).toEqual([]);
  });
});
