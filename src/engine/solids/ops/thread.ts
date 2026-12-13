import { BuildError } from "../../errors";
import { num } from "../../expr";
import { autoSeg, fitThreadResolution, threadGeometry, threadTurns } from "../../geometry";
import type { ThreadOptions, V2 } from "../../geometry";
import type { Scope, ThreadSolid } from "../../types";

/**
 * Параметры резьбы в мм, вычисленные в области видимости детали, и число секторов,
 * укладывающееся в бюджет треугольников. Отдельно от построения — для независимых проверок
 * (точный объём витка, tests/engine/threadVolume.test.ts).
 */
export function threadOptions(spec: ThreadSolid, scope: Scope): ThreadOptions {
  const profile = spec.profile.map((p) => [num(p[0], scope), num(p[1], scope)] as V2);
  const pitch = num(spec.pitch, scope, "шаг резьбы");
  if (pitch <= 0) throw new BuildError("Шаг резьбы должен быть положительным");
  const rmax = Math.max(...profile.map((p) => p[1]));
  const z0 = num(spec.z0, scope);
  const z1 = num(spec.z1, scope);
  const requested = spec.seg !== undefined ? Math.round(num(spec.seg, scope)) : autoSeg(rmax, 0.02, 64, 112);
  const nTheta = fitThreadResolution({ turns: threadTurns(pitch, z0, z1), profilePoints: profile.length, requested });
  return { profile, pitch, z0, z1, nTheta, left: spec.left === true };
}

/** Винтовая резьба с дискретизацией, укладывающейся в бюджет треугольников. */
export function threadSolid(spec: ThreadSolid, scope: Scope): ReturnType<typeof threadGeometry> {
  return threadGeometry(threadOptions(spec, scope));
}
