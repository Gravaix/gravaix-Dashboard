import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { MailFehler } from "@/components/mail/mail-fehler";
import { VerlaufListe } from "@/components/mail/verlauf-liste";
import { MailFormular, type Vorlage } from "@/components/mail/mail-formular";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { datumText } from "@/lib/angebot/angebot";
import { firmendatenLaden } from "@/lib/angebot/firma";
import { prisma } from "@/lib/db";
import { freigabeLink } from "@/lib/freigabe/freigabe";
import { adresseLang, langDatum, mailLink, nachrichtLink } from "@/lib/mail/format";
import { mailLesen, verlauf, type Adresse } from "@/lib/mail/imap";

export const metadata: Metadata = { title: "Neue Mail" };

/** Empfänger ohne doppelte und ohne die eigene Adresse. */
function empfaenger(liste: Adresse[]) {
  const eigene = (process.env.MAIL_USER ?? "").toLowerCase();
  const gesehen = new Set<string>();
  return liste
    .filter((a) => {
      const adr = a.adresse?.toLowerCase();
      if (!adr || adr === eigene || gesehen.has(adr)) return false;
      gesehen.add(adr);
      return true;
    })
    .map(adresseLang)
    .join(", ");
}

export default async function NeueMailPage({ searchParams }: PageProps<"/mails/neu">) {
  const params = await searchParams;
  const pfad = typeof params.ordner === "string" ? params.ordner : "";
  const uid = Number(params.uid);
  const allen = params.art === "allen";

  // Angebot per Mail: Empfänger, Betreff und Text vorbelegt, PDF hängt an
  const angebotId = Number(params.angebot);
  if (Number.isInteger(angebotId) && angebotId > 0) {
    const nachfassen = params.nachfassen === "1";
    const [a, firma] = await Promise.all([
      prisma.angebot.findUnique({ where: { id: angebotId }, include: { auftrag: { select: { titel: true, kundeEmail: true, kundeKartei: { select: { email: true } } } } } }),
      firmendatenLaden(),
    ]);
    if (!a) notFound();
    return (
      <>
        <div className="mb-2">
          <Button variant="ghost" size="sm" nativeButton={false} render={<Link href={`/angebote/${a.id}`} />}>
            <ArrowLeft />
            Zurück zum Angebot
          </Button>
        </div>
        <PageHeader title={nachfassen ? `Nachfassen: Angebot ${a.nummer}` : `Angebot ${a.nummer} senden`} />
        <MailFormular
          vorlage={{
            an: a.auftrag?.kundeEmail ?? a.auftrag?.kundeKartei?.email ?? "",
            cc: "",
            betreff: nachfassen
              ? `Nachfrage zu Ihrem Angebot ${a.nummer}${a.auftrag ? ` – ${a.auftrag.titel}` : ""}`
              : `Ihr Angebot ${a.nummer}${a.auftrag ? ` – ${a.auftrag.titel}` : ""}`,
            text: nachfassen
              ? `Guten Tag,\n\nich wollte kurz nachfragen, ob Sie mein Angebot ${a.nummer} vom ${datumText(a.datum)} erhalten haben und ob noch Fragen offen sind. Es gilt bis ${datumText(a.gueltigBis)} – ich hänge es Ihnen zur Sicherheit noch einmal an.\n\nÜber eine kurze Rückmeldung freue ich mich.\n\nMit freundlichen Grüßen\n${firma.inhaber || firma.name}\n`
              : `Guten Tag,\n\nvielen Dank für Ihre Anfrage. Im Anhang finden Sie mein Angebot ${a.nummer}, gültig bis ${datumText(a.gueltigBis)}.\n\nBei Fragen melden Sie sich gerne.\n\nMit freundlichen Grüßen\n${firma.inhaber || firma.name}\n`,
            angebot: { id: a.id, datei: `Angebot-${a.nummer}.pdf`, nachfassen },
          }}
        />
      </>
    );
  }

  // Gravurfreigabe per Mail: Link im Text, geht erst raus, wenn Celiano auf Senden tippt
  const freigabeId = Number(params.freigabe);
  if (Number.isInteger(freigabeId) && freigabeId > 0) {
    const [f, firma] = await Promise.all([
      prisma.freigabe.findUnique({
        where: { id: freigabeId },
        include: { auftrag: { select: { id: true, titel: true, kundeEmail: true, kundeKartei: { select: { email: true, ansprechpartner: true } } } } },
      }),
      firmendatenLaden(),
    ]);
    if (!f) notFound();
    const ansprechpartner = f.auftrag.kundeKartei?.ansprechpartner;
    return (
      <>
        <div className="mb-2">
          <Button variant="ghost" size="sm" nativeButton={false} render={<Link href={`/auftraege/${f.auftrag.id}#freigabe`} />}>
            <ArrowLeft />
            Zurück zum Auftrag
          </Button>
        </div>
        <PageHeader title={`Gravurfreigabe senden (Version ${f.version})`} />
        <MailFormular
          vorlage={{
            an: f.auftrag.kundeEmail ?? f.auftrag.kundeKartei?.email ?? "",
            cc: "",
            betreff: `Bitte prüfen: Gravurvorschau – ${f.auftrag.titel}`,
            text:
              `${ansprechpartner ? `Guten Tag ${ansprechpartner},` : "Guten Tag,"}\n\n` +
              `${f.version > 1 ? "hier ist die überarbeitete Vorschau Ihrer Gravur" : "Ihre Gravurvorschau ist fertig"}:\n\n` +
              `${freigabeLink(f.token)}\n\n` +
              `Schauen Sie sich alles in Ruhe an. Wenn es Ihnen gefällt, geben Sie die Gravur direkt auf der Seite frei. ` +
              `Möchten Sie noch etwas ändern, schreiben Sie es uns einfach dort.\n\n` +
              `Sobald Ihre Freigabe da ist, beginnen wir mit der Produktion.\n\n` +
              `Mit freundlichen Grüßen\n${firma.inhaber || firma.name}\n`,
          }}
        />
      </>
    );
  }

  // Neue Mail ohne Bezug
  if (!pfad || !uid) {
    return (
      <>
        <PageHeader title="Neue Mail" />
        <MailFormular vorlage={{ an: typeof params.an === "string" ? params.an.slice(0, 500) : "", cc: "", betreff: "", text: "" }} />
      </>
    );
  }

  if (!Number.isInteger(uid) || uid < 1) notFound();
  let mail, gespraech;
  try {
    // Verlauf ist eine Zugabe: klappt die Suche nicht, wird die Mail trotzdem angezeigt.
    [mail, gespraech] = await Promise.all([mailLesen(pfad, uid), verlauf(pfad, uid).catch(() => [])]);
  } catch (fehler) {
    return <MailFehler fehler={fehler} />;
  }
  if (!mail) notFound();

  const absender = mail.antwortAn.length ? mail.antwortAn : mail.von;
  const zitat = (mail.text ?? "").trimEnd().split("\n").map((z) => `> ${z}`).join("\n");
  const vorlage: Vorlage = {
    ordner: pfad,
    uid,
    an: empfaenger(allen ? [...absender, ...mail.an] : absender),
    cc: allen ? empfaenger(mail.cc.filter((c) => !absender.some((a) => a.adresse === c.adresse))) : "",
    betreff: /^(re|aw):/i.test(mail.betreff) ? mail.betreff : `Re: ${mail.betreff}`,
    text: `\n\nAm ${langDatum(mail.datum)} schrieb ${adresseLang(mail.von[0] ?? {})}:\n${zitat}\n`,
  };

  return (
    <>
      <div className="mb-2">
        <Button variant="ghost" size="sm" nativeButton={false} render={<Link href={nachrichtLink(pfad, uid)} />}>
          <ArrowLeft />
          Zurück zur Mail
        </Button>
      </div>
      <PageHeader title={allen ? "Allen antworten" : "Antworten"} />
      <MailFormular vorlage={vorlage} />
      <div className="mt-8">
        <VerlaufListe eintraege={gespraech} aktuell={{ pfad, uid }} titel="Worum es geht" />
      </div>
      <p className="mt-4 text-xs text-muted-foreground">
        Die Antwort landet auch im Ordner „Gesendet“ und die ursprüngliche Mail wird als beantwortet markiert.{" "}
        <Link href={mailLink(pfad)} className="underline">
          Zur Liste
        </Link>
      </p>
    </>
  );
}
