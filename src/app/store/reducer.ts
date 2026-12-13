import { DEFAULT_PART } from "@/catalog";
import { USER_MATERIAL_PREFIX } from "@/engine";
import type { Action, AppState } from "./types";

export const initialState: AppState = {
  partId: DEFAULT_PART,
  params: {},
  custom: {},
  overrides: {},
  materials: {},
  query: "",
  tab: "params",
  view: { wire: false, rotate: false, explode: 0 },
  panel: null,
};

/** Чистая функция обновления состояния рабочего места. */
export function reduce(state: AppState, action: Action): AppState {
  switch (action.type) {
    case "hydrate":
      return { ...state, ...action.state };
    case "selectPart":
      // Выбор детали закрывает выдвижной каталог на узком экране.
      if (state.partId === action.id) return state.panel === "catalog" ? { ...state, panel: null } : state;
      return { ...state, partId: action.id, panel: state.panel === "catalog" ? null : state.panel };
    case "openLink": {
      const params = { ...state.params };
      if (Object.keys(action.params).length) params[action.partId] = { ...action.params };
      else delete params[action.partId];
      return { ...state, partId: action.partId, params };
    }
    case "setParam": {
      const current = state.params[action.partId] ?? {};
      if (current[action.paramId] === action.value) return state;
      return { ...state, params: { ...state.params, [action.partId]: { ...current, [action.paramId]: action.value } } };
    }
    case "resetParams": {
      if (!state.params[action.partId]) return state;
      const params = { ...state.params };
      delete params[action.partId];
      return { ...state, params };
    }
    case "setQuery":
      return { ...state, query: action.query };
    case "setTab":
      return { ...state, tab: action.tab };
    case "setPanel":
      return state.panel === action.panel ? state : { ...state, panel: action.panel };
    case "setView":
      return { ...state, view: { ...state.view, ...action.view } };
    case "importParts": {
      const custom = { ...state.custom };
      for (const part of action.parts) custom[part.id] = part;
      const first = action.parts[0];
      const params = { ...state.params };
      if (action.params) params[first.id] = { ...(params[first.id] ?? {}), ...action.params };
      return { ...state, custom, params, partId: first.id, tab: "params" };
    }
    case "removePart": {
      const custom = { ...state.custom };
      const overrides = { ...state.overrides };
      const params = { ...state.params };
      delete custom[action.id];
      delete overrides[action.id];
      delete params[action.id];
      const partId = state.partId === action.id ? DEFAULT_PART : state.partId;
      return { ...state, custom, overrides, params, partId };
    }
    case "setOverride":
      return { ...state, overrides: { ...state.overrides, [action.id]: action.def } };
    case "clearOverride": {
      if (!state.overrides[action.id]) return state;
      const overrides = { ...state.overrides };
      delete overrides[action.id];
      return { ...state, overrides };
    }
    case "addMaterial":
      if (!action.key.startsWith(USER_MATERIAL_PREFIX)) return state;
      return { ...state, materials: { ...state.materials, [action.key]: action.def } };
    case "removeMaterial": {
      if (!state.materials[action.key]) return state;
      const materials = { ...state.materials };
      delete materials[action.key];
      // Значение удалённого материала снимается: параметр вернётся к умолчанию детали.
      const params: AppState["params"] = {};
      for (const [partId, values] of Object.entries(state.params)) {
        const kept = Object.fromEntries(Object.entries(values).filter(([, v]) => v !== action.key));
        if (Object.keys(kept).length) params[partId] = kept;
      }
      return { ...state, materials, params };
    }
    default:
      return state;
  }
}
