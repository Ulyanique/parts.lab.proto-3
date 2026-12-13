/**
 * Общий набор соответствия `lab.material/1` из parts.lab.proto-4 (standards/conformance/material-v1, 40 случаев).
 * Копия побайтно совпадает с источником (SHA-256 в provenance.json) и не правится: при обновлении набора
 * копируется новый файл и меняется хеш.
 *
 * Ожидания proto-4 для нашего этапа `import3` записаны по ревизии f9537fa, где у нас было шесть пробелов
 * (`divergence`). Здесь проверяется более строгое правило, к которому мы пришли:
 *  1. парсер не принимает ничего, что отклоняет общая JSON Schema (наша и proto-4 побайтно совпадают);
 *  2. противоречие родного документа (proto-3 или proto-4) переносимым секциям — отказ;
 *  3. во всех остальных случаях вердикт совпадает с ожиданием proto-4.
 */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import Ajv from "ajv";
import { describe, expect, it } from "vitest";
import { parseLabMaterial } from "@/catalog/labMaterial";

const dir = join(import.meta.dirname, "material-v1");
const raw = readFileSync(join(dir, "suite.json"));
const suite = JSON.parse(raw.toString("utf8")) as { cases: Case[] };
const provenance = JSON.parse(readFileSync(join(dir, "provenance.json"), "utf8")) as { files: Record<string, string> };
const schema = JSON.parse(readFileSync(join(import.meta.dirname, "../../standards/schemas/lab-material.schema.json"), "utf8"));
const validate = new Ajv({ strict: false }).compile(schema);

interface Case {
  id: string;
  text?: string;
  recipe?: string;
  scope: string;
  note: string;
  expected: { schema: boolean; archive4: boolean; native4: boolean; import3: boolean };
}

/** Большие случаи хранятся рецептом — так же, как в proto-4 (scripts/standards/material-conformance.ts). */
function caseText(c: Case): string {
  if (c.text !== undefined) return c.text;
  const pkg = { schema: "lab.material/1", id: "budget", name: "Budget", source: { project: "conformance" }, native: { dialect: "procmat/graph", version: 1, document: {} as Record<string, unknown> } };
  if (c.recipe === "bytes") return " ".repeat(500_001) + JSON.stringify(pkg);
  if (c.recipe === "utf8") pkg.native.document.text = "界".repeat(170_000);
  else if (c.recipe === "items") pkg.native.document.values = Array(50_001).fill(0);
  else if (c.recipe === "depth") {
    let value: unknown = 0;
    for (let i = 0; i < 49; i++) value = { child: value };
    pkg.native.document.nested = value;
  } else throw new Error(`неизвестный рецепт ${c.recipe}`);
  return JSON.stringify(pkg);
}

const schemaAccepts = (text: string) => {
  try {
    return validate(JSON.parse(text)) === true;
  } catch {
    return false;
  }
};

/** Пробелы proto-3 на f9537fa, закрытые в итерации 14: теперь отказ. */
const CLOSED_GAPS = ["native4-extra-field", "native4-density-conflict", "native4-name-conflict", "native4-coat-conflict", "native3-coat-conflict", "native3-missing-portable"];

describe("lab.material/1: общий набор соответствия proto-4", () => {
  it("копия набора побайтно совпадает с источником", () => {
    expect(createHash("sha256").update(raw).digest("hex")).toBe(provenance.files["standards/conformance/material-v1/suite.json"]);
    expect(suite.cases).toHaveLength(40);
    expect(suite.cases.filter((c) => c.scope === "divergence").map((c) => c.id).sort()).toEqual([...CLOSED_GAPS].sort());
  });

  it.each(suite.cases.map((c) => [c.id, c] as const))("%s", (_id, c) => {
    const text = caseText(c);
    const result = parseLabMaterial(text);
    const expected = CLOSED_GAPS.includes(c.id) ? false : c.expected.import3;
    expect(result.ok, result.ok ? "принят" : result.error).toBe(expected);
    if (result.ok) expect(schemaAccepts(text), "парсер принял то, что отклоняет схема").toBe(true);
  });
});
