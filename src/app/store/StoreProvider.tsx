import { createContext, useContext, useEffect, useMemo, useReducer, type Dispatch, type ReactNode } from "react";
import { composeCatalogSafe, type ComposedCatalog } from "@/catalog";
import type { PartDef } from "@/engine";
import { loadWorkspace, saveWorkspace } from "./persistence";
import { initialState, reduce } from "./reducer";
import type { Action, AppState } from "./types";

const StateContext = createContext<AppState | null>(null);
const DispatchContext = createContext<Dispatch<Action> | null>(null);
const CatalogContext = createContext<ComposedCatalog | null>(null);

export interface StoreProviderProps {
  children: ReactNode;
  /** Начальное состояние поверх сохранённого (используется в тестах). */
  initial?: Partial<AppState>;
  /** Сохранять ли рабочее место в localStorage. */
  persist?: boolean;
}

/** Состояние рабочего места, каталог с учётом правок и автосохранение. */
export function StoreProvider({ children, initial, persist = true }: StoreProviderProps) {
  const [state, dispatch] = useReducer(reduce, undefined, () => ({
    ...initialState,
    ...(persist ? loadWorkspace() : {}),
    ...initial,
  }));
  const composed = useMemo(() => composeCatalogSafe(state.custom, state.overrides), [state.custom, state.overrides]);

  useEffect(() => {
    if (!persist) return;
    const timer = setTimeout(
      () => saveWorkspace({ partId: state.partId, params: state.params, custom: state.custom, overrides: state.overrides }),
      400
    );
    return () => clearTimeout(timer);
  }, [persist, state.partId, state.params, state.custom, state.overrides]);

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
