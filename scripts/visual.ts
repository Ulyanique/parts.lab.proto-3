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
 *  - сцена (canvas) отрисована и занимает место, в центре вьюпорта видна модель (локальные перепады яркости);
 *  - ни один видимый элемент не выходит за правый край экрана (нет горизонтальной прокрутки);
 *  - на сенсорных экранах видимые кнопки не ниже 44 px (зона касания);
 *  - доступность по axe-core (WCAG 2.1 A/AA, нарушения serious/critical);
 *  - цвета, скругления и высоты кнопок — из токенов LABS (standards/tokens/tokens.json);
 *  - интерфейс без сцены совпадает с эталоном tests/visual-baseline/ (pixelmatch).
 * Код выхода ненулевой, если хоть одна проверка не прошла.
 *
 *   npm run visual -- --update-baseline        # перезаписать эталоны после намеренного изменения UI
 *   CI=1 npm run visual                        # отсутствующий эталон — провал, а не «создан»
 */
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { preview } from "vite";
import type { Page } from "puppeteer-core";
import { checkA11y, checkTokens, compareBaseline, tokenSpec, type BaselineMode } from "./visualChecks";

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
  /** Тема LABS (UI-02); по умолчанию тёмная. Обе темы проверяются на узком и широком экране (QA-03). */
  theme?: "dark" | "light";
  /** Проверить горячие клавиши: `?` открывает справку, Esc закрывает (UI-42). */
  keys?: boolean;
  /** Ссылка на деталь (общий формат `#<id>?…`); по умолчанию — деталь по умолчанию. */
  hash?: string;
  /** Раскрыть блок «LABS · Один болт» и проверить пример: блок проходит те же проверки, что и остальной UI. */
  boltPair?: boolean;
  /** Импортировать ZIP mat.lab (`appearance/1`) через блок «LABS · Импорт материала» и назначить его детали. */
  materialImport?: boolean;
}

const SCREENS: Screen[] = [
  { name: "phone-360x780", width: 360, height: 780, touch: true },
  { name: "phone-landscape-780x360", width: 780, height: 360, touch: true },
  { name: "tablet-768x1024", width: 768, height: 1024, touch: true },
  { name: "laptop-1024x768", width: 1024, height: 768, touch: false },
  { name: "desktop-1440x900", width: 1440, height: 900, touch: false, keys: true },
  { name: "desktop-1920x1080", width: 1920, height: 1080, touch: false },
  { name: "light-phone-360x780", width: 360, height: 780, touch: true, theme: "light" },
  { name: "light-desktop-1440x900", width: 1440, height: 900, touch: false, theme: "light" },
  { name: "bolt-pair-desktop-1440x900", width: 1440, height: 900, touch: false, hash: "#iso4017?size=M10&l=40", boltPair: true },
  { name: "light-bolt-pair-tablet-768x1024", width: 768, height: 1024, touch: true, theme: "light", hash: "#iso4017?size=M10&l=40", boltPair: true },
  { name: "material-import-desktop-1440x900", width: 1440, height: 900, touch: false, hash: "#iso4017?size=M10&l=40", materialImport: true },
  { name: "light-material-import-phone-360x780", width: 360, height: 780, touch: true, theme: "light", hash: "#iso4017?size=M10&l=40", materialImport: true },
];

/** Минимальная доля «деталированных» пикселей в центре вьюпорта: иначе модель не нарисована. */
const MIN_MODEL_SHARE = 0.01;

/**
 * Доля пикселей центральной трети canvas с заметным локальным перепадом яркости (края, грани, витки).
 * Размер PNG (как в mat.lab.proto-2) не ловит пустую сцену с интерфейсом вокруг, а сравнение с цветом угла
 * ошибается на градиентном фоне студии. Фон плавный: перепад между пикселями в 2 px у него почти нулевой,
 * у модели — нет. Снимок области декодируется в самой странице (createImageBitmap), Node-зависимостей
 * для PNG не нужно. `null` — canvas не найден (об этом сообщает другая проверка).
 */
async function modelPixels(page: Page): Promise<number | null> {
  const box = await page.evaluate(() => {
    const r = document.querySelector("canvas")?.getBoundingClientRect();
    return r && r.width > 30 && r.height > 30 ? { x: r.x, y: r.y, width: r.width, height: r.height } : null;
  });
  if (!box) return null;
  const png = await page.screenshot({ clip: box, encoding: "base64" });
  return page.evaluate(async (b64: string) => {
    const blob = await (await fetch(`data:image/png;base64,${b64}`)).blob();
    const img = await createImageBitmap(blob);
    const c = new OffscreenCanvas(img.width, img.height);
    const ctx = c.getContext("2d")!;
    ctx.drawImage(img, 0, 0);
    const data = ctx.getImageData(0, 0, img.width, img.height).data;
    const lum = (x: number, y: number) => {
      const i = (y * img.width + x) * 4;
      return 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
    };
    let edges = 0;
    let total = 0;
    for (let y = Math.floor(img.height / 3); y < (2 * img.height) / 3; y += 2) {
      for (let x = Math.floor(img.width / 3); x < (2 * img.width) / 3; x += 2) {
        const l = lum(x, y);
        if (Math.max(Math.abs(lum(x + 2, y) - l), Math.abs(lum(x, y + 2) - l)) > 6) edges++;
        total++;
      }
    }
    return edges / total;
  }, png);
}

