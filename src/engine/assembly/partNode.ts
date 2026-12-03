import { resolveParams } from "../params";
import { buildScope } from "../scope";
import type { PartDef } from "../types";
import { buildBody } from "./body";
import type { BodyNode, BuildContext } from "./types";

/** Узел вложенной детали каталога: её параметры вычисляются из аргументов родителя. */
export function buildPartNode(def: PartDef, args: Record<string, any>, ctx: BuildContext): BodyNode {
  const params = resolveParams(def, args, ctx.catalog);
  const scope = buildScope(def, params, ctx.catalog);
  return buildBody(def, scope, ctx, def.title ?? def.id);
}
