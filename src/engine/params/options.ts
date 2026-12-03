import type { Catalog, OptionDef, ParamDef, PartDef } from "../types";
import { getRows } from "./rows";

/** Допустимые значения параметра в виде списка для интерфейса. */
export function optionList(def: PartDef, p: ParamDef, catalog: Catalog): OptionDef[] {
  if (p.type === "material") {
    const keys = (p.options ?? Object.keys(catalog.materials)).map((o) => (typeof o === "string" ? o : o.value));
    return keys.map((k) => ({ value: k, label: catalog.materials[k]?.name ?? k }));
  }
  if (p.options) return p.options.map((o) => (typeof o === "string" ? { value: o, label: o } : o));
  if (p.from === "rows") return Object.keys(getRows(def, catalog)).map((k) => ({ value: k, label: k }));
  return [];
}
