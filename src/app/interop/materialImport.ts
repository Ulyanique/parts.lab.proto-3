import { unzipSync } from "fflate";
import { parseLabMaterial } from "@/catalog/labMaterial";
import { USER_MATERIAL_PREFIX, type MaterialDef } from "@/engine";
import { linearToSrgb, pngMean } from "./png";

/**
 * Импорт материала из соседних лабораторий LABS — проверка без побочных эффектов.
 *
 * Принимаются:
 * - `lab.material/1` (JSON, общий конверт proto-4; разбор — `@/catalog/labMaterial`);
 * - `appearance/1` mat.lab.proto-2: ZIP-пакет карт (`material.json` + `graph.json` + `maps/*.png`)
 *   или отдельный `material.json`. Правила чтения повторяют `readMapPackage` mat.proto-2 (f60a2ef, 49dfcbd):
 *   каталог ZIP проверяется до распаковки, неописанные файлы и `critical` отклоняются, граф и
 *   `material.json` должны совпадать по id, name, tiling и плотности.
 *
 * Чего нет и что сообщается явно: карты на деталь не накладываются (у деталей нет UV в мм, это
 * следующий шаг). Значение канала берётся по приоритету:
 *   1) верхнеуровневая константа `material.json` (`color`, `roughness`, `metalness`, `clearcoat`);
 *   2) `mapMeans` (mat.proto-2 49dfcbd, LABS-017) — линейные средние текстурированных каналов. Если карта
 *      лежит в пакете, её среднее считается и сверяется: расхождение больше допуска (`MEAN_TOLERANCE`:
 *      1/255 на канал цвета, 0.002 для чисел) — предупреждение, но берётся значение пакета (не подменяем
 *      данные автора). `material.json` без ZIP с `mapMeans` принимается без карт;
 *   3) собственное среднее карты: цвет — среднее в линейном пространстве, шероховатость и металличность —
 *      среднее карты (данные, не sRGB); ORM — каналы G и B.
 * Некорректное `mapMeans` (не объект, неизвестный ключ, не `#rrggbb`, число вне [0, 1]) отклоняет пакет,
 * как и `readMapPackage` mat.proto-2.
 * Граф `procmat/1` не исполняется. Без плотности материал не принимается: масса детали считалась
 * бы по стали, и это была бы скрытая подмена (DECISIONS D-4).
 */

export const MATERIAL_IMPORT_LIMITS = { zip: 100_000_000, json: 5_000_000, png: 64_000_000, entries: 32 } as const;

/** Карты пакета `appearance/1` (имена файлов `EXPORT_MAPS` mat.proto-2, f60a2ef). */
export const APPEARANCE_MAPS = [
  "basecolor",
  "normal",
  "roughness",
  "metalness",
  "ao",
  "height",
  "orm",
  "emissive",
  "opacity",
  "transmission",
  "thickness",
  "clearcoat",
] as const;

export type MaterialImportFormat = "lab.material/1" | "appearance/1 · ZIP" | "appearance/1 · material.json";

export type MaterialImport =
  | {
      ok: true;
      format: MaterialImportFormat;
      /** Ключ в рабочем месте (`user.<id>`). */
      key: string;
      sourceId: string;
      def: MaterialDef;
      /** Значения, вычисленные из карт или приведённые (например, плотность из кг/дм³). */
      derived: string[];
      /** Что из файла не переносится. */
      ignored: string[];
      /** Замечания по физической правдоподобности (не блокируют). */
      warnings: string[];
    }
  | { ok: false; format?: MaterialImportFormat; error: string };

const isRecord = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const fail = (error: string, format?: MaterialImportFormat): MaterialImport => ({ ok: false, format, error });
const round = (v: number, digits = 3) => Math.round(v * 10 ** digits) / 10 ** digits;

/** Ключ рабочего места из id источника: только латиница, цифры, точка, дефис и подчёркивание. */
export function userMaterialKey(sourceId: string): string {
  const slug = sourceId
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/^[-.]+|[-.]+$/g, "")
    .slice(0, 60);
  return USER_MATERIAL_PREFIX + (slug || "material");
}

