// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { BOLT_PAIR, boltPairLinks } from "@/app/interop/boltPair";
import { StoreProvider, useAppState } from "@/app/store/StoreProvider";
import type { AppState } from "@/app/store/types";
import { BoltPairPanel } from "@/app/ui/inspector/BoltPairPanel";

/** Параметры болта в состоянии — видны тесту, чтобы проверить, что «Применить» их заменило. */
function Params() {
  const { params } = useAppState();
  return <pre data-testid="params">{JSON.stringify(params.iso4017 ?? {})}</pre>;
}

function mount(initial: Partial<AppState>) {
  render(
    <StoreProvider persist={false} initial={{ partId: "iso4017", ...initial }}>
      <BoltPairPanel />
      <Params />
    </StoreProvider>,
  );
}

const field = (name: RegExp) =>
  screen.getByLabelText(name) as HTMLTextAreaElement;
const btn = (name: RegExp) =>
  screen.getByRole("button", { name }) as HTMLButtonElement;

afterEach(cleanup);

describe("BoltPairPanel — LABS · Один болт в proto-3 и proto-4", () => {
  it("болт профиля: показаны обе нативные ссылки", () => {
    mount({ params: { iso4017: { size: "M10", l: 40 } } });
    expect(screen.queryByTestId("bolt-pair-issues")).toBeNull();
    expect(field(/Hash для proto-4/).value).toBe(boltPairLinks.proto4);
    expect(field(/Тот же болт в proto-3/).value).toBe(boltPairLinks.proto3);
  });

  it("другой болт: экспорта нет, расхождения названы", () => {
    mount({ params: {} }); // умолчания proto-3 — M12×60
    expect(screen.getByTestId("bolt-pair-issues").textContent).toMatch(
      /size = M10/,
    );
    expect(screen.queryByLabelText(/Hash для proto-4/)).toBeNull();
  });

  it("импорт: проверить → согласиться → применить; правка текста снимает проверку", () => {
    mount({ params: { iso4017: { size: "M16", finish: "a2" } } });
    const apply = btn(/^Применить$/);
    expect(apply.disabled).toBe(true);

    fireEvent.change(field(/Ссылка из proto-4/), {
      target: { value: boltPairLinks.proto4 },
    });
    fireEvent.click(btn(/Проверить ссылку/));
    expect(screen.getByTestId("bolt-pair-report")).toBeTruthy();
    expect(apply.disabled).toBe(true); // без согласия
    fireEvent.click(screen.getByRole("checkbox"));
    expect(apply.disabled).toBe(false);

    // Любая правка текста снимает проверку и согласие.
    fireEvent.change(field(/Ссылка из proto-4/), {
      target: { value: boltPairLinks.proto4 + " " },
    });
    expect(screen.queryByTestId("bolt-pair-report")).toBeNull();
    expect(apply.disabled).toBe(true);

    fireEvent.click(btn(/Проверить ссылку/));
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(apply);
    expect(JSON.parse(screen.getByTestId("params").textContent!)).toEqual(
      BOLT_PAIR.peer.params,
    );
    expect(screen.getByRole("status").textContent).toMatch(/применена/);
  });

  it("неверная ссылка: понятная причина, применить нельзя", () => {
    mount({ params: {} });
    fireEvent.change(field(/Ссылка из proto-4/), {
      target: { value: boltPairLinks.proto4.replace("hand=1", "hand=-1") },
    });
    fireEvent.click(btn(/Проверить ссылку/));
    expect(screen.getByRole("status").textContent).toMatch(/hand = 1/);
    expect(btn(/^Применить$/).disabled).toBe(true);
  });

  it("правка описания детали блокирует и экспорт, и применение", () => {
    mount({
      params: { iso4017: { size: "M10", l: 40 } },
      overrides: { iso4017: { id: "iso4017" } as never },
    });
    expect(screen.getByTestId("bolt-pair-issues").textContent).toMatch(
      /правка описания/,
    );
    fireEvent.change(field(/Ссылка из proto-4/), {
      target: { value: boltPairLinks.proto4 },
    });
    fireEvent.click(btn(/Проверить ссылку/));
    expect(screen.getByTestId("bolt-pair-report").textContent).toMatch(
      /заблокировано/,
    );
    fireEvent.click(screen.getByRole("checkbox"));
    expect(btn(/^Применить$/).disabled).toBe(true);
  });
});
