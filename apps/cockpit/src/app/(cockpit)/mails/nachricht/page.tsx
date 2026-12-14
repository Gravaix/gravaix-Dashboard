import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarPlus, ChevronLeft, ClipboardList, ClipboardPlus, ImageOff, Paperclip, Reply, ReplyAll, Sparkles, type LucideIcon } from "lucide-react";
import { KopfLink } from "@/components/liste";
import { MailFehler } from "@/components/mail/mail-fehler";
import { VerlaufListe } from "@/components/mail/verlauf-liste";
import { FaehnchenKnopf } from "@/components/mail/faehnchen-knopf";
import { GelesenKnopf } from "@/components/mail/gelesen-knopf";
import { GesendetHinweis } from "@/components/mail/gesendet-hinweis";
import { MailFrame } from "@/components/mail/mail-frame";
import { VerschiebenLeiste } from "@/components/mail/verschieben-leiste";
import { Initialen } from "@/components/ton";
import { Button } from "@/components/ui/button";
import { auftragNummer } from "@/lib/auftrag/status";
import { prisma } from "@/lib/db";
import { adresseKurz, adresseLang, groesse, langDatum, mailLink, nachrichtLink } from "@/lib/mail/format";
import { mailLesen, ordnerListe, verlauf } from "@/lib/mail/imap";

export const metadata: Metadata = { title: "Mail" };

function Zeile({ label, wert }: { label: string; wert: string }) {
  if (!wert) return null;
  return (
    <div className="flex gap-2">
      <dt className="w-7 shrink-0 text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words text-muted-foreground">{wert}</dd>
    </div>
  );
}

/** Aktionsknopf wie in der iPhone-Kontakte-App: Symbol über kurzem Text. */
function Aktion({ href, icon: Icon, label, haupt }: { href: string; icon: LucideIcon; label: string; haupt?: boolean }) {
  return (
    <Link
      href={href}
      className={`flex flex-col items-center gap-1 rounded-xl px-1 py-2.5 text-[12px] font-medium transition-opacity hover:opacity-85 ${haupt ? "bg-primary text-primary-foreground" : "bg-card text-brand"}`}
    >
      <Icon className="size-5" strokeWidth={2} />
      <span className="truncate">{label}</span>
    </Link>
  );
}

