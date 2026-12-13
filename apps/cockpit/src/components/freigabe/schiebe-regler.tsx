"use client";

import { type KeyboardEvent, type PointerEvent, useEffect, useRef, useState } from "react";
import { ChevronsRight, Loader2 } from "lucide-react";

const KNOPF = 56; // Breite des Schiebeknopfs in px
const RAND = 4;

/** „Zum Freigeben schieben“ – wie beim iPhone. Löst erst aus, wenn ganz nach rechts geschoben. */
export function SchiebeRegler({ text, onFertig, laeuft }: { text: string; onFertig: () => void; laeuft: boolean }) {
  const bahn = useRef<HTMLDivElement>(null);
  const start = useRef(0);
  const [x, setX] = useState(0);
  const [zieht, setZieht] = useState(false);
  const [breite, setBreite] = useState(0);
  const fertig = laeuft;

  // Breite der Bahn merken (ändert sich z. B. beim Drehen des Handys)
  useEffect(() => {
    const el = bahn.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setBreite(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const weg = Math.max(0, breite - KNOPF - RAND * 2);
  const maxX = () => weg;
  const anteil = weg > 0 ? Math.min(1, x / weg) : 0;

  const loslassen = () => {
    setZieht(false);
    if (x >= maxX() * 0.92) {
      setX(maxX());
      onFertig();
    } else setX(0);
  };

  const unten = (e: PointerEvent<HTMLButtonElement>) => {
    if (fertig) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    start.current = e.clientX - x;
    setZieht(true);
  };
  const bewegen = (e: PointerEvent<HTMLButtonElement>) => {
    if (!zieht) return;
    setX(Math.max(0, Math.min(maxX(), e.clientX - start.current)));
  };
  const taste = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (fertig) return;
    if (e.key === "End" || e.key === "Enter") {
      e.preventDefault();
      setX(maxX());
      onFertig();
    } else if (e.key === "ArrowRight") setX((v) => Math.min(maxX(), v + maxX() / 5));
    else if (e.key === "ArrowLeft" || e.key === "Home") setX(0);
  };

  // Nach einem Fehler (laeuft wieder false) springt der Knopf zurück
  const position = fertig ? weg : Math.min(x, weg);

  return (
    <div
      ref={bahn}
      className="relative h-16 overflow-hidden rounded-full bg-emerald-50 ring-1 ring-emerald-200 select-none"
      style={{ padding: RAND }}
    >
      {/* grüne Füllung hinter dem Knopf */}
      <div
        className="absolute inset-y-0 left-0 rounded-full bg-emerald-500"
        style={{ width: position + KNOPF + RAND * 2, transition: zieht ? "none" : "width 250ms ease" }}
      />
      <span
        className="pointer-events-none absolute inset-0 flex items-center justify-center pl-12 text-[15px] font-semibold text-emerald-700"
        style={{ opacity: fertig ? 0 : Math.max(0, 1 - anteil * 1.6) }}
      >
        {text}
      </span>
      {fertig && (
        <span className="pointer-events-none absolute inset-0 flex items-center justify-center pr-12 text-[15px] font-semibold text-white">
          Wird gesendet …
        </span>
      )}
      <button
        type="button"
        role="slider"
        aria-label={text}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round((fertig ? 1 : anteil) * 100)}
        aria-valuetext={fertig ? "freigegeben" : "nicht freigegeben"}
        onPointerDown={unten}
        onPointerMove={bewegen}
        onPointerUp={loslassen}
        onPointerCancel={() => {
          setZieht(false);
          setX(0);
        }}
        onKeyDown={taste}
        className="relative z-10 flex h-14 items-center justify-center rounded-full bg-white text-emerald-600 shadow-md ring-1 ring-black/5 outline-none focus-visible:ring-4 focus-visible:ring-emerald-300"
        style={{
          width: KNOPF,
          transform: `translateX(${position}px)`,
          transition: zieht ? "none" : "transform 250ms ease",
          touchAction: "none",
          cursor: fertig ? "default" : zieht ? "grabbing" : "grab",
        }}
      >
        {fertig ? <Loader2 className="size-6 animate-spin" /> : <ChevronsRight className="size-7" />}
      </button>
    </div>
  );
}
