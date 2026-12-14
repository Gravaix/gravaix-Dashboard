"use client";

import Link from "next/link";
import { startTransition, useActionState, useState } from "react";
import { Ban, Check, Copy, ExternalLink, Link2, Mail } from "lucide-react";
import { type FreigabeStand, freigabeErstellen, freigabeSperren } from "@/app/(cockpit)/auftraege/freigabe-actions";
import { Marke, type Ton } from "@/components/ton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export type FreigabeZeile = {
  id: number;
  version: number;
  status: { name: string; ton: Ton };
  offen: boolean;
  link: string;
  erstellt: string;
  entschieden: string | null;
  kundeName: string | null;
  kommentar: string | null;
  gueltigBis: string;
  abgelaufen: boolean;
  entscheidung: "FREIGEGEBEN" | "AENDERUNG" | null;
};

const FELD = "rounded-lg border bg-card px-3 py-2 text-sm";

export function FreigabeBereich({
  auftragId,
  versionen,
  dateien,
  vorbelegung,
}: {
  auftragId: number;
  versionen: FreigabeZeile[];
  dateien: { id: number; name: string }[];
  vorbelegung: { produkt: string; menge: string; gravurtext: string };
}) {
  const [stand, ausfuehren, laeuft] = useActionState<FreigabeStand, FormData>(freigabeErstellen, {});
  const [kopiert, setKopiert] = useState<number | null>(null);
  const aktuell = versionen[0];
  const aeltere = versionen.slice(1);
  const formOffen = !aktuell || aktuell.entscheidung === "AENDERUNG" || !aktuell.offen;

  const kopieren = async (z: FreigabeZeile) => {
    try {
      await navigator.clipboard.writeText(z.link);
      setKopiert(z.id);
      setTimeout(() => setKopiert(null), 2000);
    } catch {
      prompt("Link kopieren:", z.link);
    }
  };

  return (
    <section id="freigabe" className="mt-10 grid max-w-2xl scroll-mt-20 gap-3">
      <h2 className="text-[20px] font-bold tracking-tight">Gravurfreigabe</h2>
      <p className="-mt-1 text-xs text-muted-foreground">
        Der Kunde bekommt einen Link, sieht die Vorschau mit Wasserzeichen (ohne Preis) und gibt frei oder wünscht eine Änderung.
      </p>

      {aktuell && (
        <div className="grid gap-3 rounded-2xl bg-card p-4 ring-1 ring-border">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-medium">Version {aktuell.version}</span>
            <Marke ton={aktuell.abgelaufen ? "grau" : aktuell.status.ton}>{aktuell.abgelaufen ? "Abgelaufen" : aktuell.status.name}</Marke>
            <span className="text-xs text-muted-foreground">erstellt {aktuell.erstellt}</span>
          </div>

          {aktuell.entscheidung === "FREIGEGEBEN" && (
            <p className="flex items-start gap-2 rounded-lg bg-ton-gruen/12 px-3 py-2 text-sm text-ton-gruen">
              <Check className="mt-0.5 size-4 shrink-0" />
              <span>
                Freigegeben am {aktuell.entschieden}
                {aktuell.kundeName && ` von ${aktuell.kundeName}`} – kann gelasert werden.
                {aktuell.kommentar && <span className="mt-1 block whitespace-pre-wrap text-foreground/80">Anmerkung: „{aktuell.kommentar}“</span>}
              </span>
            </p>
          )}
          {aktuell.entscheidung === "AENDERUNG" && (
            <div className="rounded-lg bg-ton-gold/12 px-3 py-2 text-sm">
              <p className="text-ton-gold">
                Änderung gewünscht am {aktuell.entschieden}
                {aktuell.kundeName && ` von ${aktuell.kundeName}`}:
              </p>
              <p className="mt-1 whitespace-pre-wrap">{aktuell.kommentar}</p>
              <p className="mt-2 text-xs text-muted-foreground">Neue Vorschau oben bei den Gravurdateien hochladen, dann unten Version {aktuell.version + 1} erstellen.</p>
            </div>
          )}

          {aktuell.status.ton !== "grau" && (
            <>
              <div className="flex gap-2">
                <Input readOnly value={aktuell.link} aria-label="Freigabe-Link" className="h-9 min-w-0 flex-1 font-mono text-xs" onFocus={(e) => e.currentTarget.select()} />
                <Button type="button" variant="outline" size="sm" className="h-9" onClick={() => kopieren(aktuell)}>
                  {kopiert === aktuell.id ? <Check /> : <Copy />}
                  {kopiert === aktuell.id ? "Kopiert" : "Kopieren"}
                </Button>
              </div>
              <div className="flex flex-wrap gap-2">
                {aktuell.offen && !aktuell.abgelaufen && (
                  <Button size="sm" nativeButton={false} render={<Link href={`/mails/neu?freigabe=${aktuell.id}`} />}>
                    <Mail /> Per Mail senden
                  </Button>
                )}
                <Button variant="outline" size="sm" nativeButton={false} render={<a href={aktuell.link} target="_blank" rel="noopener" />}>
                  <ExternalLink /> So sieht es der Kunde
                </Button>
                {aktuell.offen && (
                  <form
                    action={freigabeSperren}
                    onSubmit={(e) => {
                      if (!confirm("Link sperren? Der Kunde sieht dann nur noch „ersetzt“.")) e.preventDefault();
                    }}
                  >
                    <input type="hidden" name="id" value={aktuell.id} />
                    <Button type="submit" variant="ghost" size="sm">
                      <Ban /> Link sperren
                    </Button>
                  </form>
                )}
              </div>
              {aktuell.offen && !aktuell.abgelaufen && <p className="text-xs text-muted-foreground">Link gültig bis {aktuell.gueltigBis}.</p>}
            </>
          )}
        </div>
      )}

      {aeltere.length > 0 && (
        <ul className="grid gap-1 text-xs text-muted-foreground">
          {aeltere.map((z) => (
            <li key={z.id}>
              Version {z.version} · {z.erstellt} · {z.status.name}
              {z.entschieden && ` am ${z.entschieden}`}
              {z.kommentar && ` – „${z.kommentar.length > 80 ? `${z.kommentar.slice(0, 80)}…` : z.kommentar}“`}
            </li>
          ))}
        </ul>
      )}

      <details open={formOffen} className="group rounded-2xl bg-card ring-1 ring-border">
        <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 text-sm font-medium">
          <Link2 className="size-4 text-brand" />
          {aktuell ? `Neue Version ${aktuell.version + 1} erstellen` : "Freigabe-Link erstellen"}
        </summary>
        <form
          className="grid gap-4 border-t px-4 pt-3 pb-4"
          onSubmit={(e) => {
            e.preventDefault();
            const daten = new FormData(e.currentTarget);
            startTransition(() => ausfuehren(daten));
          }}
        >
          <input type="hidden" name="auftragId" value={auftragId} />
          <fieldset className="grid gap-2">
            <legend className="mb-1.5 text-sm font-medium">Vorschau-Dateien</legend>
            {dateien.length === 0 ? (
              <p className="rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground">
                Noch keine Vorschau. Lade sie oben bei „Gravurdateien & Vorlagen“ als Bild (PNG/JPG, am besten aus LightBurn exportiert), SVG oder PDF hoch.
              </p>
            ) : (
              dateien.map((d, i) => (
                <label key={d.id} className="flex items-center gap-2 text-sm">
                  {/* Neueste Datei vorausgewählt */}
                  <input type="checkbox" name="datei" value={d.id} defaultChecked={i === dateien.length - 1} className="size-4" />
                  <span className="truncate">{d.name}</span>
                </label>
              ))
            )}
          </fieldset>
          <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_8rem]">
            <div className="grid gap-1.5">
              <Label htmlFor="f-produkt">Produkt</Label>
              <Input id="f-produkt" name="produkt" defaultValue={vorbelegung.produkt} className="h-10" />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="f-menge">Menge</Label>
              <Input id="f-menge" name="menge" inputMode="numeric" defaultValue={vorbelegung.menge} className="h-10" />
            </div>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="f-text">Gravurtext zum Prüfen</Label>
            <textarea id="f-text" name="gravurtext" rows={3} maxLength={4000} defaultValue={vorbelegung.gravurtext} className={FELD} />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="f-hinweis">Hinweis für den Kunden (optional)</Label>
            <Input id="f-hinweis" name="hinweis" className="h-10" placeholder="z. B. Logo mittig, 40 mm breit, Schrift Montserrat" />
          </div>
          <p className="text-xs text-muted-foreground">Der Preis wird nicht angezeigt. Bilder und PDFs bekommen das Wasserzeichen „GRAVAIX · VORSCHAU“.</p>
          {stand.fehler && (
            <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {stand.fehler}
            </p>
          )}
          <div>
            <Button type="submit" disabled={laeuft} className="h-10 px-4">
              <Link2 /> {laeuft ? "Erstellt …" : "Freigabe-Link erstellen"}
            </Button>
          </div>
        </form>
      </details>
    </section>
  );
}
