// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_PART, RAW_PARTS } from "@/catalog";
import type { PartDef } from "@/engine";
import { loadWorkspace, saveWorkspace } from "@/app/store/persistence";

const KEY = "partgen.workspace.v1";
const box: PartDef = { id: "mybox", title: "Коробка", designation: "Коробка", solids: [{ op: "box", size: [1, 2, 3] }] };

afterEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
});

describe("рабочее место в localStorage", () => {
  it("сохраняет и читает выбранную деталь, параметры, импорт и правки", () => {
    saveWorkspace({
      partId: "mybox",
      params: { iso4014: { l: 80, size: "M16" } },
      custom: { mybox: box },
      overrides: { iso4014: { ...RAW_PARTS.iso4014, title: "Особый" } },
      materials: {},
    });
    const loaded = loadWorkspace();
    expect(loaded.partId).toBe("mybox");
    expect(loaded.params).toEqual({ iso4014: { l: 80, size: "M16" } });
    expect(loaded.custom?.mybox.title).toBe("Коробка");
    expect(loaded.overrides?.iso4014.title).toBe("Особый");
  });

  it("импортированные материалы: сохраняются только ключи user.… с плотностью и цветом", () => {
    const oak = { name: "Дуб", density: 720, color: "#98673b", metalness: 0, roughness: 0.632 };
    localStorage.setItem(
      "partgen.workspace.v1",
      JSON.stringify({
        materials: {
          "user.wood.oak": oak,
          zinc: { name: "Подмена", density: 1, color: "#000000" },
          "user.no-density": { name: "Без плотности", color: "#ffffff" },
          "user.bad-color": { name: "Цвет", density: 1000, color: "red" },
          "user.bad-range": { name: "Ирис", density: 1000, color: "#ffffff", iridescence: 5 },
        },
      })
    );
    expect(loadWorkspace().materials).toEqual({ "user.wood.oak": oak });
  });

  it("пустое хранилище — состояние по умолчанию", () => {
    expect(loadWorkspace()).toEqual({});
  });

  it("повреждённый JSON не ломает запуск", () => {
    localStorage.setItem(KEY, "{ не json");
    expect(loadWorkspace()).toEqual({});
    localStorage.setItem(KEY, JSON.stringify([1, 2]));
    expect(loadWorkspace()).toEqual({});
  });

  it("отбрасывает описания, не прошедшие проверку, и чужие id", () => {
    localStorage.setItem(
      KEY,
      JSON.stringify({
        custom: { mybox: box, broken: { id: "broken", solids: "нет" }, other: box },
        overrides: { iso4014: { id: "iso4014", params: 5 } },
      })
    );
    const loaded = loadWorkspace();
    expect(Object.keys(loaded.custom ?? {})).toEqual(["mybox"]);
    expect(loaded.overrides).toEqual({});
  });

  it("отбрасывает непримитивные значения параметров", () => {
    localStorage.setItem(KEY, JSON.stringify({ params: { iso4014: { l: 80, bad: { x: 1 }, arr: [1] }, iso4032: "нет" } }));
    expect(loadWorkspace().params).toEqual({ iso4014: { l: 80 } });
  });

  it("неизвестная деталь заменяется деталью по умолчанию", () => {
    localStorage.setItem(KEY, JSON.stringify({ partId: "nope" }));
    expect(loadWorkspace().partId).toBe(DEFAULT_PART);
    localStorage.setItem(KEY, JSON.stringify({ partId: 5 }));
    expect(loadWorkspace().partId).toBe(DEFAULT_PART);
  });

  it("деталь с неразрешимым наследованием не попадает в сохранённое состояние", () => {
    localStorage.setItem(KEY, JSON.stringify({ partId: "bad", custom: { bad: { id: "bad", extends: "nope" } } }));
    const loaded = loadWorkspace();
    expect(loaded.custom).toEqual({});
    expect(loaded.partId).toBe(DEFAULT_PART);
  });

  it("ошибки хранилища не прерывают работу", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("QuotaExceededError");
    });
    expect(() => saveWorkspace({ partId: DEFAULT_PART, params: {}, custom: {}, overrides: {}, materials: {} })).not.toThrow();

    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("SecurityError");
    });
    expect(loadWorkspace()).toEqual({});
  });
});
