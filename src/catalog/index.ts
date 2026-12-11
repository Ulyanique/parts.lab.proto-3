// Публичный API каталога: данные, наследование, поиск. Проверка описаний — в `@/catalog/schema`,
// обмен материалами `lab.material/1` — в `@/catalog/labMaterial` (zod не попадает в воркер).
export { composeCatalog, composeCatalogSafe, withUserMaterials, type ComposedCatalog } from "./compose";
export { findUnresolvable, resolveExtends } from "./extend";
export { DEFAULT_PART, GROUP_ORDER, GROUPS, groupName, groupOf } from "./groups";
export { BASE_CATALOG, RAW_PARTS } from "./load";
export { describeRel, primaryStandard, relatedStandards } from "./standards";
export { filterParts, groupParts, type CatalogGroup } from "./search";
