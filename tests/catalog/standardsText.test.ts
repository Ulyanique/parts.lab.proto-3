import { beforeAll, describe, expect, it } from "vitest";
import { BASE_CATALOG } from "@/catalog";
import { buildPart, createManifoldKernel, type BuildDeps } from "@/engine";
import { getRows } from "@/engine/params/rows";

/**
 * Проверки по текстам стандартов (папка parts.lab в Google Drive пользователя, 2026-12-03).
 * Значения ниже переписаны из стандартов, а не из каталога: тест ловит расхождение каталога с изданием.
 */

let deps: BuildDeps;
beforeAll(async () => {
  deps = { boolean: await createManifoldKernel() };
});

const build = (id: string, params: Record<string, unknown>) => buildPart(BASE_CATALOG.parts[id], params, BASE_CATALOG, deps);
const rows = (id: string) => getRows(BASE_CATALOG.parts[id], BASE_CATALOG);

describe("ГОСТ 5915-70 (изд. 2010, Изм. № 2–7)", () => {
  // Основная таблица: d → [S, m, dw min].
  const TABLE: Record<string, [number, number, number]> = {
    M3: [5.5, 2.4, 5.0], M4: [7, 3.2, 6.3], M5: [8, 4.7, 7.2], M6: [10, 5.2, 9.0], M8: [13, 6.8, 11.7],
    M10: [16, 8.4, 14.5], M12: [18, 10.8, 16.5], M14: [21, 12.8, 19.2], M16: [24, 14.8, 22.0], M18: [27, 16.4, 24.8],
    M20: [30, 18.0, 27.7], M22: [34, 19.8, 31.4], M24: [36, 21.5, 33.2], M27: [41, 23.6, 38.0], M30: [46, 25.6, 42.7],
    M36: [55, 31.0, 51.1],
  };
  // Приложение 1: теоретическая масса 1000 шт. стальных гаек исполнения 1, кг (= г на штуку).
  const MASS: Record<string, number> = {
    M3: 0.377, M4: 0.8, M5: 1.44, M6: 2.573, M8: 5.548, M10: 10.22, M12: 15.67, M14: 25.33, M16: 37.61,
    M18: 53.27, M20: 71.44, M22: 103.15, M24: 122.87, M27: 175.28, M30: 242.54, M36: 416.78,
  };

  it("типоразмеры и размеры S, m, dw совпадают с основной таблицей", () => {
    const r = rows("gost5915");
    expect(Object.keys(r).sort()).toEqual(Object.keys(TABLE).sort());
    for (const [size, [s, m, dw]] of Object.entries(TABLE)) expect({ size, s: r[size].s, m: r[size].m, dw: r[size].dw }).toEqual({ size, s, m, dw });
  });

  it("обозначение — по примеру стандарта", () => {
    expect(build("gost5915", { size: "M12", grade: "5", finish: "plain" }).designation).toBe("Гайка М12-6Н.5 (S18) ГОСТ 5915-70");
  });

  it.each(Object.entries(MASS))("%s: масса модели на 0–7 %% меньше теоретической (резьба и зенковки вычитаются)", (size, mass) => {
    const r = build("gost5915", { size, finish: "plain" });
    const delta = r.mass / mass - 1;
    expect(delta).toBeLessThan(0.005);
    expect(delta).toBeGreaterThan(-0.07);
  });
});

describe("ГОСТ 7798-70 (Изм. № 2–6)", () => {
  // Таблица 1: d → [S, k]. Скобочные (14), (18), (22) не рекомендуются; ряда (18), (22) нет и в ISO 4014.
  const TABLE: Record<string, [number, number]> = {
    M6: [10, 4], M8: [13, 5.3], M10: [16, 6.4], M12: [18, 7.5], M14: [21, 8.8], M16: [24, 10], M20: [30, 12.5],
    M24: [36, 15], M30: [46, 18.7], M36: [55, 22.5],
  };

  it("типоразмеры и размеры S, k совпадают с таблицей 1 (не с приложением 2)", () => {
    const r = rows("gost7798");
    expect(Object.keys(r).sort()).toEqual(Object.keys(TABLE).sort());
    for (const [size, [s, k]] of Object.entries(TABLE)) expect({ size, s: r[size].s, k: r[size].k }).toEqual({ size, s, k });
  });

  it("обозначение — по примеру стандарта «Болт М12-6g×60.58 (S18) ГОСТ 7798-70»", () => {
    expect(build("gost7798", { size: "M12", l: 60, grade: "5.8" }).designation).toBe("Болт М12-6g×60.58 (S18) ГОСТ 7798-70");
  });
});

describe("ISO 8734:1997", () => {
  const C: Record<string, number> = { 1: 0.2, 1.5: 0.3, 2: 0.35, 2.5: 0.4, 3: 0.5, 4: 0.63, 5: 0.8, 6: 1.2, 8: 1.6, 10: 2, 12: 2.5, 16: 3, 20: 3.5 };

  it("d и c — по таблице 1", () => {
    const r = rows("iso8734");
    expect(Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v.c]))).toEqual(Object.fromEntries(Object.entries(C).map(([k, v]) => [String(k), v])));
  });

  it("ряд длин — номинальные l таблицы 1 и шаг 20 мм свыше 100 мм", () => {
    const l = BASE_CATALOG.parts.iso8734.params!.find((p) => p.id === "l") as { series: number[] };
    expect(l.series.filter((x) => x <= 100)).toEqual([3, 4, 5, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30, 32, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90, 95, 100]);
    expect(l.series.filter((x) => x > 100).every((x) => x % 20 === 0)).toBe(true);
  });

  it.each([
    [{ dn: "6", l: 30, kind: "A" }, "Штифт ISO 8734 – 6 × 30 – A – St"],
    [{ dn: "6", l: 30, kind: "C1" }, "Штифт ISO 8734 – 6 × 30 – C1"],
  ])("обозначение по разделу 5: %j", (params, designation) => {
    expect(build("iso8734", params).designation).toBe(designation);
  });

  it("масса: цилиндр без двух фасок, материал по типу", () => {
    const a = build("iso8734", { dn: "6", l: 30, kind: "A" });
    const c1 = build("iso8734", { dn: "6", l: 30, kind: "C1" });
    // Цилиндр длиной l − 2c и два усечённых конуса фасок 45° высотой c = 1,2.
    const R = 3, c = 1.2;
    const cone = (Math.PI * c / 3) * (R * R + R * (R - c) + (R - c) ** 2);
    const volume = Math.PI * R * R * (30 - 2 * c) + 2 * cone;
    expect(a.volume / volume).toBeCloseTo(1, 2);
    expect(a.mass / c1.mass).toBeCloseTo(7830 / 7700, 3);
    expect(a.warnings).toEqual([]);
  });
});
