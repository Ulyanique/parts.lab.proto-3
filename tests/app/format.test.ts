import { describe, expect, it } from "vitest";
import { fmtDuration, fmtInt, fmtMass, fmtMassText, fmtVolumeCm3 } from "@/app/format";

describe("форматирование", () => {
  it("масса: граммы и килограммы", () => {
    expect(fmtMass(5.126)).toEqual({ value: "5.13", unit: "г" });
    expect(fmtMass(64.94)).toEqual({ value: "64.9", unit: "г" });
    expect(fmtMass(999.96)).toEqual({ value: "1000.0", unit: "г" });
    expect(fmtMass(6205.4)).toEqual({ value: "6.205", unit: "кг" });
    expect(fmtMassText(64.94)).toBe("64.9 г");
    expect(fmtMassText(6205.4)).toBe("6.205 кг");
  });

  it("объём в см³", () => {
    expect(fmtVolumeCm3(8263.4)).toBe("8.26");
    expect(fmtVolumeCm3(0)).toBe("0.00");
  });

  it("целые числа с разрядами", () => {
    // Разряды отделяются неразрывным пробелом.
    expect(fmtInt(14416).replace(/\u00a0/g, " ")).toBe("14 416");
    expect(fmtInt(999)).toBe("999");
  });

  it("время построения", () => {
    expect(fmtDuration(277.4)).toBe("277 мс");
    expect(fmtDuration(8841)).toBe("8.8 с");
  });
});
