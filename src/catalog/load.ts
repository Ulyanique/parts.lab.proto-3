import type { Catalog, MaterialDef, PartDef, Row } from "@/engine";
import materials from "./materials.json";
import tables from "./tables.json";
import { resolveExtends } from "./extend";
import { GROUPS } from "./groups";

// Все детали встраиваются в сборку: каталог работает без сети и в Web Worker.
const files = import.meta.glob("./parts/*.json", { eager: true, import: "default" }) as Record<string, PartDef>;

/** Исходные описания деталей без разрешения наследования. */
export const RAW_PARTS: Record<string, PartDef> = Object.fromEntries(Object.values(files).map((d) => [d.id, d]));

/** Встроенный каталог: материалы, таблицы и детали. */
export const BASE_CATALOG: Catalog = {
  materials: materials as unknown as Record<string, MaterialDef>,
  tables: tables as unknown as Record<string, Record<string, Row>>,
  parts: resolveExtends(RAW_PARTS),
  groups: GROUPS,
};
