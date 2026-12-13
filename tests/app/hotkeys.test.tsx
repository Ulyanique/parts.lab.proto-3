// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { HelpDialog } from "@/app/ui/hotkeys/HelpDialog";
import { isTypingTarget } from "@/app/ui/hotkeys/keymap";
import { useHotkeys, type HotkeyHandlers } from "@/app/ui/hotkeys/useHotkeys";

function Harness({ handlers }: { handlers: HotkeyHandlers }) {
  useHotkeys(handlers);
  return (
    <>
      <input aria-label="Поле" />
      <input aria-label="Флажок" type="checkbox" />
      <div aria-label="Редактор" contentEditable suppressContentEditableWarning />
      <button>Кнопка</button>
    </>
  );
}

afterEach(cleanup);

describe("useHotkeys (LABS UI-41)", () => {
  it("вызывает обработчик реализованного действия и гасит событие", () => {
    const wire = vi.fn();
    render(<Harness handlers={{ "view.wire": wire }} />);
    const ev = new KeyboardEvent("keydown", { code: "KeyW", key: "ц", bubbles: true, cancelable: true });
    window.dispatchEvent(ev);
    expect(wire).toHaveBeenCalledOnce();
    expect(ev.defaultPrevented).toBe(true);
  });

  it("не перехватывает ввод в полях, но работает с флажков и кнопок", () => {
    const wire = vi.fn();
    render(<Harness handlers={{ "view.wire": wire }} />);
    fireEvent.keyDown(screen.getByLabelText("Поле"), { code: "KeyW", key: "w" });
    expect(wire).not.toHaveBeenCalled();
    fireEvent.keyDown(screen.getByLabelText("Флажок"), { code: "KeyW", key: "w" });
    fireEvent.keyDown(screen.getByText("Кнопка"), { code: "KeyW", key: "w" });
    expect(wire).toHaveBeenCalledTimes(2);
  });

  it("не трогает нереализованные действия и Esc", () => {
    const wire = vi.fn();
    render(<Harness handlers={{ "view.wire": wire }} />);
    const x = new KeyboardEvent("keydown", { code: "KeyX", key: "x", cancelable: true });
    const esc = new KeyboardEvent("keydown", { code: "Escape", key: "Escape", cancelable: true });
    window.dispatchEvent(x);
    window.dispatchEvent(esc);
    expect(x.defaultPrevented).toBe(false);
    expect(esc.defaultPrevented).toBe(false);
  });

  it("isTypingTarget: поля, textarea, contenteditable — да; кнопки, флажки, null — нет", () => {
    render(<Harness handlers={{}} />);
    expect(isTypingTarget(screen.getByLabelText("Поле"))).toBe(true);
    expect(isTypingTarget(screen.getByLabelText("Флажок"))).toBe(false);
    expect(isTypingTarget(screen.getByText("Кнопка"))).toBe(false);
    expect(isTypingTarget(null)).toBe(false);
  });
});

describe("HelpDialog (LABS UI-42)", () => {
  it("показывает только реализованные действия из общей раскладки", () => {
    render(<HelpDialog open onClose={() => {}} ids={new Set(["view.wire", "app.help"])} />);
    expect(screen.getByText("Каркас")).toBeTruthy();
    expect(screen.getByText("Справка по клавишам")).toBeTruthy();
    expect(screen.queryByText("Сечение")).toBeNull();
  });
});
