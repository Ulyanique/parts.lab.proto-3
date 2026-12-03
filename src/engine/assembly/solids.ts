import type * as THREE from "three";
import { BuildError } from "../errors";
import { ev } from "../expr";
import { finalizeGeometry, signedVolume } from "../geometry";
import { specGeoms } from "../solids";
import type { BomRow, Scope, SceneNode, SolidSpec } from "../types";
import { densityOf, materialKey, materialName } from "./materials";
import { meshNode } from "./scene";
import type { BuildContext } from "./types";

/** Верхний предел числа треугольников одного тела — защита от зависания при ошибочных параметрах. */
export const MAX_SOLID_TRIANGLES = 1_500_000;

export interface OwnSolids {
  bom: BomRow | null;
  triangles: number;
}

/** Строит собственные тела узла, добавляет их в сцену и считает массу. */
export function addOwnSolids(solids: SolidSpec[], scope: Scope, ctx: BuildContext, parent: SceneNode, name: string): OwnSolids {
  let volume = 0,
    mass = 0,
    triangles = 0;
  const mats = new Set<string>();
  for (const spec of solids) {
    if (spec.if !== undefined && !ev(spec.if, scope)) continue;
    const geoms = specGeoms(spec, scope, ctx.deps);
    const key = materialKey(spec, scope, ctx);
    const density = densityOf(key, ctx);
    geoms.forEach((raw, i) => {
      triangles += addMesh(raw, spec, key, i, geoms.length, ctx, parent);
      const vol = signedVolume(raw);
      volume += vol;
      mass += vol * density * 1e-6;
      mats.add(materialName(key, ctx));
    });
  }
  const bom = volume > 0 ? { name, qty: 1, mass, volume, material: [...mats].join(" / ") } : null;
  return { bom, triangles };
}

function addMesh(
  raw: THREE.BufferGeometry,
  spec: SolidSpec,
  key: string,
  index: number,
  total: number,
  ctx: BuildContext,
  parent: SceneNode
): number {
  const uv = spec.uv ?? ctx.catalog.materials[key]?.uv ?? "turned";
  const fin = finalizeGeometry(raw, spec.crease ?? 28, uv);
  const tris = fin.index!.count / 3;
  if (tris > MAX_SOLID_TRIANGLES) {
    throw new BuildError(`Тело «${spec.name ?? spec.op}» слишком сложное: ${tris} треугольников (предел ${MAX_SOLID_TRIANGLES})`);
  }
  parent.children.push(meshNode(fin, (spec.name ?? spec.op) + (total > 1 ? `_${index + 1}` : ""), key));
  return tris;
}
