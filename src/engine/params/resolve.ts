import type { Catalog, ParamDef, PartDef } from "../types";
import { optionList } from "./options";

/** Значения параметров детали с учётом значений по умолчанию, ограничений и допустимых вариантов. */
export function resolveParams(def: PartDef, user: Record<string, any> | undefined, catalog: Catalog): Record<string, any> {
  const params: Record<string, any> = {};
  for (const p of def.params ?? []) params[p.id] = resolveOne(def, p, user?.[p.id], catalog);
  return params;
}

function resolveOne(def: PartDef, p: ParamDef, raw: any, catalog: Catalog): any {
  const v = raw === undefined || raw === null || raw === "" ? p.default : raw;
  return p.type === "number" ? clampNumber(p, v) : validOption(def, p, v, catalog);
}

function clampNumber(p: ParamDef, v: any): number {
  let n = Number(v);
  if (!Number.isFinite(n)) n = Number(p.default);
  if (p.min !== undefined) n = Math.max(p.min, n);
  if (p.max !== undefined) n = Math.min(p.max, n);
  return n;
}

function validOption(def: PartDef, p: ParamDef, v: any, catalog: Catalog): any {
  const opts = optionList(def, p, catalog).map((o) => o.value);
  if (opts.length && !opts.includes(String(v))) return opts.includes(String(p.default)) ? p.default : opts[0];
  return v;
}
