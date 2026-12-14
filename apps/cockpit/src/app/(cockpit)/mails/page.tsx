import type { Metadata } from "next";
import Link from "next/link";
import { Flag, Info, MailQuestion, Paperclip, PenLine, Receipt, Reply, Sparkles, Wand2, Search, X } from "lucide-react";
import { GesendetHinweis } from "@/components/mail/gesendet-hinweis";
import { MailFehler } from "@/components/mail/mail-fehler";
import { VerschobenHinweis } from "@/components/mail/verschoben-hinweis";
import { OrdnerAuswahl } from "@/components/mail/ordner-auswahl";
import { OrdnerListe } from "@/components/mail/ordner-liste";
import { Initialen } from "@/components/ton";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FARB_KLASSE, FARB_NAME } from "@/lib/mail/faehnchen";
import { adresseKurz, kurzDatum, mailLink, nachrichtLink } from "@/lib/mail/format";
import { ansichtListe, mailListe, ordnerListe, UNBEANTWORTET_TAGE, type Ansicht, type MailKopf } from "@/lib/mail/imap";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Mails" };

const ANSICHTEN: { wert: Ansicht; name: string; leer: string }[] = [
  { wert: "unbeantwortet", name: "Unbeantwortet", leer: `Alle Kundenmails der letzten ${UNBEANTWORTET_TAGE} Tage sind beantwortet.` },
  { wert: "markiert", name: "Markiert", leer: "Keine Mails mit Fähnchen." },
];

