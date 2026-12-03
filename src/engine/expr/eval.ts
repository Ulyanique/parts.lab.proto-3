import type { Scope } from "../types";
import { ExprError } from "./errors";
import { evaluate } from "./evaluate";
import { parseExpression } from "./parse";

/**
 * Вычисление значения каталога: числа и булевы значения проходят как есть,
 * массивы вычисляются поэлементно, строки разбираются как выражения.
 */
export function ev(e: any, scope: Scope): any {
  if (e === null || e === undefined) return e;
  if (typeof e === "number" || typeof e === "boolean") return e;
  if (Array.isArray(e)) return e.map((x) => ev(x, scope));
  if (typeof e !== "string") return e;
  const t = e.trim();
  if (t === "") return e;
  const n = Number(t);
  if (!Number.isNaN(n)) return n;
  try {
    return evaluate(parseExpression(t), scope);
  } catch (err) {
    if (err instanceof ExprError) throw new ExprError(`Ошибка вычисления «${t}»: ${err.message}`);
    throw new ExprError(`Ошибка вычисления «${t}»: ${err instanceof Error ? err.message : String(err)}`);
  }
}

export function num(e: any, scope: Scope, what = "значение"): number {
  const v = ev(e, scope);
  if (typeof v !== "number" || !Number.isFinite(v)) {
    throw new ExprError(`Некорректное ${what}: «${String(e)}» → ${String(v)}`);
  }
  return v;
}
