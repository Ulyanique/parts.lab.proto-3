import * as THREE from "three";
import { STLExporter } from "three/examples/jsm/exporters/STLExporter.js";
import { OBJExporter } from "three/examples/jsm/exporters/OBJExporter.js";
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js";
import { download, safeName } from "./download";
import { build3mf, collectBodies } from "./threeMF";

export type ExportKind = "stl" | "3mf" | "obj" | "glb";

export interface ExportOption {
  kind: ExportKind;
  label: string;
  hint: string;
}

export const EXPORT_OPTIONS: ExportOption[] = [
  { kind: "stl", label: "STL", hint: "Печать и CAD, мм" },
  { kind: "3mf", label: "3MF", hint: "Слайсеры: тела и цвета, мм" },
  { kind: "obj", label: "OBJ", hint: "Геометрия, мм" },
  { kind: "glb", label: "GLB", hint: "glTF с материалами, м" },
];

/**
 * root — клон модели в системе координат CAD (Z вверх, мм), без поворотов сцены.
 * Формат файла выбирается расширением: stl — двоичный, 3mf — тела с цветами, obj — текстовый,
 * glb — с материалами.
 */
export async function exportModel(root: THREE.Object3D, kind: ExportKind, name: string): Promise<void> {
  root.updateMatrixWorld(true);
  const base = safeName(name) || "part";
  if (kind === "stl") {
    download(buildStl(root) as BlobPart, `${base}.stl`, "model/stl");
  } else if (kind === "3mf") {
    const data = build3mf(collectBodies(root), name);
    download(data as BlobPart, `${base}.3mf`, "model/3mf");
  } else if (kind === "obj") {
    download(new OBJExporter().parse(root), `${base}.obj`, "text/plain");
  } else {
    download(await buildGlb(root), `${base}.glb`, "model/gltf-binary");
  }
}

/**
 * Двоичный STL из модели в системе координат CAD (мм, Z вверх): все тела одним списком
 * треугольников. Отдельно от скачивания — замкнутость и объём файла проверяются в тестах.
 */
export function buildStl(root: THREE.Object3D): Uint8Array {
  root.updateMatrixWorld(true);
  const view = new STLExporter().parse(root, { binary: true }) as DataView;
  return new Uint8Array(view.buffer, view.byteOffset, view.byteLength);
}

/**
 * GLB из модели в системе координат CAD: поворот в glTF (Y вверх) и перевод в метры,
 * материалы без шейдерной вставки. Отдельно от скачивания — чтобы файл проверялся
 * glTF-Validator в тестах (LABS QA-09).
 */
export async function buildGlb(root: THREE.Object3D): Promise<ArrayBuffer> {
  const wrap = new THREE.Group();
  wrap.rotation.x = -Math.PI / 2;
  wrap.scale.setScalar(0.001);
  wrap.add(root);
  wrap.updateMatrixWorld(true);
  const plain = plainMaterials(root);
  try {
    return (await new GLTFExporter().parseAsync(wrap, { binary: true })) as ArrayBuffer;
  } finally {
    plain.forEach((m) => m.dispose());
  }
}

/**
 * Микрорельеф вьюера — шейдерная вставка, в glTF она не переносится. Поэтому модель для экспорта
 * получает копии материалов без вставки и без анизотропии (иначе файл объявил бы
 * KHR_materials_anisotropy с силой 1 на всей детали). Коды процессов остаются в атрибуте `_SURFACE`.
 */
function plainMaterials(root: THREE.Object3D): THREE.Material[] {
  const copies = new Map<THREE.Material, THREE.Material>();
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || Array.isArray(mesh.material)) return;
    const src = mesh.material;
    let copy = copies.get(src);
    if (!copy) {
      copy = src.clone();
      if (copy instanceof THREE.MeshPhysicalMaterial) copy.anisotropy = 0;
      copies.set(src, copy);
    }
    mesh.material = copy;
  });
  return [...copies.values()];
}
