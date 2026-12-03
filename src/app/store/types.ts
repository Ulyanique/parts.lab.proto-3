import type { PartDef } from "@/engine";

export type Tab = "params" | "dims" | "bom" | "json";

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
  query: string;
  tab: Tab;
  view: ViewState;
}

/** Сохраняемая часть состояния. */
export type PersistedState = Pick<AppState, "partId" | "params" | "custom" | "overrides">;

export type Action =
  | { type: "hydrate"; state: Partial<PersistedState> }
  | { type: "selectPart"; id: string }
  | { type: "setParam"; partId: string; paramId: string; value: any }
  | { type: "resetParams"; partId: string }
  | { type: "setQuery"; query: string }
  | { type: "setTab"; tab: Tab }
  | { type: "setView"; view: Partial<ViewState> }
  | { type: "importParts"; parts: PartDef[]; params?: Record<string, any> }
  | { type: "removePart"; id: string }
  | { type: "setOverride"; id: string; def: PartDef }
  | { type: "clearOverride"; id: string };
