import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Brush, Check, Pause, RefreshCw, RotateCcw, Sparkles, X } from "lucide-react";
import { alleUebernehmen, jetztLernen, jetztSortieren, regelAnlegen, regelStatus, rueckgaengig } from "@/app/(cockpit)/mails/regeln/actions";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { MailRegel, MailRegelStatus } from "@/generated/prisma/client";
import { prisma } from "@/lib/db";
import { kurzDatum, mailLink } from "@/lib/mail/format";
import { sortierOrdner } from "@/lib/mail/imap";
import { posteingangTreffer } from "@/lib/mail/regeln";
import { ordnerSchritte, type Schritt } from "@/lib/mail/aufraeumen";

export const metadata: Metadata = { title: "Mail-Regeln" };

const FELD: Record<MailRegel["feld"], string> = { ADRESSE: "Absender", DOMAIN: "Alle von", BETREFF: "Betreff enthält" };

function anzeige(r: MailRegel) {
  return r.feld === "DOMAIN" ? `@${r.wert}` : r.feld === "BETREFF" ? `„${r.wert}“` : r.wert;
}

function StatusKnopf({ id, status, children, variant = "outline" }: { id: number; status: MailRegelStatus; children: React.ReactNode; variant?: "outline" | "ghost" | "default" }) {
  return (
    <form action={regelStatus}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="status" value={status} />
      <Button type="submit" variant={variant} size="sm">
        {children}
      </Button>
    </form>
  );
}

function Zeile({ r, treffer, children }: { r: MailRegel; treffer?: number; children: React.ReactNode }) {
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3">
      <div className="w-full min-w-0 text-sm sm:w-auto sm:flex-1">
        <p className="flex flex-wrap items-center gap-x-1.5">
          <span className="text-muted-foreground">{FELD[r.feld]}</span>
          <span className="font-medium break-words">{anzeige(r)}</span>
          <ArrowRight className="size-3.5 text-muted-foreground" />
          <Link href={mailLink(r.zielOrdner)} className="font-medium hover:underline">
            {r.zielOrdner}
          </Link>
        </p>
        <p className="text-xs text-muted-foreground">
          {r.status === "AUTOMATISCH"
            ? `${r.treffer} ${r.treffer === 1 ? "Mail" : "Mails"} einsortiert`
            : r.belegtGesamt
              ? `${r.belegtAnzahl} von ${r.belegtGesamt} Mails hast du dort abgelegt`
              : "eigene Regel"}
          {treffer ? ` · ${treffer} ${treffer === 1 ? "liegt" : "liegen"} gerade im Posteingang` : ""}
        </p>
      </div>
      <div className="ml-auto flex gap-1">{children}</div>
    </li>
  );
}

