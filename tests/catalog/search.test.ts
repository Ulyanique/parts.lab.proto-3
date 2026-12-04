import { describe, expect, it } from "vitest";
import { BASE_CATALOG, filterParts, GROUP_ORDER, groupName, groupOf, groupParts } from "@/catalog";

const parts = Object.values(BASE_CATALOG.parts);
const ids = (list: { id: string }[]) => list.map((p) => p.id).sort();

describe("filterParts", () => {
  it("пустой запрос возвращает все детали", () => {
    expect(filterParts(parts, "  ")).toHaveLength(parts.length);
  });

  it("ищет по стандарту, аналогам, названию и идентификатору", () => {
    expect(ids(filterParts(parts, "ISO 4014"))).toEqual(["iso4014"]);
    expect(ids(filterParts(parts, "din 931"))).toEqual(["gost7798", "iso4014"]);
    expect(ids(filterParts(parts, "ГАЙКА"))).toEqual(["din934", "gost5915", "iso4032", "iso4035"]);
    expect(ids(filterParts(parts, "iso15_6000"))).toEqual(["iso15_6000"]);
    expect(ids(filterParts(parts, "6205"))).toEqual(["iso15_6000"]);
    expect(ids(filterParts(parts, "NU206"))).toEqual(["iso15_nu"]);
  });

  it("не находит лишнего", () => {
    expect(filterParts(parts, "DIN 999")).toEqual([]);
  });
});

describe("groupParts", () => {
  it("раскладывает по группам в заданном порядке", () => {
    const groups = groupParts(parts, GROUP_ORDER);
    expect(groups.map((g) => g.id)).toEqual(["fasteners", "bearings", "rolling", "pins", "seals"]);
    expect(groups.map((g) => g.name)).toEqual(["Крепёж", "Подшипники", "Тела качения", "Штифты и шпонки", "Уплотнения"]);
    expect(groups.reduce((n, g) => n + g.items.length, 0)).toBe(parts.length);
  });

  it("неизвестные группы — в конце", () => {
    const groups = groupParts([...parts, { id: "x", group: "mystery" }], GROUP_ORDER);
    expect(groups[groups.length - 1]).toMatchObject({ id: "mystery", name: "Пользовательские" });
    expect(groupParts([{ id: "y" }], GROUP_ORDER)).toEqual([{ id: "custom", name: "Пользовательские", items: [{ id: "y" }] }]);
  });

  it("пустые группы не показываются", () => {
    const groups = groupParts(parts.filter((p) => p.group === "bearings"), GROUP_ORDER);
    expect(groups.map((g) => g.id)).toEqual(["bearings"]);
  });
});

describe("groupOf и groupName", () => {
  it("деталь без группы попадает в пользовательские", () => {
    expect(groupOf(undefined)).toBe("custom");
    expect(groupName("custom")).toBe("Пользовательские");
    expect(groupName("fasteners")).toBe("Крепёж");
  });
});
