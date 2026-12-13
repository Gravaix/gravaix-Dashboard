"use client";

import Link from "next/link";
import { startTransition, useActionState } from "react";
import { Trash2 } from "lucide-react";
import { type PreisStand, preisLoeschen, preisSpeichern } from "@/app/(cockpit)/preise/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PREIS_ARTEN } from "@/lib/preis/rechnen";

export type PreisWerte = { id?: number; name: string; art: string; preis: string; einkauf: string; einmalig: boolean; minuten: string; notiz: string };

export function PreisFormular({ werte }: { werte: PreisWerte }) {
  const [stand, ausfuehren, laeuft] = useActionState<PreisStand, FormData>(preisSpeichern, {});
  return (
    <div className="max-w-xl">
      <form
        className="grid gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          const daten = new FormData(e.currentTarget);
          startTransition(() => ausfuehren(daten));
        }}
      >
        {werte.id && <input type="hidden" name="id" value={werte.id} />}
        <div className="grid gap-1.5">
          <Label htmlFor="name">Bezeichnung</Label>
          <Input id="name" name="name" defaultValue={werte.name} required autoFocus={!werte.id} className="h-10" placeholder="z. B. Lasergravur Logo einseitig" />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="art">Art</Label>
          <select id="art" name="art" defaultValue={werte.art} className="h-10 rounded-lg border bg-background px-3 text-sm">
            {PREIS_ARTEN.map((a) => (
              <option key={a.art} value={a.art}>
                {a.name}
              </option>
            ))}
          </select>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-1.5">
            <Label htmlFor="preis">Verkaufspreis netto (€)</Label>
            <Input id="preis" name="preis" inputMode="decimal" defaultValue={werte.preis} required className="h-10" placeholder="3,50" />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="einkauf">Einkaufspreis netto (€)</Label>
            <Input id="einkauf" name="einkauf" inputMode="decimal" defaultValue={werte.einkauf} className="h-10" placeholder="optional" />
          </div>
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="minuten">Deine Arbeitszeit (Minuten)</Label>
          <Input id="minuten" name="minuten" inputMode="decimal" defaultValue={werte.minuten} className="h-10 sm:w-40" placeholder="z. B. 2,5" />
          <p className="text-xs text-muted-foreground">
            Je Stück, bei „einmalig“ je Auftrag: Einlegen, Lasern, Prüfen. Daraus rechnet der Rechner den Mindestpreis.
          </p>
        </div>
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" name="einmalig" defaultChecked={werte.einmalig} className="mt-0.5 size-4" />
          <span>
            Einmalig je Auftrag (z. B. Einrichtung, Versand)
            <span className="block text-xs text-muted-foreground">Sonst wird der Preis mit der Stückzahl malgenommen und bekommt den Mengenrabatt.</span>
          </span>
        </label>
        <div className="grid gap-1.5">
          <Label htmlFor="notiz">Notiz</Label>
          <Input id="notiz" name="notiz" defaultValue={werte.notiz} className="h-10" placeholder="z. B. Lieferant, Artikelnummer" />
        </div>
        {stand.fehler && (
          <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {stand.fehler}
          </p>
        )}
        <div className="flex gap-2">
          <Button type="submit" disabled={laeuft} className="h-10 px-4">
            {laeuft ? "Speichert …" : "Speichern"}
          </Button>
          <Button type="button" variant="ghost" className="h-10" nativeButton={false} render={<Link href="/preise" />}>
            Abbrechen
          </Button>
        </div>
      </form>
      {werte.id && (
        <form
          action={preisLoeschen}
          onSubmit={(e) => {
            if (!confirm(`„${werte.name}“ aus der Preisliste löschen?`)) e.preventDefault();
          }}
          className="mt-10 border-t pt-6"
        >
          <input type="hidden" name="id" value={werte.id} />
          <Button type="submit" variant="destructive" className="h-10 px-4">
            <Trash2 /> Aus Preisliste löschen
          </Button>
        </form>
      )}
    </div>
  );
}
