"use client";

import { startTransition, useActionState } from "react";
import { CheckCircle2 } from "lucide-react";
import { type FirmaStand, firmendatenSpeichern } from "@/app/(cockpit)/einstellungen/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Firma } from "@/lib/angebot/firma";

type Feld = { name: keyof Firma; label: string; platzhalter?: string; typ?: string };

const GRUPPEN: { titel: string; felder: Feld[] }[] = [
  {
    titel: "Firma",
    felder: [
      { name: "name", label: "Firmenname" },
      { name: "inhaber", label: "Inhaber", platzhalter: "Vor- und Nachname" },
      { name: "strasse", label: "Straße und Hausnummer" },
      { name: "plzOrt", label: "PLZ und Ort", platzhalter: "52062 Aachen" },
    ],
  },
  {
    titel: "Kontakt",
    felder: [
      { name: "telefon", label: "Telefon", typ: "tel" },
      { name: "email", label: "E-Mail", typ: "email" },
      { name: "web", label: "Website", platzhalter: "gravaix.de" },
    ],
  },
  {
    titel: "Bank und Steuer",
    felder: [
      { name: "bank", label: "Bank" },
      { name: "iban", label: "IBAN" },
      { name: "bic", label: "BIC" },
      { name: "steuernummer", label: "Steuernummer", platzhalter: "vom Finanzamt" },
      { name: "ustId", label: "USt-IdNr.", platzhalter: "DE… (falls vorhanden)" },
    ],
  },
];

export function FirmaFormular({ werte }: { werte: Firma }) {
  const [stand, ausfuehren, laeuft] = useActionState<FirmaStand, FormData>(firmendatenSpeichern, {});

  return (
    <form
      className="grid max-w-2xl gap-6"
      onSubmit={(e) => {
        e.preventDefault();
        const daten = new FormData(e.currentTarget);
        startTransition(() => ausfuehren(daten));
      }}
    >
      {GRUPPEN.map((g) => (
        <fieldset key={g.titel} className="grid gap-4 rounded-2xl bg-card p-4 ring-1 ring-border md:p-5">
          <legend className="sr-only">{g.titel}</legend>
          <h2 className="text-sm font-semibold">{g.titel}</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {g.felder.map((f) => (
              <div key={f.name} className="grid gap-1.5">
                <Label htmlFor={f.name}>{f.label}</Label>
                <Input id={f.name} name={f.name} type={f.typ ?? "text"} defaultValue={werte[f.name]} placeholder={f.platzhalter} className="h-10" />
              </div>
            ))}
          </div>
        </fieldset>
      ))}

      {stand.fehler && (
        <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {stand.fehler}
        </p>
      )}
      {stand.gespeichert && !laeuft && (
        <p role="status" className="flex items-center gap-2 rounded-xl bg-ton-gruen/12 px-3 py-2.5 text-sm text-ton-gruen">
          <CheckCircle2 className="size-4 shrink-0" /> Gespeichert – gilt ab sofort für alle Angebote.
        </p>
      )}
      <div>
        <Button type="submit" disabled={laeuft} className="h-10 px-4">
          {laeuft ? "Speichert …" : "Speichern"}
        </Button>
      </div>
    </form>
  );
}
