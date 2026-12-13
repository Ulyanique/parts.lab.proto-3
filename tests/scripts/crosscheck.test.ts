import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { loadCatalog } from "../../scripts/crosscheck/catalog";
import { compareCatalogs, formatReport } from "../../scripts/crosscheck/compare";

const own = loadCatalog(join(import.meta.dirname, "..", "..", "src", "catalog"));
const temp = mkdtempSync(join(tmpdir(), "crosscheck-"));
afterAll(() => rmSync(temp, { recursive: true, force: true }));

describe("сверка каталогов", () => {
  it("читает собственный каталог: наследование, таблицы и стандарты", () => {
    expect(Object.keys(own)).toHaveLength(readdirSync(join(import.meta.dirname, "..", "..", "src", "catalog", "parts")).filter((f) => f.endsWith(".json")).length);
    expect(own.iso4017.standards[0]).toBe("ISO 4017");
    // iso4017 наследует строки iso4014 и таблицу metric (d, P).
    expect(own.iso4017.rows.M12).toMatchObject({ d: 12, P: 1.75, s: 18, lmin: 25 });
    // gost5915 наследует строки iso4032 и переопределяет s, m, dw по ГОСТ 5915-70.
    expect(own.gost5915.rows.M3).toMatchObject({ s: 5.5, m: 2.4, dw: 5 });
    expect(own.gost5915.rows.M22).toMatchObject({ s: 34, m: 19.8, dw: 31.4 });
  });

  it("каталог совпадает сам с собой", () => {
    expect(compareCatalogs(own, own)).toEqual({ theirPartsOnly: [], parts: [] });
  });

  it("читает формат с таблицами-ссылками (cols/rows) и designations", () => {
    const dir = join(temp, "p4");
    mkdirSync(join(dir, "parts"), { recursive: true });
    mkdirSync(join(dir, "tables"), { recursive: true });
    writeFileSync(join(dir, "tables", "hex.json"), JSON.stringify({ id: "hex", cols: ["d", "s"], rows: { M12: [12, 19], M18: [18, 27] } }));
    writeFileSync(join(dir, "parts", "iso4014.json"), JSON.stringify({ id: "iso4014", designations: ["ISO 4014", "DIN 931"], table: { ref: "hex" }, params: {} }));
    writeFileSync(join(dir, "parts", "gear.json"), JSON.stringify({ id: "gear", params: {} }));
    const theirs = loadCatalog(dir);
    const diff = compareCatalogs(own, theirs);
    expect(diff.theirPartsOnly).toEqual(["gear"]);
    const bolt = diff.parts.find((p) => p.id === "iso4014")!;
    expect(bolt.values).toContainEqual({ row: "M12", col: "s", ours: 18, theirs: 19 });
    expect(bolt.theirRowsOnly).toEqual(["M18"]);
    expect(formatReport("proto-x", diff)).toMatch(/M12\.s: у нас 18, у соседа 19/);
  });
});

describe("сверка каталогов: общая таблица proto-3", () => {
  it("строки общей таблицы не добавляют детали типоразмеры, которых нет в её rows", () => {
    // M18/M22/M27 есть в metric и в ISO 7089, но не в ISO 4014/4032.
    expect(own.iso7089.rows.M22).toMatchObject({ d: 22, P: 2.5, d1: 23, d2: 39, h: 3 });
    expect(own.iso4014.rows.M18).toBeUndefined();
    expect(own.iso4035.rows.M22).toBeUndefined();
  });
});
