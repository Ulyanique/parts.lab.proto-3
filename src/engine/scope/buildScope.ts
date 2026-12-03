import { ev, makeScope } from "../expr";
import { getRows } from "../params";
import type { Catalog, PartDef, Scope } from "../types";

/**
 * Область видимости выражений детали: математические функции, строка типоразмера,
 * параметры и вычисляемые переменные (`vars`) в порядке объявления.
 */
export function buildScope(def: PartDef, params: Record<string, any>, catalog: Catalog): Scope {
  const scope = makeScope({});
  if (def.rowParam) {
    const row = getRows(def, catalog)[params[def.rowParam]];
    if (row) Object.assign(scope, row);
  }
  Object.assign(scope, params);
  for (const [k, expr] of Object.entries(def.vars ?? {})) scope[k] = ev(expr, scope);
  return scope;
}
