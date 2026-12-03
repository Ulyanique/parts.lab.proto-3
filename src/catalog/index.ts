import materials from "./materials.json";
import tables from "./tables.json";
import type { Catalog } from "../engine/build";
import { resolveExtends } from "./extend";

const files = import.meta.glob("./parts/*.json", { eager: true, import: "default" }) as Record<string, any>;

export const GROUPS: Record<string, string> = {
  fasteners: "Крепёж",
  bearings: "Подшипники",
  rolling: "Тела качения",
  pins: "Штифты и шпонки",
  seals: "Уплотнения",
};

export const GROUP_ORDER = ["fasteners", "bearings", "rolling", "pins", "seals"];

const raw: Record<string, any> = {};
for (const k of Object.keys(files)) {
  const d = files[k];
  raw[d.id] = d;
}

export const catalog: Catalog = {
  materials: materials as any,
  tables: tables as any,
  parts: resolveExtends(raw),
  groups: GROUPS,
};

export const DEFAULT_PART = "iso4014";
