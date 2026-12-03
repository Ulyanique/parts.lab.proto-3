import { buildBody, createContext } from "../assembly";
import { describeParams, resolveParams } from "../params";
import { buildScope } from "../scope";
import type { BuildDeps, BuildResult, Catalog, PartDef } from "../types";
import { designationOf } from "./designation";
import { collectDims } from "./dims";
import { collectWarnings } from "./warnings";

/**
 * Полное построение детали: параметры → область видимости → геометрия → масса,
 * спецификация, размеры, обозначение и предупреждения.
 */
export function buildPart(
  def: PartDef,
  userParams: Record<string, any> | undefined,
  catalog: Catalog,
  deps: BuildDeps
): BuildResult {
  const ctx = createContext(catalog, deps);
  const params = resolveParams(def, userParams, catalog);
  const scope = buildScope(def, params, catalog);
  const node = buildBody(def, scope, ctx, def.title ?? def.id);
  const paramDescs = describeParams(def, params, scope, catalog);
  const mass = node.bom.reduce((s, r) => s + r.mass * r.qty, 0);
  const volume = node.bom.reduce((s, r) => s + r.volume * r.qty, 0);
  return {
    scene: node.scene,
    bom: node.bom,
    mass,
    volume,
    params,
    paramDescs,
    dims: collectDims(def, scope),
    designation: designationOf(def, scope),
    warnings: [...ctx.warnings, ...collectWarnings(def, scope, paramDescs)],
    triangles: node.triangles,
  };
}