function AnsichtLinks({ aktiv, mobil }: { aktiv?: Ansicht; mobil?: boolean }) {
  return ANSICHTEN.map((a) => {
    const Icon = a.wert === "markiert" ? Flag : MailQuestion;
    return (
      <Link
        key={a.wert}
        href={`/mails?ansicht=${a.wert}`}
        aria-current={a.wert === aktiv ? "page" : undefined}
        className={
          mobil
            ? "flex items-center gap-1.5 hover:text-foreground aria-[current=page]:font-medium aria-[current=page]:text-foreground"
            : "flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm text-muted-foreground hover:bg-muted hover:text-foreground aria-[current=page]:bg-muted aria-[current=page]:font-medium aria-[current=page]:text-foreground"
        }
      >
        <Icon className="size-4" /> {a.name}
      </Link>
    );
  });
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
    const [ordner, liste] = await Promise.all([ordnerListe(), mailListe(pfad, seite, suche)]);
    daten = { ordner, ...liste };
  } catch (fehler) {
    return (
      <>
        <PageHeader title="Mails" />
        <MailFehler fehler={fehler} />
      </>
    );
  }

  const { ordner, mails, seiten, gesamt } = daten;
  const aktuell = ordner.find((o) => o.pfad === pfad);

  return (
    <>
      <PageHeader
        title="Mails"
        description={`${aktuell?.name ?? pfad} · ${suche ? `${gesamt} Treffer für „${suche}“` : `${gesamt} Mails`}`}
      />
      <div className="mb-4 md:hidden">
        <OrdnerAuswahl ordner={ordner} aktiv={pfad} />
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
          <AnsichtLinks mobil />
          <Link href="/mails/anfragen" className="flex items-center gap-1.5 hover:text-foreground">
            <Sparkles className="size-4" /> Anfragen
          </Link>
          <Link href="/belege" className="flex items-center gap-1.5 hover:text-foreground">
            <Receipt className="size-4" /> Belege
          </Link>
          <Link href="/mails/regeln" className="flex items-center gap-1.5 hover:text-foreground">
            <Wand2 className="size-4" /> Mail-Regeln
          </Link>
        </div>
      </div>
      <div className="grid gap-6 md:grid-cols-[14rem_1fr]">
        <aside className="hidden md:block">
          <nav className="mb-3 grid gap-0.5 border-b pb-3">
            <AnsichtLinks />
          </nav>
          <OrdnerListe ordner={ordner} aktiv={pfad} />
          <Link href="/mails/anfragen" className="mt-4 flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-muted-foreground hover:bg-muted hover:text-foreground">
            <Sparkles className="size-4" /> Anfragen (KI)
          </Link>
          <Link href="/belege" className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-muted-foreground hover:bg-muted hover:text-foreground">
            <Receipt className="size-4" /> Belege für Lexware
          </Link>
          <Link href="/mails/regeln" className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-muted-foreground hover:bg-muted hover:text-foreground">
            <Wand2 className="size-4" /> Mail-Regeln
          </Link>
        </aside>
        <section className="min-w-0">
          <GesendetHinweis wert={params.gesendet} />
          <VerschobenHinweis ordner={ordner} ziel={params.verschoben} von={params.von} neu={params.neu} />
          <form action="/mails" role="search" className="mb-4 flex gap-2">
            <input type="hidden" name="ordner" value={pfad} />
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                key={`${pfad}|${suche}`}
                type="search"
                name="suche"
                defaultValue={suche}
                placeholder={`In „${aktuell?.name ?? pfad}“ suchen …`}
                aria-label="Mails suchen"
                className="h-10 pl-8"
              />
            </div>
            <Button type="submit" variant="outline" className="h-10">
              Suchen
            </Button>
            {suche && (
              <Button variant="ghost" className="h-10" aria-label="Suche aufheben" nativeButton={false} render={<Link href={mailLink(pfad)} />}>
                <X />
              </Button>
            )}
            <Button className="h-10" aria-label="Neue Mail" nativeButton={false} render={<Link href="/mails/neu" />}>
              <PenLine />
              <span className="hidden sm:inline">Neue Mail</span>
            </Button>
          </form>
          {mails.length === 0 ? (
            <p className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
              {suche ? "Keine passenden Mails in diesem Ordner." : "Keine Mails in diesem Ordner."}
            </p>
          ) : (
            <ul className="divide-y overflow-hidden rounded-xl bg-card">
              {mails.map((m) => (
                <MailZeile key={m.uid} m={m} href={nachrichtLink(pfad, m.uid, extra)} gesendet={aktuell?.spezial === "\\Sent"} />
              ))}
            </ul>
          )}
          {seiten > 1 && (
            <div className="mt-4 flex items-center justify-between text-sm text-muted-foreground">
              {seite > 1 ? (
                <Button variant="outline" size="sm" nativeButton={false} render={<Link href={mailLink(pfad, { ...extra, seite: seite - 1 })} />}>
                  Neuere
                </Button>
              ) : (
                <span />
              )}
              <span>
                Seite {seite} von {seiten}
              </span>
              {seite < seiten ? (
                <Button variant="outline" size="sm" nativeButton={false} render={<Link href={mailLink(pfad, { ...extra, seite: seite + 1 })} />}>
                  Ältere
                </Button>
              ) : (
                <span />
              )}
            </div>
          )}
          <p className="mt-4 flex items-center gap-1.5 text-xs text-muted-foreground">
            <Info className="size-3.5" />
            Geöffnete Mails gelten als gelesen, auch in Apple Mail. Gesendet wird nur nach deiner Bestätigung, gelöscht wird nie etwas – auch nicht beim Verschieben.
          </p>
        </section>
      </div>
    </>
  );
}

