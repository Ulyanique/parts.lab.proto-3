import { BuildService } from "./BuildService";
import { loadWasmBinary } from "./wasm";
import BuildWorker from "./worker?worker&inline";

/** Сервис построения в Web Worker с булевым ядром manifold-3d. */
export async function createWorkerService(): Promise<BuildService> {
  const wasm = await loadWasmBinary();
  return new BuildService(() => new BuildWorker(), wasm);
}
