import { ev, fmt, fmtNum } from "../expr";
import type { ParamDesc, PartDef, Scope } from "../types";

/** Предупреждения: проверки каталога (`checks`) и выход параметров за стандартный диапазон. */
export function collectWarnings(def: PartDef, scope: Scope, paramDescs: ParamDesc[]): string[] {
  const warnings: string[] = [];
  for (const c of def.checks ?? []) {
    try {
      if (ev(c.if, scope)) warnings.push(fmt(c.msg, scope));
    } catch {
      /* проверка с ошибкой не блокирует построение */
    }
  }
  for (const p of paramDescs) {
    if (p.type !== "number" || p.stdMin === undefined || p.stdMax === undefined) continue;
    const v = Number(p.value);
    if (v < p.stdMin || v > p.stdMax) {
      warnings.push(`${p.label}: ${fmtNum(v)} вне стандартного диапазона ${fmtNum(p.stdMin)}…${fmtNum(p.stdMax)}`);
    }
    if (p.series && !p.series.includes(v)) warnings.push(`${p.label}: ${fmtNum(v)} не входит в предпочтительный ряд`);
  }
  return warnings;
}
