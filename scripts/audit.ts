/**
 * Аудит каталога по единому стандарту parts.lab.
 * Запуск: `npm run audit` (`--strict` — предупреждения тоже дают ненулевой код выхода).
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { auditCatalog } from "../src/catalog/audit";
import type { PartDef, Row } from "../src/engine/types";

const root = join(import.meta.dirname, "..", "src", "catalog");
const readJson = <T>(path: string): T => JSON.parse(readFileSync(path, "utf8")) as T;

const parts: Record<string, PartDef> = {};
for (const file of readdirSync(join(root, "parts")).filter((f) => f.endsWith(".json")).sort()) {
  const def = readJson<PartDef>(join(root, "parts", file));
  parts[def.id] = def;
}
const tables = readJson<Record<string, Record<string, Row>>>(join(root, "tables.json"));

const issues = auditCatalog({ parts, tables });
const errors = issues.filter((i) => i.severity === "error");
const warnings = issues.filter((i) => i.severity === "warning");

for (const i of issues) console.log(`${i.severity === "error" ? "ОШИБКА" : "внимание"}  ${i.target}  ${i.message}`);
const checked = Object.values(parts).filter((p) => p.checked).length;
console.log(
  `\nДеталей: ${Object.keys(parts).length}, сверено с изданием стандарта: ${checked}. ` +
    `Ошибок: ${errors.length}, предупреждений: ${warnings.length}.`,
);

const strict = process.argv.includes("--strict");
process.exit(errors.length > 0 || (strict && warnings.length > 0) ? 1 : 0);
