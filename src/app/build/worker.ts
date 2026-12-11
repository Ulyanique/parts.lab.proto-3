/// <reference lib="webworker" />
import { composeCatalog } from "@/catalog";
import { buildPart, createManifoldKernel, errorMessage, meshBuffers, type BooleanKernel } from "@/engine";
import type { BuildInput, WorkerRequest, WorkerResponse } from "./protocol";

/**
 * Web Worker построения геометрии. Принимает задания и отвечает сценой в виде
 * простых данных. Пока идёт построение, новые задания заменяют друг друга —
 * воркер всегда выполняет только последнее.
 */

const scope = self as unknown as DedicatedWorkerGlobalScope;

let kernel: Promise<BooleanKernel> | null = null;
let pending: Extract<WorkerRequest, { type: "build" }> | null = null;
let busy = false;

scope.onmessage = (event: MessageEvent<WorkerRequest>) => {
  const message = event.data;
  if (message.type === "init") {
    kernel = createManifoldKernel({ wasmBinary: new Uint8Array(message.wasm) });
    kernel.then(
      () => post({ type: "ready" }),
      (e) => post({ type: "fatal", message: errorMessage(e) })
    );
    return;
  }
  pending = message;
  if (!busy) void drain();
};

async function drain(): Promise<void> {
  busy = true;
  while (pending) {
    const job = pending;
    pending = null;
    await run(job.id, job.input);
  }
  busy = false;
}

async function run(id: number, input: BuildInput): Promise<void> {
  const started = performance.now();
  try {
    if (!kernel) throw new Error("Булево ядро не инициализировано");
    const boolean = await kernel;
    const catalog = composeCatalog(input.custom, input.overrides, input.materials);
    const def = catalog.parts[input.partId];
    if (!def) throw new Error(`Деталь «${input.partId}» не найдена`);
    const { scene, ...report } = buildPart(def, input.params, catalog, { boolean });
    // Буферы сеток передаются без копирования; после отправки воркер их не использует.
    scope.postMessage({ type: "built", id, scene, report, ms: performance.now() - started }, [...meshBuffers(scene)]);
  } catch (e) {
    post({ type: "failed", id, message: errorMessage(e) });
  }
}

function post(message: WorkerResponse): void {
  scope.postMessage(message);
}