/** Файл (имя и содержимое) → результат проверки. ZIP распознаётся по сигнатуре, иначе ожидается JSON. */
export function inspectMaterialFile(bytes: Uint8Array): MaterialImport {
  if (bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04) return inspectZip(bytes);
  if (bytes.length > MATERIAL_IMPORT_LIMITS.json) return fail("файл больше 5 МБ");
  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return fail("файл не в UTF-8 и не ZIP");
  }
  return inspectMaterialText(text);
}

/** Текст JSON (`lab.material/1` или `material.json` из `appearance/1`) → результат проверки. */
export function inspectMaterialText(text: string): MaterialImport {
  if (new TextEncoder().encode(text).length > MATERIAL_IMPORT_LIMITS.json) return fail("текст больше 5 МБ");
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return fail("не JSON");
  }
  if (isRecord(data) && data.schema === "lab.material/1") return fromLab(text);
  if (isRecord(data) && data.schema === "appearance/1") return fromAppearance(data, null, "appearance/1 · material.json");
  return fail("нужна схема lab.material/1 или appearance/1");
}

function fromLab(text: string): MaterialImport {
  const format = "lab.material/1";
  const r = parseLabMaterial(text);
  if (!r.ok) return fail(r.error, format);
  if (r.def.density === undefined) return fail("нет плотности (engineering.densityKgM3) — массу детали не посчитать", format);
  const def = cleanDef(r.def);
  return {
    ok: true,
    format,
    key: userMaterialKey(r.id),
    sourceId: r.id,
    def,
    derived: [],
    ignored: r.losses.filter((l) => !l.startsWith("нет плотности")),
    warnings: physicalWarnings(def),
  };
}

/** Только поля, которые понимает каталог и вьюер; микрорельеф и режим UV из чужого файла не берутся. */
function cleanDef(d: MaterialDef): MaterialDef {
  const out: MaterialDef = { name: d.name, density: d.density, color: d.color?.toLowerCase() };
  for (const k of ["metalness", "roughness", "clearcoat", "clearcoatRoughness", "iridescence", "iridescenceIOR"] as const)
    if (d[k] !== undefined) out[k] = d[k];
  if (d.iridescenceThickness) out.iridescenceThickness = [...d.iridescenceThickness];
  return out;
}

// ───────────────────────── appearance/1 ─────────────────────────

const UNIT = ["metalness", "roughness", "transmission", "clearcoat", "clearcoatRoughness", "sheen", "sheenRoughness", "iridescence", "specularIntensity"];
const HEX = ["color", "sheenColor", "attenuationColor"];
const POSITIVE = ["ior", "iridescenceIOR", "attenuationDistance"];
const KNOWN = new Set([
  "schema",
  "id",
  "name",
  "scaleMm",
  "tiling",
  "density",
  "graph",
  "maps",
  "critical",
  "iridescenceThickness",
  "mapMeans",
  ...UNIT,
  ...HEX,
  ...POSITIVE,
]);

/** Ключи `mapMeans` (mat.proto-2 49dfcbd): линейные средние текстурированных каналов, LABS-017. */
const MAP_MEAN_KEYS = ["baseColor", "roughness", "metalness", "ao", "clearcoat"];
/** Допуск сверки `mapMeans` со средними карт: 1/255 по каналу цвета, 0,002 для чисел (округление до 3 знаков). */
const MEAN_TOLERANCE = { color: 1, unit: 0.002 } as const;

