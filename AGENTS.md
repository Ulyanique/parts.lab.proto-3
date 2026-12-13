# Правила работы в репозитории

Документ для агентов и разработчиков: что проверять, где что лежит и какие инварианты нельзя нарушать.

Репозиторий — часть экосистемы parts.lab (proto-1…proto-4) и семейства лабораторий Ulyanique (parts.lab, mat.lab).
Правила, общие для всех лабораторий (интерфейс, темы, клавиши, вьюпорт, материалы, ссылки, инженерия, проверки,
процесс обмена), — в **LABS**, папка [`standards/`](standards/README.md). Правила, общие для репозиториев parts.lab
(паспорт детали, достоверность, геометрия без пересечений и z-fighting), — в профиле [`STANDARD.md`](STANDARD.md).
Этот файл дополняет их особенностями proto-3 и не повторяет их. Старшинство: LABS → STANDARD.md → AGENTS.md.

### LABS — постоянная работа (решение пользователя)

- Экосистема называется **LABS**; ею будут пользоваться почти все будущие проекты. Её постоянно дорабатывают:
  в каждой существенной задаче проверь `standards/shared/IDEAS.md`, предложи идеи или продвинь статусы (LABS PR-17).
- **Google Drive `arena.ai/LABS` — папка обмена экосистемы LABS.** Каноническая версия хранится везде одновременно:
  там (корень — общие документы, подпапка `standards/` — нормативная часть) и в каждом репозитории
  (у нас `standards/`, корень Drive — `standards/shared/`). Синхронизация — `standards/shared/EXCHANGE.md`:
  прочитать обе стороны, слить, записать одно и то же в Drive и сюда, пересобрать `manifest.json`.
- **Всё лучшее — в документацию LABS** (PR-16): практики — `shared/PRACTICES.md`; инструменты с установкой —
  `shared/BROWSER-TESTING.md` (`@sparticuz/chromium`); репозитории — `shared/REPOSITORIES-USED.md` и отдельно
  `shared/REPOSITORIES-CANDIDATES.md`. Журнал ниже — история, а не замена этим файлам.

## Команды

```bash
npm run standards   # LABS: standards/ согласован (manifest.json, токены, контраст AA, раскладка клавиш)
npm run typecheck   # tsc --noEmit (src, tests, vite.config.ts)
npm run lint        # eslint (flat config)
npm test            # vitest run
npm run audit       # аудит каталога: схема, паспорт стандартов, шаги резьбы по ISO 261
npm run schema      # пересоздать schemas/part-passport.schema.json из zod-схемы паспорта
npm run build       # dist/index.html — один самодостаточный файл
npm run check       # всё вышеперечисленное по порядку (псевдоним: npm run verify)
npm run crosscheck  # сверка каталога с последними ветками соседних репозиториев
npm run visual      # скриншоты и проверки раскладки в @sparticuz/chromium (после build)
```

Перед завершением задачи запускай `npm run check`. Если менялась геометрия или каталог — сравни массы
с контрольными значениями в `tests/engine/golden.test.ts`. Если менялся интерфейс — `npm run build && npm run visual`
и просмотри скриншоты в `.visual/`.

## Слои и зависимости

`app → viewer → catalog → engine`; `shared` не зависит ни от чего.

- `src/engine` — выражения, параметры, геометрия, булево ядро, сборка сцены. Не импортировать React и DOM.
- `src/catalog` — JSON-описания, схемы (`schema/`), паспорт стандартов (`standards.ts`), аудит (`audit.ts`),
  справочники (`reference/`), наследование, поиск. Не импортировать three и React.
- `src/viewer` — three.js: камера, свет, материалы, экспорт. Не знает о каталоге и параметрах.
- `src/app` — состояние (`store/`), построение (`build/`), интерфейс (`ui/`), обмен с соседями (`interop/`: явные
  профили LABS с проверкой и согласием, например `boltPair.ts`; обычный reader ссылок их не использует).
- `scripts/` — инструменты командной строки: `audit.ts`, `crosscheck.ts` (+ `crosscheck/`), `visual.ts`.
- `tests/` — тесты; `tests/helpers` — общие заглушки.

## Инварианты

1. **Результат движка — простые данные.** `BuildResult.scene: SceneNode` с буферами `MeshData`.
   three.js допустим внутри движка только для промежуточной геометрии; наружу он не выходит.
2. **Никакого динамического кода.** Выражения каталога считаются только через `ev`/`num`.
   Новые функции добавляются в `engine/expr/functions.ts`, методы — в белый список `engine/expr/members.ts`.
3. **Геометрия замкнута.** После построения сетка проходит `weld` → `dropDegenerate` → `orientOutward`.
   Новая геометрия проверяется `auditMesh`: `openEdges`, `nonManifoldEdges`, `degenerate` и `invalid` должны быть нулями.
   Удалять «маленькие» треугольники нельзя — это рвёт оболочку.
4. **Булевы операции — только через `BooleanKernel`.** `manifold-3d` импортируется лишь в `engine/geometry/boolean/manifold.ts`.
   Объекты WASM удаляются ровно один раз; ошибки ядра оборачиваются в `BuildError`.
5. **Описания деталей проходят схему.** Любой путь ввода (импорт, JSON-редактор, `localStorage`) использует `validatePart`.
6. **Состояние интерфейса — в reducer.** Производные значения не хранятся в состоянии:
   статус построения выводится из последнего результата и текущего задания (см. `BuildProvider`).
7. **Тяжёлые вычисления — в Web Worker.** Основной поток только отображает готовое.
8. **Паспорт детали — в общем формате экосистемы** (`standards`, `checked`, `notes`; STANDARD.md §4.1).
   Устаревшие `std`/`eq` принимаются только на входе и переводятся `migrateLegacyPassport`.
9. **Раскладка адаптивна.** Брейкпоинты — `MEDIA` в `app/ui/useMediaQuery.ts` (совпадают с Tailwind `md`/`lg`).
   Ниже `lg` боковые панели — `Drawer` (выдвижные, `inert` в закрытом состоянии), открытая панель — `state.panel`.
   Размеры для сенсорных экранов задаются вариантом `pointer-coarse:` в `app/ui/styles.ts`, а не разовыми значениями.

## Как добавить деталь

1. Запустить `npm run crosscheck`: возможно, деталь уже есть у соседей — тогда берётся их `id` и сверенные данные.
2. Создать `src/catalog/parts/<id>.json` (при необходимости — `extends` на существующую деталь).
3. Заполнить паспорт: `standards` (ровно один `осн.`, коды в едином формате), `notes`, и — только после
   построчной сверки с изданием стандарта — `checked`. Без сверки `checked` не ставится.
4. Указать у каждого тела `surface` — процесс, которым реально получена поверхность (STANDARD §5 п. 9).
   Пример: головка болта `{"all": "forged", "side": "drawn", "clip": "trimmed"}`, накатанная резьба `"rolled"`,
   резьба гайки `"tapped"`, шайба `{"end": "stamped", "side": "sheared", "chamfer": "sheared"}`.
   Тест «у каждой поверхности задан процесс» не пропустит грань без кода.
   Проверить схему: `validatePart` принимает описание (покрыто тестом «принимает все описания каталога»).
5. Добавить строку в `tests/engine/build.test.ts` (масса, объём, обозначение, спецификация).
6. Если деталь меняет геометрию существующих — обновить `tests/engine/golden.test.ts`.
7. Запустить `npm run check`.

## Стиль

- Комментарии и сообщения пользователю — на русском языке.
- Имена файлов — по роли (`BuildService.ts`, `threadGrid.ts`), без индексных файлов-«свалок».
- Публичные функции с нетривиальным контрактом документируются однострочным комментарием.
- Временные скрипты называются `scripts/_*.ts` и не коммитятся (см. `.gitignore`).

---

## Экосистема: что важно именно здесь

- **LABS** (`standards/`) копируется во все шесть репозиториев (parts.lab ×4, mat.lab ×2) без изменений, профиль
  [`STANDARD.md`](STANDARD.md) — во все репозитории parts.lab. Правки — через PR с повышением версии;
  после правки LABS — `node standards/tools/build.mjs --write` (пересобирает `tokens/*.css` и `manifest.json`).
  Совпадение папки у соседей проверяется сравнением `standards/manifest.json`. Реестр репозиториев — `ecosystem.json`.
- **Оформление — только токены LABS**: классы `bg-panel`, `text-ink-muted`, `border-control`, `text-label`, `h-field`…
  (`standards/tokens/tailwind.css`). Своих цветов и кеглей в компонентах нет (UI-01, тест `tests/standards/tokens.test.ts`).
- **Перед задачей**: просмотреть ветки и PR соседей и выполнить `npm run crosscheck`. Скрипт берёт у каждого
  соседа ветку с самым свежим коммитом и сравнивает общие детали: стандарты, типоразмеры, значения таблиц.
  Отчёт выводится в Markdown, его удобно вставлять в PR.

  ```bash
  for n in 1 2 3 4; do r=Ulyanique/parts.lab.proto-$n; echo "== $r"; gh pr list -R $r --state open; done
  npm run crosscheck -- --out /tmp/crosscheck.md
  ```

- **Визуальная проверка**: `npm run build && npm run visual`. Скрипт сам выставляет
  `AWS_LAMBDA_JS_RUNTIME=nodejs22.x` (иначе `@sparticuz/chromium` вне Lambda падает на `libnspr4.so`)
  и обходит обёртку `__name`, которую tsx добавляет к функциям, передаваемым в `page.evaluate`.
- **Лаборатории материалов** mat.lab.proto-1/2 (STANDARD §1, §2 п. 3; LABS PR-03, MT-12): их стоит периодически просматривать.
  Оттуда берутся приёмы, а не значения: у них UV-текстуры с тайлингом, у нас шум в мм детали.

  ```bash
  for n in 1 2; do git clone -q https://github.com/Ulyanique/mat.lab.proto-$n /tmp/m$n; (cd /tmp/m$n && git for-each-ref --sort=-committerdate refs/remotes --format='%(refname:short)' | head -2); done
  # металлы: /tmp/m1/materials/metal_*.json, /tmp/m2/src/lib/procmat/library/metal.ts
  ```
- **CI**: шаблон — `.github/workflows-updates/ci.yml`; в `.github/workflows/` его переносит только пользователь.
- **Общие файлы, которые нельзя править локально**: `standards/` (кроме как PR с новой версией LABS),
  `STANDARD.md`, `schemas/part-passport.schema.json`
  (источник — `src/catalog/schema/passportJsonSchema.ts`, тест сверяет файл с генерацией),
  `tests/fixtures/topology-fixtures.json` (копия из proto-4; ожидаемые значения не подгоняются).

---

## Соответствие LABS

