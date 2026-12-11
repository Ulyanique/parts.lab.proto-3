import { composeCatalogSafe, DEFAULT_PART, findUnresolvable, RAW_PARTS } from "@/catalog";
import { Material, validatePart } from "@/catalog/schema";
import { USER_MATERIAL_PREFIX, type MaterialDef, type PartDef } from "@/engine";
import type { PersistedState } from "./types";

const STORAGE_KEY = "partgen.workspace.v1";

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function isPrimitive(v: unknown): boolean {
  return typeof v === "string" || typeof v === "number" || typeof v === "boolean";
}

/** Оставляет только прошедшие проверку описания деталей. */
function validParts(value: unknown): Record<string, PartDef> {
  if (!isRecord(value)) return {};
  const out: Record<string, PartDef> = {};
  for (const [id, def] of Object.entries(value)) {
    const result = validatePart(def);
    if (result.ok && result.part.id === id) out[id] = result.part;
  }
  return out;
}

function validParams(value: unknown): Record<string, Record<string, any>> {
  if (!isRecord(value)) return {};
  const out: Record<string, Record<string, any>> = {};
  for (const [partId, params] of Object.entries(value)) {
    if (!isRecord(params)) continue;
    const clean: Record<string, any> = {};
    for (const [key, v] of Object.entries(params)) if (isPrimitive(v)) clean[key] = v;
    out[partId] = clean;
  }
  return out;
}

/** Импортированные материалы: только ключи `user.…`, проходящие схему материала, с плотностью. */
export function validMaterials(value: unknown): Record<string, MaterialDef> {
  if (!isRecord(value)) return {};
  const out: Record<string, MaterialDef> = {};
  for (const [key, def] of Object.entries(value)) {
    if (!key.startsWith(USER_MATERIAL_PREFIX) || key.length > 80) continue;
    const result = Material.safeParse(def);
    if (result.success && result.data.density !== undefined && /^#[0-9a-f]{6}$/i.test(result.data.color ?? "")) out[key] = result.data as MaterialDef;
  }
  return out;
}

/** Читает рабочее место из localStorage. Повреждённые данные молча отбрасываются. */
export function loadWorkspace(): Partial<PersistedState> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const data: unknown = JSON.parse(raw);
    if (!isRecord(data)) return {};
    const custom = validParts(data.custom);
    const overrides = validParts(data.overrides);
    const params = validParams(data.params);
    const materials = validMaterials(data.materials);
    // Детали с неразрешимым наследованием нельзя ни построить, ни удалить из интерфейса.
    const broken = findUnresolvable({ ...RAW_PARTS, ...custom, ...overrides });
    for (const id of broken) {
      delete custom[id];
      delete overrides[id];
    }
    const { catalog } = composeCatalogSafe(custom, overrides);
    const partId = typeof data.partId === "string" && catalog.parts[data.partId] ? data.partId : DEFAULT_PART;
    return { partId, params, custom, overrides, materials };
  } catch {
    return {};
  }
}

/** Сохраняет рабочее место. Ошибки хранилища (приватный режим, переполнение) не прерывают работу. */
export function saveWorkspace(state: PersistedState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* хранилище недоступно — состояние просто не сохранится */
  }
}
