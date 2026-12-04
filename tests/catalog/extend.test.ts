import { describe, expect, it } from "vitest";
import { BASE_CATALOG, composeCatalog, composeCatalogSafe, findUnresolvable, RAW_PARTS, resolveExtends } from "@/catalog";
import type { PartDef } from "@/engine";

const base: PartDef = {
  id: "base",
  group: "fasteners",
  title: "База",
  designation: "База {d}",
  table: "metric",
  rowParam: "size",
  rows: { M12: { k: 7.5 }, M10: { k: 6.4 } },
  params: [{ id: "size", type: "select", from: "rows", default: "M12" }],
  vars: { a: 1, b: 2 },
  solids: [{ op: "box", size: [1, 1, 1] }],
};

describe("resolveExtends", () => {
  it("сливает строки и переменные, заменяет массивы", () => {
    const parts = resolveExtends({
      base,
      derived: {
        id: "derived",
        extends: "base",
        title: "Производная",
        rows: { M12: { k: 8 } },
        vars: { b: 3, c: 4 },
        solids: [{ op: "sphere", r: 1 }],
      },
    });
    expect(parts.derived).toMatchObject({
      id: "derived",
      title: "Производная",
      group: "fasteners",
      designation: "База {d}",
      rows: { M12: { k: 8 }, M10: { k: 6.4 } },
      vars: { a: 1, b: 3, c: 4 },
      solids: [{ op: "sphere", r: 1 }],
    });
    expect(parts.derived.extends).toBeUndefined();
    expect(parts.base.title).toBe("База");
  });

  it("dropRows удаляет строки базы", () => {
    const parts = resolveExtends({ base, derived: { id: "derived", extends: "base", dropRows: ["M10"] } });
    expect(Object.keys(parts.derived.rows ?? {})).toEqual(["M12"]);
  });

  it("цепочка наследования разрешается в любом порядке", () => {
    const parts = resolveExtends({
      c: { id: "c", extends: "b", vars: { z: 3 } },
      b: { id: "b", extends: "a", vars: { y: 2 } },
      a: { id: "a", vars: { x: 1 } },
    });
    expect(parts.c.vars).toEqual({ x: 1, y: 2, z: 3 });
  });

  it("ошибка при отсутствующей базе и при цикле", () => {
    expect(() => resolveExtends({ x: { id: "x", extends: "nope" } })).toThrow(/не найдена/);
    expect(() => resolveExtends({ x: { id: "x", extends: "y" }, y: { id: "y", extends: "x" } })).toThrow(/циклическая/);
  });
});

describe("findUnresolvable", () => {
  it("перечисляет детали с неразрешимым наследованием", () => {
    const raw = {
      ok: { id: "ok" },
      orphan: { id: "orphan", extends: "nope" },
      a: { id: "a", extends: "b" },
      b: { id: "b", extends: "a" },
      child: { id: "child", extends: "a" },
    };
    expect(findUnresolvable(raw).sort()).toEqual(["a", "b", "child", "orphan"]);
  });

  it("для каталога список пуст", () => {
    expect(findUnresolvable(RAW_PARTS)).toEqual([]);
  });
});

describe("composeCatalog", () => {
  const custom: PartDef = { id: "mybox", group: "custom", title: "Коробка", designation: "Коробка", solids: [{ op: "box", size: [1, 2, 3] }] };

  it("добавляет пользовательские детали и применяет правки", () => {
    const override: PartDef = { ...RAW_PARTS.iso4014, title: "Особый болт" };
    const catalog = composeCatalog({ mybox: custom }, { iso4014: override });
    expect(Object.keys(catalog.parts).length).toBe(Object.keys(RAW_PARTS).length + 1);
    expect(catalog.parts.mybox.title).toBe("Коробка");
    expect(catalog.parts.iso4014.title).toBe("Особый болт");
    expect(catalog.materials).toBe(BASE_CATALOG.materials);
  });

  it("правки имеют приоритет над импортом", () => {
    const catalog = composeCatalog({ mybox: custom }, { mybox: { ...custom, title: "Из правки" } });
    expect(catalog.parts.mybox.title).toBe("Из правки");
  });

  it("наследование работает для импортированных деталей", () => {
    const derived: PartDef = { id: "mybolt", extends: "iso4014", title: "Мой болт" };
    const catalog = composeCatalog({ mybolt: derived }, {});
    expect(catalog.parts.mybolt.title).toBe("Мой болт");
    expect(catalog.parts.mybolt.solids?.length).toBeGreaterThan(0);
    expect(catalog.parts.iso4014).toEqual(BASE_CATALOG.parts.iso4014);
  });

  it("composeCatalogSafe пропускает проблемные детали вместо исключения", () => {
    const { catalog, skipped } = composeCatalogSafe({ bad: { id: "bad", extends: "nope" }, mybox: custom }, {});
    expect(skipped).toEqual(["bad"]);
    expect(catalog.parts.bad).toBeUndefined();
    expect(catalog.parts.mybox).toBeDefined();
    expect(() => composeCatalog({ bad: { id: "bad", extends: "nope" } }, {})).toThrow();
  });
});