/** Проверки `material.json` в объёме `readMapPackage` mat.proto-2. Возвращает текст ошибки или null. */
function checkAppearance(m: Record<string, unknown>): string | null {
  if (m.critical !== undefined) return "обязательные расширения пакета (critical) не поддерживаются";
  if (typeof m.id !== "string" || !m.id || m.id.length > 200 || typeof m.name !== "string" || !m.name || m.name.length > 200)
    return "некорректные id или name";
  const scale = m.scaleMm,
    tiling = m.tiling;
  if (typeof scale !== "number" || !Number.isFinite(scale) || scale <= 0 || scale > 1_000_000) return "некорректный scaleMm";
  if (typeof tiling !== "number" || !Number.isFinite(tiling) || tiling <= 0 || tiling > 1000) return "некорректный tiling";
  if (m.density !== undefined && (typeof m.density !== "number" || !Number.isFinite(m.density) || m.density <= 0 || m.density > 25000))
    return "некорректная плотность (кг/м³)";
  for (const k of UNIT) {
    const v = m[k];
    if (v !== undefined && (typeof v !== "number" || !Number.isFinite(v) || v < 0 || v > 1)) return `некорректное поле ${k}`;
  }
  for (const k of HEX) {
    const v = m[k];
    if (v !== undefined && (typeof v !== "string" || !/^#[0-9a-fA-F]{6}$/.test(v))) return `некорректное поле ${k}`;
  }
  for (const k of POSITIVE) {
    const v = m[k];
    if (v !== undefined && (typeof v !== "number" || !Number.isFinite(v) || v <= 0)) return `некорректное поле ${k}`;
  }
  const t = m.iridescenceThickness;
  if (
    t !== undefined &&
    (!Array.isArray(t) || t.length !== 2 || t.some((v) => typeof v !== "number" || !Number.isFinite(v) || v < 0) || t[0] > t[1])
  )
    return "некорректное поле iridescenceThickness";
  if (m.mapMeans !== undefined) {
    // Как readMapPackage 49dfcbd: неизвестный ключ или значение вне диапазона — отказ всего пакета.
    if (!isRecord(m.mapMeans)) return "некорректное поле mapMeans";
    for (const [k, v] of Object.entries(m.mapMeans)) {
      if (!MAP_MEAN_KEYS.includes(k)) return "некорректное поле mapMeans";
      if (k === "baseColor" ? typeof v !== "string" || !/^#[0-9a-fA-F]{6}$/.test(v) : typeof v !== "number" || !Number.isFinite(v) || v < 0 || v > 1)
        return "некорректное поле mapMeans";
    }
  }
  if (m.graph !== "graph.json") return "некорректная ссылка на граф";
  if (m.maps !== undefined && !isRecord(m.maps)) return "некорректный список карт";
  for (const [name, path] of Object.entries(isRecord(m.maps) ? m.maps : {}))
    if (!(APPEARANCE_MAPS as readonly string[]).includes(name) || path !== `maps/${name}.png`) return `некорректная карта ${name}`;
  return null;
}

/** Плотность по PR-12: значения (0, 30) — старая запись в кг/дм³ (как `normalizeDensityKgM3` mat.proto-2). */
function normalizeDensity(raw: number): { value: number; converted: boolean } {
  if (raw < 30) return { value: Math.min(Math.round(raw * 1e6) / 1e3, 25000), converted: true };
  return { value: raw, converted: false };
}

const hex = (rgb: number[]) =>
  "#" +
  rgb
    .map((c) =>
      Math.round(Math.min(1, Math.max(0, c)) * 255)
        .toString(16)
        .padStart(2, "0")
    )
    .join("");

function fromAppearance(m: Record<string, unknown>, maps: Record<string, Uint8Array> | null, format: MaterialImportFormat): MaterialImport {
  const error = checkAppearance(m);
  if (error) return fail(`appearance/1: ${error}`, format);
  if (m.density === undefined) return fail("appearance/1: нет плотности (density) — массу детали не посчитать", format);
  const density = normalizeDensity(m.density as number);
  const derived: string[] = [];
  const ignored: string[] = [];
  if (density.converted) derived.push(`плотность ${String(m.density)} принята как кг/дм³ → ${density.value} кг/м³ (PR-12)`);
  const listed = Object.keys(isRecord(m.maps) ? m.maps : {});
  /** Средние, объявленные производителем; при наличии карт сверяются с нашим расчётом. */
  const declared: Record<string, unknown> = isRecord(m.mapMeans) ? m.mapMeans : {};
  const mismatches: string[] = [];
  let averaged = false;

  const mean = (name: string) => {
    const bytes = maps?.[name];
    if (!bytes) return null;
    try {
      return pngMean(bytes);
    } catch (e) {
      // Та же ошибка, с именем карты в сообщении (cause в ES2020 нет).
      if (e instanceof Error) e.message = `карта ${name}: ${e.message}`;
      throw e;
    }
  };
  const def: MaterialDef = { name: m.name as string, density: density.value };
  const used = new Set<string>();
  try {
    if (typeof m.color === "string") def.color = m.color.toLowerCase();
    else if (typeof declared.baseColor === "string") {
      def.color = declared.baseColor.toLowerCase();
      averaged = true;
      used.add("basecolor");
      const c = mean("basecolor");
      const ours = c ? hex(c.linearMean.map(linearToSrgb)) : null;
      derived.push(`цвет ${def.color} — mapMeans пакета${ours === def.color ? " (совпадает со средним карты basecolor)" : ""}`);
      if (ours && hexDistance(ours, def.color) > MEAN_TOLERANCE.color)
        mismatches.push(`mapMeans.baseColor ${def.color} расходится со средним карты basecolor ${ours} — взято значение пакета`);
    } else {
      const c = mean("basecolor");
      if (!c) return fail("appearance/1: цвет задан картой, а карты basecolor нет" + (maps ? "" : " — нужен ZIP-пакет"), format);
      def.color = hex(c.linearMean.map(linearToSrgb));
      used.add("basecolor");
      averaged = true;
      derived.push(`цвет ${def.color} — среднее карты basecolor ${c.width}×${c.height} (в линейном пространстве)`);
    }
    for (const [key, file, ormChannel] of [
      ["roughness", "roughness", 1],
      ["metalness", "metalness", 2],
    ] as const) {
      const v = m[key];
      if (typeof v === "number") {
        def[key] = v;
        continue;
      }
      const d = declared[key];
      if (typeof d === "number") {
        def[key] = d;
        averaged = true;
        const own = mean(file);
        const orm = own ? null : mean("orm");
        const ours = own ? round(own.mean[0]) : orm ? round(orm.mean[ormChannel]) : null;
        used.add(own || listed.includes(file) ? file : listed.includes("orm") ? "orm" : file);
        derived.push(`${key} ${d} — mapMeans пакета${ours === d ? " (совпадает со средним карты)" : ""}`);
        if (ours !== null && Math.abs(ours - d) > MEAN_TOLERANCE.unit)
          mismatches.push(`mapMeans.${key} ${d} расходится со средним карты ${own ? file : "orm"} ${ours} — взято значение пакета`);
        continue;
      }
      const own = mean(file);
      const orm = own ? null : mean("orm");
      const src = own ?? orm;
      if (!src) return fail(`appearance/1: ${key} задан картой, а карты ${file} (или orm) нет` + (maps ? "" : " — нужен ZIP-пакет"), format);
      def[key] = round(own ? own.mean[0] : src.mean[ormChannel]);
      averaged = true;
      used.add(own ? file : "orm");
      derived.push(`${key} ${def[key]} — среднее карты ${own ? file : `orm (канал ${"RGB"[ormChannel]})`} ${src.width}×${src.height}`);
    }
  } catch (e) {
    return fail(`appearance/1: ${(e as Error).message}`, format);
  }
  if (typeof m.clearcoat === "number") def.clearcoat = m.clearcoat;
  else if (typeof declared.clearcoat === "number") {
    def.clearcoat = declared.clearcoat;
    averaged = true;
    used.add("clearcoat");
    derived.push(`лак ${declared.clearcoat} — mapMeans пакета`);
  } else if (listed.includes("clearcoat")) ignored.push("лак задан картой clearcoat — не перенесён");
  if (typeof declared.ao === "number") ignored.push(`затенение mapMeans.ao ${declared.ao} не переносится`);
  if (typeof m.clearcoatRoughness === "number") def.clearcoatRoughness = m.clearcoatRoughness;
  if (typeof m.iridescence === "number") def.iridescence = m.iridescence;
  if (typeof m.iridescenceIOR === "number" && m.iridescenceIOR >= 1) def.iridescenceIOR = m.iridescenceIOR;
  if (Array.isArray(m.iridescenceThickness)) def.iridescenceThickness = [m.iridescenceThickness[0], m.iridescenceThickness[1]];

  const unused = listed.filter((n) => !used.has(n) && n !== "clearcoat");
  if (unused.length) ignored.push(`карты не накладываются на деталь: ${unused.join(", ")}`);
  if (averaged) ignored.push(`scaleMm ${String(m.scaleMm)} и tiling ${String(m.tiling)} — карты сведены к средним значениям`);
  if ((m.transmission as number) > 0) ignored.push(`прозрачность ${String(m.transmission)} не поддерживается`);
  if ((m.sheen as number) > 0) ignored.push(`sheen ${String(m.sheen)} не поддерживается`);
  if (typeof m.ior === "number" && m.ior !== 1.5) ignored.push(`ior ${m.ior} — вьюер считает 1,5`);
  if (typeof m.specularIntensity === "number" && m.specularIntensity !== 1) ignored.push(`specularIntensity ${m.specularIntensity} — вьюер считает 1`);
  ignored.push("граф procmat/1 не исполняется");
  const unknown = Object.keys(m).filter((k) => !KNOWN.has(k));
  if (unknown.length) ignored.push(`неизвестные поля: ${unknown.slice(0, 6).join(", ")}${unknown.length > 6 ? "…" : ""}`);
  return {
    ok: true,
    format,
    key: userMaterialKey(m.id as string),
    sourceId: m.id as string,
    def,
    derived,
    ignored,
    warnings: [...mismatches, ...physicalWarnings(def)],
  };
}

/** Наибольшая разница каналов двух цветов `#rrggbb` в единицах 1/255. */
function hexDistance(a: string, b: string): number {
  let max = 0;
  for (let i = 1; i < 7; i += 2) max = Math.max(max, Math.abs(parseInt(a.slice(i, i + 2), 16) - parseInt(b.slice(i, i + 2), 16)));
  return max;
}

// ───────────────────────── ZIP ─────────────────────────

/**
 * Центральный каталог ZIP до распаковки (как `checkZip` mat.proto-2): один том, не больше 32 записей,
 * только `material.json`, `graph.json` и `maps/<имя>.png`, без шифрования, сжатие store/deflate,
 * JSON не больше 5 МБ. Возвращает объявленные размеры файлов.
 */
export function zipDirectory(bytes: Uint8Array): Map<string, number> {
  if (bytes.length > MATERIAL_IMPORT_LIMITS.zip) throw new Error("ZIP больше 100 МБ");
  const d = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let end = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) {
    if (d.getUint32(i, true) === 0x06054b50 && i + 22 + d.getUint16(i + 20, true) === bytes.length) {
      end = i;
      break;
    }
  }
  if (end < 0 || d.getUint16(end + 4, true) || d.getUint16(end + 6, true) || d.getUint16(end + 8, true) !== d.getUint16(end + 10, true))
    throw new Error("повреждённый или многотомный ZIP");
  const count = d.getUint16(end + 10, true),
    size = d.getUint32(end + 12, true),
    offset = d.getUint32(end + 16, true);
  if (count > MATERIAL_IMPORT_LIMITS.entries || offset + size !== end) throw new Error("неподдерживаемый ZIP или слишком много файлов");
  const out = new Map<string, number>();
  let pos = offset;
  for (let i = 0; i < count; i++) {
    if (pos + 46 > end || d.getUint32(pos, true) !== 0x02014b50) throw new Error("повреждённый каталог ZIP");
    const flags = d.getUint16(pos + 8, true),
      method = d.getUint16(pos + 10, true),
      compressed = d.getUint32(pos + 20, true),
      expanded = d.getUint32(pos + 24, true),
      n = d.getUint16(pos + 28, true),
      extra = d.getUint16(pos + 30, true),
      comment = d.getUint16(pos + 32, true);
    if (pos + 46 + n + extra + comment > end || flags & 1 || ![0, 8].includes(method) || compressed === 0xffffffff || expanded === 0xffffffff)
      throw new Error("неподдерживаемая запись ZIP");
    let name: string;
    try {
      name = new TextDecoder("utf-8", { fatal: true }).decode(bytes.subarray(pos + 46, pos + 46 + n));
    } catch {
      throw new Error("имя файла ZIP не в UTF-8");
    }
    if (!/^(material\.json|graph\.json|maps\/[a-z]+\.png|maps\/)$/.test(name) || out.has(name)) throw new Error(`недопустимый или повторный файл ZIP: ${name}`);
    if (name.endsWith(".json") && expanded > MATERIAL_IMPORT_LIMITS.json) throw new Error("JSON больше 5 МБ");
    out.set(name, expanded);
    pos += 46 + n + extra + comment;
  }
  if (pos !== end) throw new Error("повреждённый каталог ZIP");
  return out;
}

function inspectZip(bytes: Uint8Array): MaterialImport {
  const format = "appearance/1 · ZIP";
  let files: Record<string, Uint8Array>;
  let declared: Map<string, number>;
  try {
    declared = zipDirectory(bytes);
    if (!declared.has("material.json") || !declared.has("graph.json")) return fail("в ZIP нужны material.json и graph.json", format);
    // Распаковываются только JSON и карты, из которых могут понадобиться средние значения.
    const wanted = new Set(["material.json", "graph.json", "maps/basecolor.png", "maps/roughness.png", "maps/metalness.png", "maps/orm.png"]);
    for (const [name, size] of declared)
      if (wanted.has(name) && name.endsWith(".png") && size > MATERIAL_IMPORT_LIMITS.png) throw new Error(`${name} больше 64 МБ`);
    files = unzipSync(bytes, { filter: (f) => wanted.has(f.name) });
    for (const [name, data] of Object.entries(files))
      if (data.length !== declared.get(name)) throw new Error(`размер ${name} не совпадает с каталогом ZIP`);
  } catch (e) {
    return fail(`ZIP: ${(e as Error).message}`, format);
  }
  let material: unknown, graph: unknown;
  try {
    const decoder = new TextDecoder("utf-8", { fatal: true });
    material = JSON.parse(decoder.decode(files["material.json"]));
    graph = JSON.parse(decoder.decode(files["graph.json"]));
  } catch {
    return fail("material.json или graph.json — не JSON в UTF-8", format);
  }
  if (!isRecord(material) || material.schema !== "appearance/1") return fail("material.json: нужна схема appearance/1", format);
  const error = checkAppearance(material);
  if (error) return fail(`appearance/1: ${error}`, format);
  const listed = isRecord(material.maps) ? Object.values(material.maps) : [];
  if (!listed.length) return fail("appearance/1: в пакете нет карт", format);
  for (const path of listed) if (!declared.has(path as string)) return fail(`appearance/1: нет файла ${String(path)}`, format);
  for (const name of declared.keys())
    if (name.startsWith("maps/") && name !== "maps/" && !listed.includes(name)) return fail(`appearance/1: неописанный файл ${name}`, format);
  const graphError = checkGraph(graph, material);
  if (graphError) return fail(`graph.json: ${graphError}`, format);
  const maps: Record<string, Uint8Array> = {};
  for (const [path, data] of Object.entries(files)) if (path.startsWith("maps/")) maps[path.slice(5, -4)] = data;
  return fromAppearance(material, maps, format);
}

/** Граф не исполняется; проверяется только согласованность с `material.json`, как в mat.proto-2. */
function checkGraph(graph: unknown, m: Record<string, unknown>): string | null {
  if (!isRecord(graph) || typeof graph.id !== "string" || typeof graph.name !== "string" || !Array.isArray(graph.nodes))
    return "некорректные свойства графа";
  if (graph.id !== m.id || graph.name !== m.name || graph.tiling !== m.tiling) return "граф и material.json не совпадают";
  const out = graph.nodes.find((n) => isRecord(n) && n.type === "output");
  const raw = isRecord(out) && isRecord(out.params) ? out.params.density : undefined;
  const graphDensity = typeof raw === "number" && raw > 0 ? normalizeDensity(raw).value : 0;
  const materialDensity = typeof m.density === "number" ? normalizeDensity(m.density).value : 0;
  if (graphDensity !== materialDensity) return "плотность в графе и material.json не совпадает";
  return null;
}

// ───────────────────────── Правдоподобие ─────────────────────────

/** MT-06 (LABS 0.5.1): у металла F0 = metalness·Y(color) + (1 − metalness)·0,04 не меньше 0,04. */
export function physicalWarnings(def: MaterialDef): string[] {
  const out: string[] = [];
  const m = def.metalness ?? 0;
  if (m >= 0.5 && def.color && /^#[0-9a-f]{6}$/i.test(def.color)) {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(def.color!.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    const f0 = m * (0.2126 * r + 0.7152 * g + 0.0722 * b) + (1 - m) * 0.04;
    if (f0 < 0.04) out.push(`металл темнее диэлектрика: F0 = ${f0.toFixed(3)} < 0,04 (MT-06)`);
  }
  if ((def.density ?? 0) > 22600) out.push(`плотность ${def.density} кг/м³ выше, чем у осмия`);
  return out;
}
