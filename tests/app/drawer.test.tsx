// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Drawer } from "@/app/ui/layout/Drawer";
import { focusables, trapTarget } from "@/app/ui/layout/focusTrap";

/** Узкий экран: медиазапросы ширины не выполняются. */
function narrow() {
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: false, media: query, addEventListener: () => {}, removeEventListener: () => {} }));
}

function Harness() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)}>Открыть</button>
      <Drawer side="left" title="Каталог" initialFocus="input" open={open} onClose={() => setOpen(false)}>
        <input aria-label="Поиск" />
        <button>Деталь</button>
        <button disabled>Недоступно</button>
      </Drawer>
    </>
  );
}

describe("trapTarget", () => {
  const els = () => {
    const root = document.createElement("div");
    root.innerHTML = `<button>a</button><button disabled>x</button><input><div tabindex="-1">y</div><a href="#">b</a>`;
    return focusables(root);
  };

  it("выбирает только доступные с клавиатуры элементы", () => {
    expect(els().map((e) => e.tagName)).toEqual(["BUTTON", "INPUT", "A"]);
  });

  it("зацикливает Tab и Shift+Tab на краях, в середине не вмешивается", () => {
    const [a, input, link] = els();
    expect(trapTarget([a, input, link], link, false)).toBe(a);
    expect(trapTarget([a, input, link], a, true)).toBe(link);
    expect(trapTarget([a, input, link], input, false)).toBeNull();
    expect(trapTarget([a, input, link], document.body, false)).toBe(a);
    expect(trapTarget([a, input, link], document.body, true)).toBe(link);
    expect(trapTarget([], a, false)).toBeNull();
  });
});

describe("Drawer на узком экране", () => {
  beforeEach(narrow);
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("ведёт себя как модальный диалог: фокус внутрь, удержание Tab, возврат фокуса", () => {
    render(<Harness />);
    const opener = screen.getByRole("button", { name: "Открыть" });
    opener.focus();
    fireEvent.click(opener);

    const dialog = screen.getByRole("dialog", { name: "Каталог" });
    expect(dialog.getAttribute("aria-modal")).toBe("true");
    const search = screen.getByRole("textbox", { name: "Поиск" });
    expect(document.activeElement).toBe(search);

    // Последний доступный элемент — «Деталь» (кнопка закрытия идёт первой, в шапке).
    const last = screen.getByRole("button", { name: "Деталь" });
    last.focus();
    fireEvent.keyDown(last, { key: "Tab" });
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Закрыть: Каталог" }));
    fireEvent.keyDown(document.activeElement!, { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(last);

    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(opener);
  });

  it("закрытая панель недоступна и не является диалогом", () => {
    render(<Harness />);
    const panel = screen.getByRole("complementary", { hidden: true });
    expect(panel.hasAttribute("inert")).toBe(true);
    expect(panel.getAttribute("aria-modal")).toBeNull();
  });
});
