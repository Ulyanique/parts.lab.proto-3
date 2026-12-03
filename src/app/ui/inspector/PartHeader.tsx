import { describeRel, groupName, groupOf, primaryStandard, relatedStandards } from "@/catalog";
import type { PartDef } from "@/engine";
import { button } from "../styles";

export interface PartHeaderProps {
  part: PartDef;
  custom: boolean;
  modified: boolean;
  onRemove: () => void;
}

/** Шапка инспектора: название детали, стандарт, аналоги. */
export function PartHeader({ part, custom, modified, onRemove }: PartHeaderProps) {
  const primary = primaryStandard(part);
  return (
    <div className="border-b border-line px-4 py-3">
      <div className="flex items-start justify-between gap-2">
        <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-dim">{groupName(groupOf(part.group))}</div>
        {custom && (
          <button className={button} title="Удалить импортированную деталь" onClick={onRemove}>
            удалить
          </button>
        )}
      </div>
      <div className="mt-1 text-[13px] leading-snug text-hi">{part.title ?? part.id}</div>
      <div className="mt-0.5 text-[11px] text-mute">{part.subtitle}</div>
      <div className="mt-2 flex flex-wrap gap-1">
        <span className="border border-acc/70 px-1.5 font-mono text-[10px] text-acc" title={primary ? describeRel(primary) : undefined}>
          {primary?.code ?? part.id}
        </span>
        {modified && <span className="border border-warn/70 px-1.5 font-mono text-[10px] text-warn">изменено</span>}
        {relatedStandards(part).map((s) => (
          <span key={s.code} className="border border-line2 px-1.5 font-mono text-[10px] text-mute" title={describeRel(s)}>
            {s.code}
            {s.rel === "≈" ? " ≈" : ""}
          </span>
        ))}
      </div>
    </div>
  );
}
