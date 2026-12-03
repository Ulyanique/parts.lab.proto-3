import type { Scope } from "../types";
import { ev } from "./eval";

export function fmtNum(v: number, digits = 4): string {
  if (!Number.isFinite(v)) return String(v);
  const s = v.toFixed(digits);
  return s.includes(".") ? s.replace(/0+$/, "").replace(/\.$/, "") : s;
}

/** Подстановка {выражение} в шаблон обозначения. */
export function fmt(template: string, scope: Scope): string {
  return template.replace(/\{([^}]+)\}/g, (_, ex) => {
    const v = ev(ex, scope);
    return typeof v === "number" ? fmtNum(v) : String(v);
  });
}
