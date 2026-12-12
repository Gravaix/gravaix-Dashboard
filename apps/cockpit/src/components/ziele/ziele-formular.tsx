"use client";

import Link from "next/link";
import { startTransition, useActionState } from "react";
import type { ZieleStand } from "@/app/(cockpit)/ziele/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MONATE } from "@/lib/ziele/monate";

export type ZielZeile = { monat: number; ziel: string; korrektur: string; marketing: string; notiz: string };

/** Zwölf Monate: Umsatzziel, Korrektur (Umsatz außerhalb des Boards) und Notiz. */
export function ZieleFormular({
  aktion,
  jahr,
  zeilen,
}: {
  aktion: (vorher: ZieleStand, form: FormData) => Promise<ZieleStand>;
  jahr: number;
  zeilen: ZielZeile[];
}) {
  const [stand, ausfuehren, laeuft] = useActionState(aktion, {});

  return (
    <form
      className="grid gap-4"
      // Selbst abschicken statt action={…}: sonst leert React das Formular auch bei einem Fehler.
      onSubmit={(e) => {
        e.preventDefault();
        const daten = new FormData(e.currentTarget);
        startTransition(() => ausfuehren(daten));
      }}
    >
      <input type="hidden" name="jahr" value={jahr} />
      <div className="grid gap-3 sm:gap-1">
        <div className="hidden gap-3 text-xs font-medium text-muted-foreground sm:grid sm:grid-cols-[7rem_8rem_8rem_8rem_1fr]">
          <span>Monat</span>
          <span>Ziel (netto, €)</span>
          <span>Korrektur (€)</span>
          <span>Marketing (€)</span>
          <span>Notiz</span>
        </div>
        {zeilen.map((z) => (
          <fieldset key={z.monat} className="grid grid-cols-2 gap-2 rounded-xl border p-3 sm:grid-cols-[7rem_8rem_8rem_8rem_1fr] sm:items-center sm:gap-3 sm:rounded-none sm:border-0 sm:p-0">
            <legend className="sr-only">{MONATE[z.monat - 1]}</legend>
            <span className="col-span-2 text-sm font-medium sm:col-span-1">{MONATE[z.monat - 1]}</span>
            <label className="grid gap-1 text-xs text-muted-foreground sm:block">
              <span className="sm:sr-only">Ziel (netto, €)</span>
              <Input name={`ziel-${z.monat}`} defaultValue={z.ziel} inputMode="decimal" className="h-10 text-right tabular-nums" placeholder="0" />
            </label>
            <label className="grid gap-1 text-xs text-muted-foreground sm:block">
              <span className="sm:sr-only">Korrektur (€)</span>
              <Input name={`korrektur-${z.monat}`} defaultValue={z.korrektur} className="h-10 text-right tabular-nums" placeholder="0" />
            </label>
            <label className="grid gap-1 text-xs text-muted-foreground sm:block">
              <span className="sm:sr-only">Marketing (€)</span>
              <Input name={`marketing-${z.monat}`} defaultValue={z.marketing} inputMode="decimal" className="h-10 text-right tabular-nums" placeholder="0" />
            </label>
            <label className="col-span-2 grid gap-1 text-xs text-muted-foreground sm:col-span-1 sm:block">
              <span className="sm:sr-only">Notiz</span>
              <Input name={`notiz-${z.monat}`} defaultValue={z.notiz} maxLength={300} className="h-10" placeholder={z.monat === 12 ? "z. B. Weihnachtsmarkt bar" : "Notiz"} />
            </label>
          </fieldset>
        ))}
      </div>

      {stand.fehler && <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{stand.fehler}</p>}

      <div className="flex gap-2">
        <Button type="submit" className="h-10 px-4" disabled={laeuft}>
          {laeuft ? "Speichert …" : "Speichern"}
        </Button>
        <Button variant="ghost" className="h-10 px-4" nativeButton={false} render={<Link href={`/ziele?jahr=${jahr}`} />}>
          Abbrechen
        </Button>
      </div>
    </form>
  );
}
