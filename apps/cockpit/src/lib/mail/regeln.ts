import "server-only";
import type { MailRegel } from "@/generated/prisma/client";
import { prisma } from "@/lib/db";
import { absenderNachOrdner, ausPosteingangVerschieben, posteingangLesen, sortierOrdner, type PosteingangMail } from "@/lib/mail/imap";

// Mail-Regeln: Der Worker lernt aus den Ordnern, in die Celiano bisher selbst
// einsortiert hat, und schlägt Regeln vor. Erst wenn Celiano eine Regel übernimmt,
// verschiebt der Worker passende Mails aus dem Posteingang automatisch.
// Gelöscht wird nie etwas; jede Verschiebung steht im Protokoll und lässt sich
// zurücknehmen. Markierte Mails (Fähnchen) bleiben immer im Posteingang.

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

/** Posteingang nach den übernommenen Regeln sortieren. */
export async function posteingangSortieren() {
  const regeln = await prisma.mailRegel.findMany({ where: { status: "AUTOMATISCH" } });
  if (!regeln.length) return { verschoben: 0 };
  const [mails, ordner, ausnahmen] = await Promise.all([
    posteingangLesen(),
    sortierOrdner(),
    prisma.mailVerschiebung.findMany({ where: { rueckgaengig: true, messageId: { not: null } }, select: { messageId: true } }),
  ]);
  const gesperrt = new Set(ausnahmen.map((a) => a.messageId));
  const vorhanden = new Set(ordner);

  const plan: { mail: PosteingangMail; regel: MailRegel }[] = [];
  for (const mail of mails) {
    if (mail.markiert || (mail.messageId && gesperrt.has(mail.messageId))) continue;
    const regel = regelFuer(mail, regeln);
    if (regel && vorhanden.has(regel.zielOrdner)) plan.push({ mail, regel });
    if (plan.length >= MAX_PRO_LAUF) break;
  }
  if (!plan.length) return { verschoben: 0 };

  const gruppen = new Map<string, number[]>();
  for (const p of plan) gruppen.set(p.regel.zielOrdner, [...(gruppen.get(p.regel.zielOrdner) ?? []), p.mail.uid]);
  const neueUids = await ausPosteingangVerschieben(gruppen);

  const erledigt = plan.filter((p) => neueUids.has(p.mail.uid));
  await prisma.mailVerschiebung.createMany({
    data: erledigt.map((p) => ({
      regelId: p.regel.id,
      messageId: p.mail.messageId ?? null,
      absender: p.mail.absenderName.slice(0, 200),
      betreff: p.mail.betreff.slice(0, 300),
      von: "INBOX",
      nach: p.regel.zielOrdner,
      uid: neueUids.get(p.mail.uid) ?? null,
    })),
  });
  const proRegel = new Map<number, number>();
  for (const p of erledigt) proRegel.set(p.regel.id, (proRegel.get(p.regel.id) ?? 0) + 1);
  for (const [id, n] of proRegel) await prisma.mailRegel.update({ where: { id }, data: { treffer: { increment: n } } });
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
