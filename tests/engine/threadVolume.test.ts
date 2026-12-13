import { beforeAll, describe, expect, it } from "vitest";
import { BASE_CATALOG } from "@/catalog";
import { buildScope, num, resolveParams } from "@/engine";
import {
  auditMesh,
  boxGeometry,
  createManifoldKernel,
  evenTheta,
  fitThreadResolution,
  threadChordFactor,
  threadGeometry,
  threadLinearIntegral,
  threadSquareIntegral,
  threadVolume,
  type BooleanKernel,
  type V2,
} from "@/engine/geometry";
import { threadIndices } from "@/engine/geometry/primitives/threadGrid";
import { signedVolume } from "@/engine/geometry/topology/volume";
import { threadOptions } from "@/engine/solids/ops/thread";
import type { ThreadOptions } from "@/engine/geometry";
import type { ThreadSolid } from "@/engine/types";

/**
 * Собственный контроль объёма резьбы по приёму proto-4 (`labs.bolt-thread-audit/1`, BOLT-THREAD.md
 * в корне arena.ai/LABS, зеркало standards/shared/BOLT-THREAD.md): точный интеграл V = πL/P·∫₀ᴾ f(u)² du
 * против сетки `threadGeometry`. Цифры proto-4 повторяются из нашего каталога; их код здесь не исполняется.
 */

const SWEEP = [24, 48, 64, 96, 192] as const;
/** ISO 4017 M10×40, профиль labs.bolt-pair/1: L = 40 мм, es(6g, M10) = 0,032 − 0,0005 = 0,0315 мм по BOLT-THREAD. */
const L = 40;
const ES = 0.0315;

function m10Thread(): { spec: ThreadSolid; options: ThreadOptions; scope: ReturnType<typeof buildScope> } {
  const def = BASE_CATALOG.parts.iso4017;
  const params = resolveParams(def, { size: "M10", l: 40 }, BASE_CATALOG);
  const scope = buildScope(def, params, BASE_CATALOG);
  const holder = def.solids?.[2] as { a?: ThreadSolid } | undefined;
  const spec = holder?.a;
  if (!spec || spec.op !== "thread") throw new Error("iso4017: резьба ожидается в solids[2].a");
  return { spec, options: threadOptions(spec, scope), scope };
}

const shrink = (profile: readonly V2[], es: number): V2[] => profile.map(([u, r]) => [u, r - es]);

let kernel: BooleanKernel;
beforeAll(async () => {
  kernel = await createManifoldKernel();
});

/** Объём сетки резьбы в слое z ∈ [z0, z0 + L]: пересечение с коробкой, как в разборе proto-4. */
function slabVolume(options: ThreadOptions, z0: number, length: number): number {
  const rmax = Math.max(...options.profile.map((p) => p[1]));
  const box = boxGeometry(4 * rmax, 4 * rmax, length).translate(0, 0, z0 + length / 2);
  const g = threadGeometry({ ...options, z0: z0 - 2 * options.pitch, z1: z0 + length + 2 * options.pitch });
  return signedVolume(kernel.intersect(g, [box]));
}

