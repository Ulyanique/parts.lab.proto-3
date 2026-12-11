import * as THREE from "three";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { BuildService, type BuildOutcome, type ServiceStatus } from "@/app/build/BuildService";
import type { BuildInput, BuildReport, WorkerRequest, WorkerResponse } from "@/app/build/protocol";
import type { SceneNode } from "@/engine";

class FakeWorker {
  static instances: FakeWorker[] = [];
  onmessage: ((event: MessageEvent<WorkerResponse>) => void) | null = null;
  onerror: ((event: { message: string }) => void) | null = null;
  readonly posted: WorkerRequest[] = [];
  terminated = false;

  constructor() {
    FakeWorker.instances.push(this);
  }
  postMessage(message: WorkerRequest) {
    this.posted.push(message);
  }
  terminate() {
    this.terminated = true;
  }
  emit(message: WorkerResponse) {
    this.onmessage?.({ data: message } as MessageEvent<WorkerResponse>);
  }
  crash(message: string) {
    this.onerror?.({ message });
  }
  get builds() {
    return this.posted.filter((m): m is Extract<WorkerRequest, { type: "build" }> => m.type === "build");
  }
}

const wasm = new ArrayBuffer(8);
const input = (partId = "iso4014"): BuildInput => ({ partId, params: {}, custom: {}, overrides: {}, materials: {} });
const tri = (): SceneNode => ({
  name: "root",
  position: [0, 0, 0],
  quaternion: [0, 0, 0, 1],
  explode: [0, 0, 0],
  material: null,
  mesh: null,
  children: [
    {
      name: "tri",
      position: [0, 0, 0],
      quaternion: [0, 0, 0, 1],
      explode: [0, 0, 0],
      material: "steel",
      mesh: {
        position: new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]),
        normal: new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1]),
        uv: new Float32Array([0, 0, 1, 0, 0, 1]),
        surface: new Uint8Array([3, 3, 3]),
        index: new Uint32Array([0, 1, 2]),
      },
      children: [],
    },
  ],
});
const report = (): BuildReport => ({
  bom: [],
  mass: 1,
  volume: 1,
  params: {},
  paramDescs: [],
  dims: [],
  designation: "Тест",
  warnings: [],
  triangles: 1,
});

let clock = 0;
let service: BuildService;
const outcomes: Promise<BuildOutcome>[] = [];
const statuses: ServiceStatus[] = [];

function makeService() {
  clock = 0;
  FakeWorker.instances = [];
  outcomes.length = 0;
  statuses.length = 0;
  service = new BuildService(() => new FakeWorker() as unknown as Worker, wasm, { now: () => clock, cancelAfterMs: 600 });
  service.subscribe((s) => statuses.push(s));
  return service;
}

function request(i: BuildInput = input()) {
  const { promise } = service.request(i);
  outcomes.push(promise);
  return promise;
}

const settled = async () => Promise.all(outcomes);

beforeEach(() => makeService());

