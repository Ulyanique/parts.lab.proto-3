import { describe, expect, it } from "vitest";
import { MAX_IMPORT_BYTES, checkImportSize, parseImport } from "@/app/ui/catalog/importParts";

const box = { id: "mybox", title: "Коробка", designation: "Коробка", solids: [{ op: "box", size: [1, 2, 3] }] };

describe("parseImport", () => {
  it("принимает одну деталь", () => {
    const result = parseImport(JSON.stringify(box));
    expect(result).toEqual({ ok: true, parts: [box], params: undefined });
  });

  it("принимает массив деталей", () => {
    const result = parseImport(JSON.stringify([box, { ...box, id: "mybox2" }]));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.parts.map((p) => p.id)).toEqual(["mybox", "mybox2"]);
  });

  it("восстанавливает параметры первой детали и не хранит их в описании", () => {
    const result = parseImport(JSON.stringify({ ...box, _params: { w: 10, title: "x", nested: {} } }));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.params).toEqual({ w: 10, title: "x" });
    expect("_params" in result.parts[0]).toBe(false);
  });

  it("отклоняет не JSON", () => {
    const result = parseImport("{ не json");
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toMatch(/^Импорт:/);
  });

  it("отклоняет описание, не прошедшее проверку", () => {
    const result = parseImport(JSON.stringify({ id: "bad id", solids: [] }));
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toMatch(/Идентификатор/);
  });

  it("отклоняет пустой массив и не-объекты", () => {
    expect(parseImport("[]")).toMatchObject({ ok: false, error: "Импорт: файл не содержит деталей" });
    expect(parseImport("[1, 2]")).toMatchObject({ ok: false });
    expect(parseImport("null")).toMatchObject({ ok: false });
  });

  it("указывает номер проблемной записи", () => {
    const result = parseImport(JSON.stringify([box, 5]));
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toMatch(/запись №2/);
  });

  it("файл больше 5 МБ отклоняется до чтения (LABS ST-22)", () => {
    expect(checkImportSize(MAX_IMPORT_BYTES)).toBeNull();
    expect(checkImportSize(MAX_IMPORT_BYTES + 1)).toMatch(/больше 5 МБ/);
  });
});
