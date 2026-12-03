import type * as THREE from "three";
import { BuildError } from "../errors";
import type { BuildDeps, Scope, SolidSpec } from "../types";
import { csgSolid } from "./ops/csg";
import { extrudeSolid } from "./ops/extrude";
import { revolveSolid } from "./ops/revolve";
import { boxSolid, sphereSolid } from "./ops/simple";
import { threadSolid } from "./ops/thread";

/** Построение геометрии одного тела по описанию операции. */
export function baseGeom(spec: SolidSpec, scope: Scope, deps: BuildDeps): THREE.BufferGeometry {
  switch (spec.op) {
    case "revolve":
      return revolveSolid(spec, scope);
    case "thread":
      return threadSolid(spec, scope);
    case "sphere":
      return sphereSolid(spec, scope);
    case "box":
      return boxSolid(spec, scope);
    case "extrude":
      return extrudeSolid(spec, scope);
    case "csg":
      return csgSolid(spec, scope, deps);
    default:
      throw new BuildError(`Неизвестная операция «${(spec as SolidSpec).op}»`);
  }
}
