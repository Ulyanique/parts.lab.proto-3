/**
 * Генерация JSON Schema паспорта детали: `npm run schema`.
 * Файл `schemas/part-passport.schema.json` коммитится; тест проверяет, что он не устарел.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { passportJsonSchema } from "../src/catalog/schema/passportJsonSchema";

const dir = join(import.meta.dirname, "..", "schemas");
mkdirSync(dir, { recursive: true });
const file = join(dir, "part-passport.schema.json");
writeFileSync(file, `${JSON.stringify(passportJsonSchema(), null, 2)}\n`);
console.log(`Записано: ${file}`);
