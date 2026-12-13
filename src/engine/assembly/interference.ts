import * as THREE from "three";
import type { BooleanKernel } from "../geometry/boolean/types";
import { countShells } from "../geometry/topology/shells";
import { signedVolume } from "../geometry/topology/volume";
import { weld } from "../geometry/topology/weld";
import type { SceneNode } from "../types";

/** Тело сборки в мировых координатах (мм): сваренная сетка, габарит, объём, число оболочек. */
export interface WorldBody {
  /** Путь узла в дереве сцены: «Подшипник/Шарик». */
  path: string;
  geometry: THREE.BufferGeometry;
  box: THREE.Box3;
  volume: number;
  shells: number;
}

/** Пара тел, объём пересечения которых больше допуска. */
export interface Interference {
  a: string;
  b: string;
  /** Объём пересечения, мм³. */
  volume: number;
  /** Доля от объёма меньшего тела. */
  share: number;
}

/**
 * Допуск касания — доля объёма меньшего тела. Касание «по номиналу» у тесселированных тел
 * (шарик на дорожке, ролик на кольце) даёт пересечение на хорду R·(1 − cos(Δθ/2)): по всем
 * строкам каталога proto-3 это не больше 0,0099 %. Порог 0,05 % — пятикратный запас; защитная
 * шайба без проточки в кольце давала 0,9…18 %. Относительный допуск вместо абсолютного —
 * тот же вывод, что у parts.lab.proto-2 (max(1 мкм, 0,5 % габарита) по глубине).
 */
export const CONTACT_SHARE = 5e-4;

/** Все тела дерева сцены с накопленными преобразованиями узлов. */
export function worldBodies(root: SceneNode): WorldBody[] {
  const out: WorldBody[] = [];
  const walk = (node: SceneNode, parent: THREE.Matrix4, path: string) => {
    const matrix = parent
      .clone()
      .multiply(new THREE.Matrix4().compose(new THREE.Vector3(...node.position), new THREE.Quaternion(...node.quaternion), new THREE.Vector3(1, 1, 1)));
    const here = path ? `${path}/${node.name}` : node.name;
    if (node.mesh) {
      const raw = new THREE.BufferGeometry();
      raw.setAttribute("position", new THREE.BufferAttribute(node.mesh.position.slice(), 3));
      raw.setIndex(new THREE.BufferAttribute(node.mesh.index.slice(), 1));
      raw.applyMatrix4(matrix);
      // Сварка только по положению: швы, продублированные ради нормалей, иначе выглядят дырами.
      const geometry = weld(raw);
      geometry.computeBoundingBox();
      const positions = geometry.getAttribute("position").array as ArrayLike<number>;
      out.push({
        path: here,
        geometry,
        box: geometry.boundingBox!.clone(),
        volume: signedVolume(geometry),
        shells: countShells(positions, geometry.index!.array as ArrayLike<number>),
      });
    }
    for (const child of node.children) walk(child, matrix, here);
  };
  walk(root, new THREE.Matrix4(), "");
  return out;
}

/**
 * Взаимное проникновение тел сборки: для каждой пары с пересекающимися габаритами булево
 * пересечение в ядре и его объём. Возвращает пары с долей больше `share` от меньшего тела.
 */
export function findInterference(bodies: readonly WorldBody[], kernel: BooleanKernel, share = CONTACT_SHARE): Interference[] {
  const found: Interference[] = [];
  for (let i = 0; i < bodies.length; i++) {
    for (let j = i + 1; j < bodies.length; j++) {
      const a = bodies[i],
        b = bodies[j];
      if (!a.box.intersectsBox(b.box)) continue;
      const volume = intersectionVolume(a.geometry, b.geometry, kernel);
      const ratio = volume / Math.min(a.volume, b.volume);
      if (ratio > share) found.push({ a: a.path, b: b.path, volume, share: ratio });
    }
  }
  return found;
}

/** Объём пересечения двух замкнутых тел, мм³; пустое пересечение — 0. */
export function intersectionVolume(a: THREE.BufferGeometry, b: THREE.BufferGeometry, kernel: BooleanKernel): number {
  try {
    return Math.abs(signedVolume(kernel.intersect(a, [b])));
  } catch (e) {
    // Ядро сообщает о пустом результате исключением: для пересечения это «не касаются».
    if (e instanceof Error && /пустое тело/.test(e.message)) return 0;
    throw e;
  }
}
