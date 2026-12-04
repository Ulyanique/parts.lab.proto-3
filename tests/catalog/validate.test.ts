import { describe, expect, it } from "vitest";
import { BASE_CATALOG, RAW_PARTS } from "@/catalog";
import { formatIssues, validatePart } from "@/catalog/schema";

const first = RAW_PARTS.iso4014;

describe("validatePart", () => {
  it("принимает все описания каталога", () => {
    const ids = Object.keys(RAW_PARTS);
    // Число деталей не фиксируется: каталог растёт (STANDARD.md, раздел о каталоге).
    expect(ids.length).toBeGreaterThanOrEqual(17);
    for (const id of ids) {
      const result = validatePart(RAW_PARTS[id]);
      expect(result.ok, `${id}: ${result.ok ? "" : formatIssues(result.issues)}`).toBe(true);
    }
  });

  it("не меняет описание и сохраняет неизвестные поля", () => {
    const result = validatePart({ ...first, futureField: { any: [1, 2] } });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.part.id).toBe("iso4014");
    expect((result.part as unknown as Record<string, unknown>).futureField).toEqual({ any: [1, 2] });
    expect(result.part.params?.length).toBe(first.params?.length);
  });

  it.each([
    ["нет id", { title: "Без имени" }, /id/],
    ["недопустимые символы в id", { id: "плохой id" }, /Идентификатор/],
    ["params не массив", { id: "x", params: { l: 1 } }, /params/],
    ["число вместо строки в выражении", { id: "x", vars: { a: { b: 1 } } }, /vars/],
    ["rowParam отсутствует в params", { id: "x", rowParam: "size", params: [{ id: "l", type: "number", default: 1 }] }, /rowParam/],
    ["дублирующийся параметр", { id: "x", params: [{ id: "l", type: "number", default: 1 }, { id: "l", type: "number", default: 2 }] }, /Дублирующийся/],
    ["неизвестный тип параметра", { id: "x", params: [{ id: "l", type: "slider", default: 1 }] }, /type/],
    ["компонент без ref и solids", { id: "x", children: [{ name: "пусто" }] }, /children\.0/],
    ["неизвестная операция тела", { id: "x", solids: [{ op: "teleport" }] }, /solids\.0/],
    ["не число и не строка", { id: "x", solids: [{ op: "sphere", r: true }] }, /solids\.0\.r/],
    ["у коробки нет размера", { id: "x", solids: [{ op: "box" }] }, /solids\.0\.size/],
  ])("отклоняет: %s", (_name, input, pattern) => {
    const result = validatePart(input);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(formatIssues(result.issues)).toMatch(pattern);
  });

  it("сообщает по-русски", () => {
    const result = validatePart({ id: "x", params: "нет" });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.issues[0].message).toMatch(/[а-яё]/i);
    expect(result.issues[0].path).toBe("params");
  });

  it("отклоняет не-объекты", () => {
    for (const input of [null, 5, "x", []]) {
      expect(validatePart(input).ok).toBe(false);
    }
  });
});

describe("formatIssues", () => {
  it("показывает не больше limit ошибок и считает остальные", () => {
    const text = formatIssues(
      [
        { path: "a", message: "1" },
        { path: "b", message: "2" },
        { path: "c", message: "3" },
      ],
      2
    );
    expect(text).toBe("a: 1; b: 2; и ещё 1");
  });
});

describe("BASE_CATALOG", () => {
  it("содержит материалы, таблицы и детали", () => {
    expect(Object.keys(BASE_CATALOG.materials)).toEqual(expect.arrayContaining(["plain", "zinc", "a2", "c1", "brass", "bearing"]));
    expect(Object.keys(BASE_CATALOG.tables.metric)).toEqual(expect.arrayContaining(["M3", "M12", "M36"]));
    expect(Object.keys(BASE_CATALOG.parts).sort()).toEqual(Object.keys(RAW_PARTS).sort());
    for (const def of Object.values(BASE_CATALOG.parts)) {
      expect(def.designation, def.id).toBeTruthy();
      expect(def.extends, def.id).toBeUndefined();
      expect(def.solids?.length || def.children?.length, def.id).toBeGreaterThan(0);
    }
  });

  it("металл отражает не меньше диэлектрика: F0 ≥ 0,04 (приём proto-2, 50dce03)", () => {
    // F0 = metalness·Y(color) + (1 − metalness)·0,04, Y — линейная яркость sRGB. Металл с F0 < 0,04
    // темнее любого пластика и при любом свете «проваливается» в чёрное (так было у чернения: 0,028).
    const lin = (h: string) => {
      const c = parseInt(h, 16) / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    };
    for (const [id, m] of Object.entries(BASE_CATALOG.materials)) {
      if ((m.metalness ?? 0) < 0.5 || !/^#[0-9a-f]{6}$/i.test(m.color ?? "")) continue;
      const c = m.color!;
      const y = 0.2126 * lin(c.slice(1, 3)) + 0.7152 * lin(c.slice(3, 5)) + 0.0722 * lin(c.slice(5, 7));
      const f0 = m.metalness! * y + (1 - m.metalness!) * 0.04;
      expect(f0, id).toBeGreaterThanOrEqual(0.04);
    }
  });

  it("плотность материалов задана в кг/м³", () => {
    for (const [id, m] of Object.entries(BASE_CATALOG.materials)) {
      expect(m.density, id).toBeGreaterThan(1000);
      expect(m.density, id).toBeLessThan(25000);
      expect(m.name, id).toBeTruthy();
    }
  });
});
