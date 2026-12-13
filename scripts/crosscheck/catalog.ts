/**
 * Чтение каталога любого репозитория parts.lab в нейтральный вид для сравнения.
 * Форматы описаний в репозиториях различаются; здесь извлекается только общее:
 * идентификатор, коды стандартов и строки таблиц типоразмеров.
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";

export type Cell = number | string;
export type Rows = Record<string, Record<string, Cell>>;

export interface NeutralPart {
  id: string;
  standards: string[];
  rows: Rows;
  /** Исходное описание детали как оно лежит в репозитории (для проверки паспорта по общей схеме). */
  raw: Record<string, unknown>;
}

export type NeutralCatalog = Record<string, NeutralPart>;

type Json = Record<string, unknown>;

const isObj = (v: unknown): v is Json => typeof v === "object" && v !== null && !Array.isArray(v);

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (name === "node_modules" || name.startsWith("__")) return [];
    return statSync(path).isDirectory() ? walk(path) : name.endsWith(".json") ? [path] : [];
  });
}

function readJson(path: string): unknown {
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch {
    return undefined;
  }
}

/** Таблица вида { cols: [...], rows: { M3: [..] } } → строки-объекты. */
function fromColumns(t: Json): Rows {
  const cols = t.cols as string[];
  const out: Rows = {};
  for (const [key, values] of Object.entries(t.rows as Record<string, Cell[]>)) {
    out[key] = Object.fromEntries(cols.map((c, i) => [c, values[i]]));
  }
  return out;
}

const isRows = (v: unknown): v is Rows => isObj(v) && Object.values(v).length > 0 && Object.values(v).every(isObj);

function mergeRows(base: Rows, own: Rows, drop: unknown): Rows {
  const out: Rows = {};
  for (const k of Object.keys(base)) out[k] = { ...base[k], ...(own[k] ?? {}) };
  for (const k of Object.keys(own)) out[k] ??= own[k];
  if (Array.isArray(drop)) for (const k of drop) delete out[String(k)];
  return out;
}

function codesOf(def: Json): string[] {
  const codes: string[] = [];
  if (Array.isArray(def.standards)) for (const s of def.standards) if (isObj(s) && typeof s.code === "string") codes.push(s.code);
  if (Array.isArray(def.designations)) for (const s of def.designations) if (typeof s === "string") codes.push(s);
  if (typeof def.std === "string") codes.push(def.std);
  if (Array.isArray(def.eq)) for (const s of def.eq) if (typeof s === "string") codes.push(s.replace(/\s*\(.*\)\s*$/, ""));
  return [...new Set(codes.map((c) => c.trim()))];
}

/** Загрузка каталога из каталога `src/catalog` любого репозитория экосистемы. */
export function loadCatalog(catalogDir: string): NeutralCatalog {
  if (!existsSync(catalogDir)) return {};
  const namedTables: Record<string, Rows> = {};
  const refTables: Record<string, Rows> = {};
  const defs: Record<string, Json> = {};

  for (const path of walk(catalogDir)) {
    const data = readJson(path);
    if (!isObj(data)) continue;
    const rel = relative(catalogDir, path).split(sep);
    if (rel[0] === "tables" && Array.isArray(data.cols) && isObj(data.rows)) {
      refTables[String(data.id ?? rel.at(-1)!.replace(/\.json$/, ""))] = fromColumns(data);
    } else if (rel.at(-1) === "tables.json") {
      for (const [name, rows] of Object.entries(data)) if (isRows(rows)) namedTables[name] = rows;
    } else if (typeof data.id === "string" && (data.params || data.table || data.solids || data.components || data.extends)) {
      defs[data.id] = data;
    }
  }

  const rowsCache: Record<string, Rows> = {};
  const rowsOf = (id: string, stack: string[] = []): Rows => {
    if (rowsCache[id]) return rowsCache[id];
    const def = defs[id];
    if (!def || stack.includes(id)) return {};
    let own: Rows = {};
    const t = def.table;
    if (isObj(t) && typeof t.ref === "string") own = refTables[t.ref] ?? {};
    else if (isRows(t)) own = t;
    else if (isRows(def.rows)) own = def.rows;
    const base = typeof def.extends === "string" ? rowsOf(def.extends, [...stack, id]) : {};
    return (rowsCache[id] = mergeRows(base, own, def.dropRows));
  };
  /** Имя общей таблицы (формат proto-3: `"table": "metric"`), в том числе унаследованное через `extends`. */
  const tableNameOf = (id: string, stack: string[] = []): string | undefined => {
    const def = defs[id];
    if (!def || stack.includes(id)) return undefined;
    if (typeof def.table === "string") return def.table;
    return typeof def.extends === "string" ? tableNameOf(def.extends, [...stack, id]) : undefined;
  };
  /**
   * Как `getRows` в движке proto-3: если у детали есть свои строки, из общей таблицы берутся только значения
   * для этих ключей; если строк нет — вся таблица. Новые строки общей таблицы не добавляют типоразмеры деталям.
   */
  const effectiveRows = (id: string): Rows => {
    const rows = rowsOf(id);
    const name = tableNameOf(id);
    const table = name ? namedTables[name] ?? {} : {};
    const keys = Object.keys(rows).length ? Object.keys(rows) : Object.keys(table);
    return Object.fromEntries(keys.map((k) => [k, { ...(table[k] ?? {}), ...(rows[k] ?? {}) }]));
  };

  const out: NeutralCatalog = {};
  for (const id of Object.keys(defs)) {
    const def = defs[id];
    const base = typeof def.extends === "string" ? defs[def.extends] : undefined;
    const standards = codesOf(def).length ? codesOf(def) : base ? codesOf(base) : [];
    out[id] = { id, standards, rows: effectiveRows(id), raw: def };
  }
  return out;
}
