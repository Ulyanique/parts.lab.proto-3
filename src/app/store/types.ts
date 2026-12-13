import type { MaterialDef, PartDef } from "@/engine";

export type Tab = "params" | "dims" | "bom" | "json";

/** Выдвижная панель на узком экране; на широком обе панели видны всегда. */
export type MobilePanel = "catalog" | "inspector" | null;

export interface ViewState {
  wire: boolean;
  rotate: boolean;
  explode: number;
}

/** Состояние рабочего места: выбор детали, параметры, правки и настройки вида. */
export interface AppState {
  partId: string;
  /** Значения параметров по деталям. */
  params: Record<string, Record<string, any>>;
  /** Импортированные детали. */
  custom: Record<string, PartDef>;
  /** Правки описаний из JSON-редактора. */
  overrides: Record<string, PartDef>;
  /** Материалы, импортированные пользователем (ключи `user.…`, см. `interop/materialImport`). */
  materials: Record<string, MaterialDef>;
  query: string;
  tab: Tab;
  view: ViewState;
  /** Открытая выдвижная панель (не сохраняется). */
  panel: MobilePanel;
}

/** Сохраняемая часть состояния. */
export type PersistedState = Pick<AppState, "partId" | "params" | "custom" | "overrides" | "materials">;

export type Action =
  | { type: "hydrate"; state: Partial<PersistedState> }
  | { type: "selectPart"; id: string }
  /** Открыть деталь по ссылке: параметры детали заменяются заданными в ссылке. */
  | { type: "openLink"; partId: string; params: Record<string, string | number> }
  | { type: "setParam"; partId: string; paramId: string; value: any }
  | { type: "resetParams"; partId: string }
  | { type: "setQuery"; query: string }
  | { type: "setTab"; tab: Tab }
  | { type: "setView"; view: Partial<ViewState> }
  | { type: "setPanel"; panel: MobilePanel }
  | { type: "importParts"; parts: PartDef[]; params?: Record<string, any> }
  | { type: "removePart"; id: string }
  | { type: "setOverride"; id: string; def: PartDef }
  | { type: "clearOverride"; id: string }
  /** Добавить (или заменить) импортированный материал. */
  | { type: "addMaterial"; key: string; def: MaterialDef }
  /** Удалить импортированный материал; параметры, где он выбран, возвращаются к умолчанию. */
  | { type: "removeMaterial"; key: string };
