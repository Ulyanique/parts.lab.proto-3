import { createContext, useContext, useEffect, useMemo, useReducer, type Dispatch, type ReactNode } from "react";
import { composeCatalogSafe, type ComposedCatalog } from "@/catalog";
import type { PartDef } from "@/engine";
import { loadWorkspace, saveWorkspace } from "./persistence";
import { initialState, reduce } from "./reducer";
import type { Action, AppState } from "./types";
import { buildHash, readLink } from "./urlState";

const StateContext = createContext<AppState | null>(null);
const DispatchContext = createContext<Dispatch<Action> | null>(null);
const CatalogContext = createContext<ComposedCatalog | null>(null);

export interface StoreProviderProps {
  children: ReactNode;
  /** Начальное состояние поверх сохранённого (используется в тестах). */
  initial?: Partial<AppState>;
  /** Сохранять ли рабочее место в localStorage и синхронизировать деталь с адресом страницы. */
  persist?: boolean;
}

/** Сохранённое рабочее место, поверх которого открыта ссылка из адреса страницы (если она есть). */
function loadInitial(): Partial<AppState> {
  const saved = loadWorkspace();
  const { catalog } = composeCatalogSafe(saved.custom ?? {}, saved.overrides ?? {}, saved.materials ?? {});
  const link = readLink(location.hash, location.search, catalog);
  if (!link) return saved;
  return reduce({ ...initialState, ...saved }, { type: "openLink", ...link });
}

/** Состояние рабочего места, каталог с учётом правок и автосохранение. */
export function StoreProvider({ children, initial, persist = true }: StoreProviderProps) {
  const [state, dispatch] = useReducer(reduce, undefined, () => ({
    ...initialState,
    ...(persist ? loadInitial() : {}),
    ...initial,
  }));
  const composed = useMemo(
    () => composeCatalogSafe(state.custom, state.overrides, state.materials),
    [state.custom, state.overrides, state.materials]
  );

  useEffect(() => {
    if (!persist) return;
    const timer = setTimeout(
      () =>
        saveWorkspace({ partId: state.partId, params: state.params, custom: state.custom, overrides: state.overrides, materials: state.materials }),
      400
    );
    return () => clearTimeout(timer);
  }, [persist, state.partId, state.params, state.custom, state.overrides, state.materials]);

  // Адрес страницы повторяет выбранную деталь и её параметры — им можно поделиться.
  // replaceState не плодит записи истории и не вызывает hashchange, поэтому цикла нет.
  const def = composed.catalog.parts[state.partId];
  const hash = def ? buildHash(def, state.params[state.partId], composed.catalog) : null;
  useEffect(() => {
    if (!persist || !hash) return;
    // Запрос proto-4 (`?part=…`) после чтения больше не нужен: адрес приводится к общему виду.
    const search = new URLSearchParams(location.search).has("part") ? "" : location.search;
    if (location.hash !== hash || search !== location.search) history.replaceState(history.state, "", `${location.pathname}${search}${hash}`);
  }, [persist, hash]);

  // Ссылка, вставленная в адресную строку открытой страницы, или переход по истории.
  const catalog = composed.catalog;
  useEffect(() => {
    if (!persist) return;
    const onHash = () => {
      const link = readLink(location.hash, "", catalog);
      if (link) dispatch({ type: "openLink", ...link });
    };
    addEventListener("hashchange", onHash);
    return () => removeEventListener("hashchange", onHash);
  }, [persist, catalog]);

  return (
    <StateContext.Provider value={state}>
      <DispatchContext.Provider value={dispatch}>
        <CatalogContext.Provider value={composed}>{children}</CatalogContext.Provider>
      </DispatchContext.Provider>
    </StateContext.Provider>
  );
}

export function useAppState(): AppState {
  const state = useContext(StateContext);
  if (!state) throw new Error("useAppState: нет StoreProvider");
  return state;
}

export function useDispatch(): Dispatch<Action> {
  const dispatch = useContext(DispatchContext);
  if (!dispatch) throw new Error("useDispatch: нет StoreProvider");
  return dispatch;
}

/** Каталог с учётом импортированных деталей и правок. */
export function useCatalog(): ComposedCatalog {
  const catalog = useContext(CatalogContext);
  if (!catalog) throw new Error("useCatalog: нет StoreProvider");
  return catalog;
}

/** Описание выбранной детали. */
export function usePart(): PartDef | undefined {
  const { partId } = useAppState();
  return useCatalog().catalog.parts[partId];
}

/** Параметры выбранной детали, заданные пользователем. */
export function usePartParams(): Record<string, any> {
  const { partId, params } = useAppState();
  return params[partId] ?? {};
}
