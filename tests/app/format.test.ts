import { describe, expect, it } from "vitest";
import { NBSP, fmtDuration, fmtFixed, fmtInt, fmtMass, fmtMassText, fmtNumber, fmtValueText, fmtVolumeCm3 } from "@/app/format";

/** Для читаемости ожиданий: неразрывные пробелы → обычные. */
const sp = (s: string) => s.replace(/\u00a0|\u202f/g, " ");

describe("форматирование по-русски (LABS UI-52, UI-53)", () => {
  it("масса: граммы и килограммы, граница после округления", () => {
    expect(fmtMass(5.126)).toEqual({ value: "5,13", unit: "г" });
    expect(fmtMass(9.996)).toEqual({ value: "10,0", unit: "г" });
    expect(fmtMass(64.94)).toEqual({ value: "64,9", unit: "г" });
    expect(fmtMass(999.94)).toEqual({ value: "999,9", unit: "г" });
    expect(fmtMass(999.96)).toEqual({ value: "1,000", unit: "кг" });
    expect(fmtMass(6205.4)).toEqual({ value: "6,205", unit: "кг" });
    expect(fmtMassText(64.94)).toBe(`64,9${NBSP}г`);
    expect(sp(fmtMassText(12_345_678))).toBe("12 345,678 кг");
  });

  it("объём в см³", () => {
    expect(fmtVolumeCm3(8263.4)).toBe("8,26");
    expect(fmtVolumeCm3(0)).toBe("0,00");
    expect(fmtVolumeCm3(-0.001)).toBe("0,00");
  });

  it("целые числа с неразрывными разрядами", () => {
    expect(sp(fmtInt(14416))).toBe("14 416");
    expect(fmtInt(999)).toBe("999");
  });

  it("числа без лишних нулей и значения из движка", () => {
    expect(fmtNumber(1.25)).toBe("1,25");
    expect(fmtNumber(30)).toBe("30");
    expect(fmtFixed(Number.NaN, 2)).toBe("—");
    expect(fmtValueText("12.5")).toBe("12,5");
    expect(fmtValueText("—")).toBe("—");
    expect(fmtValueText("M12×1.25")).toBe("M12×1.25");
  });

  it("время построения", () => {
    expect(fmtDuration(277.4)).toBe(`277${NBSP}мс`);
    expect(fmtDuration(8841)).toBe(`8,8${NBSP}с`);
  });
});
