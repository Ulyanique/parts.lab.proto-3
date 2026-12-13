/**
 * Экспорт GLB проверяется эталонным валидатором Khronos (glTF-Validator, LABS QA-09, идея LABS-009):
 * файл, который откроется у нас, должен открываться в Blender, онлайн-просмотрщиках и движках.
 * Валидатор проверяет формат, а не правильность геометрии — её проверяют тесты 3MF и движка.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
// Пакет без типов; API — validateBytes(Uint8Array, options) → отчёт.
// @ts-expect-error нет объявлений типов
import { validateBytes } from "gltf-validator";
import { BASE_CATALOG } from "@/catalog";
import { inspectMaterialFile } from "@/app/interop/materialImport";
import { buildPart, createManifoldKernel, type BuildDeps, type MaterialDef } from "@/engine";
import { sceneToGroup } from "@/viewer";
import { buildGlb } from "@/viewer/export/exporters";
import { MaterialLib } from "@/viewer/materials/MaterialLib";

const KIT = join(__dirname, "..", "conformance", "appearance-v1");

interface Issue {
  code: string;
  message: string;
  severity: number;
  pointer?: string;
}
interface Report {
  issues: { numErrors: number; numWarnings: number; messages: Issue[] };
  info: { extensionsUsed?: string[]; totalVertexCount?: number; drawCallCount?: number; materialCount?: number };
}

/**
 * В Node нет FileReader, а GLTFExporter собирает двоичный файл через него.
 * Минимальная замена на Blob.arrayBuffer() — только то, что вызывает экспортёр.
 */
class NodeFileReader {
  result: ArrayBuffer | string | null = null;
  onload: (() => void) | null = null;
  onloadend: (() => void) | null = null;
  readAsArrayBuffer(blob: Blob): void {
    void blob.arrayBuffer().then((b) => {
      this.result = b;
      this.onload?.();
      this.onloadend?.();
    });
  }
  readAsDataURL(blob: Blob): void {
    void blob.arrayBuffer().then((b) => {
      this.result = `data:${blob.type};base64,${Buffer.from(b).toString("base64")}`;
      this.onload?.();
      this.onloadend?.();
    });
  }
}

describe("GLB: проверка glTF-Validator", () => {
  let deps: BuildDeps;
  const lib = new MaterialLib(BASE_CATALOG.materials);
  beforeAll(async () => {
    deps = { boolean: await createManifoldKernel() };
    (globalThis as { FileReader?: unknown }).FileReader ??= NodeFileReader;
  });

  it.each([
    // крепёж с резьбой, гайка, подшипник (сборка из нескольких тел и материалов), шайба с покрытием
    ["iso4014", { size: "M8", l: 40 }],
    ["iso4032", { size: "M12" }],
    ["iso15_6000", { size: "6205" }],
    ["iso7089", { size: "M10" }],
  ])("%s: без ошибок и предупреждений, метры, Y вверх", async (id, params) => {
    const r = buildPart(BASE_CATALOG.parts[id], params, BASE_CATALOG, deps);
    const root = sceneToGroup(r.scene);
    // Материалы — как во вьюере: по ключу каталога (ModelStage).
    root.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (mesh.isMesh) mesh.material = lib.get(mesh.userData.mat);
    });
    const size = new THREE.Box3().setFromObject(root).getSize(new THREE.Vector3());

    const glb = await buildGlb(root);
    const report = (await validateBytes(new Uint8Array(glb), { maxIssues: 50 })) as Report;
    const issues = report.issues.messages
      .filter((m) => m.severity <= 1)
      .map((m) => `${m.severity === 0 ? "ошибка" : "предупреждение"} ${m.code}: ${m.message} ${m.pointer ?? ""}`);
    expect(issues).toEqual([]);
    expect(report.info.drawCallCount).toBeGreaterThan(0);

    // Единицы и оси: корневой узел переводит мм → м и CAD Z вверх → glTF Y вверх.
    // Матрица по столбцам: ось X остаётся X, CAD Y уходит в −Z, CAD Z становится Y.
    const json = glbJson(glb);
    const m = json.nodes[json.scenes[0].nodes[0]].matrix ?? [];
    const col = (k: number) => m.slice(4 * k, 4 * k + 3).map((x) => Math.round(x * 1e6) / 1e6 + 0);
    expect([col(0), col(1), col(2)]).toEqual([[0.001, 0, 0], [0, 0, -0.001], [0, 0.001, 0]]);
    expect(Math.max(size.x, size.y, size.z)).toBeGreaterThan(5);
    // Микрорельеф вьюера в файл не попадает: анизотропия обнулена (exporters.plainMaterials).
    expect(json.extensionsUsed ?? []).not.toContain("KHR_materials_anisotropy");
  });
});

/** GLB модели через тот же экспорт, что в приложении, и список ошибок/предупреждений валидатора. */
async function validateRoot(root: THREE.Object3D): Promise<{ issues: string[]; report: Report; glb: ArrayBuffer }> {
  const glb = await buildGlb(root);
  const report = (await validateBytes(new Uint8Array(glb), { maxIssues: 50 })) as Report;
  const issues = report.issues.messages
    .filter((m) => m.severity <= 1)
    .map((m) => `${m.severity === 0 ? "ошибка" : "предупреждение"} ${m.code}: ${m.message} ${m.pointer ?? ""}`);
  return { issues, report, glb };
}

