import { describe, expect, it } from "vitest";
import keymap from "../../standards/keymap.json";
import { IMPLEMENTED } from "@/app/ui/hotkeys/actions";
import { KEY_ACTIONS, matchAction, type KeyInput } from "@/app/ui/hotkeys/keymap";

const key = (code: string, k: string, extra: Partial<KeyInput> = {}): KeyInput => ({
  code,
  key: k,
  shiftKey: false,
  ctrlKey: false,
  metaKey: false,
  altKey: false,
  repeat: false,
  ...extra,
});
const id = (e: KeyInput, ids?: string[]) => matchAction(e, ids && new Set(ids))?.id;

describe("LABS: общая раскладка клавиш (UI-40, UI-41)", () => {
  it("в раскладке нет повторов: ни id, ни сочетаний клавиш (вместе с предметными)", () => {
    const all = [...keymap.actions, ...Object.values(keymap.domain).flat()] as any[];
    const ids = all.map((a) => a.id);
    expect(new Set(ids).size).toBe(ids.length);
    const chords = all.flatMap((a) => [
      ...(a.code ?? []).map((c: string) => `${a.mod ? "mod+" : ""}${c}`),
      ...(a.shiftCode ?? []).map((c: string) => `${a.mod ? "mod+" : ""}shift+${c}`),
      ...(a.key ?? []).map((k: string) => `key:${k}`),
    ]);
    expect(new Set(chords).size).toBe(chords.length);
  });

  it("физическая клавиша: работает в русской раскладке", () => {
    expect(id(key("KeyW", "ц"))).toBe("view.wire");
    expect(id(key("KeyF", "а"))).toBe("view.fit");
    expect(id(key("Home", "Home"))).toBe("view.fit");
    expect(id(key("Digit3", "3"))).toBe("view.top");
    expect(id(key("Numpad4", "4"))).toBe("view.right");
  });

  it("«/» и «?» не путаются: Shift+/ — справка, / — поиск, Shift+7 в русской раскладке — справка", () => {
    expect(id(key("Slash", "/"))).toBe("app.search");
    expect(id(key("Slash", "?", { shiftKey: true }))).toBe("app.help");
    expect(id(key("Digit7", "?", { shiftKey: true }))).toBe("app.help");
    // Символ важнее физической клавиши, даже если Shift не передан (так шлёт puppeteer).
    expect(id(key("Slash", "?"))).toBe("app.help");
    expect(id(key("Period", "."))).toBeUndefined();
  });

  it("Shift, Ctrl, Alt и автоповтор не дают ложных срабатываний", () => {
    expect(id(key("KeyW", "W", { shiftKey: true }))).toBeUndefined();
    expect(id(key("KeyW", "w", { ctrlKey: true }))).toBeUndefined();
    expect(id(key("KeyW", "w", { altKey: true }))).toBeUndefined();
    expect(id(key("KeyW", "w", { repeat: true }))).toBeUndefined();
  });

  it("сочетания с mod: Ctrl/⌘+Z — отмена, Ctrl+Y и Ctrl+Shift+Z — повтор", () => {
    expect(id(key("KeyZ", "z", { ctrlKey: true }))).toBe("edit.undo");
    expect(id(key("KeyZ", "я", { metaKey: true }))).toBe("edit.undo");
    expect(id(key("KeyY", "y", { ctrlKey: true }))).toBe("edit.redo");
    expect(id(key("KeyZ", "Z", { ctrlKey: true, shiftKey: true }))).toBe("edit.redo");
    expect(id(key("KeyZ", "z"))).toBeUndefined();
  });

  it("срабатывают только реализованные действия", () => {
    expect(id(key("KeyX", "x"), ["view.wire"])).toBeUndefined();
    expect(id(key("KeyW", "w"), ["view.wire"])).toBe("view.wire");
  });

  it("клавиши mat.lab (R, V, G) не заняты у parts.lab", () => {
    for (const code of ["KeyR", "KeyV", "KeyG"]) expect(id(key(code, code.slice(3).toLowerCase()))).toBeUndefined();
    expect(KEY_ACTIONS.some((a) => a.id.startsWith("mat."))).toBe(false);
  });

  it("реализованные действия parts.lab есть в общей раскладке", () => {
    const known = new Set(KEY_ACTIONS.map((a) => a.id));
    for (const id of IMPLEMENTED) expect(known.has(id), id).toBe(true);
  });
});
