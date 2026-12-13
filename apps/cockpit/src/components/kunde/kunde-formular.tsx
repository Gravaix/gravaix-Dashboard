"use client";

import Link from "next/link";
import { startTransition, useActionState } from "react";
import { CheckCircle2 } from "lucide-react";
import { type KundeStand, kundeSpeichern } from "@/app/(cockpit)/kunden/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export type KundeWerte = {
  id?: number;
  name: string;
  ansprechpartner: string;
  email: string;
  telefon: string;
  anschrift: string;
  notizen: string;
};

const TEXTFELD =
  "w-full rounded-lg border border-input bg-transparent px-3 py-2 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm dark:bg-input/30";

export function KundeFormular({ werte }: { werte: KundeWerte }) {
  const [stand, ausfuehren, laeuft] = useActionState<KundeStand, FormData>(kundeSpeichern, {});

  return (
    <form
      className="grid gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        const daten = new FormData(e.currentTarget);
        startTransition(() => ausfuehren(daten));
      }}
    >
      {werte.id && <input type="hidden" name="id" value={werte.id} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="grid gap-1.5">
          <Label htmlFor="name">Name / Firma</Label>
          <Input id="name" name="name" defaultValue={werte.name} required autoFocus={!werte.id} className="h-10" />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="ansprechpartner">Ansprechpartner</Label>
          <Input id="ansprechpartner" name="ansprechpartner" defaultValue={werte.ansprechpartner} className="h-10" placeholder="z. B. Frau Müller" />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="email">E-Mail</Label>
          <Input id="email" name="email" type="email" defaultValue={werte.email} className="h-10" />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="telefon">Telefon</Label>
          <Input id="telefon" name="telefon" type="tel" defaultValue={werte.telefon} className="h-10" />
        </div>
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="anschrift">Anschrift</Label>
        <textarea
          id="anschrift"
          name="anschrift"
          defaultValue={werte.anschrift}
          rows={3}
          className={TEXTFELD}
          placeholder={"Musterstraße 1\n52062 Aachen"}
        />
        <p className="text-xs text-muted-foreground">Wird in neue Angebote übernommen.</p>
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="notizen">Notizen</Label>
        <textarea
          id="notizen"
          name="notizen"
          defaultValue={werte.notizen}
          rows={4}
          className={TEXTFELD}
          placeholder="Vorlieben, Logo-Farben, Rabatt, Rechnungsadresse …"
        />
      </div>

      {stand.fehler && (
        <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {stand.fehler}
        </p>
      )}
      {stand.gespeichert && !laeuft && (
        <p role="status" className="flex items-center gap-2 rounded-xl bg-ton-gruen/12 px-3 py-2.5 text-sm text-ton-gruen">
          <CheckCircle2 className="size-4 shrink-0" /> Gespeichert.
        </p>
      )}
      <div className="flex gap-2">
        <Button type="submit" disabled={laeuft} className="h-10 px-4">
          {laeuft ? "Speichert …" : werte.id ? "Speichern" : "Kunde anlegen"}
        </Button>
        <Button type="button" variant="ghost" className="h-10" nativeButton={false} render={<Link href="/kunden" />}>
          {werte.id ? "Zur Liste" : "Abbrechen"}
        </Button>
      </div>
    </form>
  );
}