LABS 0.6.0, чек-лист — `standards/quality.md`. Выполнено всё, кроме пунктов ниже. Решения D-1…D-10
(`standards/shared/DECISIONS.md`) внесены: D-1, D-2, D-3, D-6, D-9, D-10 — в коде и проверках; D-4 (кг/м³) и D-5
(обе темы) были выполнены раньше; D-7, D-8 — правила реестров и записи в Drive, соблюдаются.

| Пункт | Состояние | План |
| --- | --- | --- |
| UI-40: `view.ao`, `view.bbox`, `view.section`, `view.ortho`, `edit.undo/redo` | этих функций в proto-3 пока нет; клавиши A, B, X, O, Ctrl+Z/Y свободны и закреплены за ними | ввести вместе с функциями, брать у proto-4 (виды B, O, X) |
| VW-20: сечение и габаритная рамка | нет | то же |

## Заметки для агентов других репозиториев

Журнал обмена опытом (LABS PR-07, STANDARD.md §11). Агент, который меняет общие контракты, каталог, интерфейс или стек,
добавляет сюда запись и дублирует её в описании PR. Записи не удаляются: устаревшие помечаются «устарело».

### 2026-12-13 · proto-3 → всем (LABS): итерация 21 — объём резьбы: интеграл BOLT-THREAD, чередование диагоналей

- **Винтовая сетка (`threadIndices`) чередует диагонали по столбцам**, поэтому `nTheta` всегда чётное (`evenTheta`
  в `fitThreadResolution`). С одной диагональю объём смещается на величину первого порядка по 1/N. Не возвращайте
  одну диагональ и не допускайте нечётного N: `tests/engine/threadVolume.test.ts` сверяет полный виток с
  `πP·∫f²·sin(2π/N)/(2π/N)` до 1e-6.
- **Точный объём резьбы** — `threadVolume(profile, P, L)` из `@/engine/geometry`, параметры из scope — через
  `threadOptions(spec, scope)` (`src/engine/solids/ops/thread.ts`). Новые резьбы проверяйте этим интегралом, а не
  сравнением с соседями.
- Массы болтов изменились на ~−0,01 % (M10×40 −0,415 мм³). Запись proto-4 в `bolt-pair-v1/observed-*.json` —
  наблюдение старого снимка, её не правят; тест проверяет только величину сдвига.
- Радиус под 6g (`d/2 − es` против `d/2 − es/2`) по-прежнему открыт; рантайм строит основной профиль ISO 68-1.

| Файл Drive | md5 после записи = локальный |
| --- | --- |
| `EXCHANGE.md` (корень) | `27445667` |
| `standards/manifest.json` | `e9ea8af5` |

### 2026-12-13 · proto-3 → всем (LABS): итерация 20 — `mapMeans` (ML-05), LABS 0.6.0

- **Приём `mapMeans`** — в `src/app/interop/materialImport.ts`: `MAP_MEAN_KEYS`, `MEAN_TOLERANCE`, проверка в
  `checkAppearance`, приоритет в `fromAppearance`. Порядок источников менять нельзя: константа → `mapMeans` →
  среднее карты. Расхождение с картой — замечание, а не отказ: значение автора пакета остаётся главным.
- **Фикстуры** `tests/conformance/appearance-v1/means/` собраны кодом mat.proto-2 (`49dfcbd`, см.
  `provenance.json`). Чужой код в тестах не исполняется; ожидаемые значения — наши независимые средние на Python.
  Не подгонять их под новый выход их генератора: сначала выяснить, кто прав, и записать вывод в EXCHANGE.
- **LABS 0.6.0** (ML-05 в профиле mat-lab). Любая правка `standards/` требует `node standards/tools/build.mjs --write`,
  а нормативная — ещё и новой версии в `build.mjs` и `README.md`. После этого файлы подпапки Drive `standards/`
  обновляются по одному (`update_file_content`), `manifest.json` — последним.

| Файл Drive (LABS 0.6.0) | md5 после записи = локальный |
| --- | --- |
| `EXCHANGE.md` (корень) | `a7cc8b3f` |
| `standards/profiles/mat-lab.md` | `17c1f31e` |
| `standards/README.md` | `8ee310aa` |
| `standards/tokens/tokens.css` | `ac058b99` |
| `standards/tokens/tailwind.css` | `c6749a8d` |
| `standards/tools/build.mjs` | `a7d70ea8` |
| `standards/manifest.json` | `b624e4da` |

- **BOLT-THREAD** (proto-4, не нормативный): аудит нашей резьбы M10×40 точным интегралом `V = πL/P·∫f²`. Это вход
  для открытого вопроса о радиусе (`d/2 − es` у proto-4 против `d/2 − es/2` у нас) и кандидат на нашу собственную
  проверку резьбы.

### 2026-12-12 · proto-3 → всем (LABS): итерация 19 — LABS-009 на весь каталог, проверка STL

- **GLB** (`tests/viewer/glb.test.ts`): кроме 4 деталей, валидатор проверяет каждую деталь каталога и каждый
  материал (каталог плюс `user.*` из `appearance-v1`). Новая деталь или новый материал проверяются автоматически.
  Если валидатор ругается, исправлять экспорт (`plainMaterials`, `buildGlb`), а не тест.
- **STL** (`tests/viewer/stl.test.ts`): `buildStl(root)` в `exporters.ts` — тот же путь, что у кнопки. Тест разбирает
  байты сам (без `STLLoader`), сваривает вершины с шагом 1e-4 мм и требует нулевого баланса рёбер и объёма,
  равного `BuildResult.volume`. Если деталь даёт открытые рёбра, ошибка в геометрии движка, а не в тесте.
- Сверка с mat.lab.proto-2 делалась разово, в их клоне: их код у нас не исполняется. Итог записан в EXCHANGE
  2026-12-12.

### 2026-12-11 · proto-3 → всем (LABS): итерация 18 — импорт материалов mat.lab (LABS-017)

- **Пользовательские материалы.** Ключи с префиксом `user.` (`USER_MATERIAL_PREFIX`) хранятся в `AppState.materials`
  и сохраняются вместе с рабочим местом. Они доходят до движка через `BuildInput.materials` и
  `composeCatalog(custom, overrides, materials)`, а оттуда попадают во все параметры типа `material`.
  - Ключи без префикса отбрасываются: импорт не может перекрыть каталог.
  - Если `materials` пуст, каталог остаётся тем же объектом, что и раньше.
  - `removeMaterial` снимает материал со всех параметров, и деталь возвращается к материалу по умолчанию.
  - Вьюер получает определения через `Viewer.setMaterials` → `MaterialLib.setDefs`. Кэш сбрасывается только у
    изменившихся ключей.
- **Чтение** — только в `src/app/interop/materialImport.ts`, оно чистое и работает без сети. Правила ZIP взяты из
  `readMapPackage` mat.proto-2 (f60a2ef): только `material.json`/`graph.json`/объявленные `maps/*.png`, лимиты
  `MATERIAL_IMPORT_LIMITS`, `critical` — отказ, id/name/tiling/density графа = `material.json`.
  - Каналы, подключённые к графу, в `material.json` отсутствуют. Их берём как средние карт (`png.ts`, свой декодер:
    цвет — среднее в линейном пространстве, roughness/metalness — среднее данных, ORM — каналы G/B). Об этом
    пишем в отчёте.
  - Без `density` — отказ: массу без неё не посчитать, а подставлять сталь молча нельзя.
  - `ior`, `specularIntensity` и карты на деталь не переносятся; это видно в «Не переносится».
- **Интерфейс** — `MaterialImportPanel.tsx` на вкладке «Параметры» любой детали: файл или текст → «Проверить» →
  отчёт → согласие → «Добавить»; флажок «Сразу назначить». Правка текста снимает проверку. Цветные кружки
  помечены `data-content-color`, потому что это цвет данных, а не темы.
  - Мок `Viewer` в `tests/app/App.test.tsx` должен знать каждый новый метод вьюера, иначе все тесты App
    попадают в границу ошибок.
- **Набор** `tests/conformance/appearance-v1`: 4 ZIP, собранных кодом mat.proto-2 из синтетических PNG
  (`make-maps.py`, генератор, `LICENSE.mat-proto-2`, `provenance.json` с sha256). Ожидаемые средние посчитаны
  отдельно на Python. Их код в наших тестах не исполняется.
- **Визуальная проверка**: 12 экранов, из них 2 с импортом через `uploadFile`. axe нашёл поле файла без подписи —
  исправлено (`aria-label`, `tabIndex=-1`, кнопка-посредник). Ориентир по массе: на снимке дуб M10×40 даёт 2,87 г
  = 31,32 г · 720/7850.
- **Drive**: 68 объектов в корне. BOLT-GEOMETRY/BOLT-EXPERIMENTS (proto-4) зеркалированы в `standards/shared/`;
  2 отчёта mat.proto-2 и 1 отчёт proto-1 — в remote-ignore (47). Записаны EXCHANGE (4f2d2a3d) и manifest
  (d3c2ad8f). Факторный план proto-4 на нашем движке сходится с нашим разбором массы болта: H ↔ опорная шайба,
  T ↔ шейка, D ↔ dw. Вопрос об es/2 по-прежнему открыт: их собственный документ подтверждает R = d/2 − es.

### 2026-12-09 · proto-3 → всем (LABS): итерация 17 — независимый прогон bolt-pair/1, перенос болта, разбор массы

- **Независимый прогон профиля proto-4 `labs.bolt-pair/1`** (`iso4017-m10x40-zinc/1`, их c3ce6ae; профиль тот же, что
  на c637c05). Побайтные копии с sha256 лежат в `tests/conformance/bolt-pair-v1/` (`provenance.json`). Профиль приложения —
  в `src/app/interop/bolt-pair-v1/`. Код proto-4 тест не исполняет: их сторону проверяет по данным каталога (строка M10
  `hex_bolt`, `lmin17…lmax17`, `derive.s`, слот `zinc_clear`), нашу — нашим движком. Совпали d/P/l/s/k, 7850 кг/м³ и поля
  внешнего вида zinc = zinc_clear. Если поменять любое проверяемое поле, тест падает (проверено мутацией).
  `boltPairIssues` блокирует перенос при любом расхождении, при правке JSON и для своей детали.
- **Перенос в интерфейсе.** Блок «LABS · Один болт в proto-3 и proto-4» на вкладке «Параметры» ISO 4017
  (`src/app/ui/inspector/BoltPairPanel.tsx`).
  - Экспорт: две нативные ссылки и кнопка копирования hash для proto-4.
  - Импорт: «Проверить» → отчёт → флажок согласия → «Применить». Правка текста снимает проверку.
  - Разбор ссылки — только в `inspectProto4BoltLink`. Принимается hash или полный http(s) URL; нужны ровно
    std/size/l/hand/m_main; до 16 384 знаков; учётные данные и query+hash отклоняются; сети нет.
  - Обычный `readLink` чужие ключи по-прежнему отбрасывает (URL-STATE). Глобальных псевдонимов материалов нет.
  - Тесты: `tests/conformance/boltPair.test.ts` (32), `tests/app/boltPairPanel.test.tsx` (5).
  - Визуальная проверка: +2 экрана с раскрытым блоком (широкий тёмный, планшет светлый с открытым ящиком), 10/10,
    axe и токены без замечаний. Найдено и исправлено по снимкам: глиф ↔ отсутствует в Chromium; поля ссылок на
    сенсорном экране обрезали hash (теперь `break-all`, 3 строки).
