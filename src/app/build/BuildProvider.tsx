import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { errorMessage } from "@/shared/errorMessage";
import { hasExplode } from "@/viewer/model/explode";
import { useAppState } from "../store/StoreProvider";
import { BuildService, type BuiltModel, type ServiceStatus } from "./BuildService";
import type { BuildInput } from "./protocol";

export type BuildStatus = "idle" | "pending" | "building" | "ready" | "error";

export interface BuildState {
  status: BuildStatus;
  /** Модель последнего успешного построения; при ошибке — null. */
  model: BuiltModel | null;
  /** Деталь, к которой относится результат или ошибка. */
  partId: string | null;
  error: string | null;
  /** Есть ли в модели компоненты с разнесением. */
  explode: boolean;
}

const INITIAL: BuildState = { status: "idle", model: null, partId: null, error: null, explode: false };

const BuildContext = createContext<BuildState>(INITIAL);

/** Сервис построения по умолчанию: Web Worker с булевым ядром. Модуль подгружается по требованию. */
const createWorkerService = (): Promise<BuildService> => import("./workerService").then((m) => m.createWorkerService());

export interface BuildProviderProps {
  children: ReactNode;
  /** Фабрика сервиса построения (в тестах — заглушка). */
  createService?: () => BuildService | Promise<BuildService>;
  /** Задержка перед построением при изменении параметров, мс. */
  debounceMs?: number;
}

/**
 * Связывает состояние рабочего места с сервисом построения: пересчитывает модель
 * при смене детали, параметров или описания, не показывает устаревший результат.
 */
interface Outcome {
  /** Ключ задания, результатом которого является эта запись. */
  key: string;
  status: "ready" | "error";
  model: BuiltModel | null;
  partId: string;
  error: string | null;
  explode: boolean;
}

export function BuildProvider({ children, createService = createWorkerService, debounceMs = 180 }: BuildProviderProps) {
  const state = useAppState();
  const [service, setService] = useState<BuildService | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [activity, setActivity] = useState<ServiceStatus>("idle");
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const requestedPart = useRef<string | null>(null);

  useEffect(() => {
    let alive = true;
    let created: BuildService | null = null;
    Promise.resolve()
      .then(createService)
      .then(
        (s) => {
          if (!alive) {
            s.dispose();
            return;
          }
          created = s;
          setFailure(null);
          setService(s);
        },
        (e) => alive && setFailure(errorMessage(e))
      );
    return () => {
      alive = false;
      created?.dispose();
    };
  }, [createService]);

  useEffect(() => {
    if (!service) return;
    return service.subscribe(setActivity);
  }, [service]);

  const paramsKey = JSON.stringify(state.params[state.partId] ?? {});
  const catalogKey = JSON.stringify([state.custom, state.overrides, state.materials]);
  const input = useMemo<BuildInput>(
    () => ({
      partId: state.partId,
      params: state.params[state.partId] ?? {},
      custom: state.custom,
      overrides: state.overrides,
      materials: state.materials,
    }),
    // Ключи ниже однозначно определяют содержимое задания.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state.partId, paramsKey, catalogKey]
  );
  const inputKey = JSON.stringify(input);

  useEffect(() => {
    if (failure || !service) return;
    let active = true;
    const delay = requestedPart.current === input.partId ? debounceMs : 0;
    requestedPart.current = input.partId;
    const timer = setTimeout(() => {
      const { promise } = service.request(input);
      void promise.then((result) => {
        if (!active || (!result.ok && result.superseded)) return;
        setOutcome(
          result.ok
            ? { key: inputKey, status: "ready", model: result.model, partId: input.partId, error: null, explode: hasExplode(result.model.group) }
            : { key: inputKey, status: "error", model: null, partId: input.partId, error: result.error, explode: false }
        );
      });
    }, delay);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [service, input, inputKey, debounceMs, failure]);

  // Состояние выводится из последнего результата и текущего задания, а не хранится отдельно:
  // чужой или устаревший результат не может быть показан как актуальный.
  const value = useMemo<BuildState>(() => {
    if (failure) return { status: "error", model: null, partId: state.partId, error: failure, explode: false };
    if (!service) return INITIAL;
    const settled = outcome !== null && outcome.key === inputKey;
    const otherPart = outcome !== null && outcome.partId !== input.partId;
    return {
      status: settled ? outcome.status : activity === "idle" ? "pending" : activity,
      // Модель чужой детали не показывается даже на время расчёта.
      model: otherPart ? null : (outcome?.model ?? null),
      partId: outcome?.partId ?? null,
      error: settled ? outcome.error : null,
      explode: otherPart ? false : (outcome?.explode ?? false),
    };
  }, [failure, service, outcome, activity, inputKey, input.partId, state.partId]);

  return <BuildContext.Provider value={value}>{children}</BuildContext.Provider>;
}

export function useBuild(): BuildState {
  return useContext(BuildContext);
}
