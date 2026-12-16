import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, Check, EyeOff, FileText, Mail, PlugZap, RefreshCw, RotateCcw, Zap } from "lucide-react";
import { alleAnLexware, anLexware, belegeJetzt, belegStatus, lexwareAutomatik, lexwareTesten } from "@/app/(cockpit)/belege/actions";
import { SendenKnopf } from "@/components/belege/senden-knopf";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import type { BelegStatus } from "@/generated/prisma/client";
import { BELEGE_TAGE } from "@/lib/belege/abholen";
import { prisma } from "@/lib/db";
import { MAX_AUF_EINMAL, autoSeit } from "@/lib/lexware/belege";
import { lexwareEingerichtet } from "@/lib/lexware/client";
import { groesse, kurzDatum, nachrichtLink } from "@/lib/mail/format";
import { cn } from "@/lib/utils";
import { jobStand } from "@/lib/worker/status";

export const metadata: Metadata = { title: "Belege für Lexware" };

const ANSICHTEN: { status: BelegStatus; name: string }[] = [
  { status: "OFFEN", name: "Noch nicht in Lexware" },
  { status: "ERLEDIGT", name: "In Lexware" },
  { status: "IGNORIERT", name: "Ignoriert" },
];

function vor(d: Date) {
  const min = Math.round((Date.now() - d.getTime()) / 60_000);
  if (min < 1) return "gerade eben";
  if (min < 60) return `vor ${min} Min.`;
  if (min < 48 * 60) return `vor ${Math.round(min / 60)} Std.`;
  return `vor ${Math.round(min / 1440)} Tagen`;
}

function betrag(cent: number, waehrung: string | null) {
  return (cent / 100).toLocaleString("de-DE", { style: "currency", currency: waehrung ?? "EUR" });
}

function StatusKnopf({ id, status, children, titel, variant = "outline" }: { id: number; status: BelegStatus; children: React.ReactNode; titel: string; variant?: "outline" | "ghost" }) {
  return (
    <form action={belegStatus}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="status" value={status} />
      <Button type="submit" variant={variant} size="sm" title={titel}>
        {children}
      </Button>
    </form>
  );
}

