import type { PartDef, Row } from "@/engine";

/**
 * Наследование деталей каталога: `extends` сливает базовую деталь с производной.
 * Массивы (solids, params, children, show, checks) заменяются целиком,
 * `rows` и `vars` сливаются поэлементно, `dropRows` удаляет строки базы.
 */
export function resolveExtends(raw: Record<string, PartDef>): Record<string, PartDef> {
  const parts: Record<string, PartDef> = {};
  const get = (id: string, stack: string[] = []): PartDef => {
    if (parts[id]) return parts[id];
    const def = raw[id];
    if (!def) throw new Error(`extends: деталь «${id}» не найдена`);
    if (stack.includes(id)) throw new Error(`extends: циклическая зависимость (${[...stack, id].join(" → ")})`);
    parts[id] = def.extends ? mergeDefs(get(def.extends, [...stack, id]), def) : def;
    return parts[id];
  };
  for (const id of Object.keys(raw)) get(id);
  return parts;
}

/**
 * Идентификаторы деталей, которые нельзя разрешить: база отсутствует или
 * наследование образует цикл. Такие детали исключаются из каталога вместо исключения.
 */
export function findUnresolvable(raw: Record<string, PartDef>): string[] {
  const resolved = new Map<string, boolean>();
  const visit = (id: string, stack: string[]): boolean => {
    const known = resolved.get(id);
    if (known !== undefined) return known;
    const def = raw[id];
    if (!def || stack.includes(id)) return false;
    const ok = !def.extends || visit(def.extends, [...stack, id]);
    resolved.set(id, ok);
    return ok;
  };
  return Object.keys(raw).filter((id) => !visit(id, []));
}

function mergeDefs(base: PartDef, def: PartDef): PartDef {
  const out: PartDef = {
    ...base,
    ...def,
    rows: mergeRows(base, def),
    vars: { ...(base.vars ?? {}), ...(def.vars ?? {}) },
    group: def.group ?? base.group,
  };
  delete out.extends;
  delete out.dropRows;
  return out;
}

function mergeRows(base: PartDef, def: PartDef): Record<string, Row> {
  const rows: Record<string, Row> = {};
  for (const k of Object.keys(base.rows ?? {})) rows[k] = { ...base.rows![k], ...(def.rows?.[k] ?? {}) };
  for (const k of Object.keys(def.rows ?? {})) if (!rows[k]) rows[k] = def.rows![k];
  for (const k of def.dropRows ?? []) delete rows[k];
  return rows;
}
