import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, CalendarClock, ClipboardPlus, Mail, RotateCcw, X } from "lucide-react";
import { analyseStatus } from "@/app/(cockpit)/mails/anfragen/actions";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import type { MailAnalyse, MailAnalyseStatus } from "@/generated/prisma/client";
import { auftragNummer } from "@/lib/auftrag/status";
import { prisma } from "@/lib/db";
import { ANFRAGEN_TAGE, kiVerbrauch } from "@/lib/ki/anfragen";
import { kurzDatum } from "@/lib/mail/format";
import { jobStand } from "@/lib/worker/status";

export const metadata: Metadata = { title: "Anfragen (KI)" };

const TABS = [
  { wert: "offen", name: "Offen", status: ["NEU"] },
  { wert: "uebernommen", name: "Auftrag angelegt", status: ["UEBERNOMMEN"] },
  { wert: "verworfen", name: "Zurückgestellt", status: ["VERWORFEN"] },
  { wert: "andere", name: "Keine Anfrage", status: ["KEINE_ANFRAGE"] },
] as const satisfies readonly { wert: string; name: string; status: MailAnalyseStatus[] }[];

function mailOeffnen(a: MailAnalyse) {
  return `/mails/finden?${new URLSearchParams({ id: a.messageId, ordner: a.ordner, uid: String(a.uid) })}`;
}

function auftragAnlegen(a: MailAnalyse) {
  return `/auftraege/neu?${new URLSearchParams({ mail: a.messageId, ordner: a.ordner, uid: String(a.uid) })}`;
}

function StatusKnopf({ id, status, children }: { id: number; status: "NEU" | "VERWORFEN"; children: React.ReactNode }) {
  return (
    <form action={analyseStatus}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="status" value={status} />
      <Button type="submit" variant="ghost" size="sm">
        {children}
      </Button>
    </form>
  );
}

function Angabe({ label, wert }: { label: string; wert: string | number | null }) {
  if (wert == null || wert === "") return null;
  return (
    <span>
      <span className="text-muted-foreground">{label}:</span> {wert}
    </span>
  );
}