function MailZeile({ m, href, gesendet, ordnerName }: { m: MailKopf; href: string; gesendet?: boolean; ordnerName?: string }) {
  return (
    <li>
      <Link href={href} className="grid grid-cols-[auto_1fr_auto] items-center gap-x-3 gap-y-0.5 px-4 py-3 transition-colors hover:bg-muted/60">
        <Initialen name={adresseKurz(gesendet ? m.an[0] : m.von[0]) || "?"} className="row-span-2" />
        <span className={cn("flex min-w-0 items-center gap-2 truncate text-sm", !m.gelesen && "font-semibold")}>
          {!m.gelesen && <span className="size-2 shrink-0 rounded-full bg-brand" aria-label="ungelesen" />}
          <span className="truncate">{adresseKurz(gesendet ? m.an[0] : m.von[0]) || "(unbekannt)"}</span>
        </span>
        <span className="text-xs text-muted-foreground tabular-nums">{kurzDatum(m.datum)}</span>
        <span className={cn("truncate text-sm", m.gelesen ? "text-muted-foreground" : "text-foreground")}>
          {m.betreff}
          {ordnerName && <span className="ml-2 text-xs text-muted-foreground">· {ordnerName}</span>}
        </span>
        <span className="flex items-center gap-1 text-muted-foreground">
          {m.beantwortet && <Reply className="size-3.5" aria-label="beantwortet" />}
          {m.farbe && <Flag className={cn("size-3.5", FARB_KLASSE[m.farbe])} aria-label={`Fähnchen ${FARB_NAME[m.farbe]}`} />}
          {m.hatAnhang && <Paperclip className="size-3.5" aria-label="mit Anhang" />}
        </span>
      </Link>
    </li>
  );
}

/** Ordnerübergreifende Ansicht („Unbeantwortet“, „Markiert“) */
async function AnsichtSeite({ ansicht, gesendet }: { ansicht: (typeof ANSICHTEN)[number]; gesendet?: string | string[] }) {
  let daten;
  try {
    const [ordner, mails] = await Promise.all([ordnerListe(), ansichtListe(ansicht.wert)]);
    daten = { ordner, mails };
  } catch (fehler) {
    return (
      <>
        <PageHeader title="Mails" />
        <MailFehler fehler={fehler} />
      </>
    );
  }
  const { ordner, mails } = daten;
  const name = (pfad: string) => ordner.find((o) => o.pfad === pfad)?.name ?? pfad;
  const beschreibung =
    ansicht.wert === "unbeantwortet"
      ? `${mails.length} ${mails.length === 1 ? "Kundenmail" : "Kundenmails"} in „1 Kunden & Anfragen“ ohne Antwort – älteste zuerst`
      : `${mails.length} ${mails.length === 1 ? "Mail" : "Mails"} mit Fähnchen aus allen Ordnern`;
  const liste = ansicht.wert === "unbeantwortet" ? [...mails].reverse() : mails;

  return (
    <>
      <PageHeader title={ansicht.name} description={beschreibung} />
      <div className="mb-4 md:hidden">
        <OrdnerAuswahl ordner={ordner} aktiv="" />
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
          <AnsichtLinks aktiv={ansicht.wert} mobil />
        </div>
      </div>
      <div className="grid gap-6 md:grid-cols-[14rem_1fr]">
        <aside className="hidden md:block">
          <nav className="mb-3 grid gap-0.5 border-b pb-3">
            <AnsichtLinks aktiv={ansicht.wert} />
          </nav>
          <OrdnerListe ordner={ordner} aktiv="" />
        </aside>
        <section className="min-w-0">
          <GesendetHinweis wert={gesendet} />
          {liste.length === 0 ? (
            <p className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">{ansicht.leer}</p>
          ) : (
            <ul className="divide-y overflow-hidden rounded-xl bg-card">
              {liste.map((m) => (
                <MailZeile key={`${m.pfad}#${m.uid}`} m={m} href={nachrichtLink(m.pfad, m.uid)} ordnerName={name(m.pfad)} />
              ))}
            </ul>
          )}
          <p className="mt-4 flex items-center gap-1.5 text-xs text-muted-foreground">
            <Info className="size-3.5" />
            {ansicht.wert === "unbeantwortet"
              ? "Sobald du antwortest (im Cockpit oder in Apple Mail), verschwindet die Mail von hier."
              : "Fähnchen setzt du in der Mail oben rechts – Rot, Gelb oder Grün. Sie erscheinen auch am iPhone."}
          </p>
        </section>
      </div>
    </>
  );
}
