import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { GTAOPass } from "three/examples/jsm/postprocessing/GTAOPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";

/**
 * Параметры затенения в углублениях относительно габаритного радиуса модели.
 * Радиус выборки 15 % радиуса модели: у болта M12×60 (r ≈ 36 мм) это ≈ 5 мм — порядок глубины
 * впадин резьбы, шестигранного углубления и стыка головки со стержнем; крупные формы не затемняются.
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
  /**
   * Бюджет пикселей буфера затенения (мегапиксели). Затенение — самый дорогой проход кадра;
   * на сенсорных устройствах (телефоны, планшеты) бюджет вдвое меньше — у них слабее GPU
   * и выше плотность пикселей. Выше бюджета буфер затенения уменьшается, но не меньше половины.
   */
  budgetMp: { fine: 2.1, coarse: 1 },
  /** Нижняя граница масштаба буфера затенения относительно кадра. */
  minScale: 0.5,
} as const;

/**
 * Масштаб буфера затенения относительно буфера кадра.
 * Затенение мягкое (после шумоподавления), поэтому половинного разрешения на плотном экране
 * глазом не видно, а стоимость прохода падает в 4 раза. Чистая функция — проверяется тестами.
 *
 * @param width, height — размер в CSS-пикселях; `pixelRatio` — плотность пикселей рендерера;
 * `coarse` — основной указатель грубый (палец).
 */
export function aoScale(width: number, height: number, pixelRatio: number, coarse: boolean): number {
  const mp = (Math.max(1, width) * Math.max(1, height) * pixelRatio * pixelRatio) / 1e6;
  const budget = coarse ? AO_SETTINGS.budgetMp.coarse : AO_SETTINGS.budgetMp.fine;
  return Math.min(1, Math.max(AO_SETTINGS.minScale, Math.sqrt(budget / mp)));
}

/** Основной указатель — палец (телефон, планшет); вне браузера — нет. */
function coarsePointer(): boolean {
  return typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;
}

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

  /** Текущий масштаб буфера затенения относительно кадра (см. `aoScale`). */
  aoResolution = 1;

  /**
   * Размер в CSS-пикселях; плотность пикселей берётся у рендерера.
   * Буфер затенения после общего `setSize` уменьшается по бюджету пикселей; при смешивании
   * карта затенения растягивается на кадр по UV, поэтому разные размеры буферов допустимы.
   */
  setSize(width: number, height: number, coarse = coarsePointer()): void {
    const pr = this.renderer.getPixelRatio();
    const w = Math.max(1, width);
    const h = Math.max(1, height);
    this.composer.setPixelRatio(pr);
    this.composer.setSize(w, h);
    this.aoResolution = aoScale(w, h, pr, coarse);
    if (this.aoResolution < 1) {
      this.ao.setSize(Math.max(1, Math.round(w * pr * this.aoResolution)), Math.max(1, Math.round(h * pr * this.aoResolution)));
    }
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
