import Module, { type Manifold, type ManifoldToplevel } from "manifold-3d";
import * as THREE from "three";
import { BuildError, errorMessage } from "../../errors";
import { setSurfaceTags, surfaceTags } from "../surface/tags";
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
      // Метки процессов передаются через ядро, только если они есть хотя бы у одного операнда:
      // без них сетка и результат в точности прежние.
      const withTags = [a, ...bs].some((g) => surfaceTags(g) !== undefined);
      const operands = [a, ...bs].map((g, i) => this.own(owned, this.toManifold(g, i, withTags)));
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

  private toManifold(g: THREE.BufferGeometry, operand: number, withTags: boolean): Manifold {
    const mesh = withTags ? this.taggedMesh(g) : this.plainMesh(g);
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

  private plainMesh(g: THREE.BufferGeometry) {
    const position = g.getAttribute("position").array;
    const index = g.index ? g.index.array : sequentialIndex(position.length / 3);
    return new this.wasm.Mesh({
      numProp: 3,
      vertProperties: new Float32Array(position),
      triVerts: new Uint32Array(index),
    });
  }

  /**
   * Сетка с кодом процесса четвёртым свойством вершины. Вершина, общая для треугольников с разными
   * кодами, раздваивается, а `merge()` сообщает ядру, что копии — одна точка: топология не меняется.
   * Внутри исходного треугольника свойство постоянно, поэтому у новых вершин на линии пересечения
   * код тоже точный. В отличие от `faceID`, свойства не влияют на упрощение копланарных граней.
   */
  private taggedMesh(g: THREE.BufferGeometry) {
    const position = g.getAttribute("position").array;
    const index = g.index ? g.index.array : sequentialIndex(position.length / 3);
    const tags = surfaceTags(g);
    const props: number[] = [];
    const triVerts = new Uint32Array(index.length);
    const seen = new Map<number, number>();
    for (let k = 0; k < index.length; k++) {
      const v = index[k];
      const code = tags?.[(k / 3) | 0] ?? 0;
      const key = v * 256 + code;
      let id = seen.get(key);
      if (id === undefined) {
        id = props.length / 4;
        seen.set(key, id);
        props.push(position[3 * v], position[3 * v + 1], position[3 * v + 2], code);
      }
      triVerts[k] = id;
    }
    const mesh = new this.wasm.Mesh({ numProp: 4, vertProperties: new Float32Array(props), triVerts });
    mesh.merge();
    return mesh;
  }

  private fromManifold(m: Manifold): THREE.BufferGeometry {
    const status = m.status();
    if (status !== "NoError") throw new BuildError(`Булева операция не удалась (${status})`);
    if (m.isEmpty()) throw new BuildError("Булева операция дала пустое тело");
    const mesh = m.getMesh();
    const g = new THREE.BufferGeometry();
    if (mesh.numProp === 3) {
      g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(mesh.vertProperties), 3));
      g.setIndex(new THREE.BufferAttribute(new Uint32Array(mesh.triVerts), 1));
      return cleanBooleanResult(g);
    }
    // Копии вершин с разными свойствами сводятся к одной точке по mergeFromVert → mergeToVert,
    // чтобы следующая операция и проверки топологии видели замкнутую сетку.
    const np = mesh.numProp;
    const nv = mesh.vertProperties.length / np;
    const canon = Int32Array.from({ length: nv }, (_, i) => i);
    for (let k = 0; k < mesh.mergeFromVert.length; k++) canon[mesh.mergeFromVert[k]] = mesh.mergeToVert[k];
    const compact = new Int32Array(nv).fill(-1);
    const pos: number[] = [];
    for (let i = 0; i < nv; i++) {
      const c = canon[i];
      if (compact[c] !== -1) continue;
      compact[c] = pos.length / 3;
      pos.push(mesh.vertProperties[c * np], mesh.vertProperties[c * np + 1], mesh.vertProperties[c * np + 2]);
    }
    const tris = mesh.triVerts;
    const index = new Uint32Array(tris.length);
    const tags = new Uint8Array(tris.length / 3);
    for (let k = 0; k < tris.length; k++) index[k] = compact[canon[tris[k]]];
    for (let t = 0; t < tags.length; t++) tags[t] = Math.round(mesh.vertProperties[tris[3 * t] * np + 3]);
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pos), 3));
    g.setIndex(new THREE.BufferAttribute(index, 1));
    setSurfaceTags(g, tags);
    return cleanBooleanResult(g);
  }
}

function sequentialIndex(vertexCount: number): Uint32Array {
  return Uint32Array.from({ length: vertexCount }, (_, i) => i);
}
