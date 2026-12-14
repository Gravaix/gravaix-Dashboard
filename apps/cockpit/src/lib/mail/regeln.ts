import "server-only";
import type { MailRegel } from "@/generated/prisma/client";
import { prisma } from "@/lib/db";
import { absenderNachOrdner, ausPosteingangVerschieben, hauptOrdner, posteingangLesen, type PosteingangMail } from "@/lib/mail/imap";

// Mail-Regeln: Der Worker lernt aus den Ordnern, in die Celiano bisher selbst
// einsortiert hat, und schlägt Regeln vor. Erst wenn Celiano eine Regel übernimmt,
// verschiebt der Worker passende Mails aus dem Posteingang automatisch.
// Gelöscht wird nie etwas; jede Verschiebung steht im Protokoll und lässt sich
// zurücknehmen. Markierte Mails (Fähnchen) bleiben immer im Posteingang.
//
// Reihenfolge beim Sortieren:
//   1. Rechnung (PDF + „Rechnung/Invoice/Factura …“)  → „4 Rechnungen …“, egal von wem (auch Makito)
//   2. übernommene Regeln (Adresse vor Domain vor Betreff) → deren Ordner
//   3. Newsletter/Werbung (Abmelde-Link, Verteiler)    → „7 Werbung …“
//   Danach sortiert die KI (wenn eingerichtet) den Rest: Kundenanfragen → „1 …“, andere Mails
//   nur, wenn sie sich beim Ordner sicher ist (siehe lib/ki/anfragen.ts).

/** Aus so vielen Monaten wird gelernt. */
const LERNEN_MONATE = 12;
/** Mindestens so viele Mails eines Absenders … */
const MIN_MAILS = 3;
/** … und mindestens dieser Anteil davon im selben Ordner. */
const MIN_ANTEIL = 0.9;
/** Höchstens so viele Mails pro Durchlauf verschieben. */
const MAX_PRO_LAUF = 200;

/** Bei diesen Anbietern teilen sich viele Menschen die Domain – dort nur genaue Adressen. */
const FREEMAIL = new Set([
  "gmail.com", "googlemail.com", "web.de", "gmx.de", "gmx.net", "gmx.at", "gmx.ch", "t-online.de", "outlook.com", "outlook.de",
  "hotmail.com", "hotmail.de", "live.com", "live.de", "msn.com", "icloud.com", "me.com", "mac.com", "yahoo.com", "yahoo.de",
  "aol.com", "aol.de", "posteo.de", "mail.de", "freenet.de", "online.de", "arcor.de", "vodafone.de", "ionos.de", "proton.me", "protonmail.com",
]);

function domainVon(adresse: string) {
  return adresse.split("@")[1] ?? "";
}

/** Welche Regel greift? Genaue Adresse vor Domain (die genaueste zuerst) vor Betreff. */
export function regelFuer(mail: Pick<PosteingangMail, "absender" | "betreff">, regeln: MailRegel[]) {
  const domain = domainVon(mail.absender);
  const betreff = mail.betreff.toLowerCase();
  return (
    regeln.find((r) => r.feld === "ADRESSE" && r.wert === mail.absender) ??
    regeln
      .filter((r) => r.feld === "DOMAIN" && domain && (domain === r.wert || domain.endsWith(`.${r.wert}`)))
      .sort((a, b) => b.wert.length - a.wert.length)[0] ??
    regeln.find((r) => r.feld === "BETREFF" && betreff.includes(r.wert))
  );
}

type Zaehler = Map<string, Map<string, number>>;
function zaehlen(z: Zaehler, schluessel: string, ordner: string) {
  const m = z.get(schluessel) ?? new Map<string, number>();
  m.set(ordner, (m.get(ordner) ?? 0) + 1);
  z.set(schluessel, m);
}
/** Häufigster Ordner, wenn er eindeutig genug ist. */
function eindeutig(m: Map<string, number>) {
  const gesamt = [...m.values()].reduce((s, n) => s + n, 0);
  const [ordner, anzahl] = [...m].sort((a, b) => b[1] - a[1])[0];
  return gesamt >= MIN_MAILS && anzahl / gesamt >= MIN_ANTEIL ? { ordner, anzahl, gesamt } : null;
}

/** Aus den Ordnern lernen und neue Vorschläge anlegen. Bestehende Entscheidungen bleiben unangetastet. */
export async function regelnLernen() {
  const seit = new Date();
  seit.setMonth(seit.getMonth() - LERNEN_MONATE);
  const eigeneDomain = domainVon((process.env.MAIL_USER ?? "").toLowerCase());
  const daten = (await absenderNachOrdner(seit)).filter((d) => domainVon(d.adresse) && domainVon(d.adresse) !== eigeneDomain);

  const nachDomain: Zaehler = new Map();
  const nachAdresse: Zaehler = new Map();
  for (const d of daten) {
    const domain = domainVon(d.adresse);
    if (!FREEMAIL.has(domain)) zaehlen(nachDomain, domain, d.ordner);
    zaehlen(nachAdresse, d.adresse, d.ordner);
  }

  const vorschlaege: { feld: "DOMAIN" | "ADRESSE"; wert: string; zielOrdner: string; belegtAnzahl: number; belegtGesamt: number }[] = [];
  const domainZiel = new Map<string, string>();
  for (const [domain, m] of nachDomain) {
    const e = eindeutig(m);
    if (!e) continue;
    domainZiel.set(domain, e.ordner);
    vorschlaege.push({ feld: "DOMAIN", wert: domain, zielOrdner: e.ordner, belegtAnzahl: e.anzahl, belegtGesamt: e.gesamt });
  }
  for (const [adresse, m] of nachAdresse) {
    const e = eindeutig(m);
    if (!e || domainZiel.get(domainVon(adresse)) === e.ordner) continue; // deckt schon die Domain-Regel ab
    vorschlaege.push({ feld: "ADRESSE", wert: adresse, zielOrdner: e.ordner, belegtAnzahl: e.anzahl, belegtGesamt: e.gesamt });
  }

  const bekannt = await prisma.mailRegel.findMany({ select: { id: true, feld: true, wert: true, status: true } });
  let neu = 0;
  for (const v of vorschlaege) {
    const alt = bekannt.find((b) => b.feld === v.feld && b.wert === v.wert);
    if (!alt) {
      await prisma.mailRegel.create({ data: { ...v, status: "VORSCHLAG" } });
      neu++;
    } else if (alt.status === "VORSCHLAG") {
      await prisma.mailRegel.update({ where: { id: alt.id }, data: { zielOrdner: v.zielOrdner, belegtAnzahl: v.belegtAnzahl, belegtGesamt: v.belegtGesamt } });
    }
  }
  return { mails: daten.length, vorschlaege: vorschlaege.length, neu };
}

