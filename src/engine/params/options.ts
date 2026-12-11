import type { Catalog, OptionDef, ParamDef, PartDef } from "../types";
import { getRows } from "./rows";

/**
 * Префикс ключей материалов, импортированных пользователем (`lab.material/1`, `appearance/1`).
 * Такие материалы предлагаются в каждом параметре-материале, даже если у параметра свой список.
 */
export const USER_MATERIAL_PREFIX = "user.";

/** Допустимые значения параметра в виде списка для интерфейса. */
export function optionList(def: PartDef, p: ParamDef, catalog: Catalog): OptionDef[] {
  if (p.type === "material") {
    const keys = (p.options ?? Object.keys(catalog.materials)).map((o) => (typeof o === "string" ? o : o.value));
    for (const k of Object.keys(catalog.materials)) if (k.startsWith(USER_MATERIAL_PREFIX) && !keys.includes(k)) keys.push(k);
    return keys.map((k) => ({ value: k, label: catalog.materials[k]?.name ?? k }));
  }
  if (p.options) return p.options.map((o) => (typeof o === "string" ? { value: o, label: o } : o));
  if (p.from === "rows") return Object.keys(getRows(def, catalog)).map((k) => ({ value: k, label: k }));
  return [];
}
