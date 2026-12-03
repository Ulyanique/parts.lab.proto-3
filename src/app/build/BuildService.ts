import type * as THREE from "three";
import { sceneToGroup } from "@/viewer";
import type { BuildInput, BuildReport, WorkerRequest, WorkerResponse } from "./protocol";

export type WorkerFactory = () => Worker;

/** Готовая модель: сцена three.js и отчёт построения. */
export interface BuiltModel {
  group: THREE.Group;
  report: BuildReport;
  /** Время построения в воркере, мс. */
  ms: number;
}

export interface BuildSuccess {
  ok: true;
  id: number;
  model: BuiltModel;
}

export interface BuildFailure {
  ok: false;
  id: number;
  /** Пустая строка, если запрос отменён более новым. */
  error: string;
  superseded: boolean;
}

export type BuildOutcome = BuildSuccess | BuildFailure;

export type ServiceStatus = "idle" | "pending" | "building";

interface Job {
  id: number;
  input: BuildInput;
  resolve: (outcome: BuildOutcome) => void;
  startedAt: number;
}

export interface BuildServiceOptions {
  /** Если построение идёт дольше этого времени, а пришёл новый запрос — воркер перезапускается. */
  cancelAfterMs?: number;
  now?: () => number;
}

/**
 * Клиент Web Worker построения: очередь на один запрос, отмена долгих построений
 * перезапуском воркера, восстановление сцены на главном потоке.
 */
export class BuildService {
  private worker: Worker | null = null;
  private inflight: Job | null = null;
  private queued: Job | null = null;
  private nextId = 1;
  private readonly listeners = new Set<(status: ServiceStatus) => void>();
  private readonly cancelAfterMs: number;
  private readonly now: () => number;

  constructor(
    private readonly createWorker: WorkerFactory,
    private readonly wasm: ArrayBuffer,
    options: BuildServiceOptions = {}
  ) {
    this.cancelAfterMs = options.cancelAfterMs ?? 600;
    this.now = options.now ?? (() => performance.now());
  }

  subscribe(listener: (status: ServiceStatus) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** Поставить задание. Предыдущее ещё не начатое задание отменяется. */
  request(input: BuildInput): { id: number; promise: Promise<BuildOutcome> } {
    const id = this.nextId++;
    const promise = new Promise<BuildOutcome>((resolve) => {
      const previous = this.queued;
      this.queued = { id, input, resolve, startedAt: 0 };
      previous?.resolve({ ok: false, id: previous.id, error: "", superseded: true });
    });
    if (this.inflight && this.now() - this.inflight.startedAt > this.cancelAfterMs) this.restart();
    this.emit(this.inflight ? "building" : "pending");
    this.pump();
    return { id, promise };
  }

  dispose(): void {
    this.worker?.terminate();
    this.worker = null;
    this.inflight?.resolve({ ok: false, id: this.inflight.id, error: "", superseded: true });
    this.inflight = null;
    this.queued?.resolve({ ok: false, id: this.queued.id, error: "", superseded: true });
    this.queued = null;
    this.listeners.clear();
  }

  private pump(): void {
    if (!this.queued || this.inflight) return;
    const job = this.queued;
    this.queued = null;
    this.ensureWorker();
    this.inflight = { ...job, startedAt: this.now() };
    this.emit("building");
    this.post({ type: "build", id: job.id, input: job.input });
  }

  /** Долгое построение отменяется только вместе с воркером: прервать синхронный расчёт иначе нельзя. */
  private restart(): void {
    const job = this.inflight;
    this.worker?.terminate();
    this.worker = null;
    this.inflight = null;
    job?.resolve({ ok: false, id: job.id, error: "", superseded: true });
  }

  private ensureWorker(): void {
    if (this.worker) return;
    const worker = this.createWorker();
    worker.onmessage = (event: MessageEvent<WorkerResponse>) => this.onMessage(event.data);
    worker.onerror = (event) => this.fail(event.message || "Ошибка Web Worker");
    this.worker = worker;
    this.post({ type: "init", wasm: this.wasm });
  }

  private post(message: WorkerRequest): void {
    this.worker?.postMessage(message);
  }

  private onMessage(message: WorkerResponse): void {
    if (message.type === "ready") return;
    if (message.type === "fatal") {
      this.fail(message.message);
      return;
    }
    const job = this.inflight;
    if (!job || job.id !== message.id) return;
    this.inflight = null;
    if (message.type === "built") {
      job.resolve({ ok: true, id: job.id, model: { group: sceneToGroup(message.scene), report: message.report, ms: message.ms } });
    } else {
      job.resolve({ ok: false, id: job.id, error: message.message, superseded: false });
    }
    this.emit(this.queued ? "pending" : "idle");
    this.pump();
  }

  private fail(message: string): void {
    const jobs = [this.inflight, this.queued];
    this.inflight = null;
    this.queued = null;
    this.worker?.terminate();
    this.worker = null;
    for (const job of jobs) job?.resolve({ ok: false, id: job.id, error: message, superseded: false });
    this.emit("idle");
  }

  private emit(status: ServiceStatus): void {
    this.listeners.forEach((listener) => listener(status));
  }
}
