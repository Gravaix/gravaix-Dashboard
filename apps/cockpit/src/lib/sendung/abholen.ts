import "server-only";
import { prisma } from "@/lib/db";
import { versandMailsSuchen, type VersandMail } from "@/lib/mail/imap";
import { altePaketeAbschliessen } from "@/lib/sendung/liste";
import {
  absenderAusText,
  DIENST_NAME,
  ankunftFinden,
  berlinTag,
  ereignisSatz,
  namenSaeubern,
  parteienFinden,
  sendungenFinden,
  STATUS_STUFE,
  statusFinden,
  vonPaketdienst,
  type Status,
} from "@/lib/sendung/erkennen";

// Pakete aus dem Postfach: der Worker liest Versand-Mails, erkennt Sendungsnummern
// und hält Ankunftstag und Stand aktuell. Das Postfach wird nur gelesen.

/** So weit zurück wird gesucht. */
export const PAKETE_TAGE = 30;

function tagAlsDatum(tag: string) {
  return new Date(`${tag}T00:00:00Z`);
}

/** Erste Zeile, die den Stand beschreibt – als kurze Meldung in der Liste. */
function meldungAus(m: VersandMail) {
  return m.betreff.replace(/^(re|aw|fwd?|wg):\s*/i, "").slice(0, 160);
}

/** Offener Auftrag, an dessen Kunden die gesendete Mail ging (für ausgehende Pakete). */
async function auftragFuer(empfaenger: string[]) {
  if (!empfaenger.length) return null;
  const a = await prisma.auftrag.findFirst({
    where: { kundeEmail: { in: empfaenger, mode: "insensitive" }, status: { in: ["PRODUKTION", "VERSAND", "ERLEDIGT"] } },
    orderBy: { updatedAt: "desc" },
    select: { id: true, titel: true, kunde: true },
  });
  return a;
}

/** Aktueller Erkennungs-Stand. Erhöhen, wenn neue Felder aus alten Mails nachgelesen werden sollen. */
const STAND = 2;

type Kopf = { mailId: string; ordner: string; uid: number; betreff: string; datum: Date; status?: Status | null; satz?: string | null };

/** Mail im Verlauf festhalten – bei erneutem Lesen die vorhandene Zeile aktualisieren. */
async function mailMerken(kopf: Kopf, sendungId: number | null) {
  const daten = { ...kopf, stand: STAND };
  const r = await prisma.sendungMail.updateMany({ where: { mailId: kopf.mailId, sendungId }, data: daten });
  if (r.count === 0) await prisma.sendungMail.create({ data: { ...daten, sendungId } });
}

