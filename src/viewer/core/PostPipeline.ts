import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { GTAOPass } from "three/examples/jsm/postprocessing/GTAOPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";

/**
 * Параметры затенения в углублениях относительно габаритного радиуса модели.
 * Радиус выборки ~ 6 % радиуса модели: у болта M12×60 это ≈ 2 мм — порядок шага резьбы и глубины
 * шестигранного углубления, то есть затеняются именно впадины, а не крупные формы.
 */
export const AO_SETTINGS = {
  /** Радиус выборки в долях габаритного радиуса модели. */
  radiusPerModel: 0.15,
  /**
   * Допуск по глубине в долях радиуса выборки: соседи дальше по глубине не считаются заслоняющими.
   * В примерах three.js он 1 (метр) — для деталей в миллиметрах это «всё заслоняет всё».
   */
  thicknessPerRadius: 1.5,
  /** Сила затенения при смешивании (0 — нет, 1 — полное). */
  intensity: 0.85,
  /** Число направлений выборки (GTAO). */
  samples: 16,
} as const;

/**
 * Конвейер кадра: сцена → затенение в углублениях (GTAO) → тональная компрессия и sRGB.
 *
 * Без затенения во впадинах резьбы и в углублении под ключ столько же отражённого света, сколько
 * на открытой поверхности, и витки выглядят плоско нарисованными. GTAO (ground-truth ambient occlusion)
 * оценивает по буферу глубины и нормалей, какая доля полусферы над точкой закрыта соседней геометрией.
 *
 *  - Сцена рендерится в HalfFloat-буфер с MSAA 4×: линейный цвет до тональной компрессии, сглаженные края.
 *  - Тональная компрессия и перевод в sRGB — в `OutputPass` по настройкам рендерера (Neutral, экспозиция).
 *  - Прозрачный фон сохраняется: затенение умножает цвет, альфа не меняется.
 *  - В режиме каркаса затенение выключается: проход нормалей рисует сплошные грани, и тень легла бы
 *    в пустоту между линиями.
 */
export class PostPipeline {
  readonly composer: EffectComposer;
  readonly ao: GTAOPass;
  private readonly target: THREE.WebGLRenderTarget;
  private readonly passes: { dispose(): void }[];

  constructor(
    private readonly renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
  ) {
    const size = renderer.getDrawingBufferSize(new THREE.Vector2());
    this.target = new THREE.WebGLRenderTarget(Math.max(1, size.x), Math.max(1, size.y), {
      type: THREE.HalfFloatType,
      samples: 4,
    });
    this.composer = new EffectComposer(renderer, this.target);
    const render = new RenderPass(scene, camera);
    this.ao = new GTAOPass(scene, camera, Math.max(1, size.x), Math.max(1, size.y));
    this.ao.blendIntensity = AO_SETTINGS.intensity;
    this.ao.updateGtaoMaterial({ samples: AO_SETTINGS.samples, distanceExponent: 1.5, scale: 2, distanceFallOff: 1 });
    this.ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 16 });
    const output = new OutputPass();
    this.composer.addPass(render);
    this.composer.addPass(this.ao);
    this.composer.addPass(output);
    this.passes = [render, this.ao, output];
    this.fit(30);
  }

  /** Подогнать радиус выборки под габаритный радиус модели (мм). */
  fit(modelRadius: number): void {
    const radius = modelRadius * AO_SETTINGS.radiusPerModel;
    this.ao.updateGtaoMaterial({ radius, thickness: radius * AO_SETTINGS.thicknessPerRadius });
  }

  /** Включить или выключить затенение (выключается в режиме каркаса). */
  setEnabled(on: boolean): void {
    this.ao.enabled = on;
  }

  /** Размер в CSS-пикселях; плотность пикселей берётся у рендерера. */
  setSize(width: number, height: number): void {
    this.composer.setPixelRatio(this.renderer.getPixelRatio());
    this.composer.setSize(Math.max(1, width), Math.max(1, height));
  }

  render(): void {
    this.composer.render();
  }

  dispose(): void {
    for (const p of this.passes) p.dispose();
    this.composer.dispose();
    this.target.dispose();
  }
}
