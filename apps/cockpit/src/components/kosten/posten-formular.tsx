"use client";

import { Plus, Save, Trash2 } from "lucide-react";
import { startTransition, useActionState, useState } from "react";
import { fixpostenLoeschen, postenSpeichern } from "@/app/(cockpit)/kosten/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ARTEN, EINMALIG, RHYTHMEN } from "@/lib/kosten/arten";

export type PostenWerte = { schluessel: string; name: string; betrag: string; rhythmus: number; art: string; ab: string; bis: string };

const WAHL = "h-10 w-full rounded-lg border bg-background px-2 text-sm text-foreground";

function Feld({ name, children, breit }: { name: string; children: React.ReactNode; breit?: boolean }) {
  return (
    <label className={breit ? "col-span-2 grid gap-1 text-xs text-muted-foreground" : "grid min-w-0 gap-1 text-xs text-muted-foreground"}>
      {name}
      {children}
    </label>
  );
}

/** Kosten ohne Beleg in Lexware eintragen; mit „posten“ einen vorhandenen ändern oder löschen. */
export function PostenFormular({ heute, posten }: { heute: string; posten?: PostenWerte }) {
  const [stand, aktion, laeuft] = useActionState(postenSpeichern, {});
  const [rhythmus, setRhythmus] = useState(posten?.rhythmus ?? 1);
  const einmalig = rhythmus === EINMALIG.monate;
  return (
    <div className="py-2">
      <form
        key={stand.gespeichert}
        // Selbst abschicken statt action={…}: sonst leert React das Formular auch bei einem Fehler.
        onSubmit={(e) => {
          e.preventDefault();
          const daten = new FormData(e.currentTarget);
          startTransition(() => aktion(daten));
        }}
        className="grid grid-cols-2 gap-2 sm:grid-cols-4"
      >
        {posten && <input type="hidden" name="schluessel" value={posten.schluessel} />}
        <Feld name="Wofür?" breit>
          <Input name="name" defaultValue={posten?.name} placeholder="z. B. Miete Werkstatt" maxLength={120} className="h-10" />
        </Feld>
        <Feld name="Betrag je Zahlung (€)">
          <Input name="betrag" defaultValue={posten?.betrag} placeholder="z. B. 285,60" inputMode="decimal" className="h-10 text-right tabular-nums" />
        </Feld>
        <Feld name="Wie oft?">
          <select name="rhythmus" value={rhythmus} onChange={(e) => setRhythmus(Number(e.target.value))} className={WAHL}>
            {[...RHYTHMEN, EINMALIG].map((r) => (
              <option key={r.monate} value={r.monate}>
                {r.name}
              </option>
            ))}
          </select>
        </Feld>
        <Feld name="Kostenart" breit>
          <select name="art" defaultValue={posten?.art ?? "FIX"} className={WAHL}>
            {ARTEN.map((a) => (
              <option key={a.art} value={a.art}>
                {a.name}
              </option>
            ))}
          </select>
        </Feld>
        <Feld name={einmalig ? "Monat" : "Erste Zahlung"}>
          <Input type="month" name="ab" defaultValue={posten?.ab || heute} className="h-10" />
        </Feld>
        {!einmalig && (
          <Feld name="Letzte (leer = läuft weiter)">
            <Input type="month" name="bis" defaultValue={posten?.bis} className="h-10" />
          </Feld>
        )}
        <Button type="submit" variant="outline" className="col-span-2 h-10 sm:col-span-4 sm:justify-self-start" disabled={laeuft}>
          {posten ? <Save /> : <Plus />} {posten ? "Speichern" : "Eintragen"}
        </Button>
        {stand.fehler && <p className="col-span-2 text-sm text-destructive sm:col-span-4">{stand.fehler}</p>}
      </form>
      {posten && (
        <form
          action={fixpostenLoeschen}
          className="mt-2"
          onSubmit={(e) => !confirm(`„${posten.name}“ ganz löschen, auch für vergangene Monate? Läuft die Zahlung nur aus, trag lieber den letzten Monat ein.`) && e.preventDefault()}
        >
          <input type="hidden" name="schluessel" value={posten.schluessel} />
          <Button type="submit" variant="ghost" size="sm" className="text-destructive">
            <Trash2 /> Löschen
          </Button>
        </form>
      )}
    </div>
  );
}
