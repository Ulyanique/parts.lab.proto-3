import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { BASE_CATALOG } from "@/catalog";
import { boxGeometry } from "@/engine/geometry";
import {
  buildPart,
  countShells,
  getRows,
  createManifoldKernel,
  findInterference,
  intersectionVolume,
  worldBodies,
  type BooleanKernel,
  type PartDef,
  type WorldBody,
} from "@/engine";

// Целостность сборок (правило AGENTS «без взаимопроникновения»): каждое тело — одна замкнутая
// оболочка, никакая пара тел не пересекается глубже касания. Набор строк — первая, по умолчанию
// и последняя строка таблицы каждой детали во всех исполнениях; LABS_FULL_ROWS=1 — все строки
// таблиц (несколько минут). Приём «оболочек ровно одна» — из parts.lab.proto-2.

let kernel: BooleanKernel;
beforeAll(async () => {
  kernel = await createManifoldKernel();
});

const FULL = process.env.LABS_FULL_ROWS === "1";

/** Списки, которые меняют только обозначение и материал (класс прочности, класс точности шарика). */
const NON_GEOMETRIC = new Set(["grade"]);

/** Комбинации параметров: строки таблицы × все значения прочих списков выбора. */
function cases(): [string, Record<string, unknown>][] {
  const out: [string, Record<string, unknown>][] = [];
  for (const [id, def] of Object.entries(BASE_CATALOG.parts)) {
    const rowParam = def.rowParam;
    const rows = rowParam ? Object.keys(getRows(def, BASE_CATALOG)) : [];
    const picked: (string | undefined)[] = !rowParam ? [undefined] : FULL || rows.length <= 2 ? rows : [rows[0], undefined, rows.at(-1)];
    let combos: Record<string, unknown>[] = [{}];
    for (const p of def.params ?? []) {
      if (p.type !== "select" || !p.options || p.id === rowParam || NON_GEOMETRIC.has(p.id)) continue;
      const values = p.options.map((o) => (typeof o === "string" ? o : o.value));
      combos = combos.flatMap((c) => values.map((v) => ({ ...c, [p.id]: v })));
    }
    for (const row of picked) for (const c of combos) out.push([id, { ...(row ? { [rowParam!]: row } : {}), ...c }]);
  }
  return out;
}

function bodiesOf(id: string, params: Record<string, unknown>): WorldBody[] {
  return worldBodies(buildPart(BASE_CATALOG.parts[id], params, BASE_CATALOG, { boolean: kernel }).scene);
}

describe("countShells", () => {
  it("одна оболочка у тела с продублированными на швах вершинами", () => {
    const box = boxGeometry(2, 3, 4).toNonIndexed();
    const p = box.getAttribute("position").array;
    expect(countShells(p, Uint32Array.from({ length: p.length / 3 }, (_, i) => i))).toBe(1);
  });

  it("две раздельные коробки — две оболочки, хотя каждая замкнута", () => {
    const a = boxGeometry(1, 1, 1);
    const b = boxGeometry(1, 1, 1).translate(3, 0, 0);
    const n = a.getAttribute("position").count;
    const positions = [...a.getAttribute("position").array, ...b.getAttribute("position").array];
    const indices = [...a.index!.array, ...Array.from(b.index!.array, (i) => i + n)];
    expect(countShells(positions, indices)).toBe(2);
  });
});

describe("findInterference: контроли", () => {
  const body = (g: THREE.BufferGeometry, path: string): WorldBody => {
    g.computeBoundingBox();
    return { path, geometry: g, box: g.boundingBox!.clone(), volume: 1, shells: 1 };
  };

  it("перекрытие находится и измеряется", () => {
    // Сдвиг по всем осям: совпадающие грани дают неустойчивый результат (приём proto-2).
    const a = body(boxGeometry(1, 1, 1), "a");
    const b = body(boxGeometry(1, 1, 1).translate(0.5, 0.25, 0.25), "b");
    expect(intersectionVolume(a.geometry, b.geometry, kernel)).toBeCloseTo(0.5 * 0.75 * 0.75, 6);
    expect(findInterference([a, b], kernel)).toHaveLength(1);
  });

  it("раздельные тела и пересекающиеся только габаритами — не врезание", () => {
    const a = body(boxGeometry(1, 1, 1), "a");
    const b = body(boxGeometry(1, 1, 1).translate(1.5, 0.2, 0.1), "b");
    expect(findInterference([a, b], kernel)).toEqual([]);
  });

  it("шарик, сдвинутый на 0,3 мм в дорожку, — врезание", () => {
    const def = BASE_CATALOG.parts.iso15_6000;
    const ball = def.children!.find((c) => c.ref === "ball")!;
    const moved: PartDef = { ...def, children: def.children!.map((c) => (c === ball ? { ...c, at: ["Dpw/2+0.3", 0, "B/2"] } : c)) };
    const bodies = worldBodies(buildPart(moved, { size: "6205" }, BASE_CATALOG, { boolean: kernel }).scene);
    const hits = findInterference(bodies, kernel);
    expect(hits.some((h) => /Наружное кольцо/.test(h.a + h.b) && /Шарик/.test(h.a + h.b))).toBe(true);
  });
});

describe("целостность сборок каталога", () => {
  it.each(cases())("%s %j: тела — одна оболочка, без взаимопроникновения", (id, params) => {
    const bodies = bodiesOf(id, params);
    for (const b of bodies) {
      expect(b.shells, `${b.path}: оболочек`).toBe(1);
      expect(b.volume, `${b.path}: объём`).toBeGreaterThan(0);
    }
    expect(findInterference(bodies, kernel).map((h) => `${h.a} × ${h.b}: ${(h.share * 100).toFixed(3)} %`)).toEqual([]);
  });
});

describe("подшипник с шайбами и уплотнениями", () => {
  it.each(["2Z", "2RS"])("6000-%s: в наружном кольце проточка, шайба в неё входит с зазором", (variant) => {
    const bodies = bodiesOf("iso15_6000", { size: "6000", variant });
    const ring = bodies.find((b) => b.path.endsWith("Наружное кольцо"))!;
    const open = bodiesOf("iso15_6000", { size: "6000", variant: "open" }).find((b) => b.path.endsWith("Наружное кольцо"))!;
    // Проточка снимает материал: кольцо под шайбу легче открытого.
    expect(ring.volume).toBeLessThan(open.volume);
    const covers = bodies.filter((b) => /Защитная шайба|Уплотнение/.test(b.path));
    expect(covers).toHaveLength(2);
    for (const c of covers) expect(intersectionVolume(c.geometry, ring.geometry, kernel)).toBe(0);
  });
});
