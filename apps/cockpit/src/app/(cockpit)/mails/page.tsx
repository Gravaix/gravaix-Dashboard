import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Flag, Paperclip, PenLine, Reply, Search, X } from "lucide-react";
import { KopfLink, KreisKnopf } from "@/components/liste";
import { GesendetHinweis } from "@/components/mail/gesendet-hinweis";
import { MailFehler } from "@/components/mail/mail-fehler";
import { PostfachSpalte } from "@/components/mail/postfaecher";
import { VerschobenHinweis } from "@/components/mail/verschoben-hinweis";
import { Initialen } from "@/components/ton";
import { PageHeader } from "@/components/page-header";
import { prisma } from "@/lib/db";
import { FARB_KLASSE, FARB_NAME } from "@/lib/mail/faehnchen";
import { adresseKurz, kurzDatum, mailLink, nachrichtLink } from "@/lib/mail/format";
import { ansichtListe, mailListe, ordnerListe, UNBEANTWORTET_TAGE, type Ansicht, type MailKopf } from "@/lib/mail/imap";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Mails" };

const ANSICHTEN: { wert: Ansicht; name: string; leer: string }[] = [
  { wert: "unbeantwortet", name: "Unbeantwortet", leer: `Alle Kundenmails der letzten ${UNBEANTWORTET_TAGE} Tage sind beantwortet.` },
  { wert: "markiert", name: "Markiert", leer: "Keine Mails mit Fähnchen." },
];


/** Kopfzeile: links „‹ Postfächer“ (nur am Handy), rechts „Neue Mail“. */
function Kopf({ titel, beschreibung }: { titel: string; beschreibung: string }) {
  return (
    <PageHeader title={titel} description={beschreibung}>
      <span className="md:hidden">
        <KopfLink href="/mails/postfaecher">
          <span className="-ml-2 inline-flex items-center">
            <ChevronLeft className="size-6" strokeWidth={2.4} />
            Postfächer
          </span>
        </KopfLink>
      </span>
      <span className="flex-1" />
      <KreisKnopf href="/mails/neu" label="Neue Mail" icon={PenLine} />
    </PageHeader>
  );
}

/** Graue Liste in Karte, Trennlinien ab dem Text wie in Apple Mail. */
function MailListe({ children }: { children: React.ReactNode }) {
  return <ul className="overflow-hidden rounded-xl bg-card [&>li:not(:first-child)_.trenner]:border-t">{children}</ul>;
}

function Leer({ children }: { children: React.ReactNode }) {
  return <p className="rounded-xl bg-card px-4 py-8 text-center text-[15px] text-muted-foreground">{children}</p>;
}

function Fuss({ children }: { children: React.ReactNode }) {
  return <p className="px-4 pt-2 text-[13px] text-muted-foreground">{children}</p>;
}