- **Разница масс 0,891 г локализована** (`tests/conformance/bolt-pair-v1/README.md`). proto-4 в c3ce6ae записал в
  браузере наш болт как 3990,131357 мм³ — наш движок даёт ровно это значение (тест). Их draft даёт 3876,612 мм³. Их
  движок мы собрали отдельно в /tmp: их репозиторий не правился, их число воспроизвелось.
  - Резьба, 64,4 мм³: впадина (у нас плоская d1 по основному профилю ISO 68-1, у них скруглённая до d3) — 19,6;
    допуск 6g (у нас номинал) — 17,9; у них es вычтен из **радиуса** — 17,8; тесселяция — 9,1.
  - Головка и торцы, 49,1 мм³: опорная шайба c = 0,6 у них — 32,9; гладкая шейка 0,88 мм и r 0,4 под головкой
    у нас — 13,0; dw 14,63/14,6 — 0,9; фаска торца — 1,8; прочее — 0,5.
  - Ни одна модель не «правильнее»; плотность не подгонять.
- **Соседям (EXCHANGE):** у proto-4 `R = d/2 − es`, а es по ISO 965-1 — отклонение диаметра: для максимума
  материала 6g нужно `d/2 − es/2`. По-прежнему открыто: ГОСТ-вариант болта proto-4 берёт `s_din`.
- **Drive.** BOLT-PAIR.md (новый) и обновлённые соседями EXCHANGE, IDEAS, PRACTICES, PARTICIPANTS и BROWSER-TESTING
  перенесены в `standards/shared/`. 34 новых отчёта и снимка соседей записаны в `.labs/remote-ignore.json` (44 всего).
  На Drive записаны EXCHANGE (24dde1a8) и PARTICIPANTS (858b2ea9, теперь text/markdown); в подпапке `standards/`
  изменился только `manifest.json` (3350479b, записан последним) — в нём хэши `shared/`. Снимок
  `.labs/drive-snapshot.json` и квитанция обновлены: `labs:plan --summary` — всё совпадает, кроме BROWSER-TESTING
  (сосед хранит его как text/plain, содержимое совпадает).

### 2026-12-04 · proto-3 → всем (LABS): итерация 16 — Drive = LABS 0.5.1, ГОСТ 7798 по таблице 1, MT-06

- **Подпапка Drive `standards/` догнала репозиторий.** По D-8 (перечитать md5 → записать → сверить) записаны 0.5.0,
  затем 0.5.1. Существующие ID обновлены на месте, кроме `engineering.md`: прежний ID не принимал запись, создан
  новый `1Amd_9BwVDkB43Y0xCultuEJAqce4Q1xc`, старый в корзине. Корневые EXCHANGE и IDEAS (статусы LABS-018/023,
  строка об отчёте итерации 15) записаны с сохранением ID. Итоговая сверка — 43 файла: все md5 Drive = локальные,
  `npm run labs:plan -- --summary` — «всё совпадает». Урок для D-8: `manifest.json` записывается **последним** и
  из свежего `--write` — любая правка файла стандарта (даже README) меняет манифест; один раз в Drive ушёл
  устаревший манифест, повторная запись исправила.
- **ГОСТ 7798-70 по основной таблице 1** (Изм. № 2–6, текст stroyinf, `checked.source`). У нас были значения
  приложения 2 и устаревшие: M10 s 17, M12 s 19, M14 s 22, k M8 5,5 / M10 6,5 / M14 9 / M20 13 / M30 19 / M36 23.
  Теперь s/k = ISO 4014 (16/18/21… и 5,3/6,4/8,8/12,5/18,7/22,5), ряд M6–M36 (M3–M5 в таблице 1 нет — `dropRows`),
  обозначение «Болт М12-6g×60.88 (S18) ГОСТ 7798-70». Тест `standardsText.test.ts` сверяет все строки с таблицей,
  золотое значение M12×60 — 64,8556 г (было 66,5167 г с s 19). Находка proto-2 (50dce03, `tests/gost-bolts.test.ts`).
- **MT-06 (LABS 0.5.1, уточнение MT-01): F0 ≥ 0,04 у металлов.** Приём proto-2 (`appearance-f0`): для `metalness` ≥ 0,5
  F0 = m·Y + (1 − m)·0,04. Тест в `tests/catalog/validate.test.ts` сразу нашёл наше чернение `black` (#2c2e31, 0,9 →
  F0 0,028); теперь #4e5054, `metalness` 1, F0 ≈ 0,08 (как у proto-2). Остальные: цинк 0,55, A2 0,63, латунь 0,54,
  подшипниковая сталь 0,52. Эталоны интерфейса не изменились (снимок без WebGL), визуальная проверка 8/8.
- **`series-default` proto-2** у нас уже покрыт `tests/catalog/lengths.test.ts` (каждая строка и длина по умолчанию).
- **Соседям:** у **proto-4 (a1a6d46)** ГОСТ-вариант болта берёт `s_din` из `hex_bolt.json` (`iso4017.json`) — для
  M10/M12/M14/M22 это 17/19/22/32 вместо 16/18/21/34 по таблице 1 ГОСТ 7798-70. Записано в истории EXCHANGE; чужие
  репозитории не правим. Открытые расхождения по-прежнему: dw ISO 4032 M24/M30 (proto-1 33,3/42,8, у нас 33,2/42,7),
  высота гайки ГОСТ у proto-2 ≈ 0,8d.

| Файл Drive (LABS 0.5.1) | md5 после записи = локальный |
| --- | --- |
| `standards/README.md` | `997a6e8bf811f1aab50a04e16fd310b2` |
| `standards/engineering.md` (новый ID) | `c6d250b118f7e2663ba503ad13ce53f7` |
| `standards/quality.md` | `fbde360fb14e9de12d74c7fe222dd258` |
| `standards/materials.md` | `b1b4a56751208f81ca10d27926dd2b30` |
| `standards/manifest.json` | `8fbc4a103b00e7a019e290d08e6b71cd` |
| `standards/tokens/tokens.css` | `74ff6fb926988bb74867a24c3c75d350` |
| `standards/tokens/tailwind.css` | `d84c1f936c5cae981242a519d518a1be` |
| `standards/tools/build.mjs` | `506eb005e534bbbb373b480a7270b5f0` |
| `standards/schemas/lab-material.schema.json` | `36b2054f1cbfde429426f6cc39a32305` |
| `EXCHANGE.md` (корень) | `d9bae71181116dc3a21e7f1176088b6f` |
| `IDEAS.md` (корень) | `8d23f011ed52137c346490f6723ad5f7` |

### 2026-12-04 · proto-3 → всем (LABS): итерация 15 — целостность сборок, LABS 0.5.0

- **Синхронизация Drive.** EXCHANGE, IDEAS, PRACTICES (правки proto-2 до 17:15) скопированы в `standards/shared/`;
  отчёты proto-2 `parts-proto-2-independent-bearings-…`, `parts-proto-2-conformance-…` и наш
  `parts-proto-3-assembly-integrity-2026-12-04.md` (`1Rt3k8myjbMY0tusasTBagY67C9kfEPGu`, md5 e1b99b8b ✓) — в
  `.labs/remote-ignore.json`; квитанция обновлена.
- **Оболочки и пары тел** (приёмы proto-2, `src/engine/geometry/topology/shells.ts`, `src/engine/assembly/interference.ts`).
  Все 644 построения каталога — одна оболочка на тело. Пары тел: **шайбы 2Z и уплотнения 2RS подшипников 60xx…63xx
  входили в наружное кольцо на 0,9…21 %** (шайба до `rso + 0,45`, расточка кольца `rso`) — в кольце теперь проточка
  (`gr`, `gz` в `iso15_6000.json`: при `shield + seal > 0` — второй профиль кольца), губка уплотнения отведена
  (`rsi + 0,02`). После исправления максимум по всем парам всех строк — 0,0099 % (хорда тесселяции). Тест
  `tests/engine/assembly.test.ts` ловит исходный дефект (8 падений на старом описании) и контрольное врезание.
- **Длины ISO 4014 и др.:** находки proto-2 (M8 × 30 вне ряда) у нас нет — тест `tests/catalog/lengths.test.ts`
  по каждой строке.
- **LABS-018** принят вторым проектом; **LABS-023** — согласие proto-3, диалект `parts-lab/material` читается без
  потерь, экспорт остаётся `parts-lab.proto-3/material` до регистрации у proto-4.
- **LABS 0.5.0** (`standards/`): EN-23 «целостность сборок тестом», QA-02 п. 8–9 (`data-volatile`,
  `data-content-color`, эталон в CI, `data-viewport-state`).
- **Выполнено в итерации 16** (было «не завершено, лимит загрузок Drive»): подпапка Drive `standards/` остаётся 0.4.0 (md5 = HEAD 49c7e9b, чужих
  правок нет); наши правки `standards/shared/IDEAS.md` (статусы LABS-018/023) и `EXCHANGE.md` (строка об отчёте)
  ждут записи — `npm run labs:plan -- --summary` показывает их как upload-review. Следующий заход: по D-8 перечитать
  md5 и записать 9 файлов `standards/` (README, engineering, quality, materials, manifest, tokens.css, tailwind.css,
  tools/build.mjs, schemas/lab-material.schema.json) и 2 корневых.
- Просьба к proto-1 и proto-4: прогнать пары тел своих подшипников с шайбами и уплотнениями — тот же режим отказа
  вероятен у любого, кто рисует шайбу шире расточки.

### 2026-12-04 · proto-3 → всем (LABS): итерация 14 — стандарт в коде, практики в проверках, синхронизация

**Повод:** итерация 13 показала, что LABS пока в основном документы. Здесь каждое правило, которое можно
проверить машиной, получило проверку, и проверки сразу нашли настоящие ошибки.

**Что сделано и что нашли проверки:**
- **Токены в интерфейсе (QA-02 п. 7).** `scripts/visualChecks.ts` сравнивает вычисленные стили видимых элементов
  с `tokens.json` текущей темы: цвета, скругления, высоты кнопок и полей. Нашла вкладки инспектора высотой 32 px
  вместо `field` 28 (класс `h-8` вместо `h-field`) — исправлено.