function withMaterials(root: THREE.Object3D, pick: (key: string) => THREE.Material): THREE.Object3D {
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (mesh.isMesh) mesh.material = pick(mesh.userData.mat as string);
  });
  return root;
}

/**
 * LABS-009 полностью: критерий идеи — «экспорт **каждой** детали каталога проходит валидатор». Плюс каждый
 * материал каталога и импортированные (LABS-017): у них свои расширения KHR (лак, иризация), которых нет у
 * четырёх деталей выше. Опыт mat.proto-2 (2026-12-11): ошибки валидатора всплывают на материалах, а не на сетках.
 */
describe("GLB: весь каталог и все материалы через glTF-Validator", () => {
  let deps: BuildDeps;
  beforeAll(async () => {
    deps = { boolean: await createManifoldKernel() };
    (globalThis as { FileReader?: unknown }).FileReader ??= NodeFileReader;
  });

  it("каждая деталь каталога с параметрами по умолчанию", async () => {
    const lib = new MaterialLib(BASE_CATALOG.materials);
    const bad: string[] = [];
    for (const [id, part] of Object.entries(BASE_CATALOG.parts)) {
      const root = withMaterials(sceneToGroup(buildPart(part, {}, BASE_CATALOG, deps).scene), (k) => lib.get(k));
      const { issues, report } = await validateRoot(root);
      bad.push(...issues.map((i) => `${id}: ${i}`));
      if (!(report.info.drawCallCount! > 0)) bad.push(`${id}: пустая сцена`);
    }
    expect(bad).toEqual([]);
  }, 120_000);

  it("каждый материал каталога и импортированные из mat.lab", async () => {
    const imported: Record<string, MaterialDef> = {};
    for (const name of ["metal-galvanized.zip", "wood-oak.zip", "metal-steel-orm.zip"]) {
      const r = inspectMaterialFile(new Uint8Array(readFileSync(join(KIT, name))));
      if (!r.ok) throw new Error(`${name}: ${r.error}`);
      imported[r.key] = r.def;
    }
    expect(Object.keys(imported)).toHaveLength(3);
    const defs = { ...BASE_CATALOG.materials, ...imported };
    const lib = new MaterialLib(defs);
    // Шайба: одно тело, быстро собирается; материал подменяется на всех сетках.
    const scene = buildPart(BASE_CATALOG.parts.iso7089, { size: "M10" }, BASE_CATALOG, deps).scene;
    const bad: string[] = [];
    const used = new Set<string>();
    for (const key of Object.keys(defs)) {
      const { issues, glb } = await validateRoot(withMaterials(sceneToGroup(scene), () => lib.get(key)));
      bad.push(...issues.map((i) => `${key}: ${i}`));
      (glbJson(glb).extensionsUsed ?? []).forEach((e) => used.add(e));
    }
    expect(bad).toEqual([]);
    // Расширения действительно проверены (а не отброшены экспортом): лак и иризация у оцинковки mat.lab.
    expect([...used]).toEqual(expect.arrayContaining(["KHR_materials_clearcoat", "KHR_materials_iridescence"]));
    expect([...used]).not.toContain("KHR_materials_anisotropy");
  }, 120_000);

  it("отрицательный контроль: испорченная вершина даёт ошибку валидатора", async () => {
    const lib = new MaterialLib(BASE_CATALOG.materials);
    const root = withMaterials(sceneToGroup(buildPart(BASE_CATALOG.parts.iso7089, { size: "M10" }, BASE_CATALOG, deps).scene), (k) => lib.get(k));
    let mesh: THREE.Mesh | undefined;
    root.traverse((o) => (mesh ??= (o as THREE.Mesh).isMesh ? (o as THREE.Mesh) : undefined));
    const pos = mesh!.geometry.getAttribute("position") as THREE.BufferAttribute;
    pos.setX(0, Number.NaN);
    const { issues } = await validateRoot(root);
    expect(issues.some((i) => i.startsWith("ошибка"))).toBe(true);
  });
});

/** JSON-часть GLB: заголовок 12 байт, затем чанк JSON (длина, тип, данные). */
function glbJson(glb: ArrayBuffer): { nodes: { matrix?: number[] }[]; scenes: { nodes: number[] }[]; extensionsUsed?: string[] } {
  const view = new DataView(glb);
  expect(view.getUint32(0, true)).toBe(0x46546c67); // "glTF"
  const len = view.getUint32(12, true);
  return JSON.parse(new TextDecoder().decode(new Uint8Array(glb, 20, len)));
}

describe("Сетки каталога: только используемые вершины с единичными нормалями", () => {
  it("каждая деталь каталога с параметрами по умолчанию", async () => {
    const deps: BuildDeps = { boolean: await createManifoldKernel() };
    const bad: string[] = [];
    for (const [id, part] of Object.entries(BASE_CATALOG.parts)) {
      const root = sceneToGroup(buildPart(part, {}, BASE_CATALOG, deps).scene);
      root.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        const n = mesh.geometry.getAttribute("normal");
        const used = new Set(mesh.geometry.index!.array);
        let zero = 0;
        for (let i = 0; i < n.count; i++) if (Math.abs(Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) - 1) > 1e-3) zero++;
        if (zero || used.size !== n.count) bad.push(`${id}/${mesh.name}: ненормированных ${zero}, лишних вершин ${n.count - used.size}`);
      });
    }
    expect(bad).toEqual([]);
  }, 60_000);
});
