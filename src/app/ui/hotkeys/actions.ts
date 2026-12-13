/** Горячие клавиши parts.lab: что реализовано и куда ставит фокус `/`. */

/** Поле поиска каталога (CatalogPanel), в которое `/` ставит фокус. */
export const SEARCH_INPUT_ID = "catalog-search";

/**
 * Реализованные действия: по этому списку строится справка `?` (UI-42). `app.close` (Esc) обрабатывают
 * сами панели и диалоги. Тест сверяет список с общей раскладкой standards/keymap.json.
 */
export const IMPLEMENTED = new Set([
  "view.fit",
  "view.iso",
  "view.front",
  "view.top",
  "view.right",
  "view.wire",
  "view.rotate",
  "app.search",
  "app.help",
  "app.close",
]);