/**
 * Раскрывает блок «LABS · Один болт», подставляет проверенный пример proto-4 и проверяет его — так в снимок
 * и в проверки попадают обе ссылки, отчёт и флажок согласия. Возвращает список проблем сценария.
 */
async function openBoltPair(page: Page): Promise<string[]> {
  // На узких экранах инспектор — в ящике: открываем его, как пользователь, кнопкой «Деталь».
  const drawer = await page.$('button[aria-label="Деталь: открыть параметры"]');
  if (drawer && (await drawer.isVisible())) {
    await drawer.click();
    await page.waitForSelector('[data-testid="bolt-pair"]', { visible: true, timeout: 5_000 }).catch(() => {});
    await new Promise((r) => setTimeout(r, 400)); // анимация ящика
  }
  return page.evaluate(() => {
    const details = document.querySelector<HTMLDetailsElement>('[data-testid="bolt-pair"]');
    if (!details) return ["нет блока «LABS · Один болт» на ISO 4017"];
    if (details.closest("[inert]") || !details.getClientRects().length) return ["блок «LABS · Один болт» скрыт: ящик инспектора не открылся"];
    details.open = true;
    const click = (text: string) => [...details.querySelectorAll("button")].find((b) => b.textContent?.trim() === text)?.click();
    click("Подставить проверенный пример");
    return new Promise<string[]>((resolve) =>
      requestAnimationFrame(() => {
        click("Проверить ссылку");
        requestAnimationFrame(() => {
          const problems = [
            ...(details.querySelector('[data-testid="bolt-pair-issues"]') ? ["болт M10×40 из ссылки не совпал с профилем LABS"] : []),
            ...(details.querySelector('[data-testid="bolt-pair-report"]') ? [] : ["пример proto-4 не прошёл проверку"]),
          ];
          details.scrollIntoView({ block: "start" });
          resolve(problems);
        });
      })
    );
  });
}

const MATERIAL_ZIP = join(import.meta.dirname, "..", "tests", "conformance", "appearance-v1", "wood-oak.zip");

/**
 * Импорт материала как у пользователя: файл ZIP mat.lab → отчёт → согласие → «Добавить». Деталь перестраивается
 * с новым материалом; в снимок попадают отчёт-сообщение, список материалов и перекрашенная модель.
 */
