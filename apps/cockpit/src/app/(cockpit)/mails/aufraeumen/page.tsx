import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Brush, FolderTree, RotateCcw } from "lucide-react";
import { aufraeumenAktion, einrichtenAktion, laufZurueckAktion } from "@/app/(cockpit)/mails/aufraeumen/actions";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { aufraeumLaeufe, aufraeumPlan, ordnerSchritte, type Gruppe, type Schritt } from "@/lib/mail/aufraeumen";
import { kurzDatum } from "@/lib/mail/format";

export const metadata: Metadata = { title: "Aufräumen" };

const ordnerName = (pfad: string) => (pfad === "INBOX" ? "Posteingang" : pfad);

export default async function AufraeumenPage({ searchParams }: PageProps<"/mails/aufraeumen">) {
  const params = await searchParams;
  const vorschau = params.vorschau === "1";
  let schritte: Schritt[] = [];
  let plan: Gruppe[] = [];
  let postfachFehler: string | null = null;
  try {
    schritte = await ordnerSchritte();
    if (vorschau && !schritte.length) plan = await aufraeumPlan();
  } catch (e) {
    postfachFehler = e instanceof Error ? e.message : "Postfach nicht erreichbar";
  }
  const laeufe = await aufraeumLaeufe();
  const gesamt = plan.reduce((n, g) => n + g.mails.length, 0);

  return (
    <>
      <Button variant="ghost" size="sm" className="mb-3" nativeButton={false} render={<Link href="/mails/regeln" />}>
        <ArrowLeft /> Mail-Regeln
      </Button>
      <PageHeader
        title="Aufräumen & Ordner"
        description="Einmal Ordnung schaffen: erst die Ordnerstruktur einrichten, dann Posteingang und „2 Lieferanten“ aufräumen. Du siehst vorher genau, was wohin wandert. Gelöscht wird nichts, und jeder Lauf lässt sich als Ganzes zurücknehmen."
      />

      {typeof params.meldung === "string" && <p className="mb-4 rounded-lg bg-muted px-3 py-2 text-sm">{params.meldung}</p>}
      {typeof params.fehler === "string" && <p className="mb-4 rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{params.fehler}</p>}
      {postfachFehler && <p className="mb-4 rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">Postfach gerade nicht erreichbar: {postfachFehler}</p>}

      <section className="mb-8">
        <h2 className="mb-2 flex items-center gap-2 text-base font-semibold">
          <FolderTree className="size-4" /> 1. Ordnerstruktur
        </h2>
        {schritte.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Fertig eingerichtet: „2 Lieferanten/Makito“, „4 Rechnungen & Belege“, „7 Werbung & Newsletter“.
          </p>
        ) : (
          <div className="rounded-xl border p-4 text-sm">
            <p>Diese Änderungen werden im IONOS-Postfach gemacht (sichtbar auch in Apple Mail am iPhone und Mac):</p>
            <ul className="mt-1 list-disc pl-5">
              {schritte.map((x) => (
                <li key={x.text}>{x.text}</li>
              ))}
              <li>Makito-Absender als Regel für den Makito-Ordner übernehmen</li>
            </ul>
            <p className="mt-2 text-muted-foreground">Beim Umbenennen bleiben alle Mails im Ordner. Regeln, Belege und Aufträge werden mit umgestellt.</p>
            <form action={einrichtenAktion} className="mt-3">
              <Button type="submit" size="sm">
                <FolderTree /> Ordner einrichten
              </Button>
            </form>
          </div>
        )}
      </section>

      <section className="mb-8">
        <h2 className="mb-2 flex items-center gap-2 text-base font-semibold">
          <Brush className="size-4" /> 2. Aufräumen
        </h2>
        {schritte.length > 0 ? (
          <p className="text-sm text-muted-foreground">Erst die Ordnerstruktur einrichten.</p>
        ) : !vorschau ? (
          <div className="text-sm">
            <p className="mb-3 text-muted-foreground">
              Rechnungen nach „4“, Newsletter nach „7“, Makito-Mails nach „Makito“ und alles mit einer übernommenen Regel in seinen Ordner. Mails mit Fähnchen
              bleiben liegen.
            </p>
            <Button size="sm" variant="outline" nativeButton={false} render={<Link href="/mails/aufraeumen?vorschau=1" />}>
              Vorschau anzeigen
            </Button>
          </div>
        ) : gesamt === 0 ? (
          <p className="text-sm text-muted-foreground">Nichts zu tun – alles ist schon einsortiert.</p>
        ) : (
          <>
            <ul className="divide-y rounded-xl border text-sm">
              {plan.map((g) => (
                <li key={`${g.von}|${g.nach}|${g.grund}`} className="px-4 py-3">
                  <p className="flex flex-wrap items-center gap-x-1.5 font-medium">
                    {g.mails.length} {g.mails.length === 1 ? "Mail" : "Mails"}: {ordnerName(g.von)}
                    <ArrowRight className="size-3.5 text-muted-foreground" />
                    {g.nach}
                    <span className="font-normal text-muted-foreground">({g.grund})</span>
                  </p>
                  <ul className="mt-1 text-xs text-muted-foreground">
                    {g.mails.slice(0, 4).map((m) => (
                      <li key={m.mail.uid} className="truncate">
                        {m.mail.absenderName} · {m.mail.betreff}
                      </li>
                    ))}
                    {g.mails.length > 4 && <li>… und {g.mails.length - 4} weitere</li>}
                  </ul>
                </li>
              ))}
            </ul>
            <form action={aufraeumenAktion} className="mt-3">
              <Button type="submit">
                <Brush /> Jetzt aufräumen ({gesamt} {gesamt === 1 ? "Mail" : "Mails"})
              </Button>
            </form>
          </>
        )}
      </section>

      {laeufe.length > 0 && (
        <section className="mb-8">
          <h2 className="mb-2 text-base font-semibold">Bisherige Aufräum-Läufe</h2>
          <ul className="divide-y rounded-xl border text-sm">
            {laeufe.map((l) => (
              <li key={l.lauf} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2">
                <span>
                  {kurzDatum(l.am)} · {l.anzahl} {l.anzahl === 1 ? "Mail" : "Mails"}
                  {l.offen < l.anzahl && <span className="text-muted-foreground"> · {l.anzahl - l.offen} zurückgenommen</span>}
                </span>
                {l.offen > 0 && (
                  <form action={laufZurueckAktion}>
                    <input type="hidden" name="lauf" value={l.lauf} />
                    <Button type="submit" variant="ghost" size="sm">
                      <RotateCcw /> Ganzen Lauf rückgängig
                    </Button>
                  </form>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
