import { useId, useState } from "react";
import {
  BOLT_PAIR,
  BOLT_PAIR_MAX_TEXT,
  boltPairIssues,
  boltPairLinks,
  inspectProto4BoltLink,
} from "../../interop/boltPair";
import {
  useAppState,
  useCatalog,
  useDispatch,
} from "../../store/StoreProvider";
import { button } from "../styles";

const text =
  "w-full break-all rounded-control border border-control bg-bg px-2 py-1 font-mono text-small text-ink-strong outline-none focus:border-accent pointer-coarse:text-touch-input";
const note = "my-2 text-small leading-relaxed text-ink-muted";
const caption =
  "mt-3 block font-mono text-label uppercase tracking-label text-ink-muted";

/**
 * «LABS · Один болт в proto-3 и proto-4» — явный перенос по профилю `labs.bolt-pair/1` (см. `interop/boltPair`).
 * Экспорт: две нативные ссылки на текущий болт, если он совпадает с профилем. Импорт из proto-4: вставить
 * ссылку → «Проверить» → прочитать результат → согласиться → «Применить». Правка текста снимает проверку;
 * при выборе другой детали блок размонтируется, и проверка с согласием не переживают смену детали.
 */
export function BoltPairPanel() {
  const { partId, params, custom, overrides } = useAppState();
  const { catalog } = useCatalog();
  const dispatch = useDispatch();
  const id = useId();
  const [input, setInput] = useState("");
  const [checked, setChecked] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const [message, setMessage] = useState("");

  const def = catalog.parts[partId];
  const edited = !!overrides[partId] || !!custom[partId];
  const issues = boltPairIssues(def, params[partId], catalog, edited);
  const targetIssues = boltPairIssues(
    def,
    BOLT_PAIR.peer.params,
    catalog,
    edited,
  );

  const change = (value: string) => {
    setInput(value);
    setChecked(false);
    setAccepted(false);
    setMessage("");
  };
  const inspect = () => {
    setChecked(false);
    setAccepted(false);
    try {
      inspectProto4BoltLink(input);
      setChecked(true);
      setMessage(
        "Ссылка проверена. Будут заменены параметры и материал текущего болта.",
      );
    } catch (e) {
      setMessage((e as Error).message);
    }
  };
  const apply = () => {
    // Текст недоверенный — проверяется ещё раз в момент действия.
    try {
      const link = inspectProto4BoltLink(input);
      dispatch({ type: "openLink", ...link });
      setChecked(false);
      setAccepted(false);
      setMessage(
        "Конфигурация применена; геометрия и масса считаются местным движком.",
      );
    } catch (e) {
      setChecked(false);
      setAccepted(false);
      setMessage((e as Error).message);
    }
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(boltPairLinks.proto4);
      setMessage("Скопировано. Замените этим hash адрес открытого proto-4.");
    } catch {
      setMessage(
        "Буфер обмена недоступен — выделите и скопируйте hash из поля.",
      );
    }
  };

  return (
    <details className="mt-5 border-t border-line pt-3" data-testid="bolt-pair">
      <summary className="cursor-pointer font-mono text-label uppercase tracking-label text-ink-muted pointer-coarse:py-3">
        LABS · Один болт в proto-3 и proto-4
      </summary>
      <p className={note}>
        Проверенный пример <span className="font-mono">{BOLT_PAIR.schema}</span>
        : ISO 4017 M10×40, класс 8.8, белый цинк — только эта конфигурация, не
        весь каталог. Явное соответствие: наш finish=zinc соответствует слоту
        main=zinc_clear, ρ = {BOLT_PAIR.densityKgM3} кг/м³; совпадают d, P, l,
        s, k и поля внешнего вида материала. Это не подтверждение марки стали,
        прочности 8.8, одинаковой сетки или массы.
      </p>

      {issues.length > 0 ? (
        <div
          className="my-2 border-l-2 border-warn pl-2.5 text-small text-warn"
          data-testid="bolt-pair-issues"
        >
          Текущий болт не совпадает с примером:
          <ul className="mt-1 list-disc pl-4">
            {issues.map((issue) => (
              <li key={issue}>{issue}</li>
            ))}
          </ul>
        </div>
      ) : (
        <>
          <label className={caption} htmlFor={`${id}-p4`}>
            Hash для proto-4
          </label>
          <textarea
            id={`${id}-p4`}
            readOnly
            rows={3}
            value={boltPairLinks.proto4}
            className={text}
          />
          <label className={caption} htmlFor={`${id}-p3`}>
            Тот же болт в proto-3 (все поля явно)
          </label>
          <textarea
            id={`${id}-p3`}
            readOnly
            rows={3}
            value={boltPairLinks.proto3}
            className={text}
          />
          <button
            type="button"
            className={`${button} mt-2 w-full`}
            onClick={copy}
          >
            Копировать hash для proto-4
          </button>
        </>
      )}

      <p className={note}>
        Перенос из proto-4 — только после проверки: обычная ссылка не переводит
        слот main=zinc_clear в наш finish. Нужен полный hash из блока «LABS ·
        Один болт» proto-4 (std, size, l, hand, m_main); сокращённая ссылка
        зависит от умолчаний и не принимается.
      </p>
      <button
        type="button"
        className={`${button} w-full`}
        onClick={() => change(boltPairLinks.proto4)}
      >
        Подставить проверенный пример
      </button>
      <label className={caption} htmlFor={`${id}-in`}>
        Ссылка из proto-4
      </label>
      <textarea
        id={`${id}-in`}
        rows={3}
        maxLength={BOLT_PAIR_MAX_TEXT}
        value={input}
        onChange={(e) => change(e.target.value)}
        className={text}
      />
      <button
        type="button"
        className={`${button} mt-2 w-full`}
        disabled={!input.trim()}
        onClick={inspect}
      >
        Проверить ссылку
      </button>

      {checked && (
        <div
          className="my-2 border border-line-strong bg-bg px-3 py-2 text-small text-ink"
          data-testid="bolt-pair-report"
        >
          <p>
            Результат: size = {BOLT_PAIR.peer.params.size}, l ={" "}
            {BOLT_PAIR.peer.params.l} мм, grade = {BOLT_PAIR.peer.params.grade},
            finish = {BOLT_PAIR.peer.params.finish}; правая резьба; ρ ={" "}
            {BOLT_PAIR.densityKgM3} кг/м³.
          </p>
          <p className="mt-1 text-ink-muted">
            Не переносятся: правки JSON, внешний вид proto-4, камера, качество,
            скрытые тела.
          </p>
          {targetIssues.length > 0 && (
            <p className="mt-1 text-warn">
              Применение заблокировано: {targetIssues.join(" ")}
            </p>
          )}
          <label className="mt-2 flex items-center gap-2 pointer-coarse:min-h-touch">
            <input
              type="checkbox"
              checked={accepted}
              onChange={(e) => setAccepted(e.target.checked)}
            />
            Заменить параметры и материал болта
          </label>
        </div>
      )}
      <button
        type="button"
        className={`${button} mt-2 w-full`}
        disabled={!checked || !accepted || targetIssues.length > 0}
        onClick={apply}
      >
        Применить
      </button>
      <p role="status" className="my-2 text-small text-ink empty:hidden">
        {message}
      </p>
      <p className="mt-2 font-mono text-label leading-relaxed text-ink-faint">
        Профиль proto-4 c3ce6ae, независимый прогон proto-3:
        tests/conformance/boltPair.test.ts. Адреса из текста не открываются.
      </p>
    </details>
  );
}