describe("точный интеграл профиля", () => {
  it("цилиндр: ∫f² = R²P, ∫f = RP; V = πR²L", () => {
    expect(threadSquareIntegral([[0, 3]], 2)).toBeCloseTo(18, 12);
    expect(threadLinearIntegral([[0, 3]], 2)).toBeCloseTo(6, 12);
    expect(threadVolume([[0, 3]], 2, 10)).toBeCloseTo(Math.PI * 9 * 10, 9);
  });

  it("отрезок: Δu(a²+ab+b²)/3, а не квадрат среднего радиуса", () => {
    // Пила 1 → 2 за шаг 1 и мгновенный возврат: ∫ = (1 + 2 + 4)/3.
    expect(threadSquareIntegral([[0, 1], [1, 2]], 1)).toBeCloseTo(7 / 3, 12);
    expect(threadSquareIntegral([[0, 1], [1, 2]], 1)).not.toBeCloseTo(1.5 ** 2, 3);
  });

  it("сдвиг фазы и замыкание шагом не меняют интеграл", () => {
    const { options } = m10Thread();
    const { profile, pitch } = options;
    const base = threadSquareIntegral(profile, pitch);
    // Начало периода в другой точке профиля: те же отрезки, переставленные по кругу.
    for (let s = 1; s < profile.length; s++) {
      const shifted: V2[] = [...profile.slice(s), ...profile.slice(0, s).map(([u, r]) => [u + pitch, r] as V2)];
      expect(threadSquareIntegral(shifted, pitch)).toBeCloseTo(base, 12);
    }
    // Общий сдвиг фаз.
    expect(threadSquareIntegral(profile.map(([u, r]) => [u + 0.37, r] as V2), pitch)).toBeCloseTo(base, 12);
  });

  it("отклоняет неверные профили", () => {
    expect(() => threadSquareIntegral([], 1)).toThrow(RangeError);
    expect(() => threadSquareIntegral([[0, 1]], 0)).toThrow(RangeError);
    expect(() => threadSquareIntegral([[0, 1], [0.5, 2], [0.4, 1]], 1)).toThrow(RangeError);
    expect(() => threadSquareIntegral([[0, 1], [1.2, 2]], 1)).toThrow(RangeError);
  });
});

describe("ISO 4017 M10×40: числа BOLT-THREAD из нашего каталога", () => {
  it("профиль каталога — основной ISO 68-1: P = 1,5; d/2 = 5; x1 = 0,1875", () => {
    const { options, scope } = m10Thread();
    expect(options.pitch).toBe(1.5);
    expect(num("rmaj", scope)).toBe(5);
    expect(num("x1", scope)).toBeCloseTo(0.1875, 6);
    expect(options.left).toBe(false);
    expect(options.profile.map((p) => p[0])).toEqual([0, 0.1875, 0.65625, 0.84375, 1.3125].map((x) => expect.closeTo(x, 6)));
  });

  it("номинал 2605,661224 мм³ и все радиусы −es 2569,817400 мм³ (L = 40)", () => {
    const { options } = m10Thread();
    expect(threadVolume(options.profile, options.pitch, L)).toBeCloseTo(2605.661224, 5);
    expect(threadVolume(shrink(options.profile, ES), options.pitch, L)).toBeCloseTo(2569.8174, 5);
  });

  it("эффект радиуса −35,843824 мм³ = πL/P·(−2es∫f + es²P) — точно, без сетки", () => {
    const { options } = m10Thread();
    const { profile, pitch } = options;
    const delta = threadVolume(shrink(profile, ES), pitch, L) - threadVolume(profile, pitch, L);
    const closed = ((Math.PI * L) / pitch) * (-2 * ES * threadLinearIntegral(profile, pitch) + ES * ES * pitch);
    expect(delta).toBeCloseTo(closed, 9);
    expect(delta).toBeCloseTo(-35.843824, 5);
    // Половина es (d/2 − es/2) дала бы примерно половину эффекта — вопрос радиуса открыт, рантайм не меняется.
    const half = threadVolume(shrink(profile, ES / 2), pitch, L) - threadVolume(profile, pitch, L);
    expect(half / delta).toBeCloseTo(0.5, 2);
  });
});

