/** Общие классы оформления элементов управления. */

// На сенсорных экранах (`pointer: coarse`) элементы управления увеличиваются до зоны касания ≥ 44 px.
export const button =
  "h-6 shrink-0 touch-manipulation border border-line2 px-2.5 font-mono text-[10px] uppercase tracking-wider text-mute transition-colors enabled:hover:border-hi enabled:hover:text-hi disabled:opacity-40 pointer-coarse:h-11 pointer-coarse:min-w-11 pointer-coarse:px-3.5 pointer-coarse:text-[11px]";

export const activeButton = "!border-hi !text-hi";

export const field =
  "h-7 w-full border border-line2 bg-bg px-2 font-mono text-[12px] text-hi outline-none focus:border-mute pointer-coarse:h-11 pointer-coarse:text-[16px]";

export const label = "mb-1 block font-mono text-[10px] uppercase tracking-wider text-mute";

export const cell = "border-b border-line py-1.5";

export const table = "w-full border-collapse font-mono text-[11px]";
