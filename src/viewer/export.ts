import * as THREE from "three";
import { STLExporter } from "three/examples/jsm/exporters/STLExporter.js";
import { OBJExporter } from "three/examples/jsm/exporters/OBJExporter.js";
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js";

export type ExportKind = "stl" | "obj" | "glb";

export function download(data: BlobPart, filename: string, type = "application/octet-stream") {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function safeName(s: string): string {
  return s
    .replace(/[×]/g, "x")
    .replace(/[^\p{L}\p{N}._-]+/gu, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 80);
}

/** root — клон модели в системе координат CAD (Z вверх, мм), без поворотов сцены. */
export async function exportModel(root: THREE.Object3D, kind: ExportKind, name: string) {
  root.updateMatrixWorld(true);
  const base = safeName(name) || "part";
  if (kind === "stl") {
    const out = new STLExporter().parse(root, { binary: true });
    download(out as unknown as BlobPart, `${base}.stl`, "model/stl");
  } else if (kind === "obj") {
    const out = new OBJExporter().parse(root);
    download(out, `${base}.obj`, "text/plain");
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
