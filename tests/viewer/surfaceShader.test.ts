import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { BASE_CATALOG } from "@/catalog";
import { SURFACE_PROCESSES } from "@/engine";
import { PROCESS_LOOKS, PROCESS_SLOTS, processTable } from "@/viewer/materials/processLooks";
import { applySurfaceShader, patchShader, surfaceUniforms, SURFACE_SHADER_KEY } from "@/viewer/materials/surfaceShader";
import { MaterialLib } from "@/viewer/materials/MaterialLib";

describe("шейдер микрорельефа", () => {
  it("вставки находят свои места в шейдере MeshPhysicalMaterial текущей версии three.js", () => {
    const { vertex, fragment } = patchShader(THREE.ShaderLib.physical.vertexShader, THREE.ShaderLib.physical.fragmentShader);
    expect(vertex).toContain("attribute float surface;");
    expect(vertex).toContain("vSurf = surface;");
    expect(fragment).toContain(`uniform vec4 uProcA[${PROCESS_SLOTS}];`);
    expect(fragment).toContain("roughnessFactor = clamp(");
    expect(fragment).toContain("sAniso");
    expect(fragment).not.toContain("#include <lights_physical_fragment>");
    expect(fragment).not.toContain("vec2 anisotropyV = anisotropyVector;");
    expect(fragment).not.toContain("tbn[ 1 ] * anisotropyV.x");
    expect(vertex).toContain("vCirc =");
  });

  it("у каждого процесса есть внешний вид, таблица занимает все слоты", () => {
    for (const p of SURFACE_PROCESSES) expect(PROCESS_LOOKS[p], p).toBeDefined();
    const t = processTable();
    expect(t.a).toHaveLength(PROCESS_SLOTS);
    expect(t.b).toHaveLength(PROCESS_SLOTS);
    expect(t.a[0]).toEqual([0, 0, 0, 0]);
    // Точение: полосы вдоль образующей, анизотропия поперёк рисок.
    expect(t.a[SURFACE_PROCESSES.indexOf("turned") + 1]).toEqual([0, 0.55, 0, 1]);
    // Калиброванный пруток: продольные риски, шероховатость больше по окружности.
    expect(t.a[SURFACE_PROCESSES.indexOf("drawn") + 1][2]).toBe(1);
  });

  it("цинк — по proto-2, покрытие частично скрывает следы обработки", () => {
    const u = surfaceUniforms(BASE_CATALOG.materials.zinc);
    expect((u.uMicro.value as THREE.Vector4).toArray()).toEqual([22, 0.004, 0.1, 3.08]);
    expect((u.uMicro2.value as THREE.Vector4).z).toBe(0.6);
    expect((surfaceUniforms(BASE_CATALOG.materials.rubber).uMicro2.value as THREE.Vector4).z).toBe(1);
  });

  it("у каждого материала каталога есть микрорельеф или полное покрытие", () => {
    for (const [key, d] of Object.entries(BASE_CATALOG.materials)) {
      expect(d.micro !== undefined || d.cover === 1, key).toBe(true);
      expect(d.cover, key).toBeGreaterThanOrEqual(0);
    }
  });

  it("материалы делят одну программу, анизотропия включена ради ветки шейдера", () => {
    const lib = new MaterialLib(BASE_CATALOG.materials);
    const a = lib.get("zinc"),
      b = lib.get("bearing");
    expect(a.customProgramCacheKey()).toBe(SURFACE_SHADER_KEY);
    expect(b.customProgramCacheKey()).toBe(SURFACE_SHADER_KEY);
    expect(a.anisotropy).toBe(1);
    expect(lib.get("zinc")).toBe(a);
    lib.dispose();
  });

  it("onBeforeCompile подставляет uniform материала", () => {
    const m = new THREE.MeshPhysicalMaterial();
    applySurfaceShader(m, BASE_CATALOG.materials.brass);
    const shader = { uniforms: {} as Record<string, THREE.IUniform>, vertexShader: THREE.ShaderLib.physical.vertexShader, fragmentShader: THREE.ShaderLib.physical.fragmentShader };
    m.onBeforeCompile(shader as never, undefined as never);
    expect(Object.keys(shader.uniforms).sort()).toEqual(["uMicro", "uMicro2", "uProcA", "uProcB"]);
    expect(shader.fragmentShader).toContain("sPattern");
  });
});
