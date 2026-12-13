"use client";

import Link from "next/link";
import { startTransition, useActionState } from "react";
import type { LagerStand } from "@/app/(cockpit)/lager/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { KATEGORIEN } from "@/lib/lager/kategorien";

export type ArtikelWerte = {
  id?: number;
  name: string;
  kategorie: string;
  einheit: string;
  bestand: string;
  mindestbestand: string;
  lieferant: string;
  bestellLink: string;
  notiz: string;
};

/** Lagerartikel anlegen oder ändern. Den Bestand gibt es nur beim Anlegen – danach wird gebucht. */
export function ArtikelFormular({ aktion, werte }: { aktion: (vorher: LagerStand, form: FormData) => Promise<LagerStand>; werte: ArtikelWerte }) {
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
      <label className={feld}>
        Name
        <Input name="name" defaultValue={werte.name} required maxLength={120} className="h-10" placeholder="z. B. Schiefer-Untersetzer rund 10 cm" />
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className={feld}>
          Kategorie
          <select name="kategorie" defaultValue={werte.kategorie} className="h-10 rounded-lg border bg-background px-3 text-sm font-normal">
            {KATEGORIEN.map((k) => (
              <option key={k.wert} value={k.wert}>
                {k.name}
              </option>
            ))}
          </select>
        </label>
        <label className={feld}>
          Einheit
          <Input name="einheit" defaultValue={werte.einheit} maxLength={30} className="h-10" placeholder="Stück" />
        </label>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {!werte.id && (
          <label className={feld}>
            Bestand jetzt
            <Input name="bestand" defaultValue={werte.bestand} inputMode="numeric" className="h-10 text-right tabular-nums" placeholder="0" />
          </label>
        )}
        <label className={feld}>
          Mindestbestand
          <Input name="mindestbestand" defaultValue={werte.mindestbestand} inputMode="numeric" className="h-10 text-right tabular-nums" placeholder="0" />
          <span className="text-xs font-normal text-muted-foreground">Ab dieser Menge erscheint der Artikel unter „Nachbestellen“. 0 = keine Warnung.</span>
        </label>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className={feld}>
          Lieferant (optional)
          <Input name="lieferant" defaultValue={werte.lieferant} maxLength={120} className="h-10" />
        </label>
        <label className={feld}>
          Bestell-Link (optional)
          <Input name="bestellLink" type="url" defaultValue={werte.bestellLink} maxLength={500} className="h-10" placeholder="https://…" />
        </label>
      </div>
      <label className={feld}>
        Notiz
        <textarea name="notiz" defaultValue={werte.notiz} maxLength={1000} rows={2} className="rounded-lg border bg-background px-3 py-2 text-sm font-normal" />
      </label>

      {stand.fehler && <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{stand.fehler}</p>}

      <div className="flex gap-2">
        <Button type="submit" className="h-10 px-4" disabled={laeuft}>
          {laeuft ? "Speichert …" : werte.id ? "Speichern" : "Anlegen"}
        </Button>
        <Button variant="ghost" className="h-10 px-4" nativeButton={false} render={<Link href={werte.id ? `/lager/${werte.id}` : "/lager"} />}>
          Abbrechen
        </Button>
      </div>
    </form>
  );
}
