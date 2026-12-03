import type { Catalog, ParamDesc, ParamDef, PartDef, Scope } from "../types";
import { num } from "../expr";
import { optionList } from "./options";

/** Описание параметров для интерфейса: допустимые значения, границы, стандартный диапазон. */
export function describeParams(def: PartDef, params: Record<string, any>, scope: Scope, catalog: Catalog): ParamDesc[] {
  return (def.params ?? []).map((p) => {
    const d: ParamDesc = {
      id: p.id,
      label: p.label ?? p.id,
      type: p.type,
      options: p.type === "number" ? [] : optionList(def, p, catalog),
      min: p.min,
      max: p.max,
      step: p.step,
      value: params[p.id],
      unit: p.unit,
    };
    addStdRange(d, p, scope);
    if (p.series) d.series = p.series;
    return d;
  });
}

function addStdRange(d: ParamDesc, p: ParamDef, scope: Scope): void {
  try {
    if (p.stdMin !== undefined) d.stdMin = num(p.stdMin, scope);
    if (p.stdMax !== undefined) d.stdMax = num(p.stdMax, scope);
  } catch {
    /* стандартный диапазон не влияет на построение */
  }
}
