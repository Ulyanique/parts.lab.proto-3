import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Ajv2020 } from "ajv/dist/2020.js";
import { describe, expect, it } from "vitest";
import { RAW_PARTS } from "@/catalog";
import { PASSPORT_SCHEMA_ID, passportJsonSchema } from "@/catalog/schema";

const file = join(import.meta.dirname, "..", "..", "schemas", "part-passport.schema.json");
const committed = JSON.parse(readFileSync(file, "utf8"));
const validate = new Ajv2020({ strict: true }).compile(committed);

describe("JSON Schema паспорта детали", () => {
  it("закоммиченный файл совпадает с генерацией из zod (иначе: npm run schema)", () => {
    expect(committed).toEqual(passportJsonSchema());
    expect(committed.$id).toBe(PASSPORT_SCHEMA_ID);
    expect(committed.$schema).toBe("https://json-schema.org/draft/2020-12/schema");
  });

  it("все детали каталога соответствуют схеме", () => {
    for (const [id, def] of Object.entries(RAW_PARTS)) {
      expect(validate(def), `${id}: ${JSON.stringify(validate.errors)}`).toBe(true);
    }
  });

  it("принимает паспорт другого репозитория с собственными полями геометрии", () => {
    // Формат proto-2: name/category/components — чужие поля разрешены, паспорт проверяется.
    expect(
      validate({
        id: "iso4014",
        name: "Болт",
        components: [{ node: { op: "prism" } }],
        standards: [{ code: "ISO 4014", rel: "осн." }, { code: "DIN 931", rel: "≈", note: "s по DIN" }],
        checked: { date: "2026-12-03", source: "ISO 4014:2011" },
      }),
    ).toBe(true);
  });

  it.each([
    ["нет стандартов", { id: "x", standards: [] }],
    ["нет rel (формат proto-1)", { id: "x", standards: [{ code: "ISO 4014" }] }],
    ["пояснение в коде", { id: "x", standards: [{ code: "DIN 934 (≈)", rel: "≈" }] }],
    ["дата не по ISO 8601", { id: "x", standards: [{ code: "ISO 4014", rel: "осн." }], checked: { date: "03.12.2026", source: "ISO 4014" } }],
  ])("отклоняет: %s", (_name, def) => {
    expect(validate(def)).toBe(false);
  });
});
