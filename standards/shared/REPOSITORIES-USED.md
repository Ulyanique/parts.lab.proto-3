# LABS — реестр уже используемых репозиториев

Срез 2026-12-03 (parts.lab.proto-1), дополнен 2026-12-04 (parts.lab.proto-3). «Используется» означает конкретное подтверждённое применение хотя бы в указанном проекте, **не** использование всей экосистемой. Реестр начальный и неполный; реальные версии зависимостей — в lockfile проекта. См. также [кандидаты](REPOSITORIES-CANDIDATES.md) и [практики](PRACTICES.md).

| Репозиторий | Подтверждённое применение / версия и доказательство | Условия и границы |
| --- | --- | --- |
| [Ulyanique/parts.lab.proto-1](https://github.com/Ulyanique/parts.lab.proto-1) | Проект и источник проверок, снимок `5df82af`; [отчёт](../exchange/parts-proto-1-cage-worker-2026-12-03.md). | Не эталон достоверности всех данных; проект LABS. |
| [Ulyanique/parts.lab.proto-2](https://github.com/Ulyanique/parts.lab.proto-2) | Идея общей команды verify и адаптация материалов, источники с commit в [AGENTS.md](../../AGENTS.md). | Заимствования MIT по документированным снимкам; совпадение визуала или данных не доказано. |
| [Ulyanique/parts.lab.proto-3](https://github.com/Ulyanique/parts.lab.proto-3) | Адаптированы идея панелей, подход к сверке каталога и материалы/студия; commit и ограничения в [AGENTS.md](../../AGENTS.md). | Заимствования MIT по документированным снимкам; процессы граней не перенесены. |
| [mrdoob/three.js](https://github.com/mrdoob/three.js) | Production-зависимость `three`, ^0.187.0; `package.json`, например `src/viewer`. | MIT; обновления требуют проверки отображения и экспорта. |
| [gkjohnson/three-bvh-csg](https://github.com/gkjohnson/three-bvh-csg) | Production CSG ^0.0.19, `package.json`, `src/engine`. | MIT; диагностированы неманифолдные рёбра, см. отчёт. |
| [gkjohnson/three-mesh-bvh](https://github.com/gkjohnson/three-mesh-bvh) | Production-зависимость ^0.10.0 и приближённый аудит сборок, `package.json`, `scripts/audit-assembly.ts`. | MIT; пустой отчёт не доказывает отсутствия пересечений. |
| [microsoft/playwright](https://github.com/microsoft/playwright) | `playwright-core` 1.65.2, browser smoke/Worker scripts в parts.proto-1. | Apache-2.0; нужен совместимый установленный браузер. |
| [Sparticuz/chromium](https://github.com/Sparticuz/chromium) | Временный `@sparticuz/chromium` 158.0.0 для проверок parts.proto-1, [инструкция](BROWSER-TESTING.md). | MIT; не включён в production-зависимости, Linux headless, условия безопасности в инструкции. |
| [elalish/manifold](https://github.com/elalish/manifold) | `manifold-3d` 3.5.5 — изолированный эксперимент, `src/engine/experimental` и `scripts/audit-cage-experimental.ts`. | Apache-2.0; **не** production-ядро, результаты и ограничения в отчёте. |
| [vitest-dev/vitest](https://github.com/vitest-dev/vitest) | Unit-тесты через `npm test`, версия определяется lockfile. | MIT; прохождение тестов не доказывает корректность моделей целиком. |
| [Ulyanique/parts.lab.proto-4](https://github.com/Ulyanique/parts.lab.proto-4) | В parts.proto-3 принята оболочка `lab.material/1` из `059fa0b` (схема без изменений + диалект proto-3), тест читает их пример. | Проект LABS; их токены `lab.ui-tokens/1` ещё не сведены с токенами `standards/`. |
| [Ulyanique/mat.lab.proto-1](https://github.com/Ulyanique/mat.lab.proto-1), [mat.lab.proto-2](https://github.com/Ulyanique/mat.lab.proto-2) | В parts.proto-3 перенят приём «пятна как fBm из трёх октав» (smudge), `afe703e`; значения не переносились. | Проекты LABS; у них UV-текстуры, у parts.lab шум в мм без UV. |
| [mrdoob/three.js](https://github.com/mrdoob/three.js) | parts.proto-3: `three` 0.187.0 — рендер, GTAOPass, экспорт GLB/STL/OBJ/3MF. | MIT. |
| [elalish/manifold](https://github.com/elalish/manifold) | parts.proto-3: `manifold-3d` 3.5.5 — **основное** ядро CSG (замкнутые тела, масса по объёму); в proto-1 — эксперимент. | Apache-2.0; WASM, нужен `loadWasmBinary()` на странице. |
| [Sparticuz/chromium](https://github.com/Sparticuz/chromium) + [puppeteer/puppeteer](https://github.com/puppeteer/puppeteer) | parts.proto-3: `@sparticuz/chromium` 158.0.0 + `puppeteer-core` 26.0.0 в devDependencies, `npm run visual`. | MIT / Apache-2.0; Linux headless, SwiftShader. |
| [facebook/react](https://github.com/facebook/react) | parts.proto-3: React 19.2.6, интерфейс. | MIT. |
| [vitejs/vite](https://github.com/vitejs/vite) + [richardtallent/vite-plugin-singlefile](https://github.com/richardtallent/vite-plugin-singlefile) | parts.proto-3: Vite 7.3.7, однофайловая сборка 2.3.0 (`dist/index.html`, ≈ 2,9 МБ). | MIT. |
| [tailwindlabs/tailwindcss](https://github.com/tailwindlabs/tailwindcss) | parts.proto-3: Tailwind 4.1.17, классы из токенов LABS. | MIT; базовые стили — только в `@layer base`. |
| [colinhacks/zod](https://github.com/colinhacks/zod) | parts.proto-3: zod 4.6.7 — проверка каталога, импорта и `lab.material/1`. | MIT. |
| [ajv-validator/ajv](https://github.com/ajv-validator/ajv) | parts.proto-3: ajv 8.20.0 (dev) — тесты по JSON Schema (`lab.material/1`, паспорт). | MIT. |
| [vitest-dev/vitest](https://github.com/vitest-dev/vitest) | parts.proto-3: vitest 5.1.2, 404 теста. | MIT. |
| [fontsource/font-files](https://github.com/fontsource/font-files), [rsms/inter](https://github.com/rsms/inter), [JetBrains/JetBrainsMono](https://github.com/JetBrains/JetBrainsMono) | parts.proto-3: шрифты Inter Variable и JetBrains Mono 5.3.0, только латиница и кириллица. | Пакеты MIT, шрифты SIL OFL 1.1. |

Лицензии внешних репозиториев указаны по GitHub metadata на дату среза; проверяйте LICENSE, условия зависимостей и конкретной версии перед переносом/распространением. Роли могут меняться: практика из соседа не означает внедрения всех его компонентов. Добавляйте ссылку на код/commit, проект-потребитель, назначение, версию, дату, статус и известные ограничения; регулярно перепроверяйте записи.
