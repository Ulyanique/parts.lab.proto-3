import { ev, fmtNum } from "../expr";
import type { DimRow, PartDef, Scope, ShowItem } from "../types";

/** Таблица размеров детали из описания `show`: переменные области видимости и выражения. */
export function collectDims(def: PartDef, scope: Scope): DimRow[] {
  return (def.show ?? []).map((s) => dimRow(s, scope));
}

function dimRow(s: ShowItem, scope: Scope): DimRow {
  const o = typeof s === "string" ? { id: s } : s;
  let v: any = "—";
  try {
    v = o.expr ? ev(o.expr, scope) : scope[o.id];
  } catch {
    /* размер с ошибкой выражения показывается как «—» */
  }
  return {
    id: o.id,
    label: o.label ?? o.id,
    value: typeof v === "number" ? fmtNum(v, 3) : String(v),
    unit: o.unit ?? (typeof v === "number" ? "мм" : ""),
  };
}
