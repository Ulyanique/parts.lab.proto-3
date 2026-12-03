import { describe, expect, it } from "vitest";
import { BASE_CATALOG, RAW_PARTS } from "@/catalog";
import { auditCatalog } from "@/catalog/audit";
import { ISO261_COARSE_PITCH } from "@/catalog/reference/iso261";

describe("аудит каталога", () => {
  it("встроенный каталог не содержит ошибок", () => {
    const errors = auditCatalog({ parts: RAW_PARTS, tables: BASE_CATALOG.tables }).filter((i) => i.severity === "error");
    expect(errors).toEqual([]);
  });

  it("ловит неверный шаг резьбы и деталь без стандарта", () => {
    const issues = auditCatalog({
      parts: { x: { id: "x" } },
      tables: { metric: { M12: { d: 12, P: 1.5 }, M13: { d: 13, P: 1.5 } } },
    });
    expect(issues).toContainEqual(expect.objectContaining({ severity: "error", target: "part:x" }));
    expect(issues).toContainEqual(expect.objectContaining({ severity: "error", target: "table:metric", message: expect.stringMatching(/M12.*1\.75/) }));
    expect(issues).toContainEqual(expect.objectContaining({ severity: "warning", message: expect.stringMatching(/M13/) }));
  });

  it("производная деталь наследует паспорт базы", () => {
    const issues = auditCatalog({
      parts: { base: { id: "base", standards: [{ code: "ISO 4014", rel: "осн." }] }, child: { id: "child", extends: "base" } },
      tables: {},
    });
    expect(issues.filter((i) => i.severity === "error")).toEqual([]);
  });

  it("справочник ISO 261: крупный шаг для основных диаметров", () => {
    expect([3, 4, 5, 6, 8, 10, 12, 16, 20, 24, 30, 36].map((d) => ISO261_COARSE_PITCH[d])).toEqual([0.5, 0.7, 0.8, 1, 1.25, 1.5, 1.75, 2, 2.5, 3, 3.5, 4]);
  });
});
