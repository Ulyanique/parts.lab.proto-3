/**
 * Адаптер материалов каталога в общий формат обмена `lab.material/1` и обратно
 * (LABS standards/materials.md, MT-10 … MT-15; схема standards/schemas/lab-material.schema.json).
 *
 * Оболочка совпадает с parts.lab.proto-4 (`059fa0b`, src/interop/material.ts), чтобы один и тот же файл
 * читался в обоих проектах:
 * - `appearance` — переносимое подмножество PBR (цвет, металличность, шероховатость, лак, иризация);
 * - `engineering.densityKgM3` — плотность, кг/м³ (MT-04); без неё визуальная карточка массу не даёт;
 * - `native` — наш `MaterialDef` целиком в диалекте `parts-lab.proto-3/material`: переход туда и обратно без потерь.
 *
 * Родной документ сверяется с переносимыми секциями: расхождение (например, 7.85 против 7850) — ошибка,
 * а не повод молча выбрать одно из значений. Графы mat.lab (`matgen/graph`, `procmat/graph`) здесь
 * не исполняются и не преобразуются: без `appearance` такой материал не принимается.
 */
import { z } from "zod";
import type { MaterialDef } from "@/engine";

export const LAB_MATERIAL = "lab.material/1";
export const NATIVE_DIALECT = "parts-lab.proto-3/material";
/** Диалекты реестра LABS (MT-15). Неизвестный диалект отклоняется. */
export const DIALECTS = ["parts-lab.proto-4/material", NATIVE_DIALECT, "matgen/graph", "procmat/graph"] as const;

/** Лимиты разбора, как в proto-4: размер, глубина, число значений (LABS ST-22). */
export const MATERIAL_LIMITS = { bytes: 500_000, depth: 48, items: 50_000 } as const;

const color = z.string().regex(/^#[0-9a-fA-F]{6}$/);
const unit = z.number().min(0).max(1);
const ior = z.number().min(1).max(3);
const film = z.tuple([z.number().min(0).max(10_000), z.number().min(0).max(10_000)]);
const density = z.number().min(0.001).max(100_000);

const appearanceSchema = z.strictObject({
  baseColor: color,
  metalness: unit,
  roughness: unit,
  clearcoat: unit.optional(),
  clearcoatRoughness: unit.optional(),
  sheen: unit.optional(),
  iridescence: unit.optional(),
  iridescenceIOR: ior.optional(),
  iridescenceThicknessNm: film.optional(),
});

const microSchema = z.strictObject({
  scale: z.number().min(0).max(10_000),
  bump: z.number().min(0).max(10),
  rough: unit,
  mottle: z.number().min(0).max(10_000),
  mottleAmp: unit,
  tint: unit.optional(),
});

/** Наш родной документ: закрытый список полей, как в JSON Schema. */
const nativeDocSchema = z.strictObject({
  name: z.string().min(1).max(200),
  color,
  metalness: unit,
  roughness: unit,
  density,
  micro: microSchema.optional(),
  cover: unit.optional(),
  clearcoat: unit.optional(),
  clearcoatRoughness: unit.optional(),
  iridescence: unit.optional(),
  iridescenceIOR: ior.optional(),
  iridescenceThickness: film.optional(),
  uv: z.enum(["turned", "iso"]).optional(),
});

const packageSchema = z
  .strictObject({
    schema: z.literal(LAB_MATERIAL),
    id: z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$/),
    name: z.string().min(1).max(200),
    source: z.strictObject({ project: z.string().min(1).max(200), revision: z.string().regex(/^[0-9a-f]{40}$/).optional() }),
    appearance: appearanceSchema.optional(),
    engineering: z.strictObject({ densityKgM3: density }).optional(),
    native: z
      .strictObject({ dialect: z.enum(DIALECTS), version: z.literal(1), document: z.record(z.string(), z.unknown()) })
      .optional(),
  })
  .refine((p) => p.appearance || p.native, { message: "нужен appearance или native" })
  .refine((p) => !p.appearance?.iridescenceThicknessNm || p.appearance.iridescenceThicknessNm[0] <= p.appearance.iridescenceThicknessNm[1], {
    message: "диапазон плёнки задом наперёд",
    path: ["appearance", "iridescenceThicknessNm"],
  });

export type LabMaterial = z.infer<typeof packageSchema>;

const PBR_KEYS = ["clearcoat", "clearcoatRoughness", "iridescence", "iridescenceIOR"] as const;

function appearanceOf(def: MaterialDef): NonNullable<LabMaterial["appearance"]> {
  const a: NonNullable<LabMaterial["appearance"]> = {
    baseColor: (def.color ?? "#808080").toLowerCase(),
    metalness: def.metalness ?? 0,
    roughness: def.roughness ?? 0.5,
  };
  for (const k of PBR_KEYS) if (def[k] !== undefined) a[k] = def[k];
  if (def.iridescenceThickness) a.iridescenceThicknessNm = [...def.iridescenceThickness];
  return a;
}

