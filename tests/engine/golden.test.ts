import { beforeAll, describe, expect, it } from "vitest";
import { BASE_CATALOG } from "@/catalog";
import { buildPart, createManifoldKernel, type BuildDeps } from "@/engine";

/**
 * Контрольные значения: масса и объём деталей, посчитанные прежним движком
 * (three-bvh-csg). Новый движок на manifold-3d должен воспроизводить их с точностью 0,2 %.
 * Таблица защищает от незаметных регрессий геометрии, которые не ловят проверки замкнутости.
 */
const GOLDEN: [id: string, params: Record<string, any>, mass: number, volume: number, designation: string][] = [
  ["iso4014", {"size":"M12","l":60}, 64.8556, 8261.86, "Болт M12×60 – 8.8 ISO 4014"],
  ["iso4014", {"size":"M8","l":60}, 27.9638, 3562.27, "Болт M8×60 – 8.8 ISO 4014"],
  ["iso4014", {"size":"M3","l":400}, 22.2079, 2829.04, "Болт M3×400 – 8.8 ISO 4014"],
  ["iso4017", {"size":"M3","l":60}, 3.0827, 392.7, "Болт M3×60 – 8.8 ISO 4017"],
  ["iso4017", {"size":"M12","l":60}, 60.6469, 7725.72, "Болт M12×60 – 8.8 ISO 4017"],
  ["gost7798", {"size":"M12","l":60}, 64.8556, 8261.86, "Болт М12-6g×60.88 (S18) ГОСТ 7798-70"],
  ["iso4032", {"size":"M12"}, 15.315, 1950.95, "Гайка M12 – 8 ISO 4032"],
  // ГОСТ 5915-70 сверен по изданию 2010 г. 2026-12-03: s = 18 вместо 19 (приложение 2) — значения пересчитаны.
  ["gost5915", {"size":"M12"}, 15.2852, 1947.16, "Гайка М12-6Н.8 (S18) ГОСТ 5915-70"],
  ["iso4035", {"size":"M10"}, 5.777, 735.92, "Гайка M10 низкая – 04 ISO 4035"],
  // DIN 934 добавлена 2026-12-03, значения посчитаны движком manifold-3d (прежний движок её не строил).
  ["din934", {"size":"M12"}, 16.443, 2094.65, "Гайка DIN 934 – M12 – 8"],
  ["din934", {"size":"M16"}, 32.4429, 4132.85, "Гайка DIN 934 – M16 – 8"],
  ["iso4762", {"size":"M8","l":30}, 16.78, 2137.58, "Винт M8×30 – 12.9 ISO 4762"],
  ["iso7089", {"size":"M12"}, 6.1466, 783.01, "Шайба M12 – 200HV ISO 7089"],
  // Фаска c по ISO 2338 исправлена (d = 8: 1,2 → 1,6 мм) — значения пересчитаны.
  ["iso2338", {"dn":"8","l":30}, 11.3759, 1449.16, "Штифт 8m6×30 ISO 2338"],
  ["iso8734", {"dn":"6","l":30}, 6.4439, 822.98, "Штифт ISO 8734 – 6 × 30 – A – St"],
  ["iso773", {"b":"8×7","l":40}, 16.7965, 2139.68, "Шпонка A 8×7×40 ISO 773"],
  ["iso15_6000", {"size":"6205"}, 132.1725, 18480.29, "Подшипник 6205 ISO 15  (ГОСТ 8338-75: 205)"],
  ["iso15_nu", {"size":"NU206"}, 214.1898, 27223.61, "Подшипник NU206 ISO 15  (ГОСТ 8328-75, тип 2000)"],
  ["ball", {}, 2.0424, 260.85, "Шарик 7.938 G10 ISO 3290-1"],
  ["roller", {}, 4.369, 557.99, "Ролик 9×9"],
  ["iso3601", {}, 0.4767, 381.39, "Кольцо 20×2.62 ISO 3601-1"],
];

let deps: BuildDeps;

beforeAll(async () => {
  deps = { boolean: await createManifoldKernel() };
});

describe("контрольные значения", () => {
  it.each(GOLDEN)("%s %j", (id, params, mass, volume, designation) => {
    const r = buildPart(BASE_CATALOG.parts[id], params, BASE_CATALOG, deps);
    expect(r.designation).toBe(designation);
    expect(r.mass).toBeCloseTo(mass, Math.max(0, Math.floor(-Math.log10(mass * 0.002))));
    expect(r.volume).toBeCloseTo(volume, Math.max(0, Math.floor(-Math.log10(volume * 0.002))));
    // Относительное отклонение — не больше 0,2 %.
    expect(Math.abs(r.mass - mass) / mass).toBeLessThan(0.002);
    expect(Math.abs(r.volume - volume) / volume).toBeLessThan(0.002);
  });
});
