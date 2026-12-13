import { composeCatalogSafe } from "@/catalog";
import { buildPart, createManifoldKernel, type BooleanKernel } from "@/engine";
import type { BuildOutcome, ServiceStatus } from "@/app/build/BuildService";
import type { BuildInput } from "@/app/build/protocol";
import { errorMessage } from "@/shared/errorMessage";
import { sceneToGroup } from "@/viewer/model/sceneToGroup";

/**
 * Сервис построения без Web Worker: считает модель в том же потоке на настоящем
 * ядре manifold-3d. Нужен для проверки интерфейса в jsdom.
 */
export class FakeBuildService {
  readonly requests: BuildInput[] = [];
  disposed = false;
  /** Задержка ответа, мс. */
  latency = 0;
  /** Если задано, все следующие запросы завершаются этой ошибкой. */
  failWith: string | null = null;

  private readonly kernel: Promise<BooleanKernel> = createManifoldKernel();
  private readonly listeners = new Set<(status: ServiceStatus) => void>();

  subscribe(listener: (status: ServiceStatus) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  request(input: BuildInput): { id: number; promise: Promise<BuildOutcome> } {
    const id = this.requests.length + 1;
    this.requests.push(input);
    this.emit("building");
    const promise = (async (): Promise<BuildOutcome> => {
      try {
        if (this.latency > 0) await new Promise((resolve) => setTimeout(resolve, this.latency));
        if (this.failWith) throw new Error(this.failWith);
        const boolean = await this.kernel;
        const { catalog } = composeCatalogSafe(input.custom, input.overrides, input.materials);
        const def = catalog.parts[input.partId];
        if (!def) throw new Error(`Деталь «${input.partId}» не найдена`);
        const { scene, ...report } = buildPart(def, input.params, catalog, { boolean });
        this.emit("idle");
        return { ok: true, id, model: { group: sceneToGroup(scene), report, ms: 1 } };
      } catch (e) {
        this.emit("idle");
        return { ok: false, id, error: errorMessage(e), superseded: false };
      }
    })();
    return { id, promise };
  }

  dispose(): void {
    this.disposed = true;
  }

  private emit(status: ServiceStatus): void {
    this.listeners.forEach((listener) => listener(status));
  }
}
