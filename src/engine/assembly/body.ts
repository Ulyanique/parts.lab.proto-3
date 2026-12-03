import type { BodyDef, Scope } from "../types";
import { aggregate } from "./bom";
import { addChildren } from "./children";
import { groupNode } from "./scene";
import { addOwnSolids } from "./solids";
import type { BodyNode, BuildContext } from "./types";

/**
 * Узел сборки: собственные тела детали и вложенные компоненты.
 * Возвращает сцену, спецификацию и число треугольников одного экземпляра узла.
 */
export function buildBody(def: BodyDef, scope: Scope, ctx: BuildContext, name: string): BodyNode {
  const scene = groupNode(name);
  const own = addOwnSolids(def.solids ?? [], scope, ctx, scene, name);
  const children = addChildren(def.children ?? [], scope, ctx, scene);
  const bom = aggregate([...(own.bom ? [own.bom] : []), ...children.bom]);
  return { scene, bom, triangles: own.triangles + children.triangles };
}
