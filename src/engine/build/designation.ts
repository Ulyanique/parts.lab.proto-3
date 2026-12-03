import { fmt } from "../expr";
import type { PartDef, Scope } from "../types";

/** Условное обозначение детали по шаблону `designation` или её названию. */
export function designationOf(def: PartDef, scope: Scope): string {
  return def.designation ? fmt(def.designation, scope) : def.title ?? def.id;
}
