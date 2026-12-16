"use client";

import { kostenEinordnen } from "@/app/(cockpit)/kosten/actions";
import { ARTEN, RHYTHMEN, type Art } from "@/lib/kosten/arten";

const FELD = "h-9 rounded-lg border bg-background px-2 text-sm";

/** Auswahl speichert sofort: Kostenart und bei Fixkosten der Zahlungsrhythmus. */
export function Einordnung({ schluessel, name, art, vonHand, rhythmus }: { schluessel: string; name: string; art: Art; vonHand: boolean; rhythmus: number }) {
  return (
    <form action={kostenEinordnen} className="flex flex-wrap gap-2">
      <input type="hidden" name="schluessel" value={schluessel} />
      <input type="hidden" name="name" value={name} />
      <select key={`${art}${vonHand}`} name="art" aria-label={`Kostenart ${name}`} defaultValue={art} onChange={(e) => e.currentTarget.form?.requestSubmit()} className={FELD}>
        {ARTEN.map((a) => (
          <option key={a.art} value={a.art}>
            {a.name}
          </option>
        ))}
        {vonHand && <option value="">Automatisch</option>}
      </select>
      {art === "FIX" && (
        <select key={rhythmus} name="rhythmus" aria-label={`Rhythmus ${name}`} defaultValue={rhythmus} onChange={(e) => e.currentTarget.form?.requestSubmit()} className={FELD}>
          {RHYTHMEN.map((r) => (
            <option key={r.monate} value={r.monate}>
              {r.name}
            </option>
          ))}
        </select>
      )}
    </form>
  );
}
