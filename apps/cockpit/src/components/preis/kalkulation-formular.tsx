"use client";

import { startTransition, useActionState, useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { type KalkulationStand, kalkulationSpeichern } from "@/app/(cockpit)/einstellungen/kalkulation-actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { centZuEingabe, centZuEuro, euroZuCent } from "@/lib/auftrag/geld";
import { type Kalkulation, stundensatz } from "@/lib/preis/kalkulation";

/** Arbeitswochen pro Jahr nach Urlaub, Feiertagen und Krankheit */
const WOCHEN = 46;

export function KalkulationFormular({ werte }: { werte: Kalkulation }) {
  const [stand, ausfuehren, laeuft] = useActionState<KalkulationStand, FormData>(kalkulationSpeichern, {});
  const [fix, setFix] = useState(centZuEingabe(werte.fixkostenCent));
  const [privat, setPrivat] = useState(centZuEingabe(werte.privatCent));
  const [stunden, setStunden] = useState(String(werte.stundenProJahr));
  const [aufschlag, setAufschlag] = useState(String(werte.aufschlagProzent));

  const k: Kalkulation = {
    fixkostenCent: euroZuCent(fix) || 0,
    privatCent: euroZuCent(privat) || 0,
    stundenProJahr: Number(stunden.replace(/\./g, "")) || 0,
    aufschlagProzent: Number(aufschlag) || 0,
  };
  const satz = stundensatz(k);
  const proWoche = k.stundenProJahr / WOCHEN;

  return (
    <form
      id="kalkulation"
      className="grid max-w-2xl scroll-mt-6 gap-4 rounded-2xl bg-card p-4 ring-1 ring-border md:p-5"
      onSubmit={(e) => {
        e.preventDefault();
        const daten = new FormData(e.currentTarget);
        startTransition(() => ausfuehren(daten));
      }}
    >
      <div>
        <h2 className="text-sm font-semibold">Stundensatz (aus deiner Finanzplanung)</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Was Gravaix im Jahr erwirtschaften muss, geteilt durch die Stunden, die du direkt an Aufträgen arbeitest. Der Rechner warnt, wenn ein Preis darunter liegt.
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="grid gap-1.5">
          <Label htmlFor="fixkosten">Betriebskosten pro Jahr (€)</Label>
          <Input id="fixkosten" name="fixkosten" inputMode="decimal" value={fix} onChange={(e) => setFix(e.target.value)} className="h-10" />
          <p className="text-xs text-muted-foreground">Rentabilitätsplan: Aufwendungen + betriebliche Steuern, ohne Material</p>
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="privat">Privatbedarf pro Jahr (€)</Label>
          <Input id="privat" name="privat" inputMode="decimal" value={privat} onChange={(e) => setPrivat(e.target.value)} className="h-10" />
          <p className="text-xs text-muted-foreground">Lebenshaltung, Miete, Krankenkasse, Rente, Einkommensteuer, Rücklage</p>
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="stunden">Stunden an Aufträgen pro Jahr</Label>
          <Input id="stunden" name="stunden" inputMode="numeric" value={stunden} onChange={(e) => setStunden(e.target.value)} className="h-10" />
          <p className="text-xs text-muted-foreground">
            ≈ {proWoche.toLocaleString("de-DE", { maximumFractionDigits: 1 })} Std. pro Woche bei {WOCHEN} Arbeitswochen. Ohne Mails, Buchhaltung, Einkauf.
          </p>
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="aufschlag">Gewinnaufschlag (%)</Label>
          <Input id="aufschlag" name="aufschlag" inputMode="numeric" value={aufschlag} onChange={(e) => setAufschlag(e.target.value)} className="h-10" />
          <p className="text-xs text-muted-foreground">Puffer für Risiko und Investitionen, z. B. 10</p>
        </div>
      </div>

      <p className="rounded-xl bg-brand/12 px-3 py-2.5 text-sm">
        Dein Mindest-Stundensatz: <span className="text-lg font-semibold text-brand tabular-nums">{satz > 0 ? centZuEuro(satz) : "–"}</span>
        <span className="block text-xs text-muted-foreground">
          {centZuEuro(k.fixkostenCent + k.privatCent)} im Jahr ÷ {k.stundenProJahr.toLocaleString("de-DE")} Std.
          {k.aufschlagProzent > 0 && ` + ${k.aufschlagProzent} %`}
        </span>
      </p>

      {stand.fehler && (
        <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {stand.fehler}
        </p>
      )}
      {stand.gespeichert && !laeuft && (
        <p role="status" className="flex items-center gap-2 rounded-xl bg-ton-gruen/12 px-3 py-2.5 text-sm text-ton-gruen">
          <CheckCircle2 className="size-4 shrink-0" /> Gespeichert – Rechner und Preisliste rechnen ab sofort damit.
        </p>
      )}
      <div>
        <Button type="submit" disabled={laeuft} className="h-10 px-4">
          {laeuft ? "Speichert …" : "Stundensatz speichern"}
        </Button>
      </div>
    </form>
  );
}
