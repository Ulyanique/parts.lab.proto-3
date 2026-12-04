import * as THREE from "three";
import { describe, expect, it } from "vitest";
import type { MeshData, SceneNode } from "@/engine";
import { applyExplode, hasExplode } from "@/viewer/model/explode";
import { sceneToGroup } from "@/viewer/model/sceneToGroup";
import { safeName } from "@/viewer/export";

const mesh = (): MeshData => ({
  position: new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]),
  normal: new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1]),
  uv: new Float32Array([0, 0, 1, 0, 0, 1]),
  surface: new Uint8Array([3, 3, 3]),
  index: new Uint32Array([0, 1, 2]),
});

const node = (over: Partial<SceneNode> = {}): SceneNode => ({
  name: "node",
  position: [0, 0, 0],
  quaternion: [0, 0, 0, 1],
  explode: [0, 0, 0],
  material: null,
  mesh: null,
  children: [],
  ...over,
});

describe("sceneToGroup", () => {
  it("строит группу с сетками и преобразованиями", () => {
    const group = sceneToGroup(
      node({
        name: "root",
        children: [
          node({ name: "a", mesh: mesh(), material: "steel", position: [1, 2, 3] }),
          node({ name: "b", quaternion: [0, Math.SQRT1_2, 0, Math.SQRT1_2], children: [node({ name: "c", mesh: mesh() })] }),
        ],
      })
    );
    expect(group).toBeInstanceOf(THREE.Group);
    expect(group.name).toBe("root");
    const [a, b] = group.children;
    expect(a).toBeInstanceOf(THREE.Mesh);
    expect(a.position.toArray()).toEqual([1, 2, 3]);
    expect(a.userData.mat).toBe("steel");
    expect(a.userData.explode).toBeUndefined();
    expect((a as THREE.Mesh).geometry.getAttribute("normal").count).toBe(3);
    expect((a as THREE.Mesh).geometry.getAttribute("uv").itemSize).toBe(2);
    expect(b.children[0].name).toBe("c");
    expect(b.quaternion.y).toBeCloseTo(Math.SQRT1_2, 6);
  });

  it("узел-сетка в корне оборачивается группой", () => {
    const group = sceneToGroup(node({ mesh: mesh(), material: "brass" }));
    expect(group).toBeInstanceOf(THREE.Group);
    expect(group.children).toHaveLength(1);
    expect(group.children[0].userData.mat).toBe("brass");
  });

  it("сохраняет вектор разнесения", () => {
    const group = sceneToGroup(node({ children: [node({ mesh: mesh(), explode: [0, 0, 12] })] }));
    expect(group.children[0].userData.explode).toEqual([0, 0, 12]);
    expect(hasExplode(group)).toBe(true);
    expect(hasExplode(sceneToGroup(node({ children: [node({ mesh: mesh() })] })))).toBe(false);
  });
});

describe("applyExplode", () => {
  it("смещает узлы на вектор, умноженный на коэффициент, и возвращает обратно", () => {
    const group = sceneToGroup(
      node({
        children: [node({ name: "ring", mesh: mesh(), position: [0, 0, 0], explode: [0, 0, 10] }), node({ name: "ball", mesh: mesh(), position: [5, 0, 0] })],
      })
    );
    const [ring, ball] = group.children;
    applyExplode(group, 0.5);
    expect(ring.position.toArray()).toEqual([0, 0, 5]);
    expect(ball.position.toArray()).toEqual([5, 0, 0]);
    applyExplode(group, 1);
    expect(ring.position.toArray()).toEqual([0, 0, 10]);
    applyExplode(group, 0);
    expect(ring.position.toArray()).toEqual([0, 0, 0]);
  });

  it("повторное разнесение не накапливает смещение", () => {
    const group = sceneToGroup(node({ children: [node({ mesh: mesh(), position: [1, 0, 0], explode: [0, 4, 0] })] }));
    applyExplode(group, 1);
    applyExplode(group, 1);
    expect(group.children[0].position.toArray()).toEqual([1, 4, 0]);
  });
});

describe("safeName", () => {
  it("делает имя файла безопасным", () => {
    // Кириллица переводится в латиницу: имена файлов остаются ASCII.
    expect(safeName("Болт M12×60 – 8.8 ISO 4014")).toBe("bolt_m12x60_8.8_iso_4014");
    expect(safeName("Гайка M12 – 8 ISO 4032")).toBe("gajka_m12_8_iso_4032");
    expect(safeName("Подшипник 6205 (ГОСТ 8338-75: 205)")).toBe("podshipnik_6205_gost_8338-75_205");
    expect(safeName("Штифт 8m6×30")).toBe("shtift_8m6x30");
    expect(safeName("///")).toBe("");
    expect(safeName("a".repeat(200)).length).toBe(80);
    expect(safeName("a".repeat(200))).toMatch(/^[a-z0-9._-]+$/);
  });
});
