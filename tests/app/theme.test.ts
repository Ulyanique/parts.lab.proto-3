// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { THEME_KEY, applyTheme, nextTheme, readTheme, writeTheme } from "@/app/ui/theme/theme";

const mem = (init: Record<string, string> = {}) => {
  const data = { ...init };
  return { getItem: (k: string) => data[k] ?? null, setItem: (k: string, v: string) => void (data[k] = v), data };
};

describe("тема (LABS UI-02)", () => {
  it("общий ключ lab.theme; неизвестное значение и сбой хранилища — «система»", () => {
    expect(THEME_KEY).toBe("lab.theme");
    expect(readTheme(mem({ "lab.theme": "light" }))).toBe("light");
    expect(readTheme(mem({ "lab.theme": "sepia" }))).toBe("system");
    expect(readTheme({ getItem: () => { throw new Error("denied"); } })).toBe("system");
    const s = mem();
    writeTheme("dark", s);
    expect(s.data["lab.theme"]).toBe("dark");
    expect(() => writeTheme("dark", { setItem: () => { throw new Error("quota"); } })).not.toThrow();
  });

  it("data-theme на <html>: у «система» атрибута нет; круг система → тёмная → светлая", () => {
    applyTheme("light");
    expect(document.documentElement.dataset.theme).toBe("light");
    applyTheme("system");
    expect(document.documentElement.hasAttribute("data-theme")).toBe(false);
    expect([nextTheme("system"), nextTheme("dark"), nextTheme("light")]).toEqual(["dark", "light", "system"]);
  });

  it("скрипт до первой отрисовки в index.html читает тот же ключ", () => {
    const html = readFileSync("index.html", "utf8");
    expect(html).toContain(`localStorage.getItem("${THEME_KEY}")`);
    expect(html).toContain('setAttribute("data-theme", t)');
  });
});
