export function resolveExtends(raw: Record<string, any>): Record<string, any> {
  const parts: Record<string, any> = {};
  const get = (id: string, stack: string[] = []): any => {
    if (parts[id]) return parts[id];
    const def = raw[id];
    if (!def) throw new Error(`extends: деталь «${id}» не найдена`);
    if (stack.includes(id)) throw new Error("extends: циклическая зависимость");
    let out = def;
    if (def.extends) {
      const base = get(def.extends, [...stack, id]);
      const rows: Record<string, any> = {};
      for (const k of Object.keys(base.rows ?? {})) rows[k] = { ...base.rows[k], ...(def.rows?.[k] ?? {}) };
      for (const k of Object.keys(def.rows ?? {})) if (!rows[k]) rows[k] = def.rows[k];
      for (const k of def.dropRows ?? []) delete rows[k];
      out = {
        ...base,
        ...def,
        rows,
        vars: { ...(base.vars ?? {}), ...(def.vars ?? {}) },
        group: def.group ?? base.group,
      };
      delete out.extends;
      delete out.dropRows;
    }
    parts[id] = out;
    return out;
  };
  for (const id of Object.keys(raw)) get(id);
  return parts;
}