describe("сетка threadGeometry против точного интеграла", () => {
  it("полный виток: ровно sin(2π/N)/(2π/N) от интеграла при каждом чётном N (до округления Float32)", () => {
    const { options } = m10Thread();
    const exact = threadVolume(options.profile, options.pitch, options.pitch);
    for (const N of [...SWEEP, 12, 384]) {
      const v = (turns: number) => signedVolume(threadGeometry({ ...options, z0: 0, z1: turns * options.pitch, nTheta: N }));
      const perTurn = (v(30) - v(10)) / 20;
      expect(Math.abs(perTurn / (exact * threadChordFactor(N)) - 1)).toBeLessThan(1e-6);
    }
  });

  it("левая резьба — тот же объём, что правая", () => {
    const { options } = m10Thread();
    for (const N of [24, 64]) {
      const right = signedVolume(threadGeometry({ ...options, nTheta: N, left: false }));
      const left = signedVolume(threadGeometry({ ...options, nTheta: N, left: true }));
      expect(left).toBeCloseTo(right, 6);
    }
  });

  it("свип nTheta 24…192 в слое L = 40: отклонение монотонно убывает и равно V·(sinc − 1)", () => {
    const { options } = m10Thread();
    for (const profile of [options.profile, shrink(options.profile, ES)]) {
      const exact = threadVolume(profile, options.pitch, L);
      let prev = Infinity;
      for (const N of SWEEP) {
        const mesh = slabVolume({ ...options, profile, nTheta: N }, -L, L);
        const dev = mesh - exact;
        expect(dev).toBeLessThan(0);
        expect(Math.abs(dev)).toBeLessThan(prev);
        prev = Math.abs(dev);
        // Слой не кратен P/N, поэтому совпадение с законом хорд — с допуском на торцевые срезы.
        expect(dev).toBeCloseTo(exact * (threadChordFactor(N) - 1), 2);
      }
    }
  });

  it("числа свипа для −es-меридиана (наша сетка после чередования диагоналей)", () => {
    const { options } = m10Thread();
    const profile = shrink(options.profile, ES);
    const exact = threadVolume(profile, options.pitch, L);
    const devs = SWEEP.map((N) => slabVolume({ ...options, profile, nTheta: N }, -L, L) - exact);
    // До чередования (снимок fe773e6, BOLT-THREAD): −27,89 / −6,70 / −3,66 / −1,53 / −0,31 —
    // хорды плюс смещение одной диагонали. Теперь остаются только хорды.
    expect(devs.map((d) => +d.toFixed(2))).toEqual([-29.25, -7.33, -4.13, -1.83, -0.46]);
  });

  it("слой резьбы — замкнутое тело", () => {
    const { options } = m10Thread();
    const rmax = Math.max(...options.profile.map((p) => p[1]));
    const g = kernel.intersect(threadGeometry({ ...options, z0: -L - 3, z1: 3 }), [
      boxGeometry(4 * rmax, 4 * rmax, L).translate(0, 0, -L / 2),
    ]);
    expect(auditMesh(g)).toMatchObject({ openEdges: 0, nonManifoldEdges: 0 });
  });
});

describe("дискретизация каталога", () => {
  it("число секторов всегда чётное — иначе чередование диагоналей не гасит смещение", () => {
    expect(evenTheta(63)).toBe(64);
    expect(evenTheta(65)).toBe(66);
    expect(evenTheta(1)).toBe(2);
    expect(fitThreadResolution({ turns: 10, profilePoints: 5, requested: 65 })).toBe(66);
    // 240000 / (350·5·2) = 68,57 → 68, а не 69.
    expect(fitThreadResolution({ turns: 350, profilePoints: 5, requested: 112 })).toBe(68);
    const { options } = m10Thread();
    expect(options.nTheta % 2).toBe(0);
    expect(options.nTheta).toBeGreaterThanOrEqual(64);
  });

  it("соседние столбцы делят четырёхугольник разными диагоналями", () => {
    const N = 4;
    const m = 2;
    const K = 2 * m + 1;
    const idx = threadIndices(N, K, m);
    // Первый четырёхугольник столбцов 0 и 1: A = 0, B = K, C = K + 1, D = 1.
    expect(Array.from(idx.slice(0, 6))).toEqual([0, K, K + 1, 0, K + 1, 1]);
    // Столбец 1: диагональ B–D.
    const q = (K - 1) * 6;
    expect(Array.from(idx.slice(q, q + 6))).toEqual([K, 2 * K, 1 + K, 2 * K, 2 * K + 1, 1 + K]);
  });
});
