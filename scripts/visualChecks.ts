/**
 * Проверки визуального теста, общие для лабораторий LABS (QA-06…QA-08 в standards/quality.md):
 *  - доступность по axe-core (WCAG 2.1 A/AA) — нарушения «serious» и «critical» роняют проверку;
 *  - соответствие токенам LABS: каждый видимый цвет, скругление и высота кнопки берутся из
 *    standards/tokens/tokens.json — копия токенов в репозитории ничего не стоит, если интерфейс их не использует;
 *  - сравнение снимка интерфейса с эталоном (pixelmatch). Сцена WebGL и градиент вьюпорта скрыты: сцену рисует
 *    SwiftShader, и пиксели 3D зависят от версии браузера; интерфейс вокруг рисуется детерминированно.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import pixelmatch from "pixelmatch";
import { PNG } from "pngjs";
import type { Page } from "puppeteer-core";

const root = join(import.meta.dirname, "..");
const require = createRequire(import.meta.url);

/* ------------------------------ токены ------------------------------ */

interface Token {
  $value: string;
  $extensions?: Record<string, string>;
}
interface Tokens {
  color: Record<string, Token>;
  radius: Record<string, Token>;
  size: Record<string, Token>;
}

export interface TokenSpec {
  /** Цвета темы как "r,g,b" (альфа не учитывается: полупрозрачные варианты токена допустимы). */
  colors: string[];
  /** Допустимые скругления, px: 0, токен radius.control и «круг/пилюля» (≥ половины высоты). */
  radii: number[];
  /** Допустимые высоты кнопок, px: size.control, field, header, touch. */
  heights: number[];
}

export function tokenSpec(theme: "dark" | "light"): TokenSpec {
  const t = JSON.parse(readFileSync(join(root, "standards/tokens/tokens.json"), "utf8")) as Tokens;
  const hex = (v: string) => {
    const h = v.replace("#", "");
    return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)).join(",");
  };
  const colors = Object.values(t.color).map((c) => hex(theme === "light" ? (c.$extensions?.["lab.light"] ?? c.$value) : c.$value));
  // Чёрный и белый — для теней, затемнения и текста на акценте в другой теме.
  colors.push("0,0,0", "255,255,255");
  const px = (v: string) => parseFloat(v);
  return {
    colors: [...new Set(colors)],
    radii: [0, ...Object.values(t.radius).map((r) => px(r.$value))],
    heights: ["control", "field", "header", "touch"].map((k) => px(t.size[k].$value)),
  };
}

export interface TokenReport {
  colors: string[];
  radii: string[];
  heights: string[];
}

/**
 * Обход видимых элементов в странице. Цвет считается «из токена», если RGB совпадает с цветом
 * темы с допуском ±2 на канал (округление при смешивании альфы браузером).
 */
export function checkTokens(page: Page, spec: TokenSpec, touch: boolean): Promise<TokenReport> {
  return page.evaluate(
    (s: TokenSpec, isTouch: boolean) => {
      const palette = s.colors.map((c) => c.split(",").map(Number));
      const rgb = (v: string): number[] | null => {
        const m = v.match(/rgba?\(([^)]+)\)/);
        if (!m) return null;
        const p = m[1].split(/[\s,/]+/).filter(Boolean).map(Number);
        if (p.length > 3 && p[3] === 0) return null; // прозрачный
        return p.slice(0, 3);
      };
      const inPalette = (c: number[]) => palette.some((p) => Math.abs(p[0] - c[0]) <= 2 && Math.abs(p[1] - c[1]) <= 2 && Math.abs(p[2] - c[2]) <= 2);
      const label = (el: Element) => {
        const text = (el.getAttribute("aria-label") ?? el.textContent ?? "").trim().slice(0, 20);
        return `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ""}「${text}」`;
      };
      const colors = new Map<string, string>();
      const radii = new Map<string, string>();
      const heights = new Map<string, string>();
      for (const el of document.querySelectorAll("body *")) {
        // svg/canvas — графика; [data-content-color] — фон из данных (образец материала), не из темы.
        if (el.closest("svg") || el.tagName === "CANVAS") continue;
        const content = el.hasAttribute("data-content-color");
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        if (r.width === 0 || r.height === 0 || cs.visibility === "hidden" || cs.display === "none" || el.closest("[inert]")) continue;
        const ownText = [...el.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.textContent!.trim());
        const probes: [string, string][] = content ? [] : [["background-color", cs.backgroundColor]];
        if (ownText) probes.push(["color", cs.color]);
        for (const side of ["top", "right", "bottom", "left"] as const) {
          if (parseFloat(cs.getPropertyValue(`border-${side}-width`)) > 0 && cs.getPropertyValue(`border-${side}-style`) !== "none") {
            probes.push([`border-${side}-color`, cs.getPropertyValue(`border-${side}-color`)]);
          }
        }
        if (cs.outlineStyle !== "none" && parseFloat(cs.outlineWidth) > 0) probes.push(["outline-color", cs.outlineColor]);
        for (const [prop, value] of probes) {
          const c = rgb(value);
          if (c && !inPalette(c)) colors.set(`${prop} ${value}`, label(el));
        }
        const radius = parseFloat(cs.borderTopLeftRadius);
        if (radius > 0 && !s.radii.includes(radius) && radius < Math.min(r.width, r.height) / 2 - 0.5) {
          radii.set(`${radius}px`, label(el));
        }
        if (el.tagName === "BUTTON" && !isTouch) {
          const h = Math.round(r.height);
          // Кнопки-строки списков (несколько строк текста) и иконки внутри полей — не элементы управления по высоте.
          if (!s.heights.includes(h) && h < 40 && !el.closest("li,[role=option],[role=listbox]")) heights.set(`${h}px`, label(el));
        }
      }
      const fmt = (m: Map<string, string>) => [...m].slice(0, 8).map(([k, v]) => `${k} — ${v}`);
      return { colors: fmt(colors), radii: fmt(radii), heights: fmt(heights) };
    },
    spec,
    touch,
  );
}