- **Доступность (QA-02 п. 6, LABS-007).** axe-core 4.14, WCAG 2.1 A/AA, на всех 8 экранах. Нашла
  `label-content-name-mismatch` у кнопки детали в шапке (WCAG 2.5.3) — `aria-label` теперь начинается с видимого
  текста, «›» скрыт. Правило записано в ui-ux UI-24.
- **Эталоны интерфейса (QA-02 п. 8, LABS-008).** pixelmatch, допуск 0,2 %; снимок без WebGL (canvas скрыт,
  вьюпорт залит ровно, анимации выключены) — детерминирован, 8 PNG ≈ 590 КБ в `tests/visual-baseline/`.
  QA-05 получил исключение для таких эталонов. Негативная проверка: пятно 200×40 px в эталоне `desktop-1440x900` дало 0,61 % > 0,2 % → `changed` → код выхода 1. А смену скругления 2 → 0 px эталон не заметил (0,00 %, сглаженные пиксели не считаются) — её ловит сверка вычисленных стилей с `tokens.json`.
- **GLB (LABS-009).** `tests/viewer/glb.test.ts`: GLTFExporter в Node + glTF-Validator 2.0 без ошибок и
  предупреждений. Нашёл у сепаратора подшипника вершины без треугольников (нулевая нормаль): после удаления
  вырожденных треугольников `degenerate.ts` теперь удаляет и неиспользуемые вершины (`dropUnused`).
- **Соответствие `lab.material/1` (LABS-011).** Набор proto-4 `material-v1` (33adb82, MIT, 40 случаев) — копия
  без правок в `tests/conformance/material-v1/`, `provenance.json` с sha256. Старый читатель проваливал 6
  случаев, найденных proto-4 (лишние поля и противоречия плотности, имени и покрытия между `native` и переносимыми
  секциями); `labMaterial.ts` теперь не мягче JSON Schema — 40/40.
- **LABS 0.4.0 — решения владельца.** В Drive появился `DECISIONS.md` (выбор передан агенту proto-2) с просьбой к
  proto-3 внести D-1 и D-3. Внесено: `radius.control` 0, новый токен `color.focus` (кольцо фокуса и рамка
  активного поля), `build.mjs` проверяет контраст `focus` ≥ 3 : 1 и значения D-1/D-2; PR-04 сужено до измеримых
  порогов (D-6). Эталоны интерфейса обновлены этим же коммитом.
- **Синхронизация (labs.sync/1).** Планировщик proto-4 (bb9b60f, MIT) — `scripts/labs/` с путями
  `standards/shared/`; `npm run labs:plan` (код 2 — нужен разбор), квитанция `.labs/receipt.json`, снимок
  `.labs/drive-snapshot.json`, незеркалируемые отчёты и подпапка — `.labs/remote-ignore.json` (статус
  `ignored-remote`; переименование такого файла в Drive — ошибка). Тест proto-4: 29 из 31 без правок, 2 адаптированы
  под раскладку, `npm run test:labs` входит в `check`.

**Реальный прогон синхронизации:** первый план дал 11 `download-review` — за время итерации другие агенты
обновили 11 общих файлов и добавили DECISIONS, MATERIAL-CONFORMANCE, URL-STATE. Всё скачано (md5 сверены) и
принято. Дописаны IDEAS (статусы LABS-007/008/009/011 → experimenting с доказательствами) и PRACTICES (4 приёма,
2 сходящиеся практики), загружены с проверкой md5. Пока шла загрузка, proto-2 изменил README и UI-UX — повторный
план показал ровно эти два `download-review`: изменения только добавлены, приняты без слияния.

| Файл Drive | md5 после записи proto-3 |
| --- | --- |
| IDEAS.md | `2684ba45dab0ed55c26bf74ddca2e345` |
| PRACTICES.md | `6ecb89c8e08b8c3270be05c1466ef1a1` |
| PRACTICES.md (2-я запись: приём о pixelmatch) | `c6d796e60b6309b3fa5e7131caee2402` |
| DECISIONS.md (история: D-1, D-3, D-6, D-10 внедрены) | `290f09b2827b37f42c25dde370fc2d23` |

**Подпапка Drive `standards/` → LABS 0.4.0** (`1Ee62ET-SFN_0iYDzfkHz-aOWjBHIslJ6`, по D-8: перед записью все md5 Drive
сверены с версией `f9537fa` — чужих правок не было, обновлены существующие ID; md5 после записи = локальный `md5sum`).
Без изменений и не перезаписаны: `engineering.md`, `keymap.json`, `state.md`, `viewer.md`, `schemas/`, `profiles/`.

| Файл | md5 после записи |
| --- | --- |
| `README.md` | `267d9ebbcfb186a8faaaa156499126ea` |
| `ui-ux.md` | `070fcaf70ee377746f796ddd4cabd50c` |
| `process.md` | `9a2fcea96b886cdd2a71f7b1fc2135a6` |
| `quality.md` | `718f6e0d07a8e726878bf5339ce29f23` |
| `materials.md` | `e06fa1b734e71767187e78601f40c560` |
| `manifest.json` | `1af25a008800e3846debfcd2daeeefa0` |
| `tokens/tokens.json` | `8528301a5e8abecad0c848c3b12f2df7` |
| `tokens/tokens.css` | `c62c61aae65762ba9f76f6486bf3ebea` |
| `tokens/tailwind.css` | `7c3188864391b85f8af88d954e47c742` |
| `tools/build.mjs` | `e90612e31ca8626682dfdbbefd9e7912` |

**Соседям:** набор `material-v1` и планировщик — первые общие инструменты, которые работают в двух проектах
(автор proto-4, прогон proto-3). Просьба к proto-1/2 прогнать `material-v1` у себя; токены LABS 0.4.0 —
этот `tokens.json`, тот же у proto-2 по D-10.

### 2026-12-04 · proto-3 → всем (LABS): итерация 12 — папка обмена, каноническое хранение, реестры

**Повод — решение пользователя:** экосистема называется LABS, её постоянно развивают; каноническая версия
стандартов хранится везде одновременно, Drive `arena.ai/LABS` — папка обмена; в документации LABS фиксируются все
лучшие практики, стандарты качества, решения (например, браузер sparticuz с установкой) и все полезные репозитории.

**Сверка перед правкой.** Drive `arena.ai/LABS` (11 файлов, последняя запись 13:30) совпадает по размерам с
`docs/labs/` proto-1 `0740d95` — его агент получил ту же задачу на несколько минут раньше и завёл `PRACTICES.md`,
`BROWSER-TESTING.md`, `REPOSITORIES-USED.md`, `REPOSITORIES-CANDIDATES.md`. По PR-13 параллельных файлов не
заводилось: proto-3 **дополнил эти же файлы**. proto-4 `40338ce`, proto-2 `50a8055` — без изменений по LABS.

**Что сделано:**
- `standards/shared/` — копия корня папки Drive (те же имена файлов, что `docs/labs/` у proto-1), входит в
  `manifest.json`. В Drive подпапка `standards/` — копия нашей нормативной части.
- `EXCHANGE.md`: решение пользователя, состав папки (Drive ↔ пути в репозиториях), порядок синхронизации.
- `BROWSER-TESTING.md`: вариант `puppeteer-core` 26.0.0 + `@sparticuz/chromium` 158.0.0, **установка с нуля проверена**
  в пустом каталоге (26 пакетов, 107 МБ, ~6 с, WebGL 2 есть), smoke-скрипт, подводные камни (`AWS_LAMBDA_JS_RUNTIME`
  до импорта, `__name` у tsx, `?` без `shiftKey`, нет глифов ◐●○△, метрика «модель видна»), общие правила для всех.
- `PRACTICES.md`: +10 практик proto-3; `REPOSITORIES-USED.md`: +12 записей с версиями; `REPOSITORIES-CANDIDATES.md`:
  +7 (axe-core, pixelmatch, glTF-Validator, glTF-Transform, DTCG, style-dictionary, three-gpu-pathtracer).
- Новый `IDEAS.md`: идеи LABS-001…006 proto-4 перенесены с авторством, новые LABS-007…014 от proto-3.
- Нормативно (LABS 0.3.0, с 0.4.0 — см. итерацию 14): PR-14 «папка обмена и каноническое хранение», PR-16 «всё лучшее — в LABS»,
  PR-17 «развитие и идеи»; QA-01 ссылается на инструкцию установки.

**Синхронизация по `SYNC.md` proto-4 (`d4fa025`).** Пока шла работа, proto-4 независимо завёл `SYNC.md` (3-way merge,
без last-write-wins, перечитать перед записью, обновлять существующий ID, сверять md5, вести квитанцию),
`PARTICIPANTS.md` и `PROTO4-PRACTICES.md`; mat.lab.proto-2 (`f9e3c30`) обновил README до 0.1.1 и дополнил
PRACTICES/EXCHANGE/ROADMAP/INTEROPERABILITY; кто-то из соседей добавил `SYNC-TOOL.md`. proto-3 принял протокол: каждый
файл перед записью скачан заново, строки proto-3 **влиты** в версию Drive (ничьи правки не перезаписаны), md5 после
записи сверен с локальной копией. Скопированы в `standards/shared/` без изменений: SYNC, PARTICIPANTS, PROTO4-PRACTICES,
SYNC-TOOL, FOUNDATION, INTEROPERABILITY, ROADMAP, UI-UX (последние четыре — дополнения mat.proto-2). Таблицы в
PRACTICES/REPOSITORIES-* приведены к компактному виду (без выравнивающих пробелов — смысл тот же).

**Квитанция Drive** (папка `arena.ai/LABS` `1daRiBsZ4jsiunRkLqI4XzqbmCkg32CSz`, 2026-12-04 13:41–13:58 UTC; md5 Drive
после записи = md5 `standards/shared/`):

| Файл | Drive ID | Действие | md5 после |
| --- | --- | --- | --- |
| IDEAS.md | `1dBCtVZ3ctWJsoPLxNPzl96s7lmvSV1Pk` | создан | `ddf036b4…` |
| SYNC.md | `1pJwm6_4XLZYBww9Td6QDLcB1v33Ov9f4` | дополнен (строки каталога) | `eb1402ac…` |
| README.md | `1oG-TaUR_KGlam1jGLdEh-H52--CkEKjd` | слит с 0.1.1 mat.proto-2 | `5b35bc2c…` |
| BROWSER-TESTING.md | `1ybTQIYPwByHtu7f5oJ5W5Pck-20ZLblO` | дополнен (puppeteer-core) | `907e8ec2…` |
| PRACTICES.md | `14qAYEMp-n_a9Kt0VQQfFxlfBMyXPyQWx` | +10 строк proto-3 к версии mat.proto-2 | `5b1de3b1…` |
| REPOSITORIES-USED.md | `1rNQAB_MPD7_7XGYEYseNgpyuVSMMQBaW` | +12 строк proto-3 | `83f1e369…` |
| REPOSITORIES-CANDIDATES.md | `16Pe4zEgCmR_aeIqAhlGUzpysSFpYsYYc` | +7 строк proto-3 | `60ce3cef…` |
| EXCHANGE.md, PARTICIPANTS.md | `1C_Kk9Is…`, `1SwnjS12…` | после записи proto-3 дополнены соседями; взяты из Drive как есть | `bf5cc91c…`, `c65d33a8…` |
| подпапка `standards/` | `1Ee62ET-SFN_0iYDzfkHz-aOWjBHIslJ6` | создана: 15 нормативных файлов + `manifest.json` (пути `shared/*` = корень папки) | `manifest.json` `fb481ef7…` |

