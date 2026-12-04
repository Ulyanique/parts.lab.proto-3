import { describe, expect, it } from "vitest";
import { RAW_PARTS } from "@/catalog";
import { migrateLegacyPassport, STANDARD_CODE, validatePart } from "@/catalog/schema";

describe("код стандарта", () => {
  it.each(["ISO 4762", "ISO 3290-1", "ISO 4014:2011", "DIN 6885-1 A", "DIN EN ISO 4762", "ГОСТ 7798-70", "ГОСТ ISO 4032-2014", "ГОСТ Р ИСО 4762-2012"])(
    "принимает «%s»",
    (code) => expect(STANDARD_CODE.test(code)).toBe(true),
  );

  it.each(["DIN 934 (≈)", "ГОСТ 7805-70 (кл. A)", "ISO 15 + DIN 625", "Каталожная деталь", "iso 4014", "ISO4014"])("отклоняет «%s»", (code) =>
    expect(STANDARD_CODE.test(code)).toBe(false),
  );
});

describe("паспорт детали", () => {
  it("у каждой детали каталога ровно один основной стандарт и корректные коды", () => {
    for (const [id, def] of Object.entries(RAW_PARTS)) {
      const standards = def.standards ?? [];
      expect(standards.length, id).toBeGreaterThan(0);
      expect(standards.filter((s) => s.rel === "осн.").length, id).toBe(1);
      for (const s of standards) expect(STANDARD_CODE.test(s.code), `${id}: ${s.code}`).toBe(true);
    }
  });

  it("отклоняет два основных стандарта и повтор кода", () => {
    const two = validatePart({ id: "x", standards: [{ code: "ISO 4014", rel: "осн." }, { code: "DIN 931", rel: "осн." }] });
    expect(two.ok).toBe(false);
    const dup = validatePart({ id: "x", standards: [{ code: "ISO 4014", rel: "осн." }, { code: "ISO 4014", rel: "≈" }] });
    expect(dup.ok).toBe(false);
  });

  it("проверяет формат отметки о сверке", () => {
    const ok = validatePart({ id: "x", checked: { date: "2026-12-03", source: "ISO 4014:2011" } });
    expect(ok.ok).toBe(true);
    expect(validatePart({ id: "x", checked: { date: "03.12.2026", source: "ISO 4014" } }).ok).toBe(false);
  });
});

describe("перевод устаревших std/eq", () => {
  it("переносит пояснения в note и оставляет основной стандарт первым", () => {
    expect(migrateLegacyPassport({ id: "x", std: "ISO 4032", eq: ["DIN 934 (≈)", "ГОСТ 5915-70 (см. отдельную позицию)"] })).toEqual({
      id: "x",
      standards: [
        { code: "ISO 4032", rel: "осн." },
        { code: "DIN 934", rel: "≈" },
        { code: "ГОСТ 5915-70", rel: "≈", note: "см. отдельную позицию" },
      ],
    });
  });

  it("строки, не являющиеся кодом, переносит в notes", () => {
    expect(migrateLegacyPassport({ id: "r", std: "Каталожная деталь", eq: ["ISO 15 (тела качения)"] })).toEqual({
      id: "r",
      standards: [{ code: "ISO 15", rel: "осн.", note: "тела качения" }],
      notes: ["Каталожная деталь"],
    });
  });

  it("старое описание проходит проверку после перевода", () => {
    const result = validatePart({ id: "old", std: "ISO 4762", eq: ["DIN 912", "ГОСТ 11738-84 (≈)"] });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.part.standards?.map((s) => s.code)).toEqual(["ISO 4762", "DIN 912", "ГОСТ 11738-84"]);
    expect(result.part).not.toHaveProperty("std");
  });

  it("не трогает описания нового формата", () => {
    const def = { id: "n", standards: [{ code: "ISO 4014", rel: "осн." }] };
    expect(migrateLegacyPassport(def)).toBe(def);
  });
});
