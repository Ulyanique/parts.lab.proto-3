// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "@/app/App";
import { ErrorBoundary } from "@/app/ErrorBoundary";
import { RAW_PARTS } from "@/catalog";
import { FakeBuildService } from "../helpers/fakeService";

/** Число деталей базового каталога: тесты не ломаются при его расширении. */
const N = Object.keys(RAW_PARTS).length;

const h = vi.hoisted(() => ({ service: null as unknown as FakeBuildService, viewers: [] as FakeViewer[], exportModel: vi.fn() }));

interface FakeViewer {
  models: unknown[];
  views: string[];
  explode: number[];
  wireframe: boolean[];
  rotate: boolean[];
  disposed: boolean;
}

vi.mock("@/app/build/workerService", () => ({ createWorkerService: async () => h.service }));

vi.mock("@/viewer", async () => {
  const { sceneToGroup } = await import("@/viewer/model/sceneToGroup");
  class Viewer {
    models: unknown[] = [];
    views: string[] = [];
    explode: number[] = [];
    wireframe: boolean[] = [];
    rotate: boolean[] = [];
    disposed = false;
    constructor() {
      h.viewers.push(this as unknown as FakeViewer);
    }
    setModel(group: unknown) {
      this.models.push(group);
    }
    setView(view: string) {
      this.views.push(view);
    }
    setExplode(t: number) {
      this.explode.push(t);
    }
    materials: Record<string, unknown>[] = [];
    setMaterials(defs: Record<string, unknown>) {
      this.materials.push(defs);
    }
    setWireframe(on: boolean) {
      this.wireframe.push(on);
    }
    setAutoRotate(on: boolean) {
      this.rotate.push(on);
    }
    exportRoot() {
      return {};
    }
    snapshot() {
      return "";
    }
    dispose() {
      this.disposed = true;
    }
  }
  return { Viewer, sceneToGroup };
});

vi.mock("@/viewer/export", () => ({
  EXPORT_OPTIONS: [
    { kind: "stl", label: "STL", hint: "Печать и CAD, мм" },
    { kind: "obj", label: "OBJ", hint: "Геометрия, мм" },
    { kind: "glb", label: "GLB", hint: "glTF с материалами, м" },
  ],
  exportModel: h.exportModel,
  download: vi.fn(),
  safeName: (s: string) => s,
}));

const KEY = "partgen.workspace.v1";
const BOLT = "Болт M12×60 – 8.8 ISO 4014";
const NUT = "Гайка M12 – 8 ISO 4032";

const viewer = () => h.viewers[h.viewers.length - 1];
/** Кнопка детали в списке каталога: стандарт и название. */
const partButton = (std: string) => screen.getByRole("button", { name: new RegExp(`^${std} `) });
const tab = (name: string) => screen.getByRole("tab", { name: new RegExp(name, "i") });
const button = (name: string) => screen.getByRole("button", { name }) as HTMLButtonElement;
const lengthField = () => screen.getByLabelText(/^Длина l · мм$/);

