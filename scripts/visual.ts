/**
 * Визуальная проверка собранного приложения портативным Chromium (@sparticuz/chromium):
 * скриншоты на типовых экранах и автоматические проверки раскладки.
 *
 *   npm run build && npm run visual            # скриншоты в .visual/ (не коммитятся)
 *   npm run visual -- --out /tmp/shots         # другой каталог
 *
 * Проверяется на каждом экране:
 *  - нет ошибок JavaScript на странице, ошибок компиляции шейдеров (console.error от three.js)
 *    и предупреждений three.js об устаревших свойствах;
 *  - сцена (canvas) отрисована и занимает место;
 *  - ни один видимый элемент не выходит за правый край экрана (нет горизонтальной прокрутки);
 *  - на сенсорных экранах видимые кнопки не ниже 44 px (зона касания).
 * Код выхода ненулевой, если хоть одна проверка не прошла.
 */
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { preview } from "vite";

// Вне AWS Lambda пакет не распаковывает свои библиотеки (libnspr4 и др.), пока не увидит
// переменную среды Lambda. Задаётся до импорта пакета.
process.env.AWS_LAMBDA_JS_RUNTIME ??= "nodejs22.x";
const { default: chromium } = await import("@sparticuz/chromium");
const { default: puppeteer } = await import("puppeteer-core");

interface Screen {
  name: string;
  width: number;
  height: number;
  touch: boolean;
}

const SCREENS: Screen[] = [
  { name: "phone-360x780", width: 360, height: 780, touch: true },
  { name: "phone-landscape-780x360", width: 780, height: 360, touch: true },
  { name: "tablet-768x1024", width: 768, height: 1024, touch: true },
  { name: "laptop-1024x768", width: 1024, height: 768, touch: false },
  { name: "desktop-1440x900", width: 1440, height: 900, touch: false },
  { name: "desktop-1920x1080", width: 1920, height: 1080, touch: false },
];

const outIndex = process.argv.indexOf("--out");
const outDir = outIndex > 0 ? process.argv[outIndex + 1] : join(import.meta.dirname, "..", ".visual");
mkdirSync(outDir, { recursive: true });

const server = await preview({ preview: { port: 0, host: "127.0.0.1" }, logLevel: "silent" });
const url = server.resolvedUrls?.local[0];
if (!url) throw new Error("vite preview не запустился (сначала выполните npm run build)");

const browser = await puppeteer.launch({ args: chromium.args, executablePath: await chromium.executablePath(), headless: true });
const failures: string[] = [];

try {
  for (const screen of SCREENS) {
    const page = await browser.newPage();
    // tsx (esbuild, keepNames) оборачивает функции в __name(); в странице такой функции нет.
    await page.evaluateOnNewDocument("globalThis.__name = (fn) => fn");
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e instanceof Error ? e.message : String(e)));
    // Ошибки компиляции шейдеров three.js не бросает, а пишет в console.error — ловим и их.
    page.on("console", (m) => {
      if (m.type() === "error" && /THREE|shader|WebGL/i.test(m.text())) errors.push(m.text().slice(0, 300));
      // Устаревшие API three.js: сегодня предупреждение, в следующей версии — молча сломанный материал.
      if (m.type() === "warn" && /THREE/.test(m.text()) && /deprecated|has been replaced|renamed/i.test(m.text())) errors.push(m.text().slice(0, 300));
    });
    await page.setViewport({ width: screen.width, height: screen.height, hasTouch: screen.touch, isMobile: screen.touch });
    await page.goto(url, { waitUntil: "networkidle0" });
    // Ждём первую модель: исчезает индикатор построения.
    await page.waitForFunction(() => !document.body.textContent?.includes("ПОСТРОЕНИЕ"), { timeout: 30_000 }).catch(() => {});
    await new Promise((r) => setTimeout(r, 500));
    await page.screenshot({ path: join(outDir, `${screen.name}.png`) });

    const report = await page.evaluate((touch) => {
      const vw = window.innerWidth;
      const visible = (el: Element) => {
        const r = el.getBoundingClientRect();
        const style = getComputedStyle(el);
        return r.width > 0 && r.height > 0 && style.visibility !== "hidden" && !el.closest("[inert]");
      };
      const label = (el: Element) => `${el.tagName.toLowerCase()}「${(el.textContent ?? "").trim().slice(0, 24)}」`;
      const overflow = [...document.querySelectorAll("body *")]
        .filter((el) => visible(el) && el.getBoundingClientRect().right > vw + 1)
        .slice(0, 5)
        .map(label);
      const small = touch
        ? [...document.querySelectorAll("button")].filter((b) => visible(b) && b.getBoundingClientRect().height < 44).slice(0, 5).map(label)
        : [];
      const canvas = document.querySelector("canvas");
      const box = canvas?.getBoundingClientRect();
      return {
        overflow,
        small,
        canvas: !!box && box.width > 100 && box.height > 100,
        coarse: matchMedia("(pointer: coarse)").matches,
      };
    }, screen.touch);

    const problems = [
      ...errors.map((e) => `ошибка на странице: ${e}`),
      ...(report.canvas ? [] : ["сцена не отрисована"]),
      ...report.overflow.map((e) => `выходит за край экрана: ${e}`),
      ...report.small.map((e) => `кнопка меньше 44 px: ${e}`),
      ...(screen.touch && !report.coarse ? ["эмуляция сенсорного экрана не включила (pointer: coarse)"] : []),
    ];
    console.log(`${problems.length ? "✗" : "✓"} ${screen.name}${problems.map((p) => `\n    ${p}`).join("")}`);
    failures.push(...problems.map((p) => `${screen.name}: ${p}`));
    await page.close();
  }
} finally {
  await browser.close();
  await new Promise<void>((resolve) => server.httpServer.close(() => resolve()));
}

console.log(`\nСкриншоты: ${outDir}`);
process.exit(failures.length ? 1 : 0);