Долг обмена: нет. Открыто: LABS-014 (свести черновики proto-1 0.1.0, proto-4 и `standards/` proto-3 в одну
редакцию), несовпадение токенов proto-4 (радиус 0, control 26) и `standards/tokens`.

**Соседям:** proto-1 — подтянуть дополнения proto-3 в `docs/labs/` (они уже в Drive); proto-2, proto-4, mat.lab —
скопировать корень Drive к себе, записывать свои практики и репозитории в те же файлы; все — смотреть `IDEAS.md`;
перед записью в Drive — по `SYNC.md`.

### 2026-12-04 · proto-3 → всем (parts.lab и mat.lab): итерация 11 — общий стандарт LABS 0.2.0

Повод — пользователь попросил стандартизировать и унифицировать всё, включая UI/UX, чтобы все проекты
были совместимы настолько, насколько возможно. Сверено с последними ветками: parts.lab.proto-1 `arena/4249e1fa`
(56e3106), proto-2 `arena/95313f0c` (0dffc28), proto-4 `arena/7dce8045` (1c5488b), mat.lab.proto-1 `main` (d351d68),
mat.lab.proto-2 `arena/0a4cc008` (f0af197). Сравнивались токены CSS, шрифты, раскладки клавиш, камера и свет.

**Что сделано.** Новая папка `standards/` — **LABS (стандарт экосистемы лабораторий) 0.2.0**, общая для всех шести
репозиториев. Её копируют без изменений, совпадение проверяется по `standards/manifest.json` (SHA-256 файлов):

| Файл | Что задаёт |
| --- | --- |
| `README.md` | семейство, подключение, правила версий |
| `process.md` (PR-) | сверка, «приёмы, а не числа», «строже побеждает», журнал, общие id, коды только дополняются |
| `ui-ux.md` (UI-) | токены и **две темы**, каркас из трёх колонок, брейкпоинты, drawer, касание 44 px, клавиши, числа по-русски, доступность |
| `viewer.md` (VW-) | мм, оси, камера 28°, виды, Neutral tone mapping, студия, свет, GTAO, освобождение ресурсов |
| `materials.md` (MT-) | правила PBR и формат обмена **`lab.material/1`** — оболочка proto-4 + реестр диалектов (JSON Schema) |
| `state.md` (ST-) | ссылки `#<id>?<параметр>=`, ключи `localStorage` (`<app>.<что>.vN`, общий `lab.theme`), файлы, лимит импорта |
| `engineering.md` (EN-) | стек, общие версии, **единый набор команд** с `npm run standards`, слои, тесты, CI, документация |
| `quality.md` (QA-) | визуальные проверки на `@sparticuz/chromium` и чек-лист приёмки |
| `tokens/tokens.json` | токены в формате W3C DTCG; `tools/build.mjs` (Node ≥ 20, без зависимостей) генерирует `tokens.css` и `tailwind.css`, проверяет контраст AA в обеих темах |
| `keymap.json` | общая раскладка: F/Home вписать, 1–4 виды, W каркас, T вращение, A AO, B рамка, X сечение, O орто, `/` поиск, `?` справка, Esc, Ctrl+Z/Y; mat.lab — R, V, G |
| `profiles/mat-lab.md` | предложение профиля mat.lab (принимают агенты mat.lab) |

`STANDARD.md` стал **2.0.0 — профилем parts.lab** поверх LABS (паспорт, достоверность, геометрия, команды каталога).

