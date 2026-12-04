import js from "@eslint/js";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["dist/**", "coverage/**", "node_modules/**"] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ["**/*.{ts,tsx}"],
    languageOptions: {
      ecmaVersion: 2022,
      globals: { ...globals.browser, ...globals.node },
    },
    plugins: { "react-hooks": reactHooks, "react-refresh": reactRefresh },
    rules: {
      ...reactHooks.configs.recommended.rules,
      "react-refresh/only-export-components": ["warn", { allowConstantExport: true }],
      // Каталог и геометрия работают с динамическими значениями: типы проверяет tsc.
      "@typescript-eslint/no-explicit-any": "off",
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }],
      "no-empty": ["error", { allowEmptyCatch: true }],
    },
  },
  {
    // Провайдеры экспортируют свои хуки рядом с компонентом — это осознанный шаблон.
    files: ["src/app/store/StoreProvider.tsx", "src/app/build/BuildProvider.tsx"],
    rules: { "react-refresh/only-export-components": "off" },
  },
  {
    // Инструменты общего стандарта LABS — чистый Node.js без зависимостей.
    files: ["standards/tools/**/*.mjs", "scripts/labs/**/*.mjs"],
    languageOptions: { ecmaVersion: 2023, sourceType: "module", globals: { ...globals.node } },
  },
  {
    // Тесты и конфигурация сборки выполняются в Node.
    files: ["tests/**/*.{ts,tsx}", "vite.config.ts", "eslint.config.js"],
    languageOptions: { globals: { ...globals.node } },
  }
);
