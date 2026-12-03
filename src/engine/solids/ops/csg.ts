import type * as THREE from "three";
import { BuildError } from "../../errors";
import { csgGeometry } from "../../geometry";
import type { BuildDeps, CsgSolid, Scope } from "../../types";
import { specGeoms } from "../specGeoms";

/** Булева операция над базовым телом и одним или несколькими телами-аргументами. */
export function csgSolid(spec: CsgSolid, scope: Scope, deps: BuildDeps): THREE.BufferGeometry {
  const a = specGeoms(spec.a, scope, deps)[0];
  if (!a) throw new BuildError("csg: базовое тело отсутствует");
  const list = Array.isArray(spec.b) ? spec.b : [spec.b];
  const bs = list.flatMap((b) => specGeoms(b, scope, deps));
  return csgGeometry(spec.mode ?? "subtract", a, bs, deps.boolean);
}
