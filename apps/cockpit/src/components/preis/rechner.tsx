"use client";

import Link from "next/link";
import { useState } from "react";
import { ClipboardPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { centZuEuro } from "@/lib/auftrag/geld";
import { STEUER_OPTIONEN, preisRechnung, satzAusText } from "@/lib/auftrag/steuer";
import { type Posten, PREIS_ARTEN, type Staffel, kalkulation } from "@/lib/preis/rechnen";
import { cn } from "@/lib/utils";

/** Ziel aus dem Geschäftsplan: Material höchstens 20 % vom Umsatz. */
const MATERIAL_PLAN = 20;

function dauer(minuten: number) {
  if (minuten < 60) return `${Math.round(minuten)} Min.`;
  return `${(minuten / 60).toLocaleString("de-DE", { maximumFractionDigits: 1 })} Std.`;
}

export function Rechner({
  posten,
  staffeln,
  steuer: steuerStart,
  stundensatzCent,
}: {
  posten: Posten[];
  staffeln: Staffel[];
  steuer: string;
  stundensatzCent: number;
}) {
  const [menge, setMenge] = useState("50");
  const [rohling, setRohling] = useState<number | "">(posten.find((p) => p.art === "ROHLING")?.id ?? "");
  const [gewaehlt, setGewaehlt] = useState<Set<number>>(
    () => new Set(posten.filter((p) => p.art === "GRAVUR").slice(0, 1).concat(posten.filter((p) => p.art === "EINRICHTUNG").slice(0, 1)).map((p) => p.id)),
  );
  const [steuer, setSteuer] = useState(steuerStart);

  const n = Math.max(1, Math.min(100_000, Math.floor(Number(menge)) || 1));
  const auswahl = posten.filter((p) => p.id === rohling || gewaehlt.has(p.id));
  const k = kalkulation(n, auswahl, staffeln, stundensatzCent);
  const zuBillig = k.minuten > 0 && k.netto < k.mindestpreis;
  const satz = satzAusText(steuer) ?? null;
  const endpreis = preisRechnung(k.netto, satz);
  const naechste = staffeln.filter((s) => s.abMenge > n).sort((a, b) => a.abMenge - b.abMenge)[0];

  const umschalten = (id: number) =>
    setGewaehlt((alt) => {
      const neu = new Set(alt);
      if (neu.has(id)) neu.delete(id);
      else neu.add(id);
      return neu;
    });

  const rohlingName = posten.find((p) => p.id === rohling)?.name;
  const extras = auswahl.filter((p) => p.art !== "ROHLING");
  const auftragLink = (() => {
    const q = new URLSearchParams({
      titel: `${n}× ${rohlingName ?? "Gravur auf Kundenware"}`,
      menge: String(n),
      preis: String(k.netto),
      material: String(k.material),
      steuer,
      notizen: [
        "Kalkulation aus dem Rechner:",
        ...auswahl.map((p) => `- ${p.name}: ${centZuEuro(p.preisCent)}${p.einmalig ? " einmalig" : " je Stück"}`),
        k.rabatt ? `- Mengenrabatt ${k.rabatt} % auf Stückpreise` : "",
      ]
        .filter(Boolean)
        .join("\n"),
    });
    if (rohlingName) q.set("produkt", rohlingName);
    if (extras.some((p) => p.art === "GRAVUR")) q.set("gravur", extras.filter((p) => p.art === "GRAVUR").map((p) => p.name).join(", "));
    return `/auftraege/neu?${q}`;
  })();

  return (
    <div className="grid gap-6 pb-16 lg:grid-cols-[minmax(0,1fr)_22rem] lg:pb-0">
      {/* Am Handy: Ergebnis immer sichtbar über der Navigation */}
      <a
        href="#ergebnis"
        className={cn(
          "fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom)+4rem)] z-30 flex items-center justify-between rounded-xl px-4 py-2.5 text-sm font-medium shadow-lg md:hidden",
          zuBillig ? "bg-ton-rot text-white" : "bg-brand text-brand-foreground",
        )}
      >
        <span>
          {n} Stück · {centZuEuro(k.stueckPreis)}/Stk.{zuBillig && " · zu billig"}
        </span>
        <span className="text-base font-semibold tabular-nums">{centZuEuro(endpreis.brutto)}</span>
      </a>
      <div className="grid content-start gap-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-1.5">
            <Label htmlFor="menge">Stückzahl</Label>
            <Input id="menge" inputMode="numeric" value={menge} onChange={(e) => setMenge(e.target.value)} className="h-10" />
          </div>
          <div className="grid min-w-0 gap-1.5">
            <Label htmlFor="rohling">Rohling</Label>
            <select
              id="rohling"
              value={rohling}
              onChange={(e) => setRohling(e.target.value ? Number(e.target.value) : "")}
              className="h-10 w-full min-w-0 rounded-lg border bg-background px-3 text-sm"
            >
              <option value="">Kein Rohling (Kunde bringt Ware)</option>
              {posten
                .filter((p) => p.art === "ROHLING")
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} – {centZuEuro(p.preisCent)}
                  </option>
                ))}
            </select>
          </div>
        </div>

        {PREIS_ARTEN.filter((a) => a.art !== "ROHLING").map((art) => {
          const liste = posten.filter((p) => p.art === art.art);
          if (!liste.length) return null;
          return (
            <fieldset key={art.art} className="grid gap-2">
              <legend className="mb-1.5 text-sm font-medium">{art.name}</legend>
              {liste.map((p) => (
                <label
                  key={p.id}
                  className={cn(
                    "flex cursor-pointer items-center gap-3 rounded-xl bg-card px-3 py-2.5 text-sm ring-1 ring-border",
                    gewaehlt.has(p.id) && "ring-brand/60",
                  )}
                >
                  <input type="checkbox" checked={gewaehlt.has(p.id)} onChange={() => umschalten(p.id)} className="size-4" />
                  <span className="min-w-0 flex-1">{p.name}</span>
                  <span className="shrink-0 text-xs text-muted-foreground">{p.einmalig ? "einmalig" : "je Stück"}</span>
                  <span className="w-20 shrink-0 text-right font-medium tabular-nums">{centZuEuro(p.preisCent)}</span>
                </label>
              ))}
            </fieldset>
          );
        })}
      </div>

      <aside id="ergebnis" className="grid scroll-mt-20 content-start gap-4 rounded-2xl bg-card p-4 ring-1 ring-border lg:sticky lg:top-6">
        <dl className="grid gap-1.5 text-sm tabular-nums">
          <div className="flex justify-between">
            <dt className="text-muted-foreground">Stückpreis laut Liste</dt>
            <dd>{centZuEuro(k.stueckListe)}</dd>
          </div>
          {k.rabatt > 0 && (
            <div className="flex justify-between text-ton-gruen">
              <dt>Mengenrabatt {k.rabatt} %</dt>
              <dd>−{centZuEuro(k.stueckListe - k.stueckPreis)}</dd>
            </div>
          )}
          <div className="flex justify-between font-medium">
            <dt>Stückpreis</dt>
            <dd>{centZuEuro(k.stueckPreis)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-muted-foreground">× {n} Stück</dt>
            <dd>{centZuEuro(k.stueckPreis * n)}</dd>
          </div>
          {k.einmalSumme > 0 && (
            <div className="flex justify-between">
              <dt className="text-muted-foreground">+ einmalig</dt>
              <dd>{centZuEuro(k.einmalSumme)}</dd>
            </div>
          )}
          <div className="mt-1 flex justify-between border-t pt-2 text-base font-semibold">
            <dt>Gesamt netto</dt>
            <dd>{centZuEuro(k.netto)}</dd>
          </div>
        </dl>

        <div className="grid gap-1.5">
          <select value={steuer} onChange={(e) => setSteuer(e.target.value)} aria-label="MwSt." className="h-9 rounded-lg border bg-background px-3 text-sm">
            {STEUER_OPTIONEN.map((o) => (
              <option key={o.wert} value={o.wert}>
                {o.name}
              </option>
            ))}
          </select>
          <p className="text-sm tabular-nums">
            {satz === null ? (
              <>
                Endpreis <span className="text-lg font-semibold text-brand">{centZuEuro(endpreis.brutto)}</span>
              </>
            ) : (
              <>
                + {centZuEuro(endpreis.mwst)} MwSt. = <span className="text-lg font-semibold text-brand">{centZuEuro(endpreis.brutto)}</span>
              </>
            )}
            <span className="block text-xs text-muted-foreground">{centZuEuro(Math.round(endpreis.brutto / n))} je Stück inkl. allem</span>
          </p>
        </div>

        <dl className="grid gap-1.5 border-t pt-3 text-sm tabular-nums">
          <div className="flex justify-between">
            <dt className="text-muted-foreground">Material / Einkauf</dt>
            <dd>{centZuEuro(k.material)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-muted-foreground">Rohertrag</dt>
            <dd className="font-medium">{centZuEuro(k.rohertrag)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-muted-foreground">Materialquote (Plan ≤ {MATERIAL_PLAN} %)</dt>
            <dd className={cn("font-medium", k.materialQuote > MATERIAL_PLAN ? "text-ton-rot" : "text-ton-gruen")}>{k.materialQuote} %</dd>
          </div>
        </dl>

        {k.minuten > 0 ? (
          <div className={cn("grid gap-1.5 rounded-lg px-3 py-2.5 text-sm tabular-nums", zuBillig ? "bg-ton-rot/12" : "bg-ton-gruen/12")}>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Arbeitszeit ca.</span>
              <span>{dauer(k.minuten)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Mindestpreis laut Finanzplan</span>
              <span className="font-medium">{centZuEuro(k.mindestpreis)}</span>
            </div>
            <div className={cn("flex justify-between font-medium", zuBillig ? "text-ton-rot" : "text-ton-gruen")}>
              <span>Du verdienst pro Stunde</span>
              <span>{k.proStunde === null ? "–" : centZuEuro(k.proStunde)}</span>
            </div>
            <p className={cn("text-xs", zuBillig ? "text-ton-rot" : "text-muted-foreground")}>
              {zuBillig
                ? `Zu billig: ${centZuEuro(k.mindestpreis - k.netto)} unter deinem Stundensatz von ${centZuEuro(stundensatzCent)}.`
                : `Dein Stundensatz laut Finanzplan: ${centZuEuro(stundensatzCent)}.`}
            </p>
          </div>
        ) : (
          k.netto > 0 && (
            <p className="text-xs text-muted-foreground">
              Für den Mindestpreis fehlen Arbeitszeiten – trag bei den Posten in der Preisliste „Minuten“ ein.
            </p>
          )
        )}

        {naechste && (
          <p className="rounded-lg bg-ton-blau/12 px-3 py-2 text-xs text-ton-blau">
            Ab {naechste.abMenge} Stück gibt es {naechste.rabattProzent} % Mengenrabatt.
          </p>
        )}

        <Button className="h-10" nativeButton={false} render={<Link href={auftragLink} />} disabled={k.netto === 0}>
          <ClipboardPlus /> Als Auftrag anlegen
        </Button>
        <p className="text-xs text-muted-foreground">Danach im Auftrag „Neues Angebot“ – Preis und Material sind übernommen.</p>
      </aside>
    </div>
  );
}