/** Материал каталога → `lab.material/1`. `revision` — полный SHA коммита, из которого взят материал. */
export function toLabMaterial(id: string, def: MaterialDef, revision?: string): LabMaterial {
  const name = def.name ?? id;
  const document = JSON.parse(JSON.stringify({ ...def, name, ...(def.color ? { color: def.color.toLowerCase() } : {}) }));
  return {
    schema: LAB_MATERIAL,
    id,
    name,
    source: { project: "parts-3", ...(revision ? { revision } : {}) },
    appearance: appearanceOf(def),
    ...(def.density !== undefined ? { engineering: { densityKgM3: def.density } } : {}),
    native: { dialect: NATIVE_DIALECT, version: 1, document },
  };
}

export type FromLabResult =
  | { ok: true; id: string; def: MaterialDef; doc: LabMaterial; losses: string[] }
  | { ok: false; error: string };

const fail = (error: string): FromLabResult => ({ ok: false, error: `lab.material/1: ${error}` });

/** Обход документа: глубина, число значений, опасные ключи, конечные числа (как в proto-4). */
function checkStructure(value: unknown): string | null {
  let items = 0;
  const visit = (v: unknown, depth: number): string | null => {
    if (++items > MATERIAL_LIMITS.items || depth > MATERIAL_LIMITS.depth) return "слишком сложная структура";
    if (typeof v === "number" && !Number.isFinite(v)) return "нечисловое значение";
    if (!v || typeof v !== "object") return null;
    for (const [key, child] of Object.entries(v)) {
      if (key === "__proto__" || key === "prototype" || key === "constructor") return `недопустимый ключ ${key}`;
      const e = visit(child, depth + 1);
      if (e) return e;
    }
    return null;
  };
  return visit(value, 0);
}

/** Текст файла → материал каталога. Проверяет размер до разбора JSON. */
export function parseLabMaterial(text: string): FromLabResult {
  if (new TextEncoder().encode(text).length > MATERIAL_LIMITS.bytes) return fail("файл больше 500 КБ");
  let input: unknown;
  try {
    input = JSON.parse(text);
  } catch {
    return fail("не JSON");
  }
  return fromLabMaterial(input);
}

const near = (a: number, b: number) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));

/** Разобранный документ → материал каталога. Документ возвращается целиком для обратной записи. */
export function fromLabMaterial(input: unknown): FromLabResult {
  const structural = checkStructure(input);
  if (structural) return fail(structural);
  const parsed = packageSchema.safeParse(input);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return fail(`${issue.path.join(".") || "документ"} — ${issue.message}`);
  }
  const doc = parsed.data;
  const { appearance, engineering, native } = doc;

  if (native?.dialect === NATIVE_DIALECT) {
    const nd = nativeDocSchema.safeParse(native.document);
    if (!nd.success) {
      const issue = nd.error.issues[0];
      return fail(`native.document.${issue.path.join(".")} — ${issue.message}`);
    }
    const def = nd.data as MaterialDef;
    // Родной документ и переносимые секции должны говорить одно и то же.
    if (engineering && !near(engineering.densityKgM3, def.density!)) return fail("плотность в engineering и native различается");
    if (appearance) {
      const a = appearanceOf(def);
      for (const k of ["baseColor", "metalness", "roughness"] as const) {
        const x = appearance[k], y = a[k];
        if (typeof x === "number" ? !near(x, y as number) : String(x).toLowerCase() !== y) return fail(`appearance.${k} и native различаются`);
      }
    }
    return { ok: true, id: doc.id, def, doc, losses: [] };
  }

  if (!appearance) return fail(`диалект ${native?.dialect} без appearance: нужен адаптер графа`);
  const def: MaterialDef = { name: doc.name, ...appearanceToDef(appearance) };
  if (engineering) def.density = engineering.densityKgM3;
  const losses: string[] = [];
  if (!engineering) losses.push("нет плотности — масса не считается");
  if (appearance.sheen !== undefined) losses.push("sheen не поддерживается");
  if (native) losses.push(`родной документ ${native.dialect} не применён, взят appearance`);
  return { ok: true, id: doc.id, def, doc, losses };
}

function appearanceToDef(a: NonNullable<LabMaterial["appearance"]>): MaterialDef {
  const def: MaterialDef = { color: a.baseColor.toLowerCase(), metalness: a.metalness, roughness: a.roughness };
  for (const k of PBR_KEYS) if (a[k] !== undefined) def[k] = a[k];
  if (a.iridescenceThicknessNm) def.iridescenceThickness = [...a.iridescenceThicknessNm];
  return def;
}
