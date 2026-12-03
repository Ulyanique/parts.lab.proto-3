import { useEffect, useRef } from "react";
import clsx from "clsx";
import { Viewer, ViewName } from "../viewer/Viewer";
import { catalog } from "../catalog";

interface Props {
  viewerRef: React.MutableRefObject<Viewer | null>;
  wire: boolean;
  rotate: boolean;
  explode: number;
  hasExplode: boolean;
  onWire: (v: boolean) => void;
  onRotate: (v: boolean) => void;
  onExplode: (v: number) => void;
  designation: string;
  std: string;
  busy: boolean;
  error: string | null;
  stats: string;
}

const VIEWS: { id: ViewName; label: string }[] = [
  { id: "iso", label: "ISO" },
  { id: "front", label: "ФРОНТ" },
  { id: "right", label: "ПРАВО" },
  { id: "top", label: "СВЕРХУ" },
];

export default function Viewport(p: Props) {
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const v = new Viewer(host.current!, catalog.materials);
    p.viewerRef.current = v;
    return () => {
      v.dispose();
      p.viewerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => p.viewerRef.current?.setWireframe(p.wire), [p.wire, p.viewerRef]);
  useEffect(() => p.viewerRef.current?.setAutoRotate(p.rotate), [p.rotate, p.viewerRef]);
  useEffect(() => p.viewerRef.current?.setExplode(p.explode), [p.explode, p.viewerRef, p.designation]);

  const btn = "h-6 px-2 font-mono text-[10px] tracking-wider border border-line2 text-mute hover:text-hi hover:border-mute transition-colors";

  return (
    <div className="relative h-full w-full viewport-bg">
      <div ref={host} className="absolute inset-0" />

      <div className="pointer-events-none absolute left-4 top-3 font-mono text-[10px] tracking-wider text-mute">
        <div className="text-dim">{p.std}</div>
        <div className="mt-0.5 text-[11px] text-ink">{p.designation}</div>
      </div>

      {p.busy && (
        <div className="pointer-events-none absolute right-4 top-3 font-mono text-[10px] tracking-widest text-acc blink">
          ПОСТРОЕНИЕ…
        </div>
      )}
      {p.error && (
        <div className="absolute bottom-14 left-4 right-4 border border-red-500/50 bg-black/70 px-3 py-2 font-mono text-[11px] text-red-300">
          {p.error}
        </div>
      )}

      <div className="absolute bottom-3 left-4 flex items-center gap-1.5">
        {VIEWS.map((v) => (
          <button key={v.id} className={btn} onClick={() => p.viewerRef.current?.setView(v.id)}>
            {v.label}
          </button>
        ))}
        <span className="mx-1 h-4 w-px bg-line2" />
        <button className={clsx(btn, p.wire && "!border-hi !text-hi")} onClick={() => p.onWire(!p.wire)}>
          КАРКАС
        </button>
        <button className={clsx(btn, p.rotate && "!border-hi !text-hi")} onClick={() => p.onRotate(!p.rotate)}>
          ВРАЩЕНИЕ
        </button>
        {p.hasExplode && (
          <>
            <span className="mx-1 h-4 w-px bg-line2" />
            <span className="font-mono text-[10px] tracking-wider text-mute">РАЗНЕСЕНИЕ</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={p.explode}
              onChange={(e) => p.onExplode(Number(e.target.value))}
              className="w-28"
            />
          </>
        )}
      </div>

      <div className="pointer-events-none absolute bottom-3 right-4 font-mono text-[10px] tracking-wider text-dim">{p.stats}</div>
    </div>
  );
}