export default async function MailsPage({ searchParams }: PageProps<"/mails">) {
  const params = await searchParams;
  const ansicht = ANSICHTEN.find((a) => a.wert === params.ansicht);
  if (ansicht) return <AnsichtSeite ansicht={ansicht} gesendet={params.gesendet} />;
  const pfad = typeof params.ordner === "string" ? params.ordner : "INBOX";
  const seite = Math.max(1, Number(params.seite) || 1);
  const suche = typeof params.suche === "string" ? params.suche.trim().slice(0, 200) : "";
  const extra: Record<string, string> = suche ? { suche } : {};

  let daten;
  try {
    const [ordner, liste, anfragen] = await Promise.all([ordnerListe(), mailListe(pfad, seite, suche), prisma.mailAnalyse.count({ where: { status: "NEU" } })]);
    daten = { ordner, anfragen, ...liste };
  } catch (fehler) {
    return (
      <>
        <PageHeader title="Mails" />
        <MailFehler fehler={fehler} />
      </>
    );
  }

  const { ordner, mails, seiten, gesamt, anfragen } = daten;
  const aktuell = ordner.find((o) => o.pfad === pfad);
  const name = aktuell?.name ?? pfad;
  const ungelesen = aktuell?.ungelesen ?? 0;

  return (
    <>
      <Kopf
        titel={name}
        beschreibung={suche ? `${gesamt} Treffer für „${suche}“` : `${gesamt} ${gesamt === 1 ? "Mail" : "Mails"}${ungelesen ? ` · ${ungelesen} ungelesen` : ""}`}
      />
      <div className="grid gap-6 md:grid-cols-[15rem_1fr]">
        <PostfachSpalte ordner={ordner} aktiv={pfad} anfragen={anfragen} />
        <section className="min-w-0">
          <GesendetHinweis wert={params.gesendet} />
          <VerschobenHinweis ordner={ordner} ziel={params.verschoben} von={params.von} neu={params.neu} />
          <form action="/mails" role="search" className="mb-4 flex items-center gap-2">
            <input type="hidden" name="ordner" value={pfad} />
            <label className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
              <input
                key={`${pfad}|${suche}`}
                type="search"
                name="suche"
                defaultValue={suche}
                placeholder="Suchen"
                aria-label={`In „${name}“ suchen`}
                enterKeyHint="search"
                className="h-9 w-full rounded-[10px] bg-muted pr-3 pl-8 text-[17px] outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring/40 md:text-[15px]"
              />
            </label>
            {suche && (
              <Link href={mailLink(pfad)} aria-label="Suche aufheben" className="inline-flex h-9 items-center gap-1 px-1 text-[17px] text-brand hover:opacity-80 md:text-[15px]">
                <X className="size-4" /> Abbrechen
              </Link>
            )}
          </form>
          {mails.length === 0 ? (
            <Leer>{suche ? "Keine passenden Mails in diesem Ordner." : "Keine Mails in diesem Ordner."}</Leer>
          ) : (
            <MailListe>
              {mails.map((m) => (
                <MailZeile key={m.uid} m={m} href={nachrichtLink(pfad, m.uid, extra)} gesendet={aktuell?.spezial === "\\Sent"} />
              ))}
            </MailListe>
          )}
          {seiten > 1 && (
            <div className="mt-3 flex items-center justify-between px-1 text-[15px]">
              {seite > 1 ? (
                <Link href={mailLink(pfad, { ...extra, seite: seite - 1 })} className="inline-flex items-center text-brand hover:opacity-80">
                  <ChevronLeft className="size-5" /> Neuere
                </Link>
              ) : (
                <span />
              )}
              <span className="text-muted-foreground">
                Seite {seite} von {seiten}
              </span>
              {seite < seiten ? (
                <Link href={mailLink(pfad, { ...extra, seite: seite + 1 })} className="inline-flex items-center text-brand hover:opacity-80">
                  Ältere <ChevronRight className="size-5" />
                </Link>
              ) : (
                <span />
              )}
            </div>
          )}
          <Fuss>Geöffnete Mails gelten als gelesen, auch in Apple Mail. Gesendet wird nur nach deiner Bestätigung, gelöscht wird nie etwas – auch nicht beim Verschieben.</Fuss>
        </section>
      </div>
    </>
  );
}