export default async function RegelnPage({ searchParams }: PageProps<"/mails/regeln">) {
  const params = await searchParams;
  const [regeln, verlauf] = await Promise.all([
    prisma.mailRegel.findMany({ orderBy: [{ zielOrdner: "asc" }, { wert: "asc" }] }),
    prisma.mailVerschiebung.findMany({ orderBy: { id: "desc" }, take: 40 }),
  ]);
  let ordner: string[] = [];
  let treffer = new Map<number, number>();
  let schritte: Schritt[] = [];
  let postfachFehler = false;
  try {
    const offen = regeln.filter((r) => r.status !== "ABGELEHNT");
    const [o, t, sch] = await Promise.all([sortierOrdner(), posteingangTreffer(offen), ordnerSchritte()]);
    ordner = o;
    treffer = t.zaehler;
    schritte = sch;
  } catch {
    postfachFehler = true;
  }

  const vorschlaege = regeln.filter((r) => r.status === "VORSCHLAG").sort((a, b) => (treffer.get(b.id) ?? 0) - (treffer.get(a.id) ?? 0) || b.belegtGesamt - a.belegtGesamt);
  const aktiv = regeln.filter((r) => r.status === "AUTOMATISCH");
  const abgelehnt = regeln.filter((r) => r.status === "ABGELEHNT");

  return (
    <>
      <Button variant="ghost" size="sm" className="mb-3" nativeButton={false} render={<Link href="/mails" />}>
        <ArrowLeft /> Mails
      </Button>
      <PageHeader
        title="Mail-Regeln"
        description="Alle 10 Minuten sortiert der Worker den Posteingang: zuerst Rechnungen (egal von wem) nach „4“, dann nach deinen übernommenen Regeln, dann Newsletter nach „7“. Kundenanfragen erkennt die KI und legt sie nach „1“. Mails mit Fähnchen bleiben liegen, gelöscht wird nie etwas."
      />

      {typeof params.meldung === "string" && <p className="mb-4 rounded-lg bg-muted px-3 py-2 text-sm">{params.meldung}</p>}
      {typeof params.fehler === "string" && <p className="mb-4 rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{params.fehler}</p>}
      {postfachFehler && <p className="mb-4 rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">Postfach gerade nicht erreichbar.</p>}

      <div className="mb-6 flex flex-wrap gap-2">
        <form action={jetztSortieren}>
          <Button type="submit" size="sm">
            <RefreshCw /> Jetzt sortieren
          </Button>
        </form>
        <form action={jetztLernen}>
          <Button type="submit" variant="outline" size="sm">
            <Sparkles /> Jetzt aus den Ordnern lernen
          </Button>
        </form>
        <Button variant="outline" size="sm" nativeButton={false} render={<Link href="/mails/aufraeumen" />}>
          <Brush /> Aufräumen &amp; Ordner
        </Button>
      </div>
      {schritte.length > 0 && (
        <div className="mb-6 rounded-xl border border-brand/40 p-4 text-sm">
          <p className="font-medium">Ordnerstruktur noch nicht eingerichtet:</p>
          <ul className="mt-1 list-disc pl-5 text-muted-foreground">
            {schritte.map((x) => (
              <li key={x.text}>{x.text}</li>
            ))}
          </ul>
          <Button size="sm" className="mt-3" nativeButton={false} render={<Link href="/mails/aufraeumen" />}>
            Ansehen und einrichten
          </Button>
        </div>
      )}

      <section className="mb-8">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold">Vorschläge ({vorschlaege.length})</h2>
          {vorschlaege.length > 1 && (
            <form action={alleUebernehmen}>
              <Button type="submit" variant="outline" size="sm">
                <Check /> Alle übernehmen
              </Button>
            </form>
          )}
        </div>
        {vorschlaege.length === 0 ? (
          <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
            Keine offenen Vorschläge. Der Worker lernt einmal am Tag dazu.
          </p>
        ) : (
          <ul className="divide-y rounded-xl border">
            {vorschlaege.map((r) => (
              <Zeile key={r.id} r={r} treffer={treffer.get(r.id)}>
                <StatusKnopf id={r.id} status="ABGELEHNT" variant="ghost">
                  <X /> <span className="sr-only sm:not-sr-only">Ablehnen</span>
                </StatusKnopf>
                <StatusKnopf id={r.id} status="AUTOMATISCH" variant="default">
                  <Check /> Übernehmen
                </StatusKnopf>
              </Zeile>
            ))}
          </ul>
        )}
      </section>

      <section className="mb-8">
        <h2 className="mb-2 text-base font-semibold">Aktive Regeln ({aktiv.length})</h2>
        {aktiv.length === 0 ? (
          <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">Noch keine Regel aktiv – übernimm oben einen Vorschlag oder leg unten eine eigene an.</p>
        ) : (
          <ul className="divide-y rounded-xl border">
            {aktiv.map((r) => (
              <Zeile key={r.id} r={r} treffer={treffer.get(r.id)}>
                <StatusKnopf id={r.id} status="VORSCHLAG" variant="ghost">
                  <Pause /> Pausieren
                </StatusKnopf>
                <StatusKnopf id={r.id} status="ABGELEHNT" variant="ghost">
                  <X /> Entfernen
                </StatusKnopf>
              </Zeile>
            ))}
          </ul>
        )}
      </section>

      <section className="mb-8 max-w-2xl">
        <h2 className="mb-2 text-base font-semibold">Eigene Regel</h2>
        <form action={regelAnlegen} className="grid gap-2 sm:grid-cols-[9rem_1fr] sm:items-center">
          <select name="feld" defaultValue="DOMAIN" className="h-10 rounded-lg border bg-background px-3 text-sm">
            <option value="DOMAIN">Alle von Domain</option>
            <option value="ADRESSE">Absender genau</option>
            <option value="BETREFF">Betreff enthält</option>
          </select>
          <Input name="wert" required maxLength={200} className="h-10" placeholder="z. B. trotec.de · rechnung@lieferant.de · Versandbestätigung" />
          <span className="text-sm text-muted-foreground sm:text-right">verschieben nach</span>
          <div className="flex gap-2">
            <select name="zielOrdner" required className="h-10 min-w-0 flex-1 rounded-lg border bg-background px-3 text-sm">
              {ordner.map((o) => (
                <option key={o} value={o}>
                  {o}
                </option>
              ))}
            </select>
            <Button type="submit" className="h-10 px-4" disabled={!ordner.length}>
              Anlegen
            </Button>
          </div>
        </form>
      </section>

      <section className="mb-8">
        <h2 className="mb-2 text-base font-semibold">Zuletzt einsortiert</h2>
        {verlauf.length === 0 ? (
          <p className="text-sm text-muted-foreground">Noch nichts verschoben.</p>
        ) : (
          <ul className="divide-y rounded-xl border text-sm">
            {verlauf.map((v) => (
              <li key={v.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2">
                <span className="w-14 shrink-0 text-xs text-muted-foreground tabular-nums">{kurzDatum(v.createdAt)}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{v.absender}</span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {v.betreff} · nach {v.nach}
                    {v.grund ? ` · ${v.grund}` : ""}
                  </span>
                </span>
                {v.rueckgaengig ? (
                  <span className="text-xs text-muted-foreground">{v.von === "INBOX" ? "zurück im Posteingang" : "zurückgelegt"}</span>
                ) : (
                  <form action={rueckgaengig}>
                    <input type="hidden" name="id" value={v.id} />
                    <Button type="submit" variant="ghost" size="sm" title={v.von === "INBOX" ? "Zurück in den Posteingang – wird danach nicht wieder verschoben" : `Zurück nach „${v.von}“`}>
                      <RotateCcw /> Rückgängig
                    </Button>
                  </form>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {abgelehnt.length > 0 && (
        <details className="mb-8">
          <summary className="cursor-pointer text-sm font-medium text-muted-foreground">Abgelehnt ({abgelehnt.length})</summary>
          <ul className="mt-2 divide-y rounded-xl border">
            {abgelehnt.map((r) => (
              <Zeile key={r.id} r={r}>
                <StatusKnopf id={r.id} status="VORSCHLAG" variant="ghost">
                  <RotateCcw /> Wieder vorschlagen
                </StatusKnopf>
              </Zeile>
            ))}
          </ul>
        </details>
      )}
    </>
  );
}
