"use client";

import { useState } from "react";
import { centZuEuroRund } from "@/lib/auftrag/geld";

export type DiagrammMonat = {
  name: string; // „Januar“
  kurz: string; // „Jan“
  zielCent: number;
  istCent: number;
  /** Monat liegt in der Zukunft: kein Ist-Balken */
  zukunft: boolean;
};

// Säulen = Ist (Gravaix-Gold), gestrichelte Marke = Ziel des Monats.
const B = 720;
const H = 240;
const RAND = { oben: 12, rechts: 8, unten: 28, links: 52 };
const SAEULE = 24; // max. Breite einer Säule
const ECKE = 4;

/** Runde Schritte für die y-Achse: 0, 2.500, 5.000 … */
function achse(maxCent: number) {
  const max = Math.max(maxCent / 100, 1000);
  const roh = max / 4;
  const stufe = 10 ** Math.floor(Math.log10(roh));
  const schritt = [1, 2, 2.5, 5, 10].map((f) => f * stufe).find((s) => s >= roh)!;
  const oben = Math.ceil(max / schritt) * schritt;
  const ticks = [];
  for (let v = 0; v <= oben + 1e-9; v += schritt) ticks.push(v);
  return { oben, ticks };
}

/** Säule mit runder Oberkante und gerader Grundlinie. */
function saeule(x: number, y: number, b: number, h: number) {
  const r = Math.min(ECKE, h, b / 2);
  return `M${x},${y + h} V${y + r} Q${x},${y} ${x + r},${y} H${x + b - r} Q${x + b},${y} ${x + b},${y + r} V${y + h} Z`;
}

export function UmsatzDiagramm({ monate, aktuell }: { monate: DiagrammMonat[]; aktuell?: number }) {
  const [hover, setHover] = useState<number | null>(null);
  const { oben, ticks } = achse(Math.max(...monate.map((m) => Math.max(m.zielCent, m.istCent))));
  const innenB = B - RAND.links - RAND.rechts;
  const innenH = H - RAND.oben - RAND.unten;
  const slot = innenB / monate.length;
  const breite = Math.min(SAEULE, slot * 0.6);
  const y = (cent: number) => RAND.oben + innenH - (cent / 100 / oben) * innenH;
  const m = hover === null ? null : monate[hover];

  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-[3px] bg-brand" aria-hidden /> Ist
        </span>
        <span className="flex items-center gap-1.5">
          <svg width="16" height="4" aria-hidden>
            <line x1="0" y1="2" x2="16" y2="2" className="stroke-muted-foreground" strokeWidth="1.5" strokeDasharray="6 4" />
          </svg>
          Ziel
        </span>
      </div>
      {/* Auf dem Handy seitlich wischbar statt winzig */}
      <div className="-mx-4 overflow-x-auto px-4">
        <div className="relative min-w-[34rem]">
          <svg viewBox={`0 0 ${B} ${H}`} className="h-auto w-full" role="img" aria-label="Umsatz pro Monat: Ist gegen Ziel" onMouseLeave={() => setHover(null)}>
            {ticks.map((t) => (
              <g key={t}>
                <line x1={RAND.links} x2={B - RAND.rechts} y1={y(t * 100)} y2={y(t * 100)} className="stroke-border" strokeWidth="1" />
                <text x={RAND.links - 8} y={y(t * 100)} dy="0.32em" textAnchor="end" className="fill-muted-foreground text-[11px] tabular-nums">
                  {t.toLocaleString("de-DE")}
                </text>
              </g>
            ))}
            {monate.map((mo, i) => {
              const mitte = RAND.links + slot * i + slot / 2;
              const yIst = y(mo.istCent);
              return (
                <g key={mo.kurz}>
                  {hover === i && <rect x={mitte - slot / 2} y={RAND.oben} width={slot} height={innenH} className="fill-muted" />}
                  {!mo.zukunft && mo.istCent > 0 && <path d={saeule(mitte - breite / 2, yIst, breite, RAND.oben + innenH - yIst)} className="fill-brand" />}
                  {mo.zielCent > 0 && (
                    <line
                      x1={mitte - breite / 2 - 6}
                      x2={mitte + breite / 2 + 6}
                      y1={y(mo.zielCent)}
                      y2={y(mo.zielCent)}
                      className="stroke-muted-foreground"
                      strokeWidth="1.5"
                      strokeDasharray="6 4"
                    />
                  )}
                  <text
                    x={mitte}
                    y={H - 8}
                    textAnchor="middle"
                    className={i + 1 === aktuell ? "fill-foreground text-[11px] font-semibold" : "fill-muted-foreground text-[11px]"}
                  >
                    {mo.kurz}
                  </text>
                  {/* Trefferfläche: ganze Spalte, größer als die Säule */}
                  <rect
                    x={mitte - slot / 2}
                    y={0}
                    width={slot}
                    height={H}
                    fill="transparent"
                    onMouseEnter={() => setHover(i)}
                    onClick={() => setHover(hover === i ? null : i)}
                  />
                </g>
              );
            })}
          </svg>
          {m && hover !== null && (
            <div
              className="pointer-events-none absolute top-6 z-10 w-44 rounded-lg border bg-popover p-2 text-xs shadow-md"
              style={{
                left: `${((RAND.links + slot * hover + slot / 2) / B) * 100}%`,
                transform: hover > 8 ? "translateX(-100%) translateX(-12px)" : "translateX(12px)",
              }}
            >
              <p className="mb-1 font-medium">{m.name}</p>
              <p className="flex justify-between gap-2">
                <span className="text-muted-foreground">Ist</span>
                <span className="tabular-nums">{m.zukunft ? "–" : centZuEuroRund(m.istCent)}</span>
              </p>
              <p className="flex justify-between gap-2">
                <span className="text-muted-foreground">Ziel</span>
                <span className="tabular-nums">{m.zielCent ? centZuEuroRund(m.zielCent) : "–"}</span>
              </p>
              {!m.zukunft && m.zielCent > 0 && (
                <p className="flex justify-between gap-2">
                  <span className="text-muted-foreground">Erreicht</span>
                  <span className="tabular-nums">{Math.round((m.istCent / m.zielCent) * 100)} %</span>
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
