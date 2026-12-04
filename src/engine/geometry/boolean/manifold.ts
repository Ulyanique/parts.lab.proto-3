import Module, { type Manifold, type ManifoldToplevel } from "manifold-3d";
import * as THREE from "three";
import { BuildError, errorMessage } from "../../errors";
import { cleanBooleanResult } from "../topology/clean";
import type { BooleanKernel } from "./types";

type ManifoldOp = "difference" | "intersection" | "union";

/**
 * Булево ядро на manifold-3d (WASM). Гарантирует замкнутость результата,
 * поэтому модели пригодны для 3D-печати и CAD-импорта.
 */
export async function createManifoldKernel(options: { wasmBinary?: Uint8Array } = {}): Promise<BooleanKernel> {
  const config = options.wasmBinary ? ({ wasmBinary: options.wasmBinary } as unknown as Parameters<typeof Module>[0]) : undefined;
  const wasm = await Module(config);
  wasm.setup();
  return new ManifoldKernel(wasm);
}

class ManifoldKernel implements BooleanKernel {
  readonly id = "manifold-3d";
  /** Число неосвобождённых объектов WASM. После любой операции, в том числе с ошибкой, равно нулю. */
  live = 0;

  constructor(private readonly wasm: ManifoldToplevel) {}

  subtract(a: THREE.BufferGeometry, bs: readonly THREE.BufferGeometry[]) {
    return this.apply("difference", a, bs);
  }

  intersect(a: THREE.BufferGeometry, bs: readonly THREE.BufferGeometry[]) {
    return this.apply("intersection", a, bs);
  }

  union(a: THREE.BufferGeometry, bs: readonly THREE.BufferGeometry[]) {
    return this.apply("union", a, bs);
  }

  private apply(op: ManifoldOp, a: THREE.BufferGeometry, bs: readonly THREE.BufferGeometry[]): THREE.BufferGeometry {
    // Все объекты ядра — и операнды, и промежуточные результаты — копятся в одном списке
    // с самого начала: если не удастся преобразовать второй операнд, первый тоже освободится.
    // (Предложено proto-4, коммит 01e0a92.)
    const owned: Manifold[] = [];
    try {
      const operands = [a, ...bs].map((g, i) => this.own(owned, this.toManifold(g, i)));
      let current = operands[0];
      for (let i = 1; i < operands.length; i++) current = this.own(owned, this.combine(op, current, operands[i]));
      return this.fromManifold(current);
    } finally {
      // Каждый объект освобождается ровно один раз: память WASM не собирается сборщиком мусора.
      for (const m of owned) m.delete();
      this.live -= owned.length;
    }
  }

  private own(owned: Manifold[], m: Manifold): Manifold {
    owned.push(m);
    this.live++;
    return m;
  }

  private combine(op: ManifoldOp, a: Manifold, b: Manifold): Manifold {
    try {
      return this.wasm.Manifold[op](a, b);
    } catch (e) {
      throw new BuildError(`Булева операция «${op}» не удалась: ${errorMessage(e)}`);
    }
  }

  private toManifold(g: THREE.BufferGeometry, operand: number): Manifold {
    const position = g.getAttribute("position").array;
    const index = g.index ? g.index.array : sequentialIndex(position.length / 3);
    const mesh = new this.wasm.Mesh({
      numProp: 3,
      vertProperties: new Float32Array(position),
      triVerts: new Uint32Array(index),
    });
    let m: Manifold;
    try {
      m = new this.wasm.Manifold(mesh);
    } catch (e) {
      // Конструктор бросил исключение — объект не создан, освобождать нечего.
      // Ядро отклоняет незамкнутые сетки и сетки с вырожденными треугольниками.
      throw new BuildError(`Булева операция: тело №${operand + 1} не замкнуто или вырождено (${errorMessage(e)})`);
    }
    const status = m.status();
    if (status !== "NoError") {
      m.delete();
      throw new BuildError(`Булева операция: тело №${operand + 1} не замкнуто (${status})`);
    }
    return m;
  }

  private fromManifold(m: Manifold): THREE.BufferGeometry {
    const status = m.status();
    if (status !== "NoError") throw new BuildError(`Булева операция не удалась (${status})`);
    if (m.isEmpty()) throw new BuildError("Булева операция дала пустое тело");
    const mesh = m.getMesh();
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(mesh.vertProperties), 3));
    g.setIndex(new THREE.BufferAttribute(new Uint32Array(mesh.triVerts), 1));
    return cleanBooleanResult(g);
  }
}

function sequentialIndex(vertexCount: number): Uint32Array {
  return Uint32Array.from({ length: vertexCount }, (_, i) => i);
}
