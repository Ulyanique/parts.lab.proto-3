import type { Scope } from "../types";
import { warnOnce, type BuildContext } from "./types";

const DEFAULT_MATERIAL = "plain";
const DEFAULT_DENSITY = 7850;

/** Ключ материала тела: принудительный, явный или из параметра (`$имя`). */
export function materialKey(spec: { material?: string }, scope: Scope, ctx: BuildContext): string {
  if (ctx.forceMat) return ctx.forceMat;
  let m = spec.material ?? DEFAULT_MATERIAL;
  if (typeof m === "string" && m.startsWith("$")) m = scope[m.slice(1)];
  return String(m);
}

/** Плотность материала (кг/м³). Неизвестный материал — предупреждение и плотность стали. */
export function densityOf(key: string, ctx: BuildContext): number {
  const mat = ctx.catalog.materials[key];
  if (!mat) {
    warnOnce(ctx, `Неизвестный материал «${key}» — принята плотность ${DEFAULT_DENSITY} кг/м³`);
    return DEFAULT_DENSITY;
  }
  return mat.density ?? DEFAULT_DENSITY;
}

export function materialName(key: string, ctx: BuildContext): string {
  return ctx.catalog.materials[key]?.name ?? key;
}
