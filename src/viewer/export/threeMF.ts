import { strToU8, zipSync } from "fflate";
import * as THREE from "three";

/**
 * Экспорт в 3MF (3D Manufacturing Format, Core Specification 1.3) — формат, который предпочитают
 * слайсеры: единицы в файле, цвет каждого тела, несколько тел в одном файле.
 * Идея и структура — proto-2 (43e4222/4c5603a, `core/export3mf.ts`); контейнер ZIP собирает `fflate`.
 *
 * Требования спецификации, которые соблюдаются здесь:
 * - единицы — миллиметры, ось Z вверх (как в CAD-координатах `exportRoot`);
 * - у треугольника три **разные** вершины: совпадающие по положению вершины свариваются,
 *   вырожденные после сварки треугольники отбрасываются (Core §4.1.4);
 * - ориентация треугольников сохраняется (нормали наружу), поэтому замкнутое тело остаётся замкнутым.
 */

export interface Body3mf {
  name: string;
  /** sRGB `#RRGGBB`. */
  color: string;
  /** Тройки координат в мм, уже в системе координат файла. */
  vertices: number[];
  /** Тройки индексов вершин. */
  triangles: number[];
}

const NS_CORE = "http://schemas.microsoft.com/3dmanufacturing/core/2015/02";
const REL_MODEL = "http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel";

const CONTENT_TYPES =
  '<?xml version="1.0" encoding="UTF-8"?>\n' +
  '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
  '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
  '<Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/>' +
  "</Types>";

const RELS =
  '<?xml version="1.0" encoding="UTF-8"?>\n' +
  '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
  `<Relationship Target="/3D/3dmodel.model" Id="rel0" Type="${REL_MODEL}"/>` +
  "</Relationships>";

/** Экранирование текста и атрибутов XML. */
export function xmlEscape(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[c]!);
}

/** Число без хвостовых нулей и «-0», точность 1e-5 мм. */
function num(v: number): string {
  const s = String(Math.round(v * 1e5) / 1e5);
  return s === "-0" ? "0" : s;
}

/**
 * Сварка вершин по квантованному положению (шаг `quantum`, мм) и удаление вырожденных треугольников.
 * `positions` — плоский массив координат, `index` — индексы треугольников (или `null` для «супа»).
 */
export function weld(positions: ArrayLike<number>, index: ArrayLike<number> | null, quantum = 1e-5): Pick<Body3mf, "vertices" | "triangles"> {
  const map = new Map<string, number>();
  const vertices: number[] = [];
  const remap: number[] = [];
  const count = positions.length / 3;
  for (let i = 0; i < count; i++) {
    const x = positions[3 * i], y = positions[3 * i + 1], z = positions[3 * i + 2];
    const key = `${Math.round(x / quantum)},${Math.round(y / quantum)},${Math.round(z / quantum)}`;
    let id = map.get(key);
    if (id === undefined) {
      id = vertices.length / 3;
      map.set(key, id);
      vertices.push(x, y, z);
    }
    remap.push(id);
  }
  const triangles: number[] = [];
  const n = index ? index.length : count;
  for (let t = 0; t + 2 < n; t += 3) {
    const a = remap[index ? index[t] : t], b = remap[index ? index[t + 1] : t + 1], c = remap[index ? index[t + 2] : t + 2];
    if (a !== b && b !== c && a !== c) triangles.push(a, b, c);
  }
  return { vertices, triangles };
}

/** Тела модели: каждая сетка — отдельное тело, координаты переведены в мировые (мм, Z вверх). */
export function collectBodies(root: THREE.Object3D): Body3mf[] {
  root.updateMatrixWorld(true);
  const bodies: Body3mf[] = [];
  const v = new THREE.Vector3();
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || !mesh.visible) return;
    const pos = mesh.geometry.getAttribute("position");
    if (!pos) return;
    const world = new Float64Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
      world.set([v.x, v.y, v.z], 3 * i);
    }
    // Зеркальное преобразование выворачивает треугольники — возвращаем ориентацию.
    const mirrored = mesh.matrixWorld.determinant() < 0;
    let index: ArrayLike<number> | null = mesh.geometry.getIndex()?.array ?? null;
    if (mirrored) {
      const src = index ?? Array.from({ length: pos.count }, (_, i) => i);
      const flipped = new Uint32Array(src.length);
      for (let t = 0; t + 2 < src.length; t += 3) flipped.set([src[t], src[t + 2], src[t + 1]], t);
      index = flipped;
    }
    const welded = weld(world, index);
    if (!welded.triangles.length) return;
    const material = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    const color = (material as THREE.MeshStandardMaterial | undefined)?.color;
    bodies.push({
      name: mesh.name || mesh.parent?.name || `body${bodies.length + 1}`,
      color: `#${(color ?? new THREE.Color(0x999999)).getHexString().toUpperCase()}`,
      ...welded,
    });
  });
  return bodies;
}

/** XML модели 3MF (`3D/3dmodel.model`). */
export function modelXml(bodies: Body3mf[], title: string): string {
  const colors = [...new Set(bodies.map((b) => b.color))];
  const out: string[] = [
    '<?xml version="1.0" encoding="UTF-8"?>\n',
    `<model unit="millimeter" xml:lang="ru-RU" xmlns="${NS_CORE}">`,
    `<metadata name="Title">${xmlEscape(title)}</metadata>`,
    '<metadata name="Application">parts.lab proto-3</metadata>',
    "<resources>",
    '<basematerials id="1">',
    ...colors.map((c) => `<base name="${c}" displaycolor="${c}"/>`),
    "</basematerials>",
  ];
  bodies.forEach((b, i) => {
    out.push(`<object id="${i + 2}" type="model" name="${xmlEscape(b.name)}" pid="1" pindex="${colors.indexOf(b.color)}"><mesh><vertices>`);
    for (let k = 0; k < b.vertices.length; k += 3) out.push(`<vertex x="${num(b.vertices[k])}" y="${num(b.vertices[k + 1])}" z="${num(b.vertices[k + 2])}"/>`);
    out.push("</vertices><triangles>");
    for (let k = 0; k < b.triangles.length; k += 3) out.push(`<triangle v1="${b.triangles[k]}" v2="${b.triangles[k + 1]}" v3="${b.triangles[k + 2]}"/>`);
    out.push("</triangles></mesh></object>");
  });
  out.push("</resources><build>", ...bodies.map((_, i) => `<item objectid="${i + 2}"/>`), "</build></model>");
  return out.join("");
}

/** Готовый файл 3MF (ZIP-пакет OPC). */
export function build3mf(bodies: Body3mf[], title: string): Uint8Array {
  if (!bodies.length) throw new Error("Нет тел для экспорта в 3MF");
  return zipSync(
    {
      "[Content_Types].xml": strToU8(CONTENT_TYPES),
      "_rels/.rels": strToU8(RELS),
      "3D/3dmodel.model": strToU8(modelXml(bodies, title)),
    },
    { level: 6 },
  );
}