export default async function BelegePage({ searchParams }: PageProps<"/belege">) {
  const params = await searchParams;
  const ansicht = ANSICHTEN.find((a) => a.status === params.status)?.status ?? "OFFEN";
  const verbunden = lexwareEingerichtet();
  const [belege, anzahl, jobs, auto, schonGesendet, sendbar] = await Promise.all([
    prisma.beleg.findMany({ where: { status: ansicht }, orderBy: [{ datum: ansicht === "OFFEN" ? "asc" : "desc" }, { id: "asc" }], take: 200 }),
    prisma.beleg.groupBy({ by: ["status"], _count: true }),
    jobStand(),
    autoSeit(),
    prisma.beleg.count({ where: { lexwareId: { not: null } } }),
    prisma.beleg.count({ where: { status: "OFFEN", lexwareFehler: null } }),
  ]);
  const zahl = (s: BelegStatus) => anzahl.find((g) => g.status === s)?._count ?? 0;
  const job = jobs.find((j) => j.name === "belege")!;

  return (
    <>
      <PageHeader
        title="Belege für Lexware"
        description={`Rechnungs-PDFs aus dem Postfach (Ordner „4 Rechnungen“ und Rechnungen im Posteingang, letzte ${BELEGE_TAGE} Tage). ${verbunden ? "Beim Senden landen sie in Lexware unter „Zu prüfen“, gebucht wird dort." : "Hochladen in Lexware, dann hier abhaken."}`}
      />

      {typeof params.meldung === "string" && <p className="mb-4 rounded-lg bg-muted px-3 py-2 text-sm">{params.meldung}</p>}
      {typeof params.fehler === "string" && (
        <p className="mb-4 rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{params.fehler}</p>
      )}

      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <nav className="flex flex-wrap gap-1" aria-label="Ansicht">
          {ANSICHTEN.map((a) => (
            <Link
              key={a.status}
              href={a.status === "OFFEN" ? "/belege" : `/belege?status=${a.status}`}
              aria-current={a.status === ansicht ? "page" : undefined}
              className="rounded-lg px-3 py-1.5 text-sm font-medium text-muted-foreground hover:bg-muted aria-[current=page]:bg-muted aria-[current=page]:text-foreground"
            >
              {a.name} <span className="tabular-nums">({zahl(a.status)})</span>
            </Link>
          ))}
        </nav>
        <form action={belegeJetzt}>
          <Button type="submit" variant="outline" size="sm">
            <RefreshCw /> Jetzt prüfen
          </Button>
        </form>
      </div>

      {belege.length === 0 ? (
        <p className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
          {ansicht === "OFFEN" ? "Alles in Lexware – keine offenen Belege." : "Hier ist noch nichts."}
        </p>
      ) : (
        <ul className="divide-y overflow-hidden rounded-xl border">
          {belege.map((b) => (
            <li key={b.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3">
              <FileText className="size-5 shrink-0 text-muted-foreground" />
              <div className="min-w-0 flex-1">
                <p className="flex items-baseline justify-between gap-2 text-sm">
                  <span className="truncate font-medium">{b.absender}</span>
                  {b.betragCent !== null ? (
                    <span className="shrink-0 text-base font-semibold tabular-nums">{betrag(b.betragCent, b.waehrung)}</span>
                  ) : (
                    b.betragGeprueft && <span className="shrink-0 text-xs text-muted-foreground">Betrag siehe PDF</span>
                  )}
                </p>
                <p className="flex items-baseline justify-between gap-2 text-sm text-muted-foreground">
                  <span className="truncate">{b.betreff}</span>
                  <span className="shrink-0 text-xs tabular-nums">{kurzDatum(b.datum)}</span>
                </p>
                <a href={`/api/belege/${b.id}`} target="_blank" rel="noopener" className="text-xs text-brand hover:underline">
                  {b.dateiname} · {groesse(b.groesse)}
                </a>
                {b.lexwareAm && b.status === "ERLEDIGT" && <p className="text-xs text-ton-gruen">Vom Cockpit gesendet am {kurzDatum(b.lexwareAm)}</p>}
                {b.lexwareFehler && b.status === "OFFEN" && <p className="text-xs text-destructive">{b.lexwareFehler}</p>}
              </div>
              <div className="flex w-full justify-end gap-1 sm:w-auto">
                <Button variant="ghost" size="sm" title="Mail öffnen" nativeButton={false} render={<Link href={nachrichtLink(b.ordner, b.uid)} />}>
                  <Mail /> <span className="sr-only">Mail öffnen</span>
                </Button>
                {b.status === "OFFEN" ? (
                  <>
                    <StatusKnopf id={b.id} status="IGNORIERT" titel="Kein Beleg für Lexware (z. B. Lieferschein)" variant="ghost">
                      <EyeOff /> <span className="sr-only sm:not-sr-only">Ignorieren</span>
                    </StatusKnopf>
                    <StatusKnopf id={b.id} status="ERLEDIGT" titel="Ist in Lexware hochgeladen">
                      <Check /> {verbunden ? "Schon drin" : "In Lexware"}
                    </StatusKnopf>
                    {verbunden && (
                      <form action={anLexware}>
                        <input type="hidden" name="id" value={b.id} />
                        <SendenKnopf>An Lexware</SendenKnopf>
                      </form>
                    )}
                  </>
                ) : (
                  <StatusKnopf id={b.id} status="OFFEN" titel="Wieder auf „noch nicht in Lexware“" variant="ghost">
                    <RotateCcw /> Zurück
                  </StatusKnopf>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      {verbunden && (
        <section className="mt-8 max-w-2xl rounded-2xl bg-card p-4 text-sm ring-1 ring-border">
          <h2 className="font-medium">Verbindung zu Lexware</h2>
          <p className="mt-1 text-muted-foreground">
            {auto
              ? `Automatik ist an (seit ${kurzDatum(auto)}): Neue Belege gehen alle 10 Minuten von selbst an Lexware. Ältere schickst du per Klick.`
              : schonGesendet > 0
                ? "Automatik ist aus: Belege gehen nur raus, wenn du auf „An Lexware“ tippst."
                : "Teste zuerst die Verbindung und sende dann einen einzelnen Beleg. Klappt das, kannst du hier die Automatik einschalten."}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <form action={lexwareTesten}>
              <Button type="submit" variant="outline" size="sm">
                <PlugZap /> Verbindung testen
              </Button>
            </form>
            {(auto || schonGesendet > 0) && (
              <form action={lexwareAutomatik}>
                <input type="hidden" name="an" value={auto ? "0" : "1"} />
                <Button type="submit" variant="outline" size="sm">
                  <Zap /> {auto ? "Automatik ausschalten" : "Automatik einschalten"}
                </Button>
              </form>
            )}
            {schonGesendet > 0 && sendbar > 1 && (
              <form action={alleAnLexware}>
                <SendenKnopf variant="outline" frage={`${Math.min(sendbar, MAX_AUF_EINMAL)} offene Belege an Lexware senden? Hake vorher ab, was schon drin ist.`}>
                  {sendbar > MAX_AUF_EINMAL ? `Die ältesten ${MAX_AUF_EINMAL} senden` : `Alle ${sendbar} offenen senden`}
                </SendenKnopf>
              </form>
            )}
          </div>
        </section>
      )}

      <section className="mt-8 max-w-2xl text-sm">
        <h2 className="mb-2 font-medium">Hintergrund-Worker</h2>
        <ul className="grid gap-1">
          {jobs.map((j) => (
            <li key={j.name} className={cn("flex items-start gap-2", (j.veraltet || j.ok === false) && "text-destructive")}>
              {j.veraltet || j.ok === false ? <AlertTriangle className="mt-0.5 size-4 shrink-0" /> : <Check className="mt-0.5 size-4 shrink-0 text-muted-foreground" />}
              <span>
                <span className="font-medium">{j.titel}:</span>{" "}
                {j.letzterLauf ? `${vor(j.letzterLauf)} – ${j.ok ? "" : "Fehler: "}${j.meldung ?? ""}` : "noch nie gelaufen"}
              </span>
            </li>
          ))}
        </ul>
        {job.veraltet && (
          <p className="mt-2 text-xs text-muted-foreground">
            Läuft der Worker nicht? Auf dem Server prüfen: <code className="rounded bg-muted px-1">docker compose logs --tail 50 worker</code> (im Ordner ~/gravaix/infra).
          </p>
        )}
        <p className="mt-3 text-xs text-muted-foreground">
          Von Hand in Lexware hochladen: im Browser unter Belege → Beleg hochladen, oder am iPhone das PDF über „Teilen“ an die Lexware-App schicken. Die Mail
          bleibt dabei unverändert im Postfach.
        </p>
      </section>
    </>
  );
}
