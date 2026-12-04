import * as THREE from "three";
import { describe, expect, it, vi } from "vitest";
import { AO_SETTINGS, PostPipeline } from "@/viewer/core/PostPipeline";

/** Минимум WebGLRenderer, который нужен конструктору конвейера (без контекста WebGL). */
function fakeRenderer(): THREE.WebGLRenderer {
  return {
    getPixelRatio: () => 2,
    getSize: (v: THREE.Vector2) => v.set(400, 300),
    getDrawingBufferSize: (v: THREE.Vector2) => v.set(800, 600),
  } as unknown as THREE.WebGLRenderer;
}

describe("конвейер кадра с затенением в углублениях", () => {
  const make = () => new PostPipeline(fakeRenderer(), new THREE.Scene(), new THREE.PerspectiveCamera());

  it("сцена → GTAO → вывод; буфер сцены HalfFloat с MSAA", () => {
    const post = make();
    expect(post.composer.passes.map((p) => p.constructor.name)).toEqual(["RenderPass", "GTAOPass", "OutputPass"]);
    expect(post.composer.renderTarget1.texture.type).toBe(THREE.HalfFloatType);
    expect(post.composer.renderTarget1.samples).toBe(4);
    expect(post.ao.blendIntensity).toBe(AO_SETTINGS.intensity);
    post.dispose();
  });

  it("радиус и допуск по глубине — в миллиметрах модели, а не в метрах примеров three.js", () => {
    const post = make();
    post.fit(20);
    const u = post.ao.gtaoMaterial.uniforms;
    expect(u.radius.value).toBeCloseTo(20 * AO_SETTINGS.radiusPerModel);
    expect(u.thickness.value).toBeCloseTo(20 * AO_SETTINGS.radiusPerModel * AO_SETTINGS.thicknessPerRadius);
    // Затенение не обрезается коробкой ±1 вокруг начала координат.
    expect(post.ao.gtaoMaterial.defines.SCENE_CLIP_BOX).toBe(0);
    post.dispose();
  });

  it("выключается в режиме каркаса и освобождает свои буферы", () => {
    const post = make();
    post.setEnabled(false);
    expect(post.ao.enabled).toBe(false);
    post.setEnabled(true);
    expect(post.ao.enabled).toBe(true);
    const spy = vi.spyOn(post.ao, "dispose");
    const target = vi.spyOn(post.composer.renderTarget1, "dispose");
    post.dispose();
    expect(spy).toHaveBeenCalledOnce();
    expect(target).toHaveBeenCalled();
  });
});
