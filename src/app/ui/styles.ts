/** Общие классы оформления элементов управления (LABS UI-20, UI-21; только токены standards/). */

// На сенсорных экранах (`pointer: coarse`) элементы управления увеличиваются до зоны касания ≥ 44 px.
export const button =
  "h-control shrink-0 touch-manipulation rounded-control border border-line-strong px-2.5 font-mono text-label uppercase tracking-label text-ink-muted transition-colors enabled:hover:border-ink-strong enabled:hover:text-ink-strong disabled:opacity-40 pointer-coarse:h-touch pointer-coarse:min-w-touch pointer-coarse:px-3.5 pointer-coarse:text-small";

export const activeButton = "!border-ink-strong !bg-raise !text-ink-strong";

export const field =
  "h-field w-full rounded-control border border-control bg-bg px-2 font-mono text-body text-ink-strong outline-none focus:border-accent pointer-coarse:h-touch pointer-coarse:text-touch-input";

export const label = "mb-1 block font-mono text-label uppercase tracking-label text-ink-muted";

export const cell = "border-b border-line py-1.5";

export const table = "w-full border-collapse font-mono text-small";
