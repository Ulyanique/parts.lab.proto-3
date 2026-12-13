import { resolveParams, type Catalog, type PartDef } from "@/engine";

/**
 * Состояние детали в адресе страницы — общий формат экосистемы parts.lab:
 *
 *     #<id детали>?<параметр>=<значение>&…
 *
 * Тот же вид у proto-1 (`src/state/url.ts`) и proto-2 (`src/utils/url.ts`), поэтому ссылка
 * на деталь с совпадающим id и параметрами открывается в любом из прототипов.
 *
 *  - В ссылку попадают только параметры, отличные от значений по умолчанию: деталь без изменений
 *    выглядит как `#iso4017`, а ссылка не устаревает при смене умолчаний других параметров.
 *  - Материал здесь — обычный параметр типа `material` (`finish=zinc`, `mat=a2`).
 *  - При чтении понимаются и соседние записи материала: `material=<id>` (proto-1), `m_<слот>=<id>`
 *    (proto-2), а также запрос proto-4 `?part=<id>&p.<параметр>=…&m.<слот>=…`. Слот материала
 *    сопоставляется с параметром `material` по имени, а если у детали один такой параметр — с ним.
 *  - Значения проходят те же проверки, что и ввод в форме (`resolveParams`): неизвестные параметры
 *    отбрасываются, числа ограничиваются диапазоном, недопустимые варианты заменяются умолчанием.
 *  - Правки описания (JSON-редактор) и импортированные детали в ссылку не входят: они живут только
 *    в рабочем месте этого браузера.
 */
export interface LinkState {
  partId: string;
  /** Параметры, заданные ссылкой (только отличные от умолчаний). */
  params: Record<string, string | number>;
}

interface RawLink {
  partId: string;
  values: Map<string, string>;
  /** Материалы по слотам соседних форматов (`m_<слот>`, `m.<слот>`, `material`). */
  slots: Map<string, string>;
}

/** Разбор адреса без каталога: сырые пары «ключ — значение». */
function parseRaw(hash: string, search: string): RawLink | null {
  const raw = hash.replace(/^#/, "");
  if (raw) {
    const q = raw.indexOf("?");
    const partId = safeDecode(q < 0 ? raw : raw.slice(0, q));
    if (!partId) return null;
    const values = new Map<string, string>();
    const slots = new Map<string, string>();
    for (const [k, v] of new URLSearchParams(q < 0 ? "" : raw.slice(q + 1))) {
      if (k.startsWith("m_")) slots.set(k.slice(2), v);
      else values.set(k, v);
    }
    return { partId, values, slots };
  }
  const sp = new URLSearchParams(search);
  const partId = sp.get("part");
  if (!partId) return null;
  const values = new Map<string, string>();
  const slots = new Map<string, string>();
  for (const [k, v] of sp) {
    if (k.startsWith("p.")) values.set(k.slice(2), v);
    else if (k.startsWith("m.")) slots.set(k.slice(2), v);
  }
  return { partId, values, slots };
}

function safeDecode(s: string): string {
  try {
    return decodeURIComponent(s);
  } catch {
    return "";
  }
}

/** Значения сырой ссылки, приведённые к параметрам детали и прошедшие их проверки. */
function paramsFor(def: PartDef, link: RawLink, catalog: Catalog): Record<string, string | number> {
  const defs = def.params ?? [];
  const materials = defs.filter((p) => p.type === "material");
  const user: Record<string, string | number> = {};
  for (const p of defs) {
    let v = link.values.get(p.id);
    if (v === undefined && p.type === "material") {
      v = link.slots.get(p.id);
      if (v === undefined && materials.length === 1) v = link.values.get("material") ?? (link.slots.size === 1 ? [...link.slots.values()][0] : undefined);
    }
    if (v === undefined || v === "") continue;
    user[p.id] = p.type === "number" ? Number(v) : v;
  }
  // Проверки формы: числа — в диапазон, варианты — только допустимые. Отброшенное не сохраняется.
  const resolved = resolveParams(def, user, catalog);
  const defaults = resolveParams(def, {}, catalog);
  const out: Record<string, string | number> = {};
  for (const [id, v] of Object.entries(user)) {
    const r = resolved[id];
    const accepted = typeof v === "number" ? Number.isFinite(v) : String(r) === String(v);
    if (accepted && String(r) !== String(defaults[id])) out[id] = r;
  }
  return out;
}

/**
 * Состояние из адреса страницы. `null` — в адресе нет детали или такой детали нет в каталоге
 * (тогда остаётся сохранённое рабочее место).
 */
export function readLink(hash: string, search: string, catalog: Catalog): LinkState | null {
  const link = parseRaw(hash, search);
  if (!link) return null;
  const def = catalog.parts[link.partId];
  if (!def) return null;
  return { partId: link.partId, params: paramsFor(def, link, catalog) };
}

/** Хэш адреса для детали и введённых пользователем параметров. */
export function buildHash(def: PartDef, user: Record<string, unknown> | undefined, catalog: Catalog): string {
  const resolved = resolveParams(def, user, catalog);
  const defaults = resolveParams(def, {}, catalog);
  const sp = new URLSearchParams();
  for (const p of def.params ?? []) {
    const v = resolved[p.id];
    if (v !== undefined && String(v) !== String(defaults[p.id])) sp.set(p.id, String(v));
  }
  const query = sp.toString();
  return `#${encodeURIComponent(def.id)}${query ? `?${query}` : ""}`;
}
