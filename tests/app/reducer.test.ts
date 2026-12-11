import { describe, expect, it } from "vitest";
import { DEFAULT_PART } from "@/catalog";
import type { PartDef } from "@/engine";
import { initialState, reduce } from "@/app/store/reducer";
import type { Action, AppState } from "@/app/store/types";

const run = (state: AppState, ...actions: Action[]) => actions.reduce(reduce, state);
const part = (id: string): PartDef => ({ id, solids: [{ op: "box", size: [1, 1, 1] }] });

describe("reducer", () => {
  it("начальное состояние: деталь по умолчанию, вкладка параметров", () => {
    expect(initialState).toEqual({
      partId: DEFAULT_PART,
      params: {},
      custom: {},
      overrides: {},
      materials: {},
      query: "",
      tab: "params",
      view: { wire: false, rotate: false, explode: 0 },
      panel: null,
    });
  });

  it("addMaterial принимает только ключи user.…, removeMaterial снимает материал с параметров", () => {
    const oak = { name: "Дуб", density: 720, color: "#98673b" };
    const added = run(
      initialState,
      { type: "addMaterial", key: "user.wood.oak", def: oak },
      { type: "addMaterial", key: "zinc", def: oak },
      { type: "setParam", partId: "iso4017", paramId: "finish", value: "user.wood.oak" },
      { type: "setParam", partId: "iso4017", paramId: "l", value: 40 },
      { type: "setParam", partId: "iso4032", paramId: "finish", value: "user.wood.oak" }
    );
    expect(added.materials).toEqual({ "user.wood.oak": oak });
    const removed = reduce(added, { type: "removeMaterial", key: "user.wood.oak" });
    expect(removed.materials).toEqual({});
    expect(removed.params).toEqual({ iso4017: { l: 40 } });
    expect(reduce(removed, { type: "removeMaterial", key: "user.wood.oak" })).toBe(removed);
  });

  it("openLink выбирает деталь и заменяет её параметры заданными в ссылке", () => {
    const edited = run(initialState, { type: "setParam", partId: "iso4032", paramId: "grade", value: "10" });
    const opened = reduce(edited, { type: "openLink", partId: "iso4032", params: { size: "M16" } });
    expect(opened.partId).toBe("iso4032");
    expect(opened.params.iso4032).toEqual({ size: "M16" });
    // Ссылка без параметров — деталь по умолчанию, без старых правок.
    expect(reduce(edited, { type: "openLink", partId: "iso4032", params: {} }).params.iso4032).toBeUndefined();
  });

  it("setPanel открывает и закрывает выдвижную панель, выбор детали закрывает каталог", () => {
    const open = reduce(initialState, { type: "setPanel", panel: "catalog" });
    expect(open.panel).toBe("catalog");
    expect(reduce(open, { type: "setPanel", panel: "catalog" })).toBe(open);
    expect(reduce(open, { type: "selectPart", id: "iso4032" })).toMatchObject({ partId: "iso4032", panel: null });
    expect(reduce(open, { type: "selectPart", id: initialState.partId }).panel).toBeNull();
    const inspector = reduce(initialState, { type: "setPanel", panel: "inspector" });
    expect(reduce(inspector, { type: "selectPart", id: "iso4032" }).panel).toBe("inspector");
  });

  it("selectPart меняет деталь и не создаёт новое состояние для той же", () => {
    const next = reduce(initialState, { type: "selectPart", id: "iso4032" });
    expect(next.partId).toBe("iso4032");
    expect(reduce(next, { type: "selectPart", id: "iso4032" })).toBe(next);
  });

  it("setParam хранит значения по деталям", () => {
    const s = run(
      initialState,
      { type: "setParam", partId: "iso4014", paramId: "l", value: 80 },
      { type: "setParam", partId: "iso4014", paramId: "size", value: "M16" },
      { type: "setParam", partId: "iso4032", paramId: "size", value: "M10" }
    );
    expect(s.params).toEqual({ iso4014: { l: 80, size: "M16" }, iso4032: { size: "M10" } });
    expect(reduce(s, { type: "setParam", partId: "iso4014", paramId: "l", value: 80 })).toBe(s);
  });

  it("resetParams удаляет параметры детали", () => {
    const s = run(
      initialState,
      { type: "setParam", partId: "iso4014", paramId: "l", value: 80 },
      { type: "setParam", partId: "iso4032", paramId: "size", value: "M10" },
      { type: "resetParams", partId: "iso4014" }
    );
    expect(s.params).toEqual({ iso4032: { size: "M10" } });
    expect(reduce(s, { type: "resetParams", partId: "iso4014" })).toBe(s);
  });

  it("setQuery, setTab и setView", () => {
    const s = run(
      initialState,
      { type: "setQuery", query: "гайка" },
      { type: "setTab", tab: "bom" },
      { type: "setView", view: { wire: true } },
      { type: "setView", view: { explode: 0.5 } }
    );
    expect(s).toMatchObject({ query: "гайка", tab: "bom", view: { wire: true, rotate: false, explode: 0.5 } });
  });

  it("importParts добавляет детали, выбирает первую и восстанавливает параметры", () => {
    const s = run(
      initialState,
      { type: "setParam", partId: "mybox", paramId: "w", value: 1 },
      { type: "importParts", parts: [part("mybox"), part("mycyl")], params: { w: 10 } }
    );
    expect(Object.keys(s.custom)).toEqual(["mybox", "mycyl"]);
    expect(s.partId).toBe("mybox");
    expect(s.tab).toBe("params");
    expect(s.params.mybox).toEqual({ w: 10 });
  });

  it("removePart удаляет деталь, её правки и параметры", () => {
    const s = run(
      initialState,
      { type: "importParts", parts: [part("mybox")] },
      { type: "setOverride", id: "mybox", def: part("mybox") },
      { type: "setParam", partId: "mybox", paramId: "w", value: 3 },
      { type: "removePart", id: "mybox" }
    );
    expect(s).toMatchObject({ custom: {}, overrides: {}, params: {}, partId: DEFAULT_PART });
  });

  it("removePart чужой детали не меняет выбор", () => {
    const s = run(initialState, { type: "selectPart", id: "iso4032" }, { type: "removePart", id: "mybox" });
    expect(s.partId).toBe("iso4032");
  });

  it("setOverride и clearOverride", () => {
    const s = reduce(initialState, { type: "setOverride", id: "iso4014", def: part("iso4014") });
    expect(s.overrides.iso4014).toEqual(part("iso4014"));
    const cleared = reduce(s, { type: "clearOverride", id: "iso4014" });
    expect(cleared.overrides).toEqual({});
    expect(reduce(cleared, { type: "clearOverride", id: "iso4014" })).toBe(cleared);
  });

  it("hydrate объединяет сохранённое состояние", () => {
    const s = reduce(initialState, { type: "hydrate", state: { partId: "iso4032", params: { iso4032: { size: "M10" } } } });
    expect(s).toMatchObject({ partId: "iso4032", params: { iso4032: { size: "M10" } }, tab: "params" });
  });

  it("неизвестное действие оставляет состояние без изменений", () => {
    expect(reduce(initialState, { type: "nope" } as unknown as Action)).toBe(initialState);
  });
});
