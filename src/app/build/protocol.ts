import type { BomRow, DimRow, MaterialDef, ParamDesc, PartDef, SceneNode } from "@/engine";

/** Результат построения без сцены: всё, что нужно интерфейсу. */
export interface BuildReport {
  bom: BomRow[];
  mass: number;
  volume: number;
  params: Record<string, any>;
  paramDescs: ParamDesc[];
  dims: DimRow[];
  designation: string;
  warnings: string[];
  triangles: number;
}

/** Задание на построение: всё, что нужно воркеру для сборки каталога и детали. */
export interface BuildInput {
  partId: string;
  params: Record<string, any>;
  custom: Record<string, PartDef>;
  overrides: Record<string, PartDef>;
  /** Материалы, импортированные пользователем (ключи `user.…`). */
  materials: Record<string, MaterialDef>;
}

export type WorkerRequest = { type: "init"; wasm: ArrayBuffer } | { type: "build"; id: number; input: BuildInput };

export type WorkerResponse =
  | { type: "ready" }
  | { type: "built"; id: number; scene: SceneNode; report: BuildReport; ms: number }
  | { type: "failed"; id: number; message: string }
  | { type: "fatal"; message: string };