export default async function AnfragenPage({ searchParams }: PageProps<"/mails/anfragen">) {
  const params = await searchParams;
  const tab = TABS.find((t) => t.wert === params.tab) ?? TABS[0];
  const [liste, zaehler, verbrauch, jobs] = await Promise.all([
    prisma.mailAnalyse.findMany({
      where: { status: { in: [...tab.status] }, automatisch: false },
      orderBy: tab.wert === "offen" ? [{ deadline: { sort: "asc", nulls: "last" } }, { datum: "desc" }] : { createdAt: "desc" },
      take: tab.wert === "offen" ? 200 : 50,
    }),
    prisma.mailAnalyse.groupBy({ by: ["status"], where: { automatisch: false }, _count: true }),
    kiVerbrauch(),
    jobStand(),
  ]);
  const anzahl = (s: readonly MailAnalyseStatus[]) => zaehler.filter((z) => s.includes(z.status)).reduce((n, z) => n + z._count, 0);
  const job = jobs.find((j) => j.name === "anfragen");
  const auftraege = new Map(
    (await prisma.auftrag.findMany({ where: { id: { in: liste.map((a) => a.auftragId).filter((x): x is number => !!x) } }, select: { id: true, titel: true } })).map((a) => [a.id, a]),
  );

  return (
    <>
      <Button variant="ghost" size="sm" className="mb-3" nativeButton={false} render={<Link href="/mails" />}>
        <ArrowLeft /> Mails
      </Button>
      <PageHeader
        title="Anfragen (KI)"
        description={`Claude liest neue Mails aus dem Posteingang und „1 Kunden & Anfragen“ (die letzten ${ANFRAGEN_TAGE} Tage), erkennt Kundenanfragen und sortiert den Posteingang in die passenden Ordner (rückgängig unter Mail-Regeln). Es wird nichts verschickt und nichts gelöscht – den Auftrag legst du selbst an, vorausgefüllt mit Produkt, Menge und Deadline.`}
      />

      {job?.meldung && (
        <p className={`mb-4 rounded-lg px-3 py-2 text-sm ${job.ok === false ? "bg-destructive/10 text-destructive" : "bg-muted text-muted-foreground"}`}>
          Letzter Lauf{job.letzterLauf ? ` ${kurzDatum(job.letzterLauf)}` : ""}: {job.meldung}
        </p>
      )}

      <nav className="mb-4 flex flex-wrap gap-1 border-b">
        {TABS.map((t) => (
          <Link
            key={t.wert}
            href={t.wert === "offen" ? "/mails/anfragen" : `/mails/anfragen?tab=${t.wert}`}
            className={`-mb-px border-b-2 px-3 py-2 text-sm ${t.wert === tab.wert ? "border-brand font-medium" : "border-transparent text-muted-foreground hover:text-foreground"}`}
          >
            {t.name} ({anzahl(t.status)})
          </Link>
        ))}
      </nav>

      {liste.length === 0 ? (
        <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
          {tab.wert === "offen" ? "Keine offenen Anfragen. Der Worker prüft neue Mails alle 10 Minuten." : "Nichts hier."}
        </p>
      ) : (
        <ul className="divide-y rounded-xl border">
          {liste.map((a) => {
            const auftrag = a.auftragId ? auftraege.get(a.auftragId) : undefined;
            return (
              <li key={a.id} className="grid gap-2 px-4 py-3">
                <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                  <p className="min-w-0 font-medium break-words">{a.firma ? `${a.firma}${a.kunde ? ` – ${a.kunde}` : ""}` : a.kunde || a.absenderName || a.absender}</p>
                  <span className="text-xs text-muted-foreground">{a.datum ? kurzDatum(a.datum) : ""}</span>
                </div>
                <p className="text-sm text-muted-foreground break-words">{a.betreff}</p>
                {a.zusammenfassung && <p className="text-sm break-words">{a.zusammenfassung}</p>}
                {!a.istAnfrage && a.zielOrdner && (
                  <p className="text-xs text-muted-foreground">
                    Ordner: {a.zielOrdner}
                    {a.zielSicher ? "" : " (nicht sicher)"}
                  </p>
                )}
                {a.istAnfrage && (
                  <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
                    <Angabe label="Produkt" wert={a.produkt} />
                    <Angabe label="Menge" wert={a.menge} />
                    <Angabe label="Gravur" wert={a.gravur} />
                    {a.deadline && (
                      <span className="flex items-center gap-1 font-medium">
                        <CalendarClock className="size-3.5" /> bis {a.deadline.toLocaleDateString("de-DE", { timeZone: "UTC" })}
                      </span>
                    )}
                  </p>
                )}
                <div className="flex flex-wrap items-center gap-1">
                  {a.status === "NEU" && (
                    <Button size="sm" nativeButton={false} render={<Link href={auftragAnlegen(a)} />}>
                      <ClipboardPlus /> Auftrag anlegen
                    </Button>
                  )}
                  <Button variant="outline" size="sm" nativeButton={false} render={<Link href={mailOeffnen(a)} />}>
                    <Mail /> Mail öffnen
                  </Button>
                  {auftrag && (
                    <Link href={`/auftraege/${auftrag.id}`} className="rounded-md bg-muted px-2 py-0.5 text-sm hover:underline">
                      {auftragNummer(auftrag.id)} · {auftrag.titel}
                    </Link>
                  )}
                  {a.status === "NEU" && (
                    <StatusKnopf id={a.id} status="VERWORFEN">
                      <X /> Zurückstellen
                    </StatusKnopf>
                  )}
                  {(a.status === "VERWORFEN" || a.status === "KEINE_ANFRAGE") && (
                    <StatusKnopf id={a.id} status="NEU">
                      <RotateCcw /> {a.status === "KEINE_ANFRAGE" ? "Ist doch eine Anfrage" : "Wieder öffnen"}
                    </StatusKnopf>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <p className="mt-6 text-xs text-muted-foreground">
        Letzte 30 Tage: {verbrauch.anzahl} {verbrauch.anzahl === 1 ? "Mail" : "Mails"} geprüft
        {verbrauch.anzahl > 0 && (verbrauch.bekannt ? `, ca. ${verbrauch.dollar.toLocaleString("de-DE", { style: "currency", currency: "USD" })} Kosten bei Anthropic` : " (Kosten siehe Anthropic-Konto)")}.
      </p>
    </>
  );
}
