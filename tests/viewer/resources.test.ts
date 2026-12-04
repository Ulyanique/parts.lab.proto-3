import * as THREE from "three";
import { describe, expect, it, vi } from "vitest";
import { disposeObject } from "@/viewer/core/disposeObject";
import { createEnvironment, type PmremLike } from "@/viewer/environment/createEnvironment";
import { buildStudio } from "@/viewer/environment/studio";

/** Сколько раз освобождён каждый ресурс сцены. */
function trackDisposals(root: THREE.Object3D): Map<object, number> {
  const counts = new Map<object, number>();
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    for (const r of [m.geometry, ...(Array.isArray(m.material) ? m.material : [m.material])]) {
      if (counts.has(r)) continue;
      counts.set(r, 0);
      r.addEventListener("dispose", () => counts.set(r, (counts.get(r) ?? 0) + 1));
    }
  });
  return counts;
}

describe("disposeObject", () => {
  it("освобождает общую геометрию и материал ровно один раз", () => {
    const geo = new THREE.BoxGeometry();
    const mat = new THREE.MeshBasicMaterial();
    const root = new THREE.Group().add(new THREE.Mesh(geo, mat), new THREE.Mesh(geo, [mat, new THREE.MeshBasicMaterial()]));
    const counts = trackDisposals(root);
    expect(disposeObject(root)).toBe(3);
    expect([...counts.values()]).toEqual([1, 1, 1]);
  });
});

describe("createEnvironment", () => {
  const renderer = {} as THREE.WebGLRenderer;

  function fakePmrem(fromScene: (s: THREE.Scene) => THREE.WebGLRenderTarget) {
    let counts = new Map<object, number>();
    const pmrem: PmremLike = {
      fromScene: (s) => {
        counts = trackDisposals(s);
        return fromScene(s);
      },
      dispose: vi.fn(),
    };
    return { pmrem, counts: () => counts };
  }

  it("возвращает весь render target и освобождает временную студию и генератор", () => {
    const target = new THREE.WebGLRenderTarget(1, 1);
    const f = fakePmrem(() => target);
    expect(createEnvironment(renderer, () => f.pmrem)).toBe(target);
    expect(f.pmrem.dispose).toHaveBeenCalledOnce();
    expect(f.counts().size).toBeGreaterThan(10);
    expect([...f.counts().values()].every((n) => n === 1)).toBe(true);
  });

  it("освобождает студию и генератор, даже если запекание упало", () => {
    const f = fakePmrem(() => {
      throw new Error("context lost");
    });
    expect(() => createEnvironment(renderer, () => f.pmrem)).toThrow("context lost");
    expect(f.pmrem.dispose).toHaveBeenCalledOnce();
    expect([...f.counts().values()].every((n) => n === 1)).toBe(true);
  });

  it("студия собирается из сеток с собственными ресурсами", () => {
    const studio = buildStudio();
    expect(trackDisposals(studio).size).toBeGreaterThan(10);
    disposeObject(studio);
  });
});
