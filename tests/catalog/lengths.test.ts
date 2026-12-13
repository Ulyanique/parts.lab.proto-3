import { describe, expect, it } from "vitest";
import { BASE_CATALOG } from "@/catalog";
import { buildScope, describeParams, getRows, resolveParams } from "@/engine";

// Стандартный диапазон длин (stdMin…stdMax) против ряда и умолчаний. Повод — находка
// parts.lab.proto-2: у ISO 4014 M8 длина по умолчанию 30 лежала вне ряда стандарта (lmin = 40),
// и деталь «по умолчанию» оказывалась нестандартной. Проверяется каждая строка таблицы.

interface Case {
  part: string;
  param: string;
  row: string | undefined;
}

function cases(): Case[] {
  const out: Case[] = [];
  for (const [id, def] of Object.entries(BASE_CATALOG.parts)) {
    for (const p of def.params ?? []) {
      if (p.stdMin === undefined && p.stdMax === undefined) continue;
      const rows = def.rowParam ? Object.keys(getRows(def, BASE_CATALOG)) : [undefined];
      for (const row of rows) out.push({ part: id, param: p.id, row });
    }
  }
  return out;
}

function describeAt(part: string, row: string | undefined, param: string, value?: number) {
  const def = BASE_CATALOG.parts[part];
  const user = { ...(row && def.rowParam ? { [def.rowParam]: row } : {}), ...(value !== undefined ? { [param]: value } : {}) };
  const params = resolveParams(def, user, BASE_CATALOG);
  return describeParams(def, params, buildScope(def, params, BASE_CATALOG), BASE_CATALOG).find((d) => d.id === param)!;
}

describe("стандартные диапазоны длин", () => {
  const all = cases();

  it("диапазоны заданы хотя бы у болтов, винтов, штифтов и шпонок", () => {
    expect(new Set(all.map((c) => c.part))).toEqual(new Set(["gost7798", "iso2338", "iso4014", "iso4017", "iso4762", "iso773"]));
  });

  it.each(all.map((c) => [`${c.part} ${c.row ?? ""} ${c.param}`, c] as const))("%s: stdMin ≤ stdMax, внутри min…max, в диапазоне есть значения ряда", (_, c) => {
    const d = describeAt(c.part, c.row, c.param);
    expect(d.stdMin, "stdMin вычисляется").toBeTypeOf("number");
    expect(d.stdMax, "stdMax вычисляется").toBeTypeOf("number");
    expect(d.stdMin!).toBeLessThanOrEqual(d.stdMax!);
    // Ввод в форме ограничен min…max: стандартный диапазон обязан в него помещаться.
    if (d.min !== undefined) expect(d.stdMin!).toBeGreaterThanOrEqual(d.min);
    if (d.max !== undefined) expect(d.stdMax!).toBeLessThanOrEqual(d.max);
    if (d.series) {
      expect(d.series.filter((v) => v >= d.stdMin! && v <= d.stdMax!).length, "значений ряда в диапазоне").toBeGreaterThan(0);
    }
  });

  it.each([...new Set(all.map((c) => `${c.part}|${c.param}`))])("%s: значение по умолчанию — стандартное у строки по умолчанию", (key) => {
    const [part, param] = key.split("|");
    const d = describeAt(part, undefined, param);
    expect(d.value).toBeGreaterThanOrEqual(d.stdMin!);
    expect(d.value).toBeLessThanOrEqual(d.stdMax!);
    if (d.series) expect(d.series).toContain(d.value);
  });
});
