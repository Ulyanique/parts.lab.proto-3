import { describe, expect, it } from "vitest";
import { ev, ExprError, fmt, fmtNum, makeScope, num, parseExpression } from "@/engine/expr";

const scope = makeScope({ d: 12, l: 60, grade: "8.8", b: 30, title: "Болт" });

describe("ev", () => {
  it("пропускает числа, логические значения и массивы", () => {
    expect(ev(5, scope)).toBe(5);
    expect(ev(true, scope)).toBe(true);
    expect(ev(["d", 2, "l"], scope)).toEqual([12, 2, 60]);
    expect(ev(null, scope)).toBeNull();
    expect(ev(undefined, scope)).toBeUndefined();
  });

  it("понимает числовые строки как числа", () => {
    expect(ev("60", scope)).toBe(60);
    expect(ev(" 2.5 ", scope)).toBe(2.5);
  });

  it("понимает шестнадцатеричные литералы как числа", () => {
    expect(ev("0x10", scope)).toBe(16);
  });

  it("вычисляет арифметику с приоритетом операторов", () => {
    expect(ev("2 + 3 * 4", scope)).toBe(14);
    expect(ev("(2 + 3) * 4", scope)).toBe(20);
    expect(ev("d/2-0.625*0.8660254*P", makeScope({ d: 12, P: 1.75 }))).toBeCloseTo(5.0528, 4);
  });

  it("вычисляет тернарный оператор и сравнения", () => {
    const s = makeScope({ d: 12, l: 100 });
    expect(ev("l<=125 ? 2*d+6 : (l<=200 ? 2*d+12 : 2*d+25)", s)).toBe(30);
    expect(ev("l<=125 ? 2*d+6 : (l<=200 ? 2*d+12 : 2*d+25)", { ...s, l: 150 })).toBe(36);
    expect(ev("l<=125 ? 2*d+6 : (l<=200 ? 2*d+12 : 2*d+25)", { ...s, l: 250 })).toBe(49);
  });

  it("вызывает функции области видимости", () => {
    expect(ev("min(b,l)", scope)).toBe(30);
    expect(ev("max(b,l)", scope)).toBe(60);
    expect(ev("acos(0.5)", scope)).toBeCloseTo(Math.PI / 3, 12);
    expect(ev("deg(PI)", scope)).toBeCloseTo(180, 12);
    expect(ev("SQRT3", scope)).toBeCloseTo(Math.sqrt(3), 12);
    expect(ev("Number('12')", scope)).toBe(12);
  });

  it("вызывает методы из белого списка", () => {
    expect(ev("grade.replace('.','')", scope)).toBe("88");
    expect(ev("title.length", scope)).toBe(4);
    expect(ev("Math.max(1, 2)", scope)).toBe(2);
    expect(ev("[1,2,3].join('-')", scope)).toBe("1-2-3");
  });

  it("не даёт доступа к глобальному окружению", () => {
    for (const source of [
      "globalThis",
      "globalThis.process.pid",
      "window",
      "self",
      "document",
      "fetch",
      "process",
      "typeof fetch",
      "constructor",
      "prototype",
      "__proto__",
      "constructor('return 1')",
      "__proto__",
      "grade.constructor",
      "[].constructor",
      "Math.constructor",
      "grade['constructor']",
      "eval('1')",
      "Function('return 1')()",
      "new Date()",
      "1, 2",
      "(() => 1)()",
      "x = 1",
    ]) {
      expect(() => ev(source, scope), source).toThrow(ExprError);
    }
  });

  it("сообщает о неизвестной переменной и синтаксической ошибке", () => {
    expect(() => ev("unknown + 1", scope)).toThrow(/Неизвестная переменная/);
    expect(() => ev("2 +", scope)).toThrow(/Синтаксическая ошибка/);
    expect(() => ev("d()", scope)).toThrow(/не является функцией/);
  });
});

describe("num", () => {
  it("возвращает конечные числа", () => {
    expect(num("d/2", scope)).toBe(6);
  });

  it("отклоняет нечисловые и бесконечные значения", () => {
    expect(() => num("title", scope)).toThrow(ExprError);
    expect(() => num("1/0", scope)).toThrow(ExprError);
  });
});

describe("форматирование", () => {
  it("fmtNum убирает лишние нули", () => {
    expect(fmtNum(2)).toBe("2");
    expect(fmtNum(1.5)).toBe("1.5");
    expect(fmtNum(1 / 3)).toBe("0.3333");
    expect(fmtNum(1 / 3, 2)).toBe("0.33");
    expect(fmtNum(NaN)).toBe("NaN");
  });

  it("fmt подставляет выражения в шаблон", () => {
    expect(fmt("Болт {size}×{l} – {grade} ISO 4014", makeScope({ size: "M12", l: 60, grade: "8.8" }))).toBe("Болт M12×60 – 8.8 ISO 4014");
  });
});

describe("parseExpression", () => {
  it("кэширует разобранные выражения", () => {
    expect(parseExpression("d + 1")).toBe(parseExpression("d + 1"));
  });
});
