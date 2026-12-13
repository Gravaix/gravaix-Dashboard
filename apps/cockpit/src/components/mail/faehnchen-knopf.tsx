"use client";

import { useState, useTransition } from "react";
import { Flag, FlagOff } from "lucide-react";
import { faehnchenAktion } from "@/app/(cockpit)/mails/actions";
import { FARB_KLASSE, FARB_NAME, WAEHLBAR, type Farbe } from "@/lib/mail/faehnchen";
import { cn } from "@/lib/utils";

/** Fähnchen in Rot, Gelb oder Grün setzen – erscheint auch in Apple Mail am iPhone und Mac. */
export function FaehnchenKnopf({ pfad, uid, farbe: anfangs }: { pfad: string; uid: number; farbe: Farbe | null }) {
  const [farbe, setFarbe] = useState(anfangs);
  const [fehler, setFehler] = useState(false);
  const [laeuft, starten] = useTransition();

  function setzen(neu: Farbe | null) {
    setFehler(false);
    starten(async () => {
      try {
        await faehnchenAktion(pfad, uid, neu);
        setFarbe(neu);
      } catch {
        setFehler(true);
      }
    });
  }

  return (
    <div className="flex items-center gap-1 rounded-lg border px-1 py-0.5" role="group" aria-label="Fähnchen">
      {WAEHLBAR.map((f) => (
        <button
          key={f}
          type="button"
          disabled={laeuft}
          onClick={() => setzen(farbe === f ? null : f)}
          aria-pressed={farbe === f}
          title={farbe === f ? "Fähnchen entfernen" : `Fähnchen ${FARB_NAME[f]}`}
          className={cn("rounded-md p-1.5 hover:bg-muted disabled:opacity-50", farbe === f && "bg-muted ring-1 ring-foreground/30")}
        >
          <Flag className={cn("size-4", FARB_KLASSE[f], farbe !== f && "fill-transparent")} />
          <span className="sr-only">{FARB_NAME[f]}</span>
        </button>
      ))}
      {farbe && (
        <button type="button" disabled={laeuft} onClick={() => setzen(null)} title="Fähnchen entfernen" className="rounded-md p-1.5 text-muted-foreground hover:bg-muted">
          <FlagOff className="size-4" />
          <span className="sr-only">Fähnchen entfernen</span>
        </button>
      )}
      {fehler && <span className="px-1 text-xs text-destructive">Hat nicht geklappt</span>}
    </div>
  );
}
