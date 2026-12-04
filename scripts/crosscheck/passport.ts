/** Проверка паспортов деталей любого репозитория по общей JSON Schema (schemas/part-passport.schema.json). */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Ajv2020 } from "ajv/dist/2020.js";
import type { NeutralCatalog } from "./catalog";

export interface PassportReport {
  total: number;
  valid: number;
  /** Первые ошибки: деталь и сообщение валидатора. */
  samples: string[];
}

const schemaFile = join(import.meta.dirname, "..", "..", "schemas", "part-passport.schema.json");

/** Сколько деталей каталога соответствуют общему паспорту parts.lab. */
export function checkPassports(catalog: NeutralCatalog, sampleLimit = 5): PassportReport {
  const ajv = new Ajv2020({ allErrors: false, strict: false });
  const validate = ajv.compile(JSON.parse(readFileSync(schemaFile, "utf8")));
  const parts = Object.values(catalog);
  const samples: string[] = [];
  let valid = 0;
  for (const p of parts) {
    if (validate(p.raw)) valid++;
    else if (samples.length < sampleLimit) {
      const e = validate.errors?.[0];
      samples.push(`${p.id}: ${e?.instancePath || "(корень)"} ${e?.message ?? ""}`.trim());
    }
  }
  return { total: parts.length, valid, samples };
}
