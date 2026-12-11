import { USER_MATERIAL_PREFIX, type Catalog, type MaterialDef, type PartDef } from "@/engine";
import { findUnresolvable, resolveExtends } from "./extend";
import { BASE_CATALOG, RAW_PARTS } from "./load";

/**
 * Каталог с учётом пользовательских деталей и правок JSON-редактора.
 * Наследование разрешается заново, поэтому `extends` работает и в импортированных,
 * и в отредактированных деталях. Правки имеют приоритет над импортом.
 */
export function composeCatalog(
  custom: Record<string, PartDef>,
  overrides: Record<string, PartDef>,
  materials: Record<string, MaterialDef> = {}
): Catalog {
  return { ...BASE_CATALOG, materials: withUserMaterials(materials), parts: resolveExtends({ ...RAW_PARTS, ...custom, ...overrides }) };
}

/**
 * Материалы каталога плюс импортированные пользователем. Импорт не может подменить материал каталога:
 * принимаются только ключи с префиксом `user.`.
 */
export function withUserMaterials(materials: Record<string, MaterialDef>): Record<string, MaterialDef> {
  const user = Object.entries(materials).filter(([k]) => k.startsWith(USER_MATERIAL_PREFIX));
  return user.length ? { ...BASE_CATALOG.materials, ...Object.fromEntries(user) } : BASE_CATALOG.materials;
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
export function composeCatalogSafe(
  custom: Record<string, PartDef>,
  overrides: Record<string, PartDef>,
  materials: Record<string, MaterialDef> = {}
): ComposedCatalog {
  const raw = { ...RAW_PARTS, ...custom, ...overrides };
  const skipped = findUnresolvable(raw);
  const parts = resolveExtends(Object.fromEntries(Object.entries(raw).filter(([id]) => !skipped.includes(id))));
  return { catalog: { ...BASE_CATALOG, materials: withUserMaterials(materials), parts }, skipped };
}