/* ------------------------------ axe-core ------------------------------ */

interface AxeViolation {
  id: string;
  impact: string | null;
  help: string;
  nodes: { target: string[] }[];
}

const axeSource = readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");

/** Нарушения WCAG 2.1 A/AA с серьёзностью serious/critical: «правило — где (сколько)». */
export async function checkA11y(page: Page): Promise<string[]> {
  await page.addScriptTag({ content: axeSource });
  const violations = (await page.evaluate(async () => {
    const axe = (window as unknown as { axe: { run: (ctx: unknown, opts: unknown) => Promise<{ violations: unknown[] }> } }).axe;
    const res = await axe.run(document, {
      runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] },
      resultTypes: ["violations"],
    });
    return res.violations;
  })) as AxeViolation[];
  return violations
    .filter((v) => v.impact === "serious" || v.impact === "critical")
    .map((v) => `${v.id} (${v.help}): ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join("; ")}${v.nodes.length > 3 ? ` и ещё ${v.nodes.length - 3}` : ""}`);
}

/* ------------------------------ эталоны ------------------------------ */

export const BASELINE_DIR = join(root, "tests/visual-baseline");
/** Доля отличающихся пикселей интерфейса, после которой снимок считается изменённым. */
export const MAX_DIFF_SHARE = 0.002;

export type BaselineResult =
  | { status: "ok" | "updated" | "created" | "missing"; share: number }
  | { status: "changed"; share: number; diff: string };

/**
 * Режим эталонов: `compare` — только сравнить, отсутствующий эталон — провал (CI: эталон
 * обязан быть в репозитории, иначе проверка молча «создаёт» его и ничего не сравнивает);
 * `create` — создать недостающие (локально); `update` — перезаписать все. Приём parts.lab.proto-2.
 */
export type BaselineMode = "compare" | "create" | "update";

/**
 * Снимок без сцены WebGL сравнивается с эталоном tests/visual-baseline/<name>.png.
 * `update` — перезаписать эталон (после намеренного изменения интерфейса).
 */
export async function compareBaseline(page: Page, name: string, outDir: string, mode: BaselineMode): Promise<BaselineResult> {
  // Градиент фона вьюпорта — часть сцены и плохо сжимается в PNG; в эталоне он заменён ровным цветом.
  // [data-volatile] — значения, которые меняются от запуска к запуску (время построения).
  const style = await page.addStyleTag({
    content: [
      "[data-viewport-state] canvas { visibility: hidden !important }",
      "[data-viewport-state] { background: var(--lab-color-viewport-mid) !important }",
      "[data-volatile] { visibility: hidden !important }",
    ].join("\n"),
  });
  // Каретка и анимации не должны попадать в эталон.
  const calm = await page.addStyleTag({ content: "*, *::before, *::after { caret-color: transparent !important; transition: none !important; animation: none !important }" });
  const shot = PNG.sync.read(Buffer.from(await page.screenshot({ type: "png" })));
  await page.evaluate((a: Element, b: Element) => (a.remove(), b.remove()), style, calm);

  const file = join(BASELINE_DIR, `${name}.png`);
  if (mode === "update" || (mode === "create" && !existsSync(file))) {
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, PNG.sync.write(shot));
    return { status: mode === "update" ? "updated" : "created", share: 0 };
  }
  if (!existsSync(file)) return { status: "missing", share: 0 };
  const base = PNG.sync.read(readFileSync(file));
  if (base.width !== shot.width || base.height !== shot.height) {
    return { status: "changed", share: 1, diff: `размер ${shot.width}×${shot.height} вместо ${base.width}×${base.height}` };
  }
  const diff = new PNG({ width: base.width, height: base.height });
  const n = pixelmatch(base.data, shot.data, diff.data, base.width, base.height, { threshold: 0.1 });
  const share = n / (base.width * base.height);
  if (share <= MAX_DIFF_SHARE) return { status: "ok", share };
  const diffFile = join(outDir, `${name}.diff.png`);
  writeFileSync(diffFile, PNG.sync.write(diff));
  return { status: "changed", share, diff: diffFile };
}