describe("BuildService", () => {
  it("инициализирует воркер и отправляет первое задание", async () => {
    const p = request();
    const worker = FakeWorker.instances[0];
    expect(FakeWorker.instances).toHaveLength(1);
    expect(worker.posted[0]).toEqual({ type: "init", wasm });
    expect(worker.builds).toEqual([{ type: "build", id: 1, input: input() }]);
    expect(statuses).toEqual(["pending", "building"]);

    worker.emit({ type: "ready" });
    worker.emit({ type: "built", id: 1, scene: tri(), report: report(), ms: 42 });
    const outcome = await p;
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    expect(outcome.model.report.designation).toBe("Тест");
    expect(outcome.model.ms).toBe(42);
    const meshes: THREE.Mesh[] = [];
    outcome.model.group.traverse((o) => (o as THREE.Mesh).isMesh && meshes.push(o as THREE.Mesh));
    expect(meshes).toHaveLength(1);
    expect(meshes[0].userData.mat).toBe("steel");
    expect(meshes[0].geometry.index!.count).toBe(3);
    expect(statuses.at(-1)).toBe("idle");
  });

  it("пока воркер занят, в очереди остаётся только последнее задание", async () => {
    const a = request(input("a"));
    const b = request(input("b"));
    const c = request(input("c"));
    const worker = FakeWorker.instances[0];
    expect(worker.builds.map((m) => m.input.partId)).toEqual(["a"]);

    worker.emit({ type: "built", id: 1, scene: tri(), report: report(), ms: 1 });
    expect(await a).toMatchObject({ ok: true, id: 1 });
    expect(await b).toEqual({ ok: false, id: 2, error: "", superseded: true });
    expect(worker.builds.map((m) => m.input.partId)).toEqual(["a", "c"]);

    worker.emit({ type: "built", id: 3, scene: tri(), report: report(), ms: 1 });
    expect(await c).toMatchObject({ ok: true, id: 3 });
  });

  it("долгое построение отменяется перезапуском воркера", async () => {
    const a = request(input("a"));
    clock = 500;
    request(input("b"));
    expect(FakeWorker.instances[0].terminated).toBe(false);

    clock = 700;
    const c = request(input("c"));
    expect(await a).toEqual({ ok: false, id: 1, error: "", superseded: true });
    expect(FakeWorker.instances[0].terminated).toBe(true);
    expect(FakeWorker.instances).toHaveLength(2);
    expect(FakeWorker.instances[1].posted[0]).toEqual({ type: "init", wasm });
    expect(FakeWorker.instances[1].builds.map((m) => m.input.partId)).toEqual(["c"]);

    // Ответ от старого воркера игнорируется.
    FakeWorker.instances[0].emit({ type: "built", id: 1, scene: tri(), report: report(), ms: 1 });
    FakeWorker.instances[1].emit({ type: "built", id: 3, scene: tri(), report: report(), ms: 1 });
    expect(await c).toMatchObject({ ok: true, id: 3 });
  });

  it("ошибка построения возвращается без перезапуска", async () => {
    const p = request();
    FakeWorker.instances[0].emit({ type: "failed", id: 1, message: "Не хватает памяти" });
    expect(await p).toEqual({ ok: false, id: 1, error: "Не хватает памяти", superseded: false });
    expect(FakeWorker.instances[0].terminated).toBe(false);
    expect(statuses.at(-1)).toBe("idle");
  });

  it("фатальная ошибка ядра и сбой воркера перезапускают его", async () => {
    const a = request();
    FakeWorker.instances[0].emit({ type: "fatal", message: "Ядро не загрузилось" });
    expect(await a).toEqual({ ok: false, id: 1, error: "Ядро не загрузилось", superseded: false });
    expect(FakeWorker.instances[0].terminated).toBe(true);

    const b = request();
    expect(FakeWorker.instances).toHaveLength(2);
    FakeWorker.instances[1].crash("Script error");
    expect(await b).toEqual({ ok: false, id: 2, error: "Script error", superseded: false });
    expect(FakeWorker.instances[1].terminated).toBe(true);
  });

  it("сбой воркера отменяет и стоящее в очереди задание", async () => {
    const a = request(input("a"));
    const b = request(input("b"));
    FakeWorker.instances[0].crash("Script error");
    expect(await a).toMatchObject({ ok: false, error: "Script error", superseded: false });
    expect(await b).toMatchObject({ ok: false, error: "Script error", superseded: false });
  });

  it("ответ с чужим id игнорируется", async () => {
    const p = request();
    FakeWorker.instances[0].emit({ type: "built", id: 99, scene: tri(), report: report(), ms: 1 });
    FakeWorker.instances[0].emit({ type: "built", id: 1, scene: tri(), report: report(), ms: 5 });
    expect(await p).toMatchObject({ ok: true, id: 1 });
  });

  it("dispose отменяет задания и освобождает воркер", async () => {
    const a = request(input("a"));
    const b = request(input("b"));
    const unsubscribe = service.subscribe(vi.fn());
    service.dispose();
    expect(await a).toMatchObject({ ok: false, superseded: true });
    expect(await b).toMatchObject({ ok: false, superseded: true });
    expect(FakeWorker.instances[0].terminated).toBe(true);
    unsubscribe();
    await settled();
  });

  it("подписка отписывается", () => {
    const listener = vi.fn();
    const off = service.subscribe(listener);
    off();
    request();
    expect(listener).not.toHaveBeenCalled();
  });
});
