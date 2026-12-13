"use client";

import Link from "next/link";
import { startTransition, useActionState, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { type AngebotStand, angebotSpeichern } from "@/app/(cockpit)/angebote/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MAX_POSITIONEN, angebotSummen, mengeAusText } from "@/lib/angebot/angebot";
import { centZuEingabe, centZuEuro, euroZuCent } from "@/lib/auftrag/geld";
import { KLEINUNTERNEHMER_BIS, STEUER_OPTIONEN, satzAusText } from "@/lib/auftrag/steuer";

/** Eine Zeile im Formular – Menge und Preis als Text, wie eingetippt. */
export type PositionEingabe = { text: string; menge: string; einzel: string };

export type AngebotWerte = {
  id?: number;
  auftragId?: number;
  kunde: string;
  kundeAdresse: string;
  datum: string;
  gueltigBis: string;
  steuer: string;
  positionen: PositionEingabe[];
  einleitung: string;
  schluss: string;
};

const FELD = "h-10";
const TEXTFELD =
  "w-full rounded-lg border border-input bg-transparent px-3 py-2 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm dark:bg-input/30";
const LEER: PositionEingabe = { text: "", menge: "1", einzel: "" };

/** Netto-Summe einer Zeile in Cent, null solange Menge oder Preis unvollständig sind. */
function zeilenCent(p: PositionEingabe) {
  const menge = mengeAusText(p.menge);
  const einzel = euroZuCent(p.einzel);
  return menge === null || einzel === null || Number.isNaN(einzel) ? null : Math.round(menge * einzel);
}

/** Posten aus der Preisliste zum Einfügen ins Angebot */
export type ListenPosten = { id: number; name: string; preisCent: number; einmalig: boolean };

export function AngebotFormular({ werte, abbrechen, preisliste = [] }: { werte: AngebotWerte; abbrechen: string; preisliste?: ListenPosten[] }) {
  const [stand, ausfuehren, laeuft] = useActionState<AngebotStand, FormData>(angebotSpeichern, {});
  const [positionen, setPositionen] = useState<PositionEingabe[]>(werte.positionen.length ? werte.positionen : [LEER]);
  const [steuer, setSteuer] = useState(werte.steuer);
  const [gueltigBis, setGueltigBis] = useState(werte.gueltigBis);

  const satz = satzAusText(steuer) ?? null;
  const summen = angebotSummen(
    positionen.map((p) => ({ text: p.text, menge: 1, einzelCent: zeilenCent(p) ?? 0 })),
    satz,
  );
  const aendern = (i: number, teil: Partial<PositionEingabe>) =>
    setPositionen((alt) => alt.map((p, j) => (j === i ? { ...p, ...teil } : p)));

  return (
    <form
      className="grid max-w-3xl gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        const daten = new FormData(e.currentTarget);
        daten.set("positionen", JSON.stringify(positionen));
        startTransition(() => ausfuehren(daten));
      }}
    >
      {werte.id && <input type="hidden" name="id" value={werte.id} />}
      {werte.auftragId && <input type="hidden" name="auftragId" value={werte.auftragId} />}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="grid gap-1.5">
          <Label htmlFor="kunde">Kunde</Label>
          <Input id="kunde" name="kunde" defaultValue={werte.kunde} required className={FELD} placeholder="Firma oder Name" />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="steuer">MwSt.</Label>
          <select
            id="steuer"
            name="steuer"
            value={steuer}
            onChange={(e) => setSteuer(e.target.value)}
            className="h-10 rounded-lg border bg-background px-3 text-sm"
          >
            {STEUER_OPTIONEN.map((o) => (
              <option key={o.wert} value={o.wert}>
                {o.name}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="kundeAdresse">Anschrift</Label>
        <textarea
          id="kundeAdresse"
          name="kundeAdresse"
          defaultValue={werte.kundeAdresse}
          rows={3}
          className={TEXTFELD}
          placeholder={"z. Hd. Frau Muster\nMusterstraße 1\n52062 Aachen"}
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="grid gap-1.5">
          <Label htmlFor="datum">Datum</Label>
          <Input id="datum" name="datum" type="date" defaultValue={werte.datum} required className={FELD} />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="gueltigBis">Gültig bis</Label>
          <Input
            id="gueltigBis"
            name="gueltigBis"
            type="date"
            value={gueltigBis}
            onChange={(e) => setGueltigBis(e.target.value)}
            required
            className={FELD}
          />
        </div>
      </div>
      {satz === null && gueltigBis > KLEINUNTERNEHMER_BIS && (
        <p className="-mt-2 rounded-lg bg-ton-gold/12 px-3 py-2 text-sm text-ton-gold">
          Das Angebot gilt bis ins neue Jahr. Wird erst ab dem 01.01.2027 geliefert, fallen 19 % MwSt. an – dann oben „19 % MwSt.“
          wählen oder „Gültig bis“ auf spätestens 31.12.2026 setzen.
        </p>
      )}
      <div className="grid gap-1.5">
        <Label htmlFor="einleitung">Text vor den Positionen</Label>
        <textarea id="einleitung" name="einleitung" defaultValue={werte.einleitung} rows={3} className={TEXTFELD} />
      </div>

      <fieldset className="grid gap-3">
        <legend className="mb-1.5 text-sm font-medium">Positionen (Preise netto)</legend>
        {positionen.map((p, i) => {
          const cent = zeilenCent(p);
          return (
            <div key={i} className="grid gap-2 rounded-xl bg-card p-3 ring-1 ring-border">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-muted-foreground">Position {i + 1}</span>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Position ${i + 1} entfernen`}
                  disabled={positionen.length === 1}
                  onClick={() => setPositionen((alt) => alt.filter((_, j) => j !== i))}
                >
                  <Trash2 />
                </Button>
              </div>
              <textarea
                aria-label={`Beschreibung Position ${i + 1}`}
                value={p.text}
                onChange={(e) => aendern(i, { text: e.target.value })}
                rows={2}
                className={TEXTFELD}
                placeholder="z. B. Kugelschreiber Metall, Lasergravur Logo einseitig"
              />
              <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)_auto] items-center gap-x-2 gap-y-1">
                <span className="text-xs text-muted-foreground">Menge</span>
                <span className="text-xs text-muted-foreground">Einzelpreis netto (€)</span>
                <span className="text-right text-xs text-muted-foreground">Gesamt</span>
                <Input
                  aria-label={`Menge Position ${i + 1}`}
                  inputMode="decimal"
                  value={p.menge}
                  onChange={(e) => aendern(i, { menge: e.target.value })}
                  className={FELD}
                  placeholder="1"
                />
                <Input
                  aria-label={`Einzelpreis Position ${i + 1}`}
                  inputMode="decimal"
                  value={p.einzel}
                  onChange={(e) => aendern(i, { einzel: e.target.value })}
                  className={FELD}
                  placeholder="0,00"
                />
                <span className="min-w-20 text-right text-sm font-medium tabular-nums">{cent === null ? "–" : centZuEuro(cent)}</span>
              </div>
            </div>
          );
        })}
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={positionen.length >= MAX_POSITIONEN}
            onClick={() => setPositionen((alt) => [...alt, LEER])}
          >
            <Plus />
            Position hinzufügen
          </Button>
          {preisliste.length > 0 && (
            <select
              aria-label="Position aus der Preisliste"
              value=""
              disabled={positionen.length >= MAX_POSITIONEN}
              onChange={(e) => {
                const p = preisliste.find((x) => String(x.id) === e.target.value);
                if (!p) return;
                // Stückpreise mit der Menge der ersten Position, Einmaliges mit 1
                const menge = p.einmalig ? "1" : positionen[0]?.menge || "1";
                const neu = { text: p.name, menge, einzel: centZuEingabe(p.preisCent) };
                setPositionen((alt) => (alt.length === 1 && !alt[0].text && !alt[0].einzel ? [neu] : [...alt, neu]));
              }}
              className="h-8 max-w-full rounded-lg border bg-background px-2 text-sm"
            >
              <option value="">Aus Preisliste …</option>
              {preisliste.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} – {centZuEuro(p.preisCent)}
                  {p.einmalig ? " (einmalig)" : ""}
                </option>
              ))}
            </select>
          )}
        </div>
      </fieldset>

      <div className="grid justify-end gap-1 text-right text-sm tabular-nums">
        {satz === null ? (
          <>
            <p className="text-base font-semibold">Gesamt {centZuEuro(summen.brutto)}</p>
            <p className="text-xs text-muted-foreground">Kleinunternehmer – keine MwSt. (§19 UStG)</p>
          </>
        ) : (
          <>
            <p className="text-muted-foreground">Netto {centZuEuro(summen.netto)}</p>
            <p className="text-muted-foreground">
              + {satz} % MwSt. {centZuEuro(summen.mwst)}
            </p>
            <p className="text-base font-semibold">Gesamt {centZuEuro(summen.brutto)}</p>
          </>
        )}
      </div>

      <div className="grid gap-1.5">
        <Label htmlFor="schluss">Text nach den Positionen</Label>
        <textarea id="schluss" name="schluss" defaultValue={werte.schluss} rows={4} className={TEXTFELD} />
      </div>

      {stand.fehler && (
        <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {stand.fehler}
        </p>
      )}

      <div className="flex gap-2">
        <Button type="submit" disabled={laeuft}>
          {laeuft ? "Speichert …" : werte.id ? "Speichern" : "Angebot anlegen"}
        </Button>
        <Button type="button" variant="ghost" nativeButton={false} render={<Link href={abbrechen} />}>
          Abbrechen
        </Button>
      </div>
    </form>
  );
}
