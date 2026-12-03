import { describe, expect, it } from "vitest";
import { describeParams, getRows, resolveParams } from "@/engine/params";
import { buildScope } from "@/engine/scope";
import type { Catalog, PartDef } from "@/engine";

const catalog: Catalog = {
  materials: { zinc: { name: "Сталь, цинк", density: 7850 }, brass: { name: "Латунь", density: 8500 } },
  tables: { metric: { M12: { d: 12, P: 1.75 }, M10: { d: 10, P: 1.5 } } },
  parts: {},
  groups: {},
};

const def: PartDef = {
  id: "bolt",
  table: "metric",
  rowParam: "size",
  params: [
    { id: "size", type: "select", from: "rows", default: "M12" },
    { id: "l", type: "number", min: 4, max: 400, default: 60, stdMin: "lmin", stdMax: "lmax", series: [10, 20, 60] },
    { id: "grade", type: "select", options: ["4.6", { value: "8.8", label: "8.8 (высокопрочный)" }], default: "8.8" },
    { id: "finish", type: "material", options: ["zinc", "brass"], default: "zinc" },
  ],
  vars: { b: "2*d+6", lmin: 25, lmax: 120 },
};

describe("getRows", () => {
  it("подмешивает поля таблицы в собственные строки", () => {
    const rows = getRows({ id: "x", table: "metric", rows: { M12: { k: 7.5 } } }, catalog);
    expect(rows.M12).toEqual({ d: 12, P: 1.75, k: 7.5 });
  });

  it("берёт строки из таблицы, если своих нет", () => {
    expect(Object.keys(getRows({ id: "x", table: "metric" }, catalog))).toEqual(["M12", "M10"]);
  });
});

describe("resolveParams", () => {
  it("подставляет значения по умолчанию", () => {
    expect(resolveParams(def, undefined, catalog)).toEqual({ size: "M12", l: 60, grade: "8.8", finish: "zinc" });
  });

  it("ограничивает числа диапазоном", () => {
    expect(resolveParams(def, { l: 1000 }, catalog).l).toBe(400);
    expect(resolveParams(def, { l: 1 }, catalog).l).toBe(4);
    expect(resolveParams(def, { l: "abc" }, catalog).l).toBe(60);
    expect(resolveParams(def, { l: "" }, catalog).l).toBe(60);
  });

  it("заменяет недопустимый вариант значением по умолчанию", () => {
    expect(resolveParams(def, { size: "M99" }, catalog).size).toBe("M12");
    expect(resolveParams(def, { grade: "12.9" }, catalog).grade).toBe("8.8");
    expect(resolveParams(def, { finish: "gold" }, catalog).finish).toBe("zinc");
  });
});

describe("describeParams", () => {
  it("описывает параметры для интерфейса", () => {
    const params = resolveParams(def, { l: 150 }, catalog);
    const scope = buildScope(def, params, catalog);
    const [size, l, grade, finish] = describeParams(def, params, scope, catalog);

    expect(size.options.map((o) => o.value)).toEqual(["M12", "M10"]);
    expect(l).toMatchObject({ type: "number", value: 150, min: 4, max: 400, stdMin: 25, stdMax: 120, series: [10, 20, 60] });
    expect(grade.options).toEqual([
      { value: "4.6", label: "4.6" },
      { value: "8.8", label: "8.8 (высокопрочный)" },
    ]);
    expect(finish.options).toEqual([
      { value: "zinc", label: "Сталь, цинк" },
      { value: "brass", label: "Латунь" },
    ]);
  });
});

describe("buildScope", () => {
  it("складывает строку типоразмера, параметры и переменные", () => {
    const params = resolveParams(def, undefined, catalog);
    const scope = buildScope(def, params, catalog);
    expect(scope.d).toBe(12);
    expect(scope.l).toBe(60);
    expect(scope.b).toBe(30);
    expect(scope.sin).toBe(Math.sin);
  });
});