beforeEach(() => {
  localStorage.clear();
  history.replaceState(null, "", "/");
  h.service = new FakeBuildService();
  h.viewers = [];
  h.exportModel.mockReset();
  h.exportModel.mockResolvedValue(undefined);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("приложение", () => {
  it("строит деталь по умолчанию и показывает результат", async () => {
    render(<App />);
    expect(await screen.findAllByText(BOLT)).toHaveLength(2);
    expect(screen.getByText(`${N} поз.`)).toBeTruthy();
    expect(h.service.requests).toEqual([{ partId: "iso4014", params: {}, custom: {}, overrides: {}, materials: {} }]);
    await waitFor(() => expect(viewer().models.at(-1)).toBeTruthy());
    expect(button("STL").disabled).toBe(false);
    expect(screen.getAllByText(/64[.,]9 г/).length).toBeGreaterThan(0);
    expect(screen.queryByText("РАЗНЕСЕНИЕ")).toBeNull();
  });

  it("переключает деталь и параметры", async () => {
    render(<App />);
    await screen.findAllByText(BOLT);

    fireEvent.click(partButton("ISO 4032"));
    expect(await screen.findAllByText(NUT)).toHaveLength(2);
    expect(h.service.requests.at(-1)?.partId).toBe("iso4032");

    fireEvent.change(screen.getByLabelText("Резьба"), { target: { value: "M16" } });
    expect(await screen.findAllByText("Гайка M16 – 8 ISO 4032")).toHaveLength(2);
    expect(h.service.requests.at(-1)?.params).toEqual({ size: "M16" });

    fireEvent.click(partButton("ISO 4014"));
    await screen.findAllByText(BOLT);
    fireEvent.change(lengthField(), { target: { value: "80" } });
    expect(await screen.findAllByText("Болт M12×80 – 8.8 ISO 4014")).toHaveLength(2);

    fireEvent.click(button("сбросить параметры"));
    expect(await screen.findAllByText(BOLT)).toHaveLength(2);
    expect(h.service.requests.at(-1)?.params).toEqual({});
  });

  it("не показывает устаревший результат", async () => {
    render(<App />);
    await screen.findAllByText(BOLT);
    h.service.latency = 300;

    fireEvent.change(lengthField(), { target: { value: "80" } });
    await waitFor(() => expect(h.service.requests).toHaveLength(2));
    fireEvent.change(lengthField(), { target: { value: "90" } });
    await waitFor(() => expect(h.service.requests).toHaveLength(3));

    expect(await screen.findAllByText("Болт M12×90 – 8.8 ISO 4014")).toHaveLength(2);
    await new Promise((resolve) => setTimeout(resolve, 400));
    expect(screen.queryByText("Болт M12×80 – 8.8 ISO 4014")).toBeNull();
  });

  it("показывает ошибку построения и убирает модель", async () => {
    render(<App />);
    await screen.findAllByText(BOLT);
    h.service.failWith = "Не хватает памяти";

    fireEvent.change(lengthField(), { target: { value: "80" } });
    expect(await screen.findByText("Построение не удалось")).toBeTruthy();
    expect(screen.getAllByText("Не хватает памяти").length).toBeGreaterThan(0);
    await waitFor(() => expect(viewer().models.at(-1)).toBeNull());
    expect(button("STL").disabled).toBe(true);
  });

  it("вкладки размеров, состава и JSON", async () => {
    render(<App />);
    await screen.findAllByText(BOLT);

    fireEvent.click(tab("Размеры"));
    expect(screen.getByText("Масса (расч.)")).toBeTruthy();
    expect(screen.getByText("P — шаг резьбы (крупный)")).toBeTruthy();

    fireEvent.click(tab("Состав"));
    expect(screen.getByText("Итого")).toBeTruthy();

    fireEvent.click(tab("JSON"));
    const editor = screen.getByLabelText("Описание детали в формате JSON") as HTMLTextAreaElement;
    expect(JSON.parse(editor.value).id).toBe("iso4014");
  });

  it("правка JSON применяется и сбрасывается", async () => {
    render(<App />);
    await screen.findAllByText(BOLT);
    fireEvent.click(tab("JSON"));

    const editor = screen.getByLabelText("Описание детали в формате JSON") as HTMLTextAreaElement;
    fireEvent.change(editor, { target: { value: editor.value.replace('"title": "Болт с шестигранной головкой"', '"title": "Особый болт"') } });
    fireEvent.click(button("Применить"));

    // Название меняется в шапке инспектора и в списке каталога.
    expect((await screen.findAllByText("Особый болт")).length).toBeGreaterThan(0);
    expect(screen.getByText("изменено")).toBeTruthy();
    await waitFor(() => expect(h.service.requests.at(-1)?.overrides.iso4014.title).toBe("Особый болт"));

    expect(button("Сброс").disabled).toBe(false);
    fireEvent.click(button("Сброс"));
    await waitFor(() => expect(screen.queryByText("Особый болт")).toBeNull());
    expect(screen.getAllByText("Болт с шестигранной головкой").length).toBeGreaterThan(0);
    expect(screen.queryByText("изменено")).toBeNull();
  });

  it("неверный JSON не применяется", async () => {
    render(<App />);
    await screen.findAllByText(BOLT);
    fireEvent.click(tab("JSON"));
    const editor = screen.getByLabelText("Описание детали в формате JSON");
    fireEvent.change(editor, { target: { value: "{ сломано" } });
    fireEvent.click(button("Применить"));
    expect((await screen.findAllByText(/JSON at position|not valid JSON|Unexpected token/)).length).toBeGreaterThan(0);
    expect(h.service.requests).toHaveLength(1);
  });

  it("поиск по каталогу", async () => {
    render(<App />);
    await screen.findAllByText(BOLT);
    const search = screen.getByLabelText("Поиск деталей");

    fireEvent.change(search, { target: { value: "6205" } });
    expect(screen.getByText(`1 из ${N} поз.`)).toBeTruthy();
    expect(screen.getByText("Подшипник шариковый радиальный однорядный")).toBeTruthy();

    fireEvent.change(search, { target: { value: "нет такой" } });
    expect(screen.getByText("Ничего не найдено")).toBeTruthy();
  });

  it("импорт и удаление детали", async () => {
    render(<App />);
    await screen.findAllByText(BOLT);

    const def = {
      id: "mybox",
      group: "custom",
      title: "Коробка",
      designation: "Коробка {w}×{h}×{d}",
      params: [
        { id: "w", label: "Ширина", type: "number", default: 10, min: 1, max: 100 },
        { id: "h", label: "Высота", type: "number", default: 20, min: 1, max: 100 },
        { id: "d", label: "Глубина", type: "number", default: 30, min: 1, max: 100 },
      ],
      solids: [{ op: "box", size: ["w", "h", "d"] }],
      _params: { w: 40 },
    };
    const file = new File([JSON.stringify(def)], "box.json", { type: "application/json" });
    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    fireEvent.change(input, { target: { files: [file] } });

    expect(await screen.findAllByText("Коробка 40×20×30")).toHaveLength(2);
    expect(screen.getByText(`${N + 1} поз.`)).toBeTruthy();
    expect(h.service.requests.at(-1)).toMatchObject({ partId: "mybox", params: { w: 40 }, custom: { mybox: { id: "mybox" } } });

    fireEvent.click(button("удалить"));
    expect(await screen.findAllByText(BOLT)).toHaveLength(2);
    expect(screen.getByText(`${N} поз.`)).toBeTruthy();
    expect(h.service.requests.at(-1)).toMatchObject({ partId: "iso4014", custom: {} });
  });

  it("ошибка импорта показывается, деталь не добавляется", async () => {
    render(<App />);
    await screen.findAllByText(BOLT);
    const file = new File(["{ не json"], "bad.json", { type: "application/json" });
    fireEvent.change(document.querySelector('input[type="file"]') as HTMLInputElement, { target: { files: [file] } });
    expect(await screen.findByText(/^Импорт:/)).toBeTruthy();
    expect(screen.getByText(`${N} поз.`)).toBeTruthy();
  });

  it("управление видом и разнесение", async () => {
    render(<App />);
    await screen.findAllByText(BOLT);

    fireEvent.click(button("КАРКАС"));
    expect(viewer().wireframe.at(-1)).toBe(true);
    fireEvent.click(button("ВРАЩЕНИЕ"));
    expect(viewer().rotate.at(-1)).toBe(true);
    fireEvent.click(button("ФРОНТ"));
    expect(viewer().views.at(-1)).toBe("front");

    fireEvent.click(partButton("ISO 15 Подшипник шариковый"));
    await screen.findAllByText(/Подшипник 6205/);
    const slider = await screen.findByLabelText("РАЗНЕСЕНИЕ");
    fireEvent.change(slider, { target: { value: "0.5" } });
    expect(viewer().explode.at(-1)).toBe(0.5);
  });

  it("экспорт модели", async () => {
    render(<App />);
    await screen.findAllByText(BOLT);
    fireEvent.click(button("STL"));
    await waitFor(() => expect(h.exportModel).toHaveBeenCalledTimes(1));
    expect(h.exportModel.mock.calls[0][1]).toBe("stl");
    expect(h.exportModel.mock.calls[0][2]).toBe(BOLT);
  });

  it("ошибка экспорта показывается в шапке", async () => {
    render(<App />);
    await screen.findAllByText(BOLT);
    h.exportModel.mockRejectedValue(new Error("Нет места"));
    fireEvent.click(button("OBJ"));
    expect(await screen.findByText("Ошибка экспорта: Нет места")).toBeTruthy();
  });

  it("параметры сохраняются между запусками", async () => {
    const first = render(<App />);
    await screen.findAllByText(BOLT);
    fireEvent.change(lengthField(), { target: { value: "80" } });
    await screen.findAllByText("Болт M12×80 – 8.8 ISO 4014");
    await waitFor(() => expect(JSON.parse(localStorage.getItem(KEY) ?? "{}").params.iso4014.l).toBe(80));
    first.unmount();

    render(<App />);
    expect(await screen.findAllByText("Болт M12×80 – 8.8 ISO 4014")).toHaveLength(2);
  });

  it("адрес страницы повторяет деталь и параметры, ссылка открывается поверх сохранённого", async () => {
    const first = render(<App />);
    await screen.findAllByText(BOLT);
    await waitFor(() => expect(location.hash).toBe("#iso4014"));
    fireEvent.change(lengthField(), { target: { value: "80" } });
    await waitFor(() => expect(location.hash).toBe("#iso4014?l=80"));
    first.unmount();

    // Чужая ссылка важнее сохранённого рабочего места.
    history.replaceState(null, "", "/#iso4032?size=M16&material=a2");
    render(<App />);
    expect(await screen.findAllByText("Гайка M16 – 8 ISO 4032")).toHaveLength(2);
    expect(h.service.requests.at(-1)?.params).toEqual({ size: "M16", finish: "a2" });
    // Адрес приведён к общему виду: материал — параметр детали.
    await waitFor(() => expect(location.hash).toBe("#iso4032?size=M16&finish=a2"));
  });

  it("ссылка, вставленная в открытую страницу, открывает деталь (hashchange); запрос proto-4 понимается", async () => {
    history.replaceState(null, "", "/?part=iso4014&p.l=90");
    render(<App />);
    expect(await screen.findAllByText("Болт M12×90 – 8.8 ISO 4014")).toHaveLength(2);
    await waitFor(() => expect(location.search + location.hash).toBe("#iso4014?l=90"));

    history.replaceState(null, "", "/#iso4032?size=M8");
    fireEvent(window, new HashChangeEvent("hashchange"));
    expect(await screen.findAllByText("Гайка M8 – 8 ISO 4032")).toHaveLength(2);
  });

  it("кнопка «Ссылка» копирует адрес с параметрами", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText } });
    try {
      render(<App />);
      await screen.findAllByText(BOLT);
      fireEvent.change(lengthField(), { target: { value: "80" } });
      await waitFor(() => expect(location.hash).toBe("#iso4014?l=80"));
      fireEvent.click(button("Ссылка"));
      expect(await screen.findByText("скопировано")).toBeTruthy();
      expect(writeText).toHaveBeenCalledWith(expect.stringMatching(/#iso4014\?l=80$/));
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("освобождает сервис и вьюер при размонтировании", async () => {
    const { unmount } = render(<App />);
    await screen.findAllByText(BOLT);
    const v = viewer();
    unmount();
    expect(h.service.disposed).toBe(true);
    expect(v.disposed).toBe(true);
  });
});

describe("узкий и сенсорный экран", () => {
  /** Имитация экрана телефона: медиазапросы ширины не выполняются. */
  const narrow = () =>
    vi.stubGlobal("matchMedia", (query: string) => ({
      matches: false,
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    }));

  afterEach(() => vi.unstubAllGlobals());

  it("панели выдвигаются, выбор детали закрывает каталог, Esc закрывает панель", async () => {
    narrow();
    render(<App />);
    await screen.findAllByText(BOLT);
    const catalog = screen.getByRole("complementary", { name: "Каталог" });
    const inspector = screen.getByRole("complementary", { name: "Деталь" });
    expect(catalog.hasAttribute("inert")).toBe(true);
    expect(inspector.hasAttribute("inert")).toBe(true);

    fireEvent.click(button("Открыть каталог"));
    expect(catalog.hasAttribute("inert")).toBe(false);
    fireEvent.click(partButton("ISO 4032"));
    expect(await screen.findAllByText(NUT)).toHaveLength(2);
    expect(catalog.hasAttribute("inert")).toBe(true);

    fireEvent.click(button("Деталь: открыть параметры"));
    expect(inspector.hasAttribute("inert")).toBe(false);
    // На телефоне экспорт находится в панели детали.
    expect(within(inspector).getByRole("button", { name: "STL" })).toBeTruthy();
    fireEvent.keyDown(window, { key: "Escape" });
    await waitFor(() => expect(inspector.hasAttribute("inert")).toBe(true));
  });
});

describe("ErrorBoundary", () => {
  it("показывает сообщение вместо пустого экрана", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const Boom = () => {
      throw new Error("Сломалось");
    };
    render(
      <ErrorBoundary>
        <Boom />
      </ErrorBoundary>
    );
    expect(screen.getByText("Ошибка приложения")).toBeTruthy();
    expect(screen.getByText("Сломалось")).toBeTruthy();
    expect(within(screen.getByRole("button", { name: "Перезагрузить" })).queryByText("x")).toBeNull();
    error.mockRestore();
  });
});
