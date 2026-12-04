import { useState } from "react";
import { formatIssues, validatePart } from "@/catalog/schema";
import type { PartDef } from "@/engine";
import { errorMessage } from "@/shared/errorMessage";

export interface JsonTabProps {
  partId: string;
  /** Текст описания детали с учётом правок. */
  text: string;
  modified: boolean;
  onApply: (def: PartDef) => void;
  onReset: () => void;
}

/** Вкладка «JSON»: редактирование описания детали с проверкой по схеме каталога. */
export function JsonTab({ partId, text, modified, onApply, onReset }: JsonTabProps) {
  const [value, setValue] = useState(text);
  const [error, setError] = useState<string | null>(null);
  // Новое описание (другая деталь, применённая правка) заменяет текст в редакторе.
  const [shown, setShown] = useState(text);
  if (shown !== text) {
    setShown(text);
    setValue(text);
  }

  const apply = () => {
    try {
      const { _params, ...def } = JSON.parse(value) as Record<string, unknown>;
      def.id = partId;
      const result = validatePart(def);
      if (!result.ok) {
        setError(formatIssues(result.issues, 6));
        return;
      }
      onApply(result.part);
      setError(null);
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  return (
    <div className="flex h-full flex-col">
      <textarea
        spellCheck={false}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        aria-label="Описание детали в формате JSON"
        className="min-h-0 flex-1 resize-none rounded-control border border-control bg-bg p-2 font-mono text-small leading-normal text-ink outline-none focus:border-accent"
      />
      {error && <div className="mt-2 font-mono text-small text-danger">{error}</div>}
      <div className="mt-2 flex gap-1.5">
        <button
          onClick={apply}
          className="h-field flex-1 rounded-control border border-accent bg-accent font-mono text-label uppercase tracking-label text-accent-ink hover:brightness-110"
        >
          Применить
        </button>
        <button
          onClick={() => {
            onReset();
            setError(null);
          }}
          disabled={!modified}
          className="h-field rounded-control border border-line-strong px-3 font-mono text-label uppercase tracking-label text-ink-muted enabled:hover:border-ink-muted enabled:hover:text-ink-strong disabled:opacity-40"
        >
          Сброс
        </button>
      </div>
    </div>
  );
}