export type Haupt = Awaited<ReturnType<typeof hauptOrdner>>;
export type Ziel = { ordner: string; regel?: MailRegel; grund?: string };

/** Wohin gehört diese Mail? undefined = bleibt, wo sie ist. */
export function zielFuer(mail: PosteingangMail, regeln: MailRegel[], haupt: Haupt): Ziel | undefined {
  if (mail.rechnung && haupt.nr[4]) return { ordner: haupt.nr[4], grund: "Rechnung" };
  const regel = regelFuer(mail, regeln);
  if (regel && haupt.alle.includes(regel.zielOrdner)) return { ordner: regel.zielOrdner, regel };
  if (mail.newsletter && haupt.nr[7]) return { ordner: haupt.nr[7], grund: "Newsletter" };
  return undefined;
}

/** Ausnahmen: Mails, deren Verschiebung Celiano zurückgenommen hat, bleiben, wo sie sind. */
export async function gesperrteMails() {
  const ausnahmen = await prisma.mailVerschiebung.findMany({ where: { rueckgaengig: true, messageId: { not: null } }, select: { messageId: true } });
  return new Set(ausnahmen.map((a) => a.messageId!));
}

/** Verschiebungen ins Protokoll schreiben und Treffer der Regeln zählen. */
export async function protokollieren(
  erledigt: { mail: PosteingangMail; ziel: Ziel }[],
  von: string,
  neueUids: Map<number, number | undefined>,
  lauf?: string,
) {
  await prisma.mailVerschiebung.createMany({
    data: erledigt.map((p) => ({
      regelId: p.ziel.regel?.id ?? null,
      grund: p.ziel.grund ?? null,
      lauf: lauf ?? null,
      messageId: p.mail.messageId ?? null,
      absender: p.mail.absenderName.slice(0, 200),
      betreff: p.mail.betreff.slice(0, 300),
      von,
      nach: p.ziel.ordner,
      uid: neueUids.get(p.mail.uid) ?? null,
    })),
  });
  const proRegel = new Map<number, number>();
  for (const p of erledigt) if (p.ziel.regel) proRegel.set(p.ziel.regel.id, (proRegel.get(p.ziel.regel.id) ?? 0) + 1);
  for (const [id, n] of proRegel) await prisma.mailRegel.update({ where: { id }, data: { treffer: { increment: n } } });
}

/** Posteingang sortieren: Rechnungen, übernommene Regeln, Newsletter. */
export async function posteingangSortieren() {
  const eigene = (process.env.MAIL_USER ?? "").toLowerCase();
  const [regeln, mails, haupt, gesperrt] = await Promise.all([
    prisma.mailRegel.findMany({ where: { status: "AUTOMATISCH" } }),
    posteingangLesen(),
    hauptOrdner(),
    gesperrteMails(),
  ]);

  const plan: { mail: PosteingangMail; ziel: Ziel }[] = [];
  for (const mail of mails) {
    if (mail.markiert || (mail.messageId && gesperrt.has(mail.messageId)) || (eigene && mail.absender === eigene)) continue;
    const ziel = zielFuer(mail, regeln, haupt);
    if (ziel) plan.push({ mail, ziel });
    if (plan.length >= MAX_PRO_LAUF) break;
  }
  if (!plan.length) return { verschoben: 0 };

  const gruppen = new Map<string, number[]>();
  for (const p of plan) gruppen.set(p.ziel.ordner, [...(gruppen.get(p.ziel.ordner) ?? []), p.mail.uid]);
  const neueUids = await ausPosteingangVerschieben(gruppen);
  const erledigt = plan.filter((p) => neueUids.has(p.mail.uid));
  await protokollieren(erledigt, "INBOX", neueUids);
  return { verschoben: erledigt.length };
}

/** Für die Anzeige: wie viele Mails im Posteingang würde jede Regel gerade verschieben? */
export async function posteingangTreffer(regeln: MailRegel[]) {
  const [mails, ausnahmen] = await Promise.all([
    posteingangLesen(),
    prisma.mailVerschiebung.findMany({ where: { rueckgaengig: true, messageId: { not: null } }, select: { messageId: true } }),
  ]);
  const gesperrt = new Set(ausnahmen.map((a) => a.messageId));
  const zaehler = new Map<number, number>();
  for (const mail of mails) {
    if (mail.markiert || (mail.messageId && gesperrt.has(mail.messageId))) continue;
    for (const r of regeln) {
      if (regelFuer(mail, [r])) zaehler.set(r.id, (zaehler.get(r.id) ?? 0) + 1);
    }
  }
  return { gesamt: mails.length, zaehler };
}
