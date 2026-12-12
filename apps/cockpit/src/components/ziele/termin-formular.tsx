"use client";

import Link from "next/link";
import { startTransition, useActionState } from "react";
import type { ZieleStand } from "@/app/(cockpit)/ziele/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ARTEN } from "@/lib/ziele/termin-arten";

export type TerminWerte = { id?: number; datum: string; titel: string; art: string; betrag: string; notiz: string };

/** Plan-Termin anlegen oder ändern. */
export function TerminFormular({
  aktion,
  werte,
}: {
  aktion: (vorher: ZieleStand, form: FormData) => Promise<ZieleStand>;
  werte: TerminWerte;
}) {
  const [stand, ausfuehren, laeuft] = useActionState(aktion, {});
  const feld = "grid gap-1.5 text-sm font-medium";

  return (
    <form
      className="grid max-w-2xl gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        const daten = new FormData(e.currentTarget);
        startTransition(() => ausfuehren(daten));
      }}
    >
      {werte.id && <input type="hidden" name="id" value={werte.id} />}
      <div className="grid gap-4 sm:grid-cols-[10rem_1fr]">
        <label className={feld}>
          Datum
          <Input type="date" name="datum" defaultValue={werte.datum} required className="h-10" />
        </label>
        <label className={feld}>
          Titel
          <Input name="titel" defaultValue={werte.titel} required maxLength={120} className="h-10" placeholder="z. B. 1. Beratungsrate Lasergrafics" />
        </label>
      </div>
      <div className="grid gap-4 sm:grid-cols-[10rem_10rem]">
        <label className={feld}>
          Art
          <select name="art" defaultValue={werte.art} className="h-10 rounded-lg border bg-background px-3 text-sm font-normal">
            {ARTEN.map((a) => (
              <option key={a.wert} value={a.wert}>
                {a.name}
              </option>
            ))}
          </select>
        </label>
        <label className={feld}>
          Betrag (€, optional)
          <Input name="betrag" defaultValue={werte.betrag} inputMode="decimal" className="h-10 text-right tabular-nums" placeholder="0" />
        </label>
      </div>
      <label className={feld}>
        Notiz
        <textarea
          name="notiz"
          defaultValue={werte.notiz}
          maxLength={1000}
          rows={3}
          className="rounded-lg border bg-background px-3 py-2 text-sm font-normal"
          placeholder="Was ist zu tun?"
        />
      </label>

      {stand.fehler && <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{stand.fehler}</p>}

      <div className="flex gap-2">
        <Button type="submit" className="h-10 px-4" disabled={laeuft}>
          {laeuft ? "Speichert …" : werte.id ? "Speichern" : "Hinzufügen"}
        </Button>
        {werte.id && (
          <Button variant="ghost" className="h-10 px-4" nativeButton={false} render={<Link href="/ziele/termine" />}>
            Abbrechen
          </Button>
        )}
      </div>
    </form>
  );
}
