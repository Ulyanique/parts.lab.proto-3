import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (p: string) => readFileSync(p, "utf8");
const tokens = JSON.parse(read("standards/tokens/tokens.json"));
const css = read("standards/tokens/tokens.css");
const tailwind = read("standards/tokens/tailwind.css");

describe("LABS: токены и сборка стандарта", () => {
  it("стандарт согласован: сгенерированные файлы и manifest.json актуальны, контраст AA", () => {
    expect(() => execFileSync(process.execPath, ["standards/tools/build.mjs"], { stdio: "pipe" })).not.toThrow();
  });

  it("каждый цвет есть в обеих темах и в привязке к Tailwind", () => {
    for (const [name, t] of Object.entries<any>(tokens.color)) {
      expect(css).toContain(`--lab-color-${name}: ${t.$value};`);
      expect(css).toContain(`--lab-color-${name}: ${t.$extensions["lab.light"]};`);
      expect(tailwind).toContain(`--color-${name}: var(--lab-color-${name});`);
    }
  });

  it("приложение подключает токены и не держит своих цветов (UI-01)", () => {
    const index = read("src/index.css");
    expect(index).toContain('@import "../standards/tokens/tokens.css"');
    expect(index).toContain('@import "../standards/tokens/tailwind.css"');
    expect(index).not.toMatch(/#[0-9a-f]{3,8}\b/i);
  });

  it("версия стандарта одна в README, build.mjs и manifest.json", () => {
    const manifest = JSON.parse(read("standards/manifest.json"));
    expect(read("standards/README.md")).toContain(`Версия ${manifest.version}`);
    expect(read("standards/tools/build.mjs")).toContain(`VERSION = "${manifest.version}"`);
  });
});
