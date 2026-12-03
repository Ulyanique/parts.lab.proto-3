import type { BomRow, BuildDeps, Catalog, SceneNode } from "../types";

/** Узел сборки: сцена, спецификация и число треугольников одного экземпляра. */
export interface BodyNode {
  scene: SceneNode;
  bom: BomRow[];
  triangles: number;
}

export interface BuildContext {
  catalog: Catalog;
  deps: BuildDeps;
  /** Кэш вложенных деталей по ссылке и аргументам. */
  cache: Map<string, BodyNode>;
  /** Материал, принудительно заданный родительским компонентом. */
  forceMat: string | null;
  warnings: string[];
  /** Уже выданные предупреждения (чтобы не повторяться). */
  warned: Set<string>;
}

export function createContext(catalog: Catalog, deps: BuildDeps): BuildContext {
  return { catalog, deps, cache: new Map(), forceMat: null, warnings: [], warned: new Set() };
}

export function warnOnce(ctx: BuildContext, message: string): void {
  if (ctx.warned.has(message)) return;
  ctx.warned.add(message);
  ctx.warnings.push(message);
}
