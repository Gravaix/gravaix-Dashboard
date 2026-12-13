import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { auftragAnlegen } from "@/app/(cockpit)/auftraege/actions";
import { AuftragFormular, type AuftragMail, type AuftragWerte } from "@/components/auftrag/auftrag-formular";
import { MailFehler } from "@/components/mail/mail-fehler";
import { PageHeader } from "@/components/page-header";
import { centZuEingabe } from "@/lib/auftrag/geld";
import { auftragNummer } from "@/lib/auftrag/status";
import { heuteTag, satzAusText, satzZuText, standardSatz } from "@/lib/auftrag/steuer";
import { prisma } from "@/lib/db";
import { kundenVorschlaege } from "@/lib/kunde/kunde";
import { langDatum } from "@/lib/mail/format";
import { mailFinden, mailLesen, vorschau } from "@/lib/mail/imap";

export const metadata: Metadata = { title: "Neuer Auftrag" };

const LEER: Omit<AuftragWerte, "steuer"> = {
  titel: "",
  kunde: "",
  kundeEmail: "",
  produkt: "",
  menge: "",
  gravur: "",
  preis: "",
  deadline: "",
  status: "ANFRAGE",
  quelle: "EIGEN",
  material: "",
  notizen: "",
};

export default async function NeuerAuftragPage({ searchParams }: PageProps<"/auftraege/neu">) {
  const params = await searchParams;
  let pfad = typeof params.ordner === "string" ? params.ordner : "";
  let uid = Number(params.uid);
  const leer: AuftragWerte = { ...LEER, steuer: satzZuText(standardSatz(heuteTag())) };
  const kunden = await kundenVorschlaege();

  // Neuer Auftrag ohne Mail – aus der Kundenkartei mit vorbelegtem Kunden
  if (!pfad) {
    const kundeId = Number(params.kunde);
    const kunde = Number.isInteger(kundeId) && kundeId > 0 ? await prisma.kunde.findUnique({ where: { id: kundeId } }) : null;
    // Aus dem Preisrechner: Titel, Menge, Preis und Material übernehmen
    const text = (name: string, max: number) => (typeof params[name] === "string" ? String(params[name]).slice(0, max) : "");
    const cent = (name: string) => {
      const n = Number(params[name]);
      return Number.isInteger(n) && n >= 0 && n <= 100_000_000 ? centZuEingabe(n) : "";
    };
    const menge = Number(params.menge);
    const ausRechner = {
      titel: text("titel", 200),
      produkt: text("produkt", 200),
      gravur: text("gravur", 2000),
      notizen: text("notizen", 5000),
      menge: Number.isInteger(menge) && menge > 0 ? String(menge) : "",
      preis: cent("preis"),
      material: cent("material"),
    };
    const steuer = typeof params.steuer === "string" && satzAusText(params.steuer) !== undefined ? params.steuer : leer.steuer;
    const werte: AuftragWerte = {
      ...leer,
      ...Object.fromEntries(Object.entries(ausRechner).filter(([, v]) => v !== "")),
      steuer,
      ...(kunde ? { kunde: kunde.name, kundeEmail: kunde.email ?? "" } : {}),
    };
    return (
      <>
        <PageHeader title="Neuer Auftrag" description={kunde ? `Für ${kunde.name}` : undefined} />
        <AuftragFormular aktion={auftragAnlegen} knopf="Auftrag anlegen" werte={werte} kunden={kunden} />
      </>
    );
  }

  // Aus einer Mail: Formular mit Absender, Betreff und Text vorausfüllen
  if (!Number.isInteger(uid) || uid < 1) notFound();
  let mail;
  try {
    // Von „Anfragen (KI)“ aus: Mail über ihre Kennung suchen, falls sie inzwischen verschoben wurde
    if (typeof params.mail === "string" && params.mail) {
      const ort = await mailFinden(params.mail.slice(0, 998), { pfad, uid });
      if (!ort) notFound();
      pfad = ort.pfad;
      uid = ort.uid;
    }
    mail = await mailLesen(pfad, uid);
  } catch (fehler) {
    return <MailFehler fehler={fehler} />;
  }
  if (!mail) notFound();

  // Bei eigenen Mails (z. B. aus „Gesendet“) ist der Kunde der Empfänger.
  const eigene = (process.env.MAIL_USER ?? "").toLowerCase();
  const vonMir = mail.von.some((a) => a.adresse?.toLowerCase() === eigene);
  const kunde = (vonMir ? mail.an : mail.antwortAn.length ? mail.antwortAn : mail.von)[0] ?? {};
  const text = vorschau(mail.text ?? "", 3000);
  const vorhanden = mail.messageId
    ? await prisma.auftrag.findMany({ where: { mailMessageId: mail.messageId }, select: { id: true, titel: true } })
    : [];

  // Hat Claude die Mail schon ausgewertet (Anfragen-Erkennung), Produkt, Menge, Gravur und Deadline übernehmen
  const ki = mail.messageId && !vonMir ? await prisma.mailAnalyse.findUnique({ where: { messageId: mail.messageId } }) : null;
  const kiKunde = ki?.istAnfrage ? (ki.firma ? `${ki.firma}${ki.kunde ? ` – ${ki.kunde}` : ""}` : ki.kunde) : null;
  const betreff = mail.betreff.replace(/^(\s*(re|aw|wg|fw|fwd)\s*:\s*)+/i, "").slice(0, 200);

  const werte: AuftragWerte = {
    ...leer,
    titel: ki?.istAnfrage && ki.produkt ? (ki.menge ? `${ki.menge}× ${ki.produkt}` : ki.produkt).slice(0, 200) : betreff,
    kunde: kiKunde || kunde.name || kunde.adresse || "",
    kundeEmail: kunde.adresse ?? "",
    // Mails aus dem Ordner „5 Lasergrafics Übernahme“ gehören zur Übernahme
    quelle: /lasergrafics/i.test(pfad) ? "LASERGRAFICS" : "EIGEN",
    ...(ki?.istAnfrage
      ? {
          produkt: ki.produkt ?? "",
          menge: ki.menge ? String(ki.menge) : "",
          gravur: ki.gravur ?? "",
          deadline: ki.deadline ? ki.deadline.toISOString().slice(0, 10) : "",
        }
      : {}),
    notizen: `Aus Mail vom ${langDatum(mail.datum)}:\n\n${text}`.trim(),
  };
  const auftragMail: AuftragMail = { ordner: pfad, uid, betreff: mail.betreff, anhaenge: mail.anhaenge };

  return (
    <>
      <PageHeader
        title="Neuer Auftrag aus Mail"
        description={
          ki?.istAnfrage
            ? "Produkt, Menge, Gravur und Deadline hat Claude aus der Mail gelesen – bitte kurz prüfen und den Preis ergänzen."
            : "Bitte kurz prüfen und ergänzen – Produkt, Menge und Preis stehen meist im Text."
        }
      />
      {vorhanden.length > 0 && (
        <p className="mb-4 max-w-2xl rounded-lg border border-brand/40 px-3 py-2 text-sm">
          Zu dieser Mail gibt es schon:{" "}
          {vorhanden.map((a, i) => (
            <span key={a.id}>
              {i > 0 && ", "}
              <Link href={`/auftraege/${a.id}`} className="underline underline-offset-2">
                {auftragNummer(a.id)} · {a.titel}
              </Link>
            </span>
          ))}
        </p>
      )}
      <AuftragFormular aktion={auftragAnlegen} knopf="Auftrag anlegen" werte={werte} mail={auftragMail} kunden={kunden} />
    </>
  );
}
