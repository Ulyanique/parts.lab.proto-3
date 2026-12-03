import * as THREE from "three";
import { ev, num } from "../expr";
import { axisVector, linearStep, polarAngles } from "../solids/arrays";
import type { BomRow, ChildSpec, Scope, SceneNode } from "../types";
import { buildBody } from "./body";
import { buildPartNode } from "./partNode";
import { cloneScene, groupNode } from "./scene";
import type { BodyNode, BuildContext } from "./types";

const DEG = Math.PI / 180;

export interface AddedChildren {
  bom: BomRow[];
  triangles: number;
}

/** Вложенные компоненты узла: ссылки на детали каталога и встроенные тела, с массивами и разнесением. */
export function addChildren(children: ChildSpec[], scope: Scope, ctx: BuildContext, parent: SceneNode): AddedChildren {
  const bom: BomRow[] = [];
  let triangles = 0;
  for (const child of children) {
    if (child.if !== undefined && !ev(child.if, scope)) continue;
    const { node, name } = resolveChild(child, scope, ctx);
    const placed = placeChild(child, node, name, scope);
    parent.children.push(placed.wrapper);
    for (const r of node.bom) bom.push({ ...r, qty: r.qty * placed.count });
    triangles += node.triangles * placed.count;
  }
  return { bom, triangles };
}

function resolveChild(child: ChildSpec, scope: Scope, ctx: BuildContext): { node: BodyNode; name: string } {
  const savedForce = ctx.forceMat;
  if (child.material) ctx.forceMat = String(child.material);
  try {
    if (!child.ref) return { node: buildBody(child, scope, ctx, child.name ?? "Компонент"), name: child.name ?? "Компонент" };
    const cdef = ctx.catalog.parts[child.ref];
    if (!cdef) throw new Error(`Не найдена деталь «${child.ref}»`);
    const args: Record<string, any> = {};
    for (const [k, v] of Object.entries(child.args ?? {})) args[k] = ev(v, scope);
    const cacheKey = `${child.ref}|${JSON.stringify(args)}|${ctx.forceMat}`;
    let node = ctx.cache.get(cacheKey);
    if (!node) {
      node = buildPartNode(cdef, args, ctx);
      ctx.cache.set(cacheKey, node);
    }
    return { node, name: child.name ?? cdef.title ?? child.ref };
  } finally {
    ctx.forceMat = savedForce;
  }
}

function placeChild(child: ChildSpec, node: BodyNode, name: string, scope: Scope): { wrapper: SceneNode; count: number } {
  const at = child.at ? (ev(child.at, scope) as number[]) : [0, 0, 0];
  const rot = child.rot ? (ev(child.rot, scope) as number[]) : [0, 0, 0];
  const pat = child.pattern;
  const count = pat ? Math.max(1, Math.round(num(pat.count, scope, "число"))) : 1;
  const explode = child.explode ? (ev(child.explode, scope) as number[]) : [0, 0, 0];
  const wrapper = groupNode(name, [explode[0], explode[1], explode[2]]);
  for (let i = 0; i < count; i++) wrapper.children.push(placeInstance(node.scene, i, count, at, rot, pat, name, scope));
  return { wrapper, count };
}

/** Экземпляр компонента: копия сцены с собственным положением и поворотом. */
function placeInstance(
  source: SceneNode,
  i: number,
  count: number,
  at: number[],
  rot: number[],
  pat: ChildSpec["pattern"],
  name: string,
  scope: Scope
): SceneNode {
  const inst = cloneScene(source);
  inst.name = count > 1 ? `${name}_${i + 1}` : name;
  const position = new THREE.Vector3(at[0], at[1], at[2]);
  const quaternion = new THREE.Quaternion().setFromEuler(new THREE.Euler(rot[0] * DEG, rot[1] * DEG, rot[2] * DEG, "XYZ"));
  if (pat?.type === "linear") {
    const st = linearStep(pat, scope);
    position.add(new THREE.Vector3(st[0] * i, st[1] * i, st[2] * i));
  } else if (pat) {
    const { start, step } = polarAngles(pat, count, scope);
    const spin = new THREE.Quaternion().setFromAxisAngle(axisVector(pat.axis), (start + step * i) * DEG);
    position.applyQuaternion(spin);
    quaternion.premultiply(spin);
  }
  inst.position = [position.x, position.y, position.z];
  inst.quaternion = [quaternion.x, quaternion.y, quaternion.z, quaternion.w];
  return inst;
}