/** Eine Mail wie in Apple Mail: Punkt für ungelesen, Absender fett, Datum rechts, Betreff darunter. */
function MailZeile({ m, href, gesendet, ordnerName }: { m: MailKopf; href: string; gesendet?: boolean; ordnerName?: string }) {
  const wer = adresseKurz(gesendet ? m.an[0] : m.von[0]);
  return (
    <li>
      <Link href={href} className="flex items-start gap-2.5 pl-2 transition-colors hover:bg-muted/60 active:bg-muted">
        <span className="mt-[19px] flex w-2.5 shrink-0 justify-center">
          {!m.gelesen && <span className="size-2.5 rounded-full bg-ton-blau" aria-label="ungelesen" />}
        </span>
        <Initialen name={wer || "?"} className="mt-2.5 size-10 text-[13px]" />
        <span className="trenner min-w-0 flex-1 border-border py-2.5 pr-3">
          <span className="flex items-baseline gap-2">
            <span className={cn("min-w-0 flex-1 truncate text-[17px]", m.gelesen ? "font-medium" : "font-semibold")}>
              {gesendet && <span className="font-normal text-muted-foreground">An: </span>}
              {wer || "(unbekannt)"}
            </span>
            <span className="shrink-0 text-[15px] text-muted-foreground tabular-nums">{kurzDatum(m.datum)}</span>
            <ChevronRight className="size-4 shrink-0 self-center text-muted-foreground/50" strokeWidth={2.6} aria-hidden />
          </span>
          <span className="flex items-center gap-2">
            <span className={cn("min-w-0 flex-1 truncate text-[15px]", m.gelesen ? "text-muted-foreground" : "text-foreground")}>{m.betreff}</span>
            <span className="flex shrink-0 items-center gap-1 text-muted-foreground">
              {m.beantwortet && <Reply className="size-3.5" aria-label="beantwortet" />}
              {m.hatAnhang && <Paperclip className="size-3.5" aria-label="mit Anhang" />}
              {m.farbe && <Flag className={cn("size-3.5 fill-current", FARB_KLASSE[m.farbe])} aria-label={`Fähnchen ${FARB_NAME[m.farbe]}`} />}
            </span>
          </span>
          {ordnerName && <span className="block truncate text-[13px] text-muted-foreground">{ordnerName}</span>}
        </span>
      </Link>
    </li>
  );
}

/** Ordnerübergreifende Ansicht („Unbeantwortet“, „Markiert“) */
async function AnsichtSeite({ ansicht, gesendet }: { ansicht: (typeof ANSICHTEN)[number]; gesendet?: string | string[] }) {
  let daten;
  try {
    const [ordner, mails, anfragen] = await Promise.all([ordnerListe(), ansichtListe(ansicht.wert), prisma.mailAnalyse.count({ where: { status: "NEU" } })]);
    daten = { ordner, mails, anfragen };
  } catch (fehler) {
    return (
      <>
        <PageHeader title={ansicht.name} />
        <MailFehler fehler={fehler} />
      </>
    );
  }
  const { ordner, mails, anfragen } = daten;
  const name = (pfad: string) => ordner.find((o) => o.pfad === pfad)?.name ?? pfad;
  const beschreibung =
    ansicht.wert === "unbeantwortet"
      ? `${mails.length} ${mails.length === 1 ? "Kundenmail" : "Kundenmails"} ohne Antwort – älteste zuerst`
      : `${mails.length} ${mails.length === 1 ? "Mail" : "Mails"} mit Fähnchen aus allen Ordnern`;
  const liste = ansicht.wert === "unbeantwortet" ? [...mails].reverse() : mails;

  return (
    <>
      <Kopf titel={ansicht.name} beschreibung={beschreibung} />
      <div className="grid gap-6 md:grid-cols-[15rem_1fr]">
        <PostfachSpalte ordner={ordner} aktiv={`ansicht:${ansicht.wert}`} anfragen={anfragen} />
        <section className="min-w-0">
          <GesendetHinweis wert={gesendet} />
          {liste.length === 0 ? (
            <Leer>{ansicht.leer}</Leer>
          ) : (
            <MailListe>
              {liste.map((m) => (
                <MailZeile key={`${m.pfad}#${m.uid}`} m={m} href={nachrichtLink(m.pfad, m.uid)} ordnerName={name(m.pfad)} />
              ))}
            </MailListe>
          )}
          <Fuss>
            {ansicht.wert === "unbeantwortet"
              ? "Kundenmails aus „1 Kunden & Anfragen“. Sobald du antwortest (im Cockpit oder in Apple Mail), verschwindet die Mail von hier."
              : "Fähnchen setzt du in der Mail oben rechts – Rot, Gelb oder Grün. Sie erscheinen auch am iPhone."}
          </Fuss>
        </section>
      </div>
    </>
  );
}
