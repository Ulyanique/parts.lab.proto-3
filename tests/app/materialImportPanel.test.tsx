// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { BuildProvider, useBuild } from "@/app/build/BuildProvider";
import type { BuildService } from "@/app/build/BuildService";
import { StoreProvider, useAppState } from "@/app/store/StoreProvider";
import type { AppState } from "@/app/store/types";
import { MaterialImportPanel } from "@/app/ui/inspector/MaterialImportPanel";
import { FakeBuildService } from "../helpers/fakeService";

const KIT = join(__dirname, "..", "conformance", "appearance-v1");
const zipFile = (name: string) => new File([readFileSync(join(KIT, name))], name, { type: "application/zip" });

/** Состояние и результат построения — видны тесту. */
function Probe() {
  const { materials, params } = useAppState();
  const { model } = useBuild();
  return (
    <>
      <pre data-testid="materials">{JSON.stringify(Object.keys(materials))}</pre>
      <pre data-testid="params">{JSON.stringify(params.iso4017 ?? {})}</pre>
      <pre data-testid="mass">{model ? model.report.mass.toFixed(4) : ""}</pre>
    </>
  );
}

function mount(initial: Partial<AppState> = {}) {
  render(
    <StoreProvider persist={false} initial={{ partId: "iso4017", params: { iso4017: { size: "M10", l: 40 } }, ...initial }}>
      <BuildProvider createService={() => new FakeBuildService() as unknown as BuildService} debounceMs={0}>
        <MaterialImportPanel />
        <Probe />
      </BuildProvider>
    </StoreProvider>
  );
}

const btn = (name: RegExp) => screen.getByRole("button", { name }) as HTMLButtonElement;
const fileInput = () => document.querySelector('input[type="file"]') as HTMLInputElement;
const text = (id: string) => screen.getByTestId(id).textContent!;

afterEach(cleanup);

describe("MaterialImportPanel — LABS · Импорт материала", () => {
  it("ZIP mat.lab: проверка → отчёт → согласие → добавлен и назначен покрытию, масса по плотности дуба", async () => {
    mount();
    await waitFor(() => expect(text("mass")).not.toBe(""));
    const zincMass = Number(text("mass"));
    const add = btn(/^Добавить$/);
    expect(add.disabled).toBe(true);

    fireEvent.change(fileInput(), { target: { files: [zipFile("wood-oak.zip")] } });
    const report = await screen.findByTestId("material-report");
    expect(report.textContent).toContain("Дуб");
    expect(report.textContent).toContain("appearance/1 · ZIP");
    expect(report.textContent).toContain("среднее карты basecolor");
    expect(report.textContent).toMatch(/Не переносится:.*normal, ao/);
    expect(add.disabled).toBe(true); // без согласия
    fireEvent.click(screen.getByRole("checkbox", { name: /Добавить материал/ }));
    expect((screen.getByRole("checkbox", { name: /Сразу назначить параметру/ }) as HTMLInputElement).checked).toBe(true);
    fireEvent.click(add);

    expect(JSON.parse(text("materials"))).toEqual(["user.wood.oak"]);
    expect(JSON.parse(text("params")).finish).toBe("user.wood.oak");
    expect(screen.getByRole("status").textContent).toMatch(/добавлен и назначен.*720 кг\/м³/);
    await waitFor(() => expect(Number(text("mass"))).toBeCloseTo((zincMass * 720) / 7850, 3));
    expect(screen.getByTestId("material-list").textContent).toContain("Дуб");
  });

  it("удаление снимает материал с параметров", async () => {
    mount({
      materials: { "user.wood.oak": { name: "Дуб", density: 720, color: "#98673b", metalness: 0, roughness: 0.6 } },
      params: { iso4017: { size: "M10", l: 40, finish: "user.wood.oak" } },
    });
    fireEvent.click(btn(/Удалить материал Дуб/));
    expect(JSON.parse(text("materials"))).toEqual([]);
    expect(JSON.parse(text("params"))).toEqual({ size: "M10", l: 40 });
    expect(screen.getByRole("status").textContent).toMatch(/удалён/);
  });

  it("пакет без плотности: причина названа, добавить нельзя", async () => {
    mount();
    fireEvent.change(fileInput(), { target: { files: [zipFile("fire-methane.zip")] } });
    expect((await screen.findByTestId("material-error")).textContent).toMatch(/fire-methane\.zip: appearance\/1 · ZIP — .*нет плотности/);
    expect(btn(/^Добавить$/).disabled).toBe(true);
  });

  it("вставленный JSON lab.material/1; правка текста снимает проверку; повторный ключ предупреждает о замене", () => {
    mount({ materials: { "user.brass": { name: "Старая латунь", density: 8400, color: "#aa8844" } } });
    const doc = {
      schema: "lab.material/1",
      id: "brass",
      name: "Латунь CuZn39",
      source: { project: "parts-4" },
      appearance: { baseColor: "#C9A85C", metalness: 1, roughness: 0.3 },
      engineering: { densityKgM3: 8450 },
    };
    fireEvent.change(screen.getByLabelText(/Или вставьте JSON/), { target: { value: JSON.stringify(doc) } });
    fireEvent.click(btn(/Проверить текст/));
    expect(text("material-report")).toContain("Заменит ранее импортированный");
    fireEvent.change(screen.getByLabelText(/Или вставьте JSON/), { target: { value: JSON.stringify(doc) + " " } });
    expect(screen.queryByTestId("material-report")).toBeNull();
    fireEvent.click(btn(/Проверить текст/));
    fireEvent.click(screen.getByRole("checkbox", { name: /Добавить материал/ }));
    fireEvent.click(btn(/^Добавить$/));
    expect(JSON.parse(text("materials"))).toEqual(["user.brass"]);
  });
});