async function importMaterial(page: Page): Promise<string[]> {
  const drawer = await page.$('button[aria-label="Деталь: открыть параметры"]');
  if (drawer && (await drawer.isVisible())) {
    await drawer.click();
    await page.waitForSelector('[data-testid="material-import"]', { visible: true, timeout: 5_000 }).catch(() => {});
    await new Promise((r) => setTimeout(r, 400));
  }
  const opened = await page.evaluate(() => {
    const details = document.querySelector<HTMLDetailsElement>('[data-testid="material-import"]');
    if (!details || details.closest("[inert]") || !details.getClientRects().length) return false;
    details.open = true;
    return true;
  });
  if (!opened) return ["блок «LABS · Импорт материала» не найден или скрыт"];
  const input = await page.$('[data-testid="material-import"] input[type="file"]');
  if (!input) return ["нет поля выбора файла"];
  await input.uploadFile(MATERIAL_ZIP);
  const report = await page.waitForSelector('[data-testid="material-report"]', { timeout: 5_000 }).catch(() => null);
  if (!report) return ["ZIP mat.lab не прошёл проверку в браузере"];
  const problems = await page.evaluate(() => {
    const details = document.querySelector<HTMLDetailsElement>('[data-testid="material-import"]')!;
    const box = [...details.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')].find((c) => c.parentElement?.textContent?.includes("Добавить материал"));
    box?.click();
    return new Promise<string[]>((resolve) =>
      requestAnimationFrame(() => {
        [...details.querySelectorAll("button")].find((b) => b.textContent?.trim() === "Добавить")?.click();
        requestAnimationFrame(() => {
          const status = details.querySelector('[role="status"]')?.textContent ?? "";
          resolve(/добавлен и назначен/.test(status) ? [] : [`материал не добавлен: «${status}»`]);
        });
      })
    );
  });
  // Пересборка с новым материалом (задание уходит после паузы ввода 180 мс).
  await new Promise((r) => setTimeout(r, 400));
  await page.waitForSelector('[data-viewport-state="ready"]', { timeout: 30_000 }).catch(() => problems.push("пересборка с материалом не завершилась"));
  await page.evaluate(() => document.querySelector('[data-testid="material-import"] [role="status"]')?.scrollIntoView({ block: "center" }));
  return problems;
}

const outIndex = process.argv.indexOf("--out");
const outDir = outIndex > 0 ? process.argv[outIndex + 1] : join(import.meta.dirname, "..", ".visual");
mkdirSync(outDir, { recursive: true });
const baselineMode: BaselineMode = process.argv.includes("--update-baseline") ? "update" : process.env.CI ? "compare" : "create";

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
    // Тема — через общий ключ lab.theme: так проверяется и скрипт до первой отрисовки в index.html.
    await page.evaluateOnNewDocument(`try { localStorage.setItem("lab.theme", ${JSON.stringify(screen.theme ?? "dark")}) } catch {}`);
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e instanceof Error ? e.message : String(e)));
    // Ошибки компиляции шейдеров three.js не бросает, а пишет в console.error — ловим и их.
    page.on("console", (m) => {
      if (m.type() === "error" && /THREE|shader|WebGL/i.test(m.text())) errors.push(m.text().slice(0, 300));
      // Устаревшие API three.js: сегодня предупреждение, в следующей версии — молча сломанный материал.
      if (m.type() === "warn" && /THREE/.test(m.text()) && /deprecated|has been replaced|renamed/i.test(m.text())) errors.push(m.text().slice(0, 300));
    });
    await page.setViewport({ width: screen.width, height: screen.height, hasTouch: screen.touch, isMobile: screen.touch });
    await page.goto(url + (screen.hash ?? ""), { waitUntil: "networkidle0" });
    // Ждём первую модель: вьюпорт сообщает состояние атрибутом (ready / error), а не текстом индикатора.
    const settled = await page
      .waitForSelector('[data-viewport-state="ready"], [data-viewport-state="error"]', { timeout: 30_000 })
      .then(() => page.evaluate(() => document.querySelector("[data-viewport-state]")?.getAttribute("data-viewport-state")))
      .catch(() => "timeout");
    const boltPair = screen.boltPair ? await openBoltPair(page) : [];
    const material = screen.materialImport ? await importMaterial(page) : [];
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

    const pixels = await modelPixels(page);
    const theme = await page.evaluate(() => document.documentElement.dataset.theme ?? "");
    const tokens = await checkTokens(page, tokenSpec(screen.theme ?? "dark"), screen.touch);
    const a11y = await checkA11y(page);
    const baseline = await compareBaseline(page, screen.name, outDir, baselineMode);

    let keys: string[] = [];
    if (screen.keys) {
      await page.mouse.click(screen.width / 2, screen.height / 2);
      await page.keyboard.press("?");
      const opened = await page.evaluate(() => !!document.querySelector("dialog[open]"));
      await page.keyboard.press("Escape");
      const closed = await page.evaluate(() => !document.querySelector("dialog[open]"));
      keys = [...(opened ? [] : ["клавиша ? не открыла справку"]), ...(closed ? [] : ["Esc не закрыл справку"])];
    }

    const problems = [
      ...errors.map((e) => `ошибка на странице: ${e}`),
      ...(settled === "ready" ? [] : [`сцена не готова: data-viewport-state = ${settled}`]),
      ...(baseline.status === "missing" ? [`нет эталона tests/visual-baseline/${screen.name}.png (CI); создать — npm run visual без CI`] : []),
      ...(report.canvas ? [] : ["сцена не отрисована"]),
      ...(pixels === null || pixels >= MIN_MODEL_SHARE
        ? []
        : [`модель не видна: перепады яркости только в ${(pixels * 100).toFixed(1)} % центра вьюпорта (нужно ≥ ${MIN_MODEL_SHARE * 100} %)`]),
      ...report.overflow.map((e) => `выходит за край экрана: ${e}`),
      ...report.small.map((e) => `кнопка меньше 44 px: ${e}`),
      ...(screen.touch && !report.coarse ? ["эмуляция сенсорного экрана не включила (pointer: coarse)"] : []),
      ...(theme === (screen.theme ?? "dark") ? [] : [`тема «${theme}» вместо «${screen.theme ?? "dark"}»`]),
      ...keys,
      ...boltPair,
      ...material,
      ...tokens.colors.map((e) => `цвет не из токенов LABS: ${e}`),
      ...tokens.radii.map((e) => `скругление не из токенов LABS: ${e}`),
      ...tokens.heights.map((e) => `высота кнопки не из токенов LABS: ${e}`),
      ...a11y.map((e) => `доступность: ${e}`),
      ...(baseline.status === "changed"
        ? [`интерфейс отличается от эталона на ${(baseline.share * 100).toFixed(2)} % (${baseline.diff}); если так и задумано — npm run visual -- --update-baseline`]
        : []),
    ];
    const base = baseline.status === "ok" ? `, эталон ${(baseline.share * 100).toFixed(2)} %` : baseline.status === "changed" || baseline.status === "missing" ? "" : `, эталон ${baseline.status === "created" ? "создан" : "обновлён"}`;
    const share = pixels === null ? "" : ` (детали модели — ${(pixels * 100).toFixed(1)} % центра${base})`;
    console.log(`${problems.length ? "✗" : "✓"} ${screen.name}${share}${problems.map((p) => `\n    ${p}`).join("")}`);
    failures.push(...problems.map((p) => `${screen.name}: ${p}`));
    await page.close();
  }
} finally {
  await browser.close();
  await new Promise<void>((resolve) => server.httpServer.close(() => resolve()));
}

console.log(`\nСкриншоты: ${outDir}`);
process.exit(failures.length ? 1 : 0);
