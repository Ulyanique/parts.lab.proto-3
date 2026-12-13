import type { PartDef } from "@/engine";
import { groupName, groupOf } from "./groups";

export interface CatalogGroup {
  id: string;
  name: string;
  items: PartDef[];
}

/** Текст для поиска: название, стандарт, идентификатор, аналоги и обозначения типоразмеров. */
function searchable(p: PartDef): string {
  return [p.title, p.subtitle, p.id, ...(p.standards ?? []).map((s) => s.code), ...Object.keys(p.rows ?? {})].join(" ").toLowerCase();
}

/** Поиск по названию, стандарту, идентификатору, аналогам и типоразмерам. */
export function filterParts(parts: PartDef[], query: string): PartDef[] {
  const q = query.trim().toLowerCase();
  if (!q) return parts;
  return parts.filter((p) => searchable(p).includes(q));
}

/** Раскладка деталей по группам в заданном порядке; неизвестные группы — в конце. */
export function groupParts(parts: PartDef[], order: string[]): CatalogGroup[] {
  const known = order.filter((g) => parts.some((p) => groupOf(p.group) === g));
  const extra = [...new Set(parts.map((p) => groupOf(p.group)))].filter((g) => !order.includes(g));
  return [...known, ...extra]
    .map((id) => ({ id, name: groupName(id), items: parts.filter((p) => groupOf(p.group) === id) }))
    .filter((g) => g.items.length > 0);
}
