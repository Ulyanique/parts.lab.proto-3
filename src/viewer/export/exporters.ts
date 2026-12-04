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
    download(new STLExporter().parse(root, { binary: true }) as unknown as BlobPart, `${base}.stl`, "model/stl");
  } else if (kind === "3mf") {
    const data = build3mf(collectBodies(root), name);
    download(data as BlobPart, `${base}.3mf`, "model/3mf");
  } else if (kind === "obj") {
    download(new OBJExporter().parse(root), `${base}.obj`, "text/plain");
  } else {
    // glTF: Y вверх, метры
    const wrap = new THREE.Group();
    wrap.rotation.x = -Math.PI / 2;
    wrap.scale.setScalar(0.001);
    wrap.add(root);
    wrap.updateMatrixWorld(true);
    const out = (await new GLTFExporter().parseAsync(wrap, { binary: true })) as ArrayBuffer;
    download(out, `${base}.glb`, "model/gltf-binary");
  }
}