export default async function NachrichtPage({ searchParams }: PageProps<"/mails/nachricht">) {
  const params = await searchParams;
  const pfad = typeof params.ordner === "string" ? params.ordner : "INBOX";
  const uid = Number(params.uid);
  const bilder = params.bilder === "1";
  const suche = typeof params.suche === "string" ? params.suche : "";
  if (!Number.isInteger(uid) || uid < 1) notFound();

  let mail, gespraech, ordner;
  try {
    // Verlauf und Ordner sind Zugaben: klappt das nicht, wird die Mail trotzdem angezeigt.
    [mail, gespraech, ordner] = await Promise.all([
      mailLesen(pfad, uid),
      verlauf(pfad, uid).catch(() => []),
      ordnerListe().catch(() => []),
    ]);
  } catch (fehler) {
    return <MailFehler fehler={fehler} />;
  }
  if (!mail) notFound();

  // Aufträge, die mit dieser Mail oder einer Mail aus demselben Verlauf verknüpft sind
  const kennungen = [mail.messageId, ...gespraech.map((e) => e.messageId)].filter((x): x is string => !!x);
  const auftraege = kennungen.length
    ? await prisma.auftrag.findMany({
        where: { mailMessageId: { in: kennungen } },
        select: { id: true, titel: true },
        orderBy: { id: "asc" },
      })
    : [];

  // Einschätzung der Anfragen-Erkennung (Claude), falls die Mail schon geprüft wurde
  const ki = mail.messageId ? await prisma.mailAnalyse.findUnique({ where: { messageId: mail.messageId } }) : null;
  const kiAngaben = ki?.istAnfrage
    ? [
        ki.produkt,
        ki.menge ? `${ki.menge} Stück` : null,
        ki.gravur ? `Gravur: ${ki.gravur}` : null,
        ki.deadline ? `bis ${ki.deadline.toLocaleDateString("de-DE", { timeZone: "UTC" })}` : null,
      ].filter(Boolean)
    : [];

  const hatBilder = !!mail.html && /<img\b[^>]*\bsrc\s*=\s*["']?https?:/i.test(mail.html);

  return (
    <article className="grid gap-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <KopfLink href={mailLink(pfad, suche ? { suche } : {})}>
          <span className="-ml-2 inline-flex min-w-0 items-center">
            <ChevronLeft className="size-6 shrink-0" strokeWidth={2.4} />
            <span className="truncate">{ordner.find((o) => o.pfad === pfad)?.name ?? "Zurück"}</span>
          </span>
        </KopfLink>
        <div className="flex flex-wrap items-center gap-2">
          <FaehnchenKnopf key={`f${uid}`} pfad={pfad} uid={uid} farbe={mail.farbe} />
          <GelesenKnopf key={uid} pfad={pfad} uid={uid} gelesen={mail.gelesen} />
        </div>
      </div>
      <nav className="grid grid-cols-4 gap-2" aria-label="Aktionen">
        <Aktion haupt href={`/mails/neu?${new URLSearchParams({ ordner: pfad, uid: String(uid) })}`} icon={Reply} label="Antworten" />
        <Aktion href={`/mails/neu?${new URLSearchParams({ ordner: pfad, uid: String(uid), art: "allen" })}`} icon={ReplyAll} label="Allen" />
        <Aktion href={`/auftraege/neu?${new URLSearchParams({ ordner: pfad, uid: String(uid) })}`} icon={ClipboardPlus} label="Auftrag" />
        <Aktion href={`/kalender/neu?${new URLSearchParams({ ordner: pfad, uid: String(uid) })}`} icon={CalendarPlus} label="Termin" />
      </nav>
      <VerschiebenLeiste ordner={ordner} pfad={pfad} uid={uid} />
      {auftraege.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <ClipboardList className="size-4 text-muted-foreground" />
          <span className="text-muted-foreground">Auftrag:</span>
          {auftraege.map((a) => (
            <Link key={a.id} href={`/auftraege/${a.id}`} className="rounded-md bg-muted px-2 py-0.5 hover:underline">
              {auftragNummer(a.id)} · {a.titel}
            </Link>
          ))}
        </div>
      )}
      {ki && (
        <div className={`flex gap-2.5 rounded-xl px-3.5 py-2.5 text-sm ${ki.istAnfrage ? "border border-ton-blau/30 bg-ton-blau/8" : "bg-muted text-muted-foreground"}`}>
          <Sparkles className={`mt-0.5 size-4 shrink-0 ${ki.istAnfrage ? "text-ton-blau" : "text-muted-foreground"}`} />
          <div className="min-w-0 break-words">
            <p>
              <span className="font-medium">{ki.istAnfrage ? "Kundenanfrage" : ki.automatisch ? "Systemmail" : "Keine Kundenanfrage"}</span>
              {ki.zusammenfassung ? ` – ${ki.zusammenfassung}` : ""}
            </p>
            {!ki.istAnfrage && ki.zielOrdner && (
              <p className="text-muted-foreground">
                Passt nach „{ki.zielOrdner}“{ki.zielSicher ? "" : " (nicht sicher, darum nicht verschoben)"}
              </p>
            )}
            {kiAngaben.length > 0 && <p className="text-muted-foreground">{kiAngaben.join(" · ")}</p>}
          </div>
        </div>
      )}
      <GesendetHinweis wert={params.gesendet} />

      <header className="grid gap-3 rounded-xl bg-card p-4">
        <div className="flex items-start gap-3">
          <Initialen name={adresseKurz(mail.von[0]) || "?"} className="size-11 text-sm" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3">
              <p className="min-w-0 font-semibold break-words">
                {adresseKurz(mail.von[0]) || "(unbekannt)"}
                {mail.von[0]?.adresse && mail.von[0].name && <span className="ml-1.5 text-sm font-normal text-muted-foreground">{mail.von[0].adresse}</span>}
              </p>
              <p className="text-xs text-muted-foreground tabular-nums">{langDatum(mail.datum)}</p>
            </div>
            <dl className="mt-0.5 grid gap-0.5 text-sm">
              <Zeile label="An" wert={mail.an.map(adresseLang).join(", ")} />
              <Zeile label="Cc" wert={mail.cc.map(adresseLang).join(", ")} />
            </dl>
          </div>
        </div>
        <h1 className="border-t pt-3 text-[20px] font-semibold leading-snug tracking-tight break-words md:text-[22px]">{mail.betreff}</h1>
      </header>

      {mail.anhaenge.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {mail.anhaenge.map((a) => (
            <li key={a.nr}>
              <a
                href={`/api/mail/anhang?${new URLSearchParams({ ordner: pfad, uid: String(uid), nr: String(a.nr) })}`}
                target="_blank"
                rel="noopener"
                className="flex max-w-72 items-center gap-2 rounded-xl bg-card px-3 py-2 text-sm transition-colors hover:bg-muted"
              >
                <Paperclip className="size-4 shrink-0 text-brand" />
                <span className="truncate">{a.name}</span>
                <span className="shrink-0 text-xs text-muted-foreground">{groesse(a.groesse)}</span>
              </a>
            </li>
          ))}
        </ul>
      )}

      {hatBilder && !bilder && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-muted px-3 py-2 text-sm text-muted-foreground">
          <span className="flex items-center gap-2">
            <ImageOff className="size-4" />
            Bilder von außen sind blockiert (Schutz vor Tracking).
          </span>
          <Button variant="outline" size="sm" nativeButton={false} render={<Link href={nachrichtLink(pfad, uid, { bilder: "1", ...(suche ? { suche } : {}) })} />}>
            Bilder laden
          </Button>
        </div>
      )}

      {mail.html ? (
        <MailFrame html={mail.html} bilderErlaubt={bilder} />
      ) : (
        <div className="rounded-xl bg-card p-4 text-[16px] leading-relaxed whitespace-pre-wrap break-words">{mail.text || "(leer)"}</div>
      )}
      <VerlaufListe eintraege={gespraech} aktuell={{ pfad, uid }} />
    </article>
  );
}
