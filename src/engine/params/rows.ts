import type { Catalog, PartDef, Row } from "../types";

/**
 * Строки типоразмеров детали. Если заданы собственные `rows`, они полностью
 * определяют набор строк; поля из таблицы (`table`) подмешиваются в каждую строку.
 */
export function getRows(def: PartDef, catalog: Catalog): Record<string, Row> {
  const base = def.table ? catalog.tables[def.table] ?? {} : {};
  const rows = def.rows ?? base;
  const out: Record<string, Row> = {};
  for (const k of Object.keys(rows)) out[k] = { ...(base[k] ?? {}), ...(def.rows ? def.rows[k] : {}) };
  return out;
}
