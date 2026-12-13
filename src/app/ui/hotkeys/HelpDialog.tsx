import { useEffect, useRef } from "react";
import { button } from "../styles";
import { KEY_ACTIONS } from "./keymap";

export interface HelpDialogProps {
  open: boolean;
  onClose: () => void;
  /** Реализованные действия: справка строится из того же реестра, что и обработчик (UI-42). */
  ids: ReadonlySet<string>;
}

/** Справка по клавишам: нативный <dialog> (UI-26), закрывается Esc, кнопкой и щелчком по фону. */
export function HelpDialog({ open, onClose, ids }: HelpDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal?.();
    if (!open && dialog.open) dialog.close?.();
  }, [open]);

  const rows = KEY_ACTIONS.filter((a) => ids.has(a.id));

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      aria-labelledby="help-title"
      className="m-auto w-[min(92vw,var(--lab-size-drawer-max))] rounded-control border border-line-strong bg-panel p-0 text-ink backdrop:bg-scrim"
    >
      <div className="flex items-center justify-between border-b border-line px-3 py-2">
        <h2 id="help-title" className="m-0 font-mono text-label font-normal uppercase tracking-label text-ink-faint">
          Клавиши
        </h2>
        <button className={button} onClick={onClose} aria-label="Закрыть справку">
          ×
        </button>
      </div>
      <table className="w-full border-collapse font-mono text-small">
        <tbody>
          {rows.map((a) => (
            <tr key={a.id} className="border-b border-line last:border-0">
              <td className="w-24 px-3 py-1.5 text-ink-strong">
                <kbd className="font-mono">{a.hint}</kbd>
              </td>
              <td className="px-3 py-1.5 text-ink-muted">{a.label}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </dialog>
  );
}
