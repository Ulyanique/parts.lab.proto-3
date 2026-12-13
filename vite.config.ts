import path from "path";
import { fileURLToPath } from "url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import type { Plugin } from "vite";
import { defineConfig } from "vitest/config";
import { viteSingleFile } from "vite-plugin-singlefile";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/** manifold-3d — это Emscripten-модуль: в Node он подгружает `node:module`, которого в браузере нет. */
const ignoreNodeBuiltins: Plugin = {
  name: "ignore-node-builtins",
  apply: "build",
  config: () => ({
    build: {
      rollupOptions: {
        onwarn(warning, warn) {
          if (warning.code === "UNRESOLVED_IMPORT" && warning.exporter === "node:module") return;
          warn(warning);
        },
      },
    },
  }),
};

export default defineConfig({
  plugins: [react(), tailwindcss(), viteSingleFile(), ignoreNodeBuiltins],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
    },
  },
  // Предпросмотр dev-сервера через прокси (e2b, туннели): хост запроса заранее неизвестен.
  // Только для `vite`/`vite preview` в разработке; на сборку `dist/index.html` не влияет.
  server: { host: true, allowedHosts: true },
  preview: { host: true, allowedHosts: true },
  // Ядро геометрии использует top-level await, поэтому Web Worker собирается как ES-модуль.
  worker: { format: "es" },
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts", "tests/**/*.test.tsx"],
  },
});