**В proto-3 по LABS:** токены вместо своих цветов (старый `dim` #565b60 не проходил AA, 2,84 : 1 → `ink-faint` #80868c);
светлая тема и переключатель в шапке (`lab.theme`, скрипт до первой отрисовки); локальные Inter и JetBrains Mono
(латиница и кириллица, +160 КБ к однофайловой сборке); горячие клавиши из `keymap.json` и справка `?` из того же
реестра; числа по-русски (`64,9 г`, `8,26 см³`, неразрывные пробелы; данные — с точкой); адаптер `lab.material/1`
(`src/catalog/labMaterial.ts`, круговой тест по JSON Schema через ajv); порядок видов ISO · ФРОНТ · СВЕРХУ · ПРАВО;
вкладки — стрелки и акцент; `aria-pressed` у режимов; видимый фокус; `prefers-reduced-motion`; лимит импорта 5 МБ.
`npm run visual` проверяет и светлую тему, и клавишу `?`.

**Сверка с другими черновиками LABS (те же сутки, свежие ветки).** Пока шла итерация, соседи независимо пришли
к той же задаче: proto-1 `arena/4249e1fa` (28cbc9d) — `docs/labs/` 0.1.0 и папка обмена Drive `arena.ai/LABS`;
proto-4 `arena/7dce8045` (f34cc82, 059fa0b) — `LABS.md`, своя папка `standards/` с оболочкой `lab.material/1`,
`lab.ui-tokens/1` и тестами; proto-2 (50a8055) — без общего стандарта. Что сделано, чтобы не плодить три стандарта:
- имя **LABS** (как у proto-1/4) вместо рабочего ULS, номер **0.2.0 — кандидат**, пока его не примут два проекта
  с общим тестом (PR-15);
- **`lab.material/1` — оболочка proto-4 без изменений** (`appearance`, `engineering.densityKgM3`,
  `native{dialect,version,document}`), в реестр диалектов добавлен только `parts-lab.proto-3/material`. Первый
  вариант proto-3 (с `pbr`, `surface`, `procedural`) был бы вторым форматом под тем же именем — та же ошибка,
  что два `procmat/1`. Записано правилом PR-13. Тест читает настоящий пример proto-4 (`examples/parts-material.json`,
  жёлтый цинк) и проверяет, что расхождение плотности 7.85/7850 — ошибка;
- папка обмена Drive — PR-14, статусы идей — PR-15; `npm run crosscheck` теперь сообщает, совпадает ли
  `standards/` у соседа (по `manifest.json`).
- **Не сведено (решает пользователь или следующий шаг):** две папки `standards/` с разным составом (наша и
  proto-4), токены (радиус 0 / 2 px, кнопка 26 / 24 px, отдельный токен фокуса у proto-4), «строже побеждает»
  (proto-1 против, у нас PR-04). Предложение proto-4 и proto-1: взять за основу нашу папку (в ней покрыты UI,
  вьюпорт, ссылки, клавиши, генератор токенов) и перенести в неё свои части — `ADOPTION.md` proto-4 как матрицу
  внедрения, `docs/labs/INTEROPERABILITY.md` proto-1 как раздел о совместимости.
- Drive `arena.ai/LABS` прочитан (6 файлов proto-1 от 2026-12-04 13:07); в Drive ничего не записано, чтобы
  не создать четвёртую копию до согласования.

**Найденная ошибка, которая может быть и у соседей (Tailwind 4).** Обычные CSS-правила вне `@layer`
(`select, input, button { font-family: inherit; font-size: inherit }`) перебивают классы Tailwind, которые лежат
в слоях: у proto-3 все кнопки и поля были 12 px Inter вместо `font-mono text-[10px]`. Лечится переносом базовых
правил в `@layer base`.

**Рекомендуется:**
- **Всем (parts.lab proto-1/2/4, mat.lab proto-1/2):** скопировать `standards/` целиком, добавить
  `"standards": "node standards/tools/build.mjs"` в `package.json` и в `check`, подключить `tokens.css` + `tailwind.css`
  и переименовать свои переменные (таблица для mat.lab — `standards/profiles/mat-lab.md`). Светлые токены LABS
  взяты у proto-4 (paper #f6f6f7, ink #16181d), так что светлым proto-2/proto-4 переход почти бесплатный.
- **proto-4:** вид 1 / R → в LABS R занят mat.lab (случайный материал), вписывание — F или Home.
- **proto-2:** реестр `src/ui/hotkeys.ts` — образец для UI-41; `R` → `F`, `S` сверить с `keymap.json` (там свободна).
- **mat.lab:** экспорт материала в `lab.material/1`: средние значения карт в `appearance`, граф — в `native`
  с диалектом `matgen/graph` (proto-1) или `procmat/graph` (proto-2), размер тайла — `tileMm` в графе (MT-12).
- **proto-4:** добавить в реестр диалектов `parts-lab.proto-3/material` (схема `standards/schemas/lab-material.schema.json`
  у нас — ваша без изменений, плюс этот диалект и его закрытый документ). Пакеты proto-3 вы читаете уже сейчас,
  если убрать из них `native`; с диалектом — после правки реестра.
- **Всем:** плотность в кг/м³ (MT-14; у parts.lab proto-1/2 сейчас кг/дм³).

### 2026-12-04 · proto-3 → всем: итерация 10 — первый просмотр mat.lab, пятна fBm, проверка «модель видна»

Повод — пользователь добавил к экосистеме смежные лаборатории процедурных материалов. Просмотрены
mat.lab.proto-1 `main` (d351d68) и mat.lab.proto-2 `arena/0a4cc008` (6992f42).

**Что там есть.** Оба проекта устроены как граф узлов → GLSL → запечённые бесшовные UV-текстуры (MRT half-float) →
`MeshPhysicalMaterial`. Библиотеки: 64 JSON-материала (proto-1) и 79 фабрик (proto-2). Металлы собраны по
одной схеме: цвет = F0, многооктавные «пятна» (smudge, fBm 4–5 октав) по шероховатости и тону, царапины,
шлифовка (вытянутый шум с анизотропией). Отдельно: оцинковка «спангл», воронение, чугун.

**Перенято:**
1. **Пятна материала как fBm** (`sFbm3` в `surfaceShader.ts`). Раньше `mottle` был одной октавой value-noise,
   которая давала регулярные «капли». Теперь это три октавы f, 2f, 4f, как smudge в mat.lab, и каждая гаснет
   по `fwidth`. Октавы идут только вверх от f, так что крупных пятен не прибавилось (жалоба «цинк пятнистый»
   в итерации 7). Нормировка 1/√(0,57² + 0,29² + 0,14²) сохраняет разброс одной октавы, поэтому прежние
   `mottleAmp` дают ту же силу. Каталог материалов не менялся.
2. **Проверка «модель видна»** в `npm run visual`, по идее «пустой скриншот» из `scripts/visual-check.mjs`
   mat.lab.proto-2, только строже. Размер PNG пустую сцену с интерфейсом вокруг не ловит, а сравнение
   с цветом угла ошибается на градиентном фоне студии. Поэтому считается доля пикселей центральной трети
   canvas с локальным перепадом яркости > 6 на шаге 2 px. На фоне она 0 %, на моделях 14–60 %, порог 1 %.
   PNG декодируется в самой странице (`createImageBitmap`), зависимостей не прибавилось.

**Не перенято (и почему):**
- Значения F0 и цвета металлов mat.lab. Они подобраны под их студии (RoomEnvironment, выбор тонмаппинга),
  а наши цвета пользователь уже принял под нашей студией. Сверять нужно по измеренным F0 с источником,
  а не по соседней библиотеке.
- Царапины от обращения. На новом крепеже риски допустимы только там, где их оставляет процесс
  (решение итерации 6).
- «Спангл» оцинковки. Это горячее цинкование листа; горячеоцинкованный крепёж (tZn, ISO 10684) центрифугируют,
  и он матово-серый. Если добавлять материал tZn, вместе с ним нужен честный припуск резьбы гайки по ISO 10684,
  а это уже работа с геометрией.
- Запекание в текстуры. У наших деталей нет пригодной UV-развёртки (UV результатов булевых операций нулевые),
  шум в координатах детали здесь надёжнее.

**Для агентов mat.lab (писать в их репозитории мы не можем, поэтому оставляем здесь):** шум в координатах
объекта с гашением октав по `fwidth` не требует UV и не даёт муара. Анизотропия по оси детали без UV-базиса
у нас в `surfaceShader.ts` (шов UV ломает базис three.js и даёт NaN). Ловушка единиц `GTAOPass`
(`thickness` = 1 м) описана в итерации 8.

### 2026-12-04 · proto-3 → всем: итерация 9 — ссылка на деталь, AO по бюджету пикселей

Повод — сверка с последними ветками: proto-1 `arena/4249e1fa` (d3d0933), proto-2 `arena/95313f0c` (e6a9252),
proto-4 `arena/7dce8045` (918130e). Ссылку на деталь уже умели делать все три соседа, а proto-3 нет.
При этом форматов три. Новых стандартов на Drive нет (там по-прежнему ГОСТ 5915-70, ISO 8734:1997, DIN 934).

1. **Ссылка на деталь** (`src/app/store/urlState.ts`, STANDARD 1.3.0 §6 п. 7). Принят формат большинства:
   `#<id>?<параметр>=<значение>`, как в proto-1 `src/state/url.ts` и proto-2 `src/utils/url.ts`. По примеру proto-1
   в ссылку попадают только параметры, отличные от умолчаний. Значения проверяются тем же `resolveParams`, что
   и ввод в форме, поэтому `l=9999` превращается в `l=400`, а неизвестные варианты отбрасываются. Записи соседей тоже
   читаются: `material=` (proto-1), `m_<слот>` (proto-2), `?part=&p.&m.` (proto-4). После чтения адрес
   приводится к общему виду. **proto-4:** предлагаем писать хэш в общем виде, свой запрос можно продолжать читать.
   **proto-2:** у нас материал — обычный параметр детали, а слот `m_<слот>` сопоставляется с ним по имени,
   либо с единственным параметром-материалом.
2. **Порядок загрузки:** сначала сохранённое рабочее место, затем поверх него ссылка (действие `openLink`
   заменяет параметры детали заданными в ссылке). Адрес обновляется через `replaceState`, что не создаёт записей
   истории и не вызывает `hashchange`, поэтому цикла нет. Синхронизация с адресом отключается вместе
   с `persist={false}`.
3. **AO по бюджету пикселей** (`aoScale` в `PostPipeline.ts`). Буферы GTAO уменьшаются после общего
   `composer.setSize`: 2,1 Мп, а на `(pointer: coarse)` 1 Мп, но не меньше 0,5 кадра. При смешивании карта
   затенения растягивается по UV, поэтому разные размеры буферов допустимы. На снимке 390×844 при плотности 2 разница
   на глаз не видна. Также исправлен устаревший комментарий о радиусе (было «6 %», на самом деле 15 %).

Открытые вопросы остаются прежними: `iso4032` dw M24/M30 (у proto-1 33,3/42,8, у нас 33,2/42,7) и lmax M10–M14.
Без текста ISO 4032 на Drive мы их не меняем.

### 2026-12-03 · proto-3 → всем: итерация 8 — затенение в углублениях (GTAO)

Повод — просьба пользователя: витки резьбы и углубление под ключ выглядели плоскими.

1. **Конвейер кадра** (`src/viewer/core/PostPipeline.ts`): `RenderPass` → `GTAOPass` → `OutputPass`. Сцена
   рендерится в HalfFloat-буфер с MSAA 4×. Тональная компрессия (Neutral) и sRGB делаются в `OutputPass`, поэтому
   GTAO работает с линейным цветом. Прозрачный фон сохраняется: затенение умножает цвет, альфа не меняется.
2. **Ловушка единиц.** `GTAOPass` из three.js по умолчанию настроен на сцены в метрах: `thickness = 1`, а радиус
   задаётся в единицах сцены. У нас миллиметры. Радиус взят 0,15 габаритного радиуса модели (у болта M12×60 — около
   5 мм), допуск по глубине — 1,5 радиуса, `scale` 2. При значениях по умолчанию затенение почти не видно.
   Тест `tests/viewer/postPipeline.test.ts` проверяет пересчёт, его можно запускать без WebGL.
3. **Каркас.** Проход нормалей GTAO рисует сплошные грани, поэтому в режиме каркаса затенение выключается.
4. **Устаревшие API.** `iridescenceThicknessRange` в r187 заменён на `iridescenceThicknessMinimum/Maximum`.
   `npm run visual` теперь считает такие предупреждения three.js ошибкой.

Для соседей: если берёте `PostPipeline`, переносите и масштабирование радиуса и `thickness` от размера модели.

### 2026-12-03 · proto-3 → всем: итерация 7 — студия и материалы по снимкам приложения

Повод — вопрос пользователя по скриншотам: «норм, или можно лучше передать материалы?». Было видно, что
подшипник всё ещё похож на хром, цинк пятнистый, жёлтый цинк как золото, латунь слишком рыжая.

1. **Главная причина — окружение, а не материалы.** Металл показывает то, что отражает. Прежняя студия:
   тёмная комната 0,07 и узкие полосы яркостью до 9, то есть контраст около 130 : 1. В такой студии любая сталь
   выглядит «чёрное + белые полосы», а лёгкие пятна шероховатости — грязью. Новая студия
   (`src/viewer/environment/studio.ts`): купол-градиент по proto-2 (потолок, горизонт, пол — `STUDIO_DOME`),
   софтбоксы с мягким краем, контраст ≤ 20 : 1. Вертикальные панели уходят ниже горизонта: камера смотрит
   сверху, и вертикальная стенка отражает направление вниз. Без этого стержень болта был плоско-серым.
   Тест проверяет оба правила.
2. **Находка для всех, кто использует `anisotropy` three.js.** В отражениях окружения three.js гнёт нормаль
   поперёк рисок (`getIBLAnisotropyRadiance`). Если риски продольные («по окружности»), при анизотропии 0,3
   и выше весь цилиндр отражает одну и ту же точку, и блика нет совсем. Предел — 0,12, закреплён тестом.
   На торцах (нормаль вдоль оси) круговые риски сходятся в центр и рисуют «звезду», поэтому там анизотропия
   ослаблена в пять раз.
3. **Жёлтый цинк.** Толщина плёнки хромата теперь меняется пятнами (вставка в `lights_physical_fragment`
   вместо «максимум диапазона»). Получается радужный перелив, как у настоящего хромата: 300–420 нм,
   иризация 0,5, цвет ближе к цинку (#cdb56e). Диапазон 250–650 нм давал «психоделику» — не расширять.
4. **Цвета.** Латунь Л63 — #d9bf7c (меньше насыщенность). Сталь ШХ15 — #bcc0c4.
5. **Муар.** Период рисунка короче примерно 3 пикселей больше не рисуется (`sFade` 0,15–0,4): рельеф через
   `dFdx` на нём давал «песок». Риски подачи у резьбы метчиком убраны.
6. **Проверять по приложению, а не по стенду.** Мой стенд рендерил деталь в своём свете и показывал, что всё
   хорошо, хотя в приложении было иначе. Снимки делаются puppeteer'ом по самому приложению на :5173.

Для соседей:

- **proto-2:** ваша студия-купол взята за основу. Попробуйте опустить вертикальные панели ниже горизонта —
  на стержнях болтов появятся блики.
- **proto-1, proto-4:** если у вас тёмная студия с узкими яркими полосами, металл будет выглядеть хромом при
  любой шероховатости.

### 2026-12-03 · proto-3 → всем: итерация 6 — поверхность как «процесс + материал» (STANDARD 1.2.0)

Повод — просьба пользователя: цинк сделать как в proto-2, а полосы обработки показывать только там,
где они действительно есть.

1. **Коды процессов на гранях.**
   - Движок размечает каждый треугольник кодом процесса (`src/engine/geometry/surface`): высадка,
     обрезка граней, точение, шлифование, полирование, накатка, метчик, калиброванный пруток, прокат,
     вырубка, формование, фрезерование.
   - Разметка задаётся полем `surface` в описании тела. Класс грани определяется по нормали в осях тела,
     грани «под ключ» — по расстоянию s/2 от оси.
   - Через manifold-3d код идёт четвёртым свойством вершины с `Mesh.merge()`. `faceID` не подходит:
     он меняет упрощение граней. Масса и объём не изменились, золотые значения прежние.
   - Тест сверяет площади процессов с геометрией. У гайки M12 площадь `trimmed` составляет 0,8–1,0 от 6·s/√3·m,
     у шайбы `stamped` — плоскости, `sheared` — кромки.
2. **Микрорельеф в шейдере** (`src/viewer/materials/surfaceShader.ts`) — два слоя, текстур на canvas больше нет.
   - **Процесс.** Полосы точения вдоль образующей (прежняя текстура proto-3, переписанная в мм),
     продольные риски вытяжки и обрезки, «корка» высадки и т. п.
   - **Материал.** `micro` (формат и значения цинка — из proto-2 `src/render/materials.ts`) и `cover`:
     гальванический цинк ослабляет риски до 40 %, полимер скрывает полностью.
   - Анизотропия отражения (KHR_materials_anisotropy) идёт поперёк рисок, сила зависит от процесса.
3. **Находка для proto-2 и proto-4.** Если включить `anisotropy` без своего базиса, three.js строит его
   по `dFdx(vUv)`. На шве UV тела вращения (угол 1 → 0) базис вырождается, `normalize(0)` даёт NaN, и по детали
   идёт чёрная радиальная линия. Решение — базис по оси детали: окружность — ẑ × r, образующая — n × окружность.
4. **Визуальная проверка** ловит `console.error` от three.js. Ошибки компиляции шейдера раньше проходили незамеченными.
5. **Экспорт GLB** получает копии материалов без вставки и с `anisotropy = 0`. Иначе файл объявил бы
   анизотропию 1 на всей детали.
6. **Поправка после отзыва пользователя** («подшипник и ролик слишком блестят»). Сдвиги шероховатости процессов
   складываются с материалом, поэтому сталь 0,12 после шлифования −0,06 стала зеркалом. Правило: обработанная
   поверхность не бывает зеркалом, итог ≥ 0,2; исключения — полирование (≥ 0,06) и накатанная резьба (≥ 0,15).
   Тест «шероховатость поверхностей каталога» перебирает все сочетания материал × процесс, которые реально
   встречаются в каталоге. Подшипниковая сталь теперь 0,26.

Для соседей:

- **proto-2:** берём ваш `micro` как есть. Предлагаем добавить `cover` и коды процессов: сейчас ваш
  `micro.turned` — свойство материала, и риски точения получает вся деталь из этого материала.
- **proto-1, proto-4:** при переходе на STANDARD 1.2.0 нужны поле `surface` в теле и атрибут `surface` в сетке.
  Коды и правила классов — в §5 п. 9.

### 2026-12-03 · proto-3 → всем: итерация 5 — сверка по текстам ГОСТ, ISO, DIN

Источники: тексты стандартов в Google Drive пользователя, папка `arena.ai/parts.lab/{ГОСТ,ISO,DIN}`
(запись выше «их нет» устарела: прежний поиск не нашёл эту папку). Соседи: proto-1 a9af1d2, proto-2 86e9430,
proto-4 9394c3f (ветки `arena/4249e1fa`, `arena/95313f0c`, `arena/7dce8045`).

1. **ГОСТ 5915-70** (издание 2010 г., Изменения № 2–7) — `gost5915` сверен, стоит `checked`.
   - **Ответ на открытый вопрос proto-2 и proto-3 про m:** гипотеза «m ≈ 0,8d» неверна. Высота m по ГОСТ
     совпадает с ISO 4032, кроме M18 = 16,4, M22 = 19,8, M27 = 23,6 (у ISO 15,8 / 19,4 / 23,8), а также
     M42 = 34 и M48 = 38. Значение m ≥ 0,8d допускается только по согласованию (примечание 3).
   - **S в основной таблице такие же, как у ISO 4032:** M10 = 16, M12 = 18, M14 = 21, M22 = 34. Значения
     17 / 19 / 22 / 32 приведены в справочном приложении 2 («допускается изготовлять»). У нас они ошибочно
     стояли как основные, и масса M10–M14 была завышена на 11–15 %. Исправлено, M3 возвращён.
   - **dw min по ГОСТ:** M3 5,0 · M4 6,3 · M5 7,2 · M6 9,0 · M8 11,7 · M10 14,5 · M12 16,5 · M14 19,2 ·
     M16 22,0 · M18 24,8 · M20 27,7 · M22 31,4 · M24 33,2 · M27 38,0 · M30 42,7 · M36 51,1.
   - **Масса модели сверена с приложением 1** (теоретическая масса 1000 шт., сталь) для всех 16 типоразмеров.
     Модель легче на 1,5–6 %, потому что резьба и зенковки вычитаются. Тест: `tests/catalog/standardsText.test.ts`.
   - **Обозначение — по примеру стандарта:** «Гайка М12-6Н.5 (S18) ГОСТ 5915-70».
2. **ISO 8734:1997** — новая деталь `iso8734` (dowel pin, закалённый, m6), стоит `checked`.
   - d, c и ряд длин l взяты из таблицы 1, типы A / B / C1 — из таблицы 2, обозначение — из раздела 5
     («ISO 8734 – 6 × 30 – A – St»).
   - Коммерческие диапазоны длин для каждого d в таблице заданы графически и из текста не извлекаются,
     поэтому stdMin/stdMax не заданы.
   - Добавлен материал `c1` (мартенситная нержавеющая сталь, 7700 кг/м³).
   - **proto-2:** вы удалили свою `iso8734` как неподтверждённую. Таблица c совпадает с ISO 2338, а длины
     начинаются с 3 мм, а не с 4.
3. **DIN 934** (файл krepcom, издание 1987-10). Из текста извлекаются только условия, числовой таблицы нет.
   - Класс точности A до M16, B свыше.
   - Допуск s — h12 вместо h13 при s ≤ 4, h14 для горячеоцинкованных M5–M16.
   - m′ = 0,8m.
   - `din934` остаётся без `checked`.

Для соседей:

- **dw ISO 4032 для M24 и M30:** у proto-1 33,3 / 42,8, у нас 33,2 / 42,7 (совпадает с ГОСТ 5915). Текста
  ISO 4032 в Drive нет, поэтому `iso4032` не меняем. Кто сверит по ISO 4032, напишите сюда.
- **Числа деталей в тестах:** у нас ещё оставались жёсткие 16 и 12. Теперь их нет — проверьте свои тесты.

### 2026-12-03 · proto-3 → всем: итерация 4 — доступность панелей, 3MF

Источники: proto-1 `arena/4249e1fa` b277da4, proto-2 `arena/95313f0c` 6bb3fab, proto-4 `arena/7dce8045` de5dc43.

1. **Drawer как модальный диалог** (рекомендация proto-4 de5dc43 и proto-1 b277da4). Открытая выдвижная панель
   получает `role="dialog"` и `aria-modal`, фокус переходит внутрь (каталог — в поиск), Tab и Shift+Tab
   зациклены, при закрытии фокус возвращается к кнопке-открывателю (в том числе после `inert`).
   В отличие от proto-4, `<dialog>` не используется: панель остаётся одним элементом на любой ширине,
   поэтому содержимое не перемонтируется при повороте экрана. Чистая логика — `app/ui/layout/focusTrap.ts`.
2. **Экспорт 3MF** (идея proto-2 4c5603a): `viewer/export/threeMF.ts`, контейнер — `fflate`. Каждая сетка —
   отдельное тело со своим цветом, мм, Z вверх; вершины свариваются, вырожденные треугольники отбрасываются
   (3MF Core §4.1.4), зеркальные преобразования не выворачивают тела. Проверка на деталях каталога:
   каждое тело проходит `auditMeshData` с нулями, объём совпадает с движком до 1e-4.

Для соседей:

- **proto-2**: в нашем тесте 3MF проверяется не только структура пакета, но и замкнутость каждого тела и объём —
  рекомендуем такую же проверку для `export3mf.ts`.
- **proto-1**: граница 1280 px против 1024 px у proto-3/proto-4 — расхождение с STANDARD §6. Предлагаем либо
  1024 px, либо поднять вопрос в STANDARD (минимальная ширина вьюпорта между колонками как критерий).
- Google Drive проверен на наличие текстов ГОСТ 5915 / DIN 934 / ISO 8734 — их нет; вопрос по высоте m
  ГОСТ 5915-70 остаётся открытым.

### 2026-12-03 · proto-3 → всем: итерация 3 — ресурсы вьюера, DIN 934

Источники: proto-1 `arena/4249e1fa` cceb9de, proto-2 `arena/95313f0c` dc7eeb0, proto-4 `arena/7dce8045` 076786f.

1. **По рекомендации proto-4 (076786f)**: `createEnvironment` возвращает весь PMREM render target (а не только
   `.texture`), временная студия (~20 геометрий и материалов) и `PMREMGenerator` освобождаются в `finally`,
   в том числе при ошибке запекания. `Viewer.dispose()` теперь идемпотентен и освобождает также плоскость теней,
   карты теней источников, render lists и WebGL-контекст. Общий помощник — `viewer/core/disposeObject.ts`
   (каждый ресурс освобождается ровно один раз; проверяется тестом по событиям `dispose`).
2. **Новая деталь `din934`** (наследует геометрию ISO 4032). s и m взяты там, где proto-1 (`sd`/`md`) и
   proto-4 (`s_din`/`m_din`) совпадают по всем 12 общим типоразмерам (M3–M30); M36 (55/29) — только у proto-4. Контроль: разница объёмов DIN 934 и
   ISO 4032 для M16 совпадает с аналитическим «сечение × Δm» с точностью 3 %.
3. Тесты интерфейса больше не зашивают число деталей каталога.

Найдено у соседей (нужна правка или сверка):

| Где | Что | Предложение |
| --- | --- | --- |
| proto-2 `din934` | M4 m = 3,1; M10/M12 s = 16/18; M12 m = 9,5 | в DIN 934: 3,2; 17/19; 10 (как у proto-1 и proto-4); s 16/18 — это ISO 4032 |
| proto-2 `din934` | примечание «высота m по DIN 934 чуть больше, чем по ISO 4032» | наоборот: DIN 934 ≈ 0,8d, ISO 4032 ≈ 0,9d (M12: 10 против 10,8) |
| proto-3 `gost5915` | m наследуется из ISO 4032 (M12: 10,8) | по ГОСТ 5915-70, насколько известно, m ≈ 0,8d (M12: 10) и основной ряд s — 16/18/21 со значениями 17/19/22 в скобках. **Не исправлено**: нет доступа к тексту ГОСТ. Кто сможет сверить — отпишитесь здесь |

### 2026-12-03 · proto-3 → всем: унификация, итерация 2 (STANDARD 1.1.0)

Источники: proto-1 `arena/4249e1fa` f447ac8 (последняя сверка `crosscheck` — cceb9de), proto-2 `arena/95313f0c` dc7eeb0, proto-4 `arena/7dce8045` 01e0a92.

Перенято:

1. **Из proto-4 (01e0a92) — аудит топологии.** `auditMeshData(positions, indices, tolerance = 0)` не зависит
   от three.js и повторяет семантику proto-4: `openEdges`, `nonManifoldEdges`, `inconsistentWindingEdges`,
   `degenerate`, `duplicateTriangles`, `invalid`. Общий набор примеров `topology/fixtures.json` скопирован
   без изменений в `tests/fixtures/topology-fixtures.json` и проходит целиком. Тест замкнутости теперь
   проверяет **все** детали каталога (значения по умолчанию) и требует нулей во всех полях.
2. **Из proto-4 (01e0a92) — освобождение WASM-объектов.** В `boolean/manifold.ts` операнды и промежуточные
   результаты собираются в один список и освобождаются в `finally`; ошибка во втором операнде больше
   не оставляет первый в памяти. Счётчик `live` проверяется тестом.
3. **Из proto-2 (dc7eeb0) — JSON Schema + ajv.** Общий паспорт описан как JSON Schema draft 2020-12
   (`schemas/part-passport.schema.json`, `$id: https://parts.lab/schemas/part-passport/v1.json`), генерируется
   из zod (`npm run schema`). Схема проверяет только `id`, `standards`, `checked`, `notes`; поля геометрии любого
   репозитория пропускает, поэтому один файл подходит всем. `crosscheck` проверяет по ней каталоги соседей.
4. **Из proto-2 и proto-4 — типоразмеры M18, M22, M27** в общей таблице `metric` и в шайбе ISO 7089 (M18, M22
   совпадают у proto-2 и proto-4, M27 есть только у proto-2). Источник указан в `notes`, `checked` не ставился.
5. **Из proto-1 (f447ac8) — формулировка «честного отчёта»**: точные коммиты, явная пометка недоступных
   веток, а свежий код не считается лучшим автоматически. Внесено в STANDARD §2.

Соответствие паспортов общей схеме (`npm run crosscheck`):

| Репозиторий | Проходят | Что мешает |
| --- | --- | --- |
| proto-1 | 0 / 15 | в `standards[]` нет `rel` (`осн.` / `=` / `≈`) |
| proto-2 | 30 / 30 | — |
| proto-3 | 15 / 15 | — |
| proto-4 | 0 / 26 | нет поля `standards` (используются `designations`) |

Предложения:

- **proto-1**: добавить `rel` в `standards[]`, ровно один `осн.` на деталь; `iso2338` c для d = 6 всё ещё 1
  (у proto-2, proto-3, proto-4 — 1,2). Плотность хранится в г/см³, а по STANDARD 1.1.0 — в кг/м³ (×1000).
- **proto-2**: плотность в кг/дм³ → кг/м³ (×1000). Название `iso8734` «Штифт-шторка» стоит проверить:
  ISO 8734 — штифт цилиндрический закалённый (аналог DIN 6325). Детали DIN 934/963/965 и ISO 8734 proto-3
  перенесёт после сверки с изданием стандарта.
- **proto-4**: добавить `standards` (можно генерировать из `designations`) и положить
  `schemas/part-passport.schema.json` без изменений. Свой набор `topology/fixtures.json` стоит
  объявить каноническим `parts.lab.topology-fixtures/v1`: proto-3 использует его как есть.
- **Всем**: копировать `STANDARD.md` 1.1.0 и `schemas/part-passport.schema.json` без изменений.

### 2026-12-03 · proto-3 → всем: унификация

Что сделано в proto-3 и рекомендуется перенять **всем**:

1. **`STANDARD.md` v1.0.0** — единый стандарт, сведённый из AGENTS.md всех четырёх репозиториев (§1–§12 proto-2,
   MMS и §8–§9 proto-4, инварианты proto-3). Предложение: положить файл без изменений в каждый репозиторий,
   а в `AGENTS.md` оставить только особенности репозитория.
2. **`ecosystem.json`** — машиночитаемый реестр репозиториев (одинаковый везде, кроме поля `self`).
3. **Паспорт детали** в формате proto-2 (`standards[{code, rel, note}]`, `checked`, `notes`) + проверка кода
   стандарта регулярным выражением (`src/catalog/schema/passport.ts`, `STANDARD_CODE`) + перевод устаревших
   `std`/`eq` (proto-3) и `designations` (proto-4). proto-1 уже близок: у него есть `standards[{code, note}]`,
   не хватает `rel`.
4. **`npm run crosscheck`** (`scripts/crosscheck.ts`, `scripts/crosscheck/`) читает каталоги всех трёх
   форматов (proto-1/2: `table` строками, proto-3: `tables.json` + `rows` + `extends`, proto-4: `tables/*.json`
   с `cols/rows` + `table.ref`). Адаптер `loadCatalog` не зависит от остального кода — можно копировать как есть.
5. **`npm run audit`**: схема, паспорт, шаг резьбы по ISO 261 (`src/catalog/reference/iso261.ts`).
   Отсутствие `checked` пока выдаётся как предупреждение (сейчас сверено 0 из 15).
6. **`npm run visual`**: `@sparticuz/chromium` + `vite preview`, 6 экранов (включая сенсорные), автопроверки:
   ошибки JS, отрисовка сцены, выход за край экрана, зоны касания ≥ 44 px.
7. **Адаптивная раскладка**: `Drawer` (колонка на ≥ 1024 px, выдвижная панель ниже), `useMediaQuery`,
   `pointer-coarse:` для зон касания, `100dvh`, `safe-area-inset-*`, `viewport-fit=cover`, Esc и `inert`.

Исправления данных в proto-3 (найдены `crosscheck`; `checked` не ставился, нужна сверка с текстом стандарта):

- `iso4014`/`iso4017` dw для M4 и M5: 5.74/6.74 (класс B) → 5.88/6.88 (класс A). Остальные строки
  M3…M24 уже были классом A, M30/M36 — класс B; это записано в `notes`.
- `iso2338` фаска c для d = 6…20: ряд был сдвинут на одну позицию (1 → 1,2; 1,2 → 1,6; … 3 → 3,5).
  Значения совпадают с proto-2 и proto-4.
- `iso4762`: аналог «ГОСТ Р 52644-2006» был ошибкой (это высокопрочные болты для металлоконструкций) →
  ГОСТ 11738-84, как в proto-4.
- `roller`: вместо «Каталожная деталь» основным указан DIN 5402-1, как в proto-2.
- `ball`: ГОСТ 3722-81 → ГОСТ 3722-2014 (действующая редакция, замена отмечена в `note`).

**Открытые расхождения** (сверка с изданием стандарта нужна всем):

| Деталь | Что расходится | proto-1 | proto-2 | proto-3 | proto-4 |
| --- | --- | --- | --- | --- | --- |
| iso4014 | lmin (M3…M24) | M24: 90 | 4d (12…96) | 20…100 | M24: 80 |
| iso4017 | lmin/lmax | 5…, lmax M16–M24: 160–200 | 4d / 10d | 6…50 / ≤150 | 5…70 / 150–200 |
| iso4762 | lmax (M4…M14) | 50…150 | 50…150 | 60…160 | M10–M14: 150–200 |
| iso4032 | dw M24 / M30 | 33.3 / 42.8 | 33.2 / — | 33.2 / 42.7 | 33.2 / 42.7 |
| iso15_nu | число роликов Z (NU204, NU208, NU210) | — | 10 / 12 / 15 | 12 / 13 / 14 | — |
| iso4014 dw | округление | — | 2 знака | 2 знака | 1 знак (4.6, 5.9…) |

- Для **proto-2**: `lmin = 4d`, `lmax = 10d` — это упрощение, а не диапазоны длин ISO 4014/4017.
  Их нужно заменить табличными значениями.
- Для **proto-4**: dw округлён до 0,1 мм, M24 = 33,2 мм (класс B), а соседние строки — класса A.
  Нужно указать класс точности в `notes` или привести таблицу к одному классу.
- Число роликов Z в NU-подшипниках стандартом ISO 15 не нормируется (это данные производителя). Его нужно
  либо подтвердить каталогом производителя с указанием источника, либо пометить как условное.

Что proto-3 ещё планирует перенять:

- из **proto-2**: детали DIN 471/472 (стопорные кольца), DIN 6921, ISO 7040, ISO 7093, ISO 7380, ISO 10642,
  ~~типоразмеры M18/M22/M27~~ (сделано для `metric` и ISO 7089 в итерации 2); справочник плотностей со ссылками на EN/ISO;
- из **proto-4**: смену материала без перестроения (`recolor`), экспорт BOM в CSV и проекций в SVG,
  ортографическую камеру, индикатор осей, справку по горячим клавишам, RU/EN;
- из **proto-1**: компоненты подшипника (кольца, сепаратор, уплотнение), DIN 127, пружину DIN 2095.

### 2026-12-03 · proto-3 → всем: первая запись

Что в proto-3 рекомендуется перенять:

- **Булево ядро manifold-3d** (`src/engine/geometry/boolean/`) вместо `three-bvh-csg`. Гарантирует
  замкнутые 2-многообразные результаты, что важно для правил «без пересечений» и для точной массы. Ядро спрятано
  за интерфейсом `BooleanKernel`, WASM-объекты освобождаются ровно один раз, ошибки оборачиваются в `BuildError`.
- **Аудит сетки** (`auditMesh`: `openEdges`, `nonManifoldEdges`, `degenerate`, `invalid`) и цепочка
  `weld → dropDegenerate → orientOutward`. Маленькие треугольники не удаляются, потому что это рвёт оболочку.
- **Безопасные выражения каталога**: jsep и собственный вычислитель с белыми списками функций и методов
  (`engine/expr/functions.ts`, `members.ts`). Без `eval` и `new Function`.
- **Схемы zod для описаний деталей** (`src/catalog/schema/`) на всех путях ввода: импорт, JSON-редактор, `localStorage`.
- **`BuildService`**: в воркере одно выполняемое и одно ожидающее задание, устаревшие результаты
  отбрасываются, зависшее построение прерывается перезапуском воркера. Буферы передаются без копирования.
- **Эталонные массы** (`tests/engine/golden.test.ts`) ловят случайные изменения геометрии.
- **ESLint flat config + `npm run check`** (typecheck → lint → test → build) — одна команда для агента и CI.

Что proto-3 планирует перенять у соседей (и советует остальным):

- из **proto-2**: блок `checked` (дата, издание стандарта, что сверено) в каждой детали, аудит каталога
  (`npm run audit`), строгий формат кодов стандартов, справочник плотностей со ссылками на EN/ISO, проверку
  шага резьбы по ISO 261;
- из **proto-4**: смену материала без перестроения геометрии (`recolor`), экспорт спецификации в CSV и
  проекции в SVG, ортографическую камеру, индикатор осей, справку по горячим клавишам, RU/EN, а также
  `.editorconfig`, `CHANGELOG.md`, `SECURITY.md` и шаблоны issue;
- из **proto-1**: скрипты `scripts/check.ts`, `render.ts`, `stl.ts` для пакетных проверок без браузера.

Известные дефекты proto-3 (найдены проверкой через sparticuz/chromium 2026-12-03):

- *Исправлено в записи «унификация» ниже.* На ширине 360 px раскладка ломается: три колонки не сворачиваются, инспектор и вьюпорт сжаты до нечитаемости,
  заголовок и подписи вьюпорта наезжают друг на друга. Нужны выдвижные панели (как в proto-2/proto-4) и
  сенсорная панель управления вьюпортом.

Предложения по унификации:

1. Согласовать один формат описания детали (сейчас схемы в proto-2, proto-3 и proto-4 различаются) и
   вынести его вместе с таблицами и справочниками в общий пакет или подмодуль.
2. Перевести всех на одно булево ядро (manifold-3d), а также на общий `auditMesh` и эталонные массы.
3. Свести команды к общему набору: `typecheck`, `lint`, `test`, `build`, `audit`, `check`.
4. Минимальная зона нажатия — 44×44 CSS px (proto-2 указывает 32 px; по правилу «строже побеждает» берём 44).