export async function paketeAbholen() {
  const seit = new Date(Date.now() - PAKETE_TAGE * 86_400_000);
  const bekannt = new Set(
    (await prisma.sendungMail.findMany({ where: { createdAt: { gte: new Date(seit.getTime() - 86_400_000) }, stand: { gte: STAND } }, select: { mailId: true } })).map((m) => m.mailId),
  );
  // Ältere geprüfte Mails brauchen wir nicht – sie liegen außerhalb des Suchzeitraums.
  const mails = await versandMailsSuchen(seit, bekannt);

  let neu = 0;
  let aktualisiert = 0;
  for (const m of mails) {
    const funde = sendungenFinden(m.text, m.html, `${m.absenderName} ${m.absender} ${m.betreff}`);
    const kopf: Kopf = { mailId: m.mailId, ordner: m.ordner, uid: m.uid, betreff: m.betreff, datum: m.datum };
    if (!funde.length) {
      await mailMerken(kopf, null);
      continue;
    }

    const status: Status = m.gesendet ? "UNTERWEGS" : statusFinden(m.betreff, m.text);
    kopf.status = status;
    kopf.satz = m.gesendet ? "Von dir verschickt" : ereignisSatz(m.betreff, m.text, status);
    const parteien: ReturnType<typeof parteienFinden> = m.gesendet ? {} : parteienFinden(m.text);
    const termin = m.gesendet ? null : ankunftFinden(`${m.betreff}\n${m.text}`, m.datum);
    const auftrag = m.gesendet ? await auftragFuer(m.empfaenger) : null;
    const titel = m.gesendet
      ? auftrag
        ? `${auftrag.titel} an ${auftrag.kunde}`
        : `An ${m.empfaenger[0] ?? "Kunde"}`
      : vonPaketdienst(m.absender)
        ? (parteien.absender?.name ?? absenderAusText(m.text) ?? null)
        : m.absenderName;
    const sauber = titel && !m.gesendet ? namenSaeubern(titel) : titel;

    for (const f of funde) {
      const vorher = await prisma.sendung.findUnique({ where: { dienst_nummer: { dienst: f.dienst, nummer: f.nummer } } });
      const ankunft = status === "ZUGESTELLT" ? berlinTag(m.datum) : termin?.ankunft;
      if (!vorher) {
        const s = await prisma.sendung.create({
          data: {
            dienst: f.dienst,
            nummer: f.nummer,
            richtung: m.gesendet ? "AUSGEHEND" : "EINGEHEND",
            titel: (sauber || `${DIENST_NAME[f.dienst]}-Paket`).slice(0, 120),
            status,
            ankunft: ankunft ? tagAlsDatum(ankunft) : null,
            ankunftBis: termin?.bis && status !== "ZUGESTELLT" ? tagAlsDatum(termin.bis) : null,
            link: f.link ?? null,
            meldung: kopf.satz ?? meldungAus(m),
            meldungAm: m.datum,
            auftragId: auftrag?.id ?? null,
            absender: parteien.absender?.name ?? null,
            absenderAdresse: parteien.absender?.adresse ?? null,
            empfaenger: parteien.empfaenger?.name ?? null,
            empfaengerAdresse: parteien.empfaenger?.adresse ?? null,
          },
        });
        await mailMerken(kopf, s.id);
        neu++;
        continue;
      }

      // Nur neuere Mails ändern den Stand – und ein späterer Stand wird nicht zurückgedreht,
      // außer ein Problem/eine Abholung kommt nach „heute“.
      const neuer = !vorher.meldungAm || m.datum >= vorher.meldungAm;
      const daten: Parameters<typeof prisma.sendung.update>[0]["data"] = {};
      if (neuer && !m.gesendet) {
        const vorwaerts = STATUS_STUFE[status] >= STATUS_STUFE[vorher.status] || status === "PROBLEM";
        if (vorher.status !== "ZUGESTELLT" && vorwaerts) daten.status = status;
        if (ankunft && vorher.status !== "ZUGESTELLT") {
          daten.ankunft = tagAlsDatum(ankunft);
          daten.ankunftBis = termin?.bis && status !== "ZUGESTELLT" ? tagAlsDatum(termin.bis) : null;
        }
        daten.meldung = kopf.satz ?? meldungAus(m);
        daten.meldungAm = m.datum;
      }
      if (!vorher.link && f.link) daten.link = f.link;
      if (!vorher.vonHand && sauber && vorher.titel === `${DIENST_NAME[vorher.dienst]}-Paket`) daten.titel = sauber.slice(0, 120);
      else if (!vorher.vonHand && vorher.richtung === "EINGEHEND" && namenSaeubern(vorher.titel) !== vorher.titel) daten.titel = namenSaeubern(vorher.titel);
      if (!vorher.absender && parteien.absender) {
        daten.absender = parteien.absender.name;
        daten.absenderAdresse = parteien.absender.adresse ?? null;
      }
      if (!vorher.empfaenger && parteien.empfaenger) {
        daten.empfaenger = parteien.empfaenger.name;
        daten.empfaengerAdresse = parteien.empfaenger.adresse ?? null;
      }
      if (m.gesendet && !vorher.vonHand) {
        daten.richtung = "AUSGEHEND";
        if (auftrag && !vorher.auftragId) daten.auftragId = auftrag.id;
      }
      if (Object.keys(daten).length) {
        await prisma.sendung.update({ where: { id: vorher.id }, data: daten });
        aktualisiert++;
      }
      await mailMerken(kopf, vorher.id);
    }
  }
  // Lange nichts mehr gehört: als angekommen ablegen, damit „Kommt an“ aktuell bleibt
  aktualisiert += await altePaketeAbschliessen();
  return { geprueft: mails.length, neu, aktualisiert };
}

export function paketeMeldung(r: { geprueft: number; neu: number; aktualisiert: number }) {
  return `${r.geprueft === 1 ? "1 Mail" : `${r.geprueft} Mails`} geprüft, ${r.neu === 1 ? "1 neues Paket" : `${r.neu} neue Pakete`}, ${r.aktualisiert} aktualisiert`;
}
