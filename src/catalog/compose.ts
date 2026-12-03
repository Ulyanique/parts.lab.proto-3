import type { Catalog, PartDef } from "@/engine";
import { findUnresolvable, resolveExtends } from "./extend";
import { BASE_CATALOG, RAW_PARTS } from "./load";

/**
 * Каталог с учётом пользовательских деталей и правок JSON-редактора.
 * Наследование разрешается заново, поэтому `extends` работает и в импортированных,
 * и в отредактированных деталях. Правки имеют приоритет над импортом.
 */
export function composeCatalog(custom: Record<string, PartDef>, overrides: Record<string, PartDef>): Catalog {
  return { ...BASE_CATALOG, parts: resolveExtends({ ...RAW_PARTS, ...custom, ...overrides }) };
}

export interface ComposedCatalog {
  catalog: Catalog;
  /** Детали, пропущенные из-за ошибки наследования (неверный `extends` или цикл). */
  skipped: string[];
}

/**
 * Каталог без исключений: детали с неразрешимым наследованием исключаются
 * и перечисляются в `skipped`. Используется интерфейсом и Web Worker.
 */
export function composeCatalogSafe(custom: Record<string, PartDef>, overrides: Record<string, PartDef>): ComposedCatalog {
  const raw = { ...RAW_PARTS, ...custom, ...overrides };
  const skipped = findUnresolvable(raw);
  const parts = resolveExtends(Object.fromEntries(Object.entries(raw).filter(([id]) => !skipped.includes(id))));
  return { catalog: { ...BASE_CATALOG, parts }, skipped };
}
