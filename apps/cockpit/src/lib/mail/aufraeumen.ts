import "server-only";
import type { MailRegel } from "@/generated/prisma/client";
import { prisma } from "@/lib/db";
import { ausPosteingangVerschieben, hauptOrdner, ordnerAnlegen, ordnerUmbenennen, posteingangLesen, type PosteingangMail } from "@/lib/mail/imap";
import { gesperrteMails, protokollieren, regelFuer, zielFuer, type Haupt, type Ziel } from "@/lib/mail/regeln";

// Einmal-Aufräumen und Einrichtung der Ordnerstruktur. Beides passiert nur auf Celianos
// Klick, mit Vorschau vorher. Gelöscht wird nichts; jeder Aufräum-Lauf lässt sich als
// Ganzes zurücknehmen.

/** Gewünschte Namen (Umbenennen nur, wenn der alte Name genau so existiert). */
const UMBENENNEN = [
  { nr: 4, alt: "4 Rechnungen", neu: "4 Rechnungen & Belege" },
  { nr: 7, alt: "7 Werbung & Akquise", neu: "7 Werbung & Newsletter" },
];
const MAKITO = "Makito";
const MAKITO_WORT = /makito/i;

export type Schritt = { text: string };

/** Was an der Ordnerstruktur noch fehlt. */
export async function ordnerSchritte(haupt?: Haupt) {
  const h = haupt ?? (await hauptOrdner());
  const schritte: Schritt[] = [];
  for (const u of UMBENENNEN) {
    if (h.nr[u.nr] === h.basis + u.alt && !h.alle.includes(h.basis + u.neu)) schritte.push({ text: `„${u.alt}“ umbenennen in „${u.neu}“` });
    else if (!h.nr[u.nr]) schritte.push({ text: `Ordner „${u.neu}“ anlegen` });
  }
  if (!h.nr[2]) schritte.push({ text: "Ordner „2 Lieferanten“ mit Unterordner „Makito“ anlegen" });
  else if (!h.makito) schritte.push({ text: `Unterordner „${MAKITO}“ in „${h.nr[2]}“ anlegen` });
  return schritte;
}

/** Gespeicherte Ordnerpfade in der Datenbank nachziehen (Regeln, Belege, Aufträge, Protokoll, KI). */
async function pfadeNachziehen(alt: string, neu: string, trenner: string) {
  const unter = `${alt}${trenner}%`;
  const ab = alt.length + 1;
  await prisma.$transaction([
    prisma.$executeRaw`UPDATE mail_regel SET "zielOrdner" = ${neu} || substr("zielOrdner", ${ab}) WHERE "zielOrdner" = ${alt} OR "zielOrdner" LIKE ${unter}`,
    prisma.$executeRaw`UPDATE beleg SET ordner = ${neu} || substr(ordner, ${ab}) WHERE ordner = ${alt} OR ordner LIKE ${unter}`,
    prisma.$executeRaw`UPDATE auftrag SET "mailOrdner" = ${neu} || substr("mailOrdner", ${ab}) WHERE "mailOrdner" = ${alt} OR "mailOrdner" LIKE ${unter}`,
    prisma.$executeRaw`UPDATE mail_verschiebung SET von = ${neu} || substr(von, ${ab}) WHERE von = ${alt} OR von LIKE ${unter}`,
    prisma.$executeRaw`UPDATE mail_verschiebung SET nach = ${neu} || substr(nach, ${ab}) WHERE nach = ${alt} OR nach LIKE ${unter}`,
    prisma.$executeRaw`UPDATE mail_analyse SET ordner = ${neu} || substr(ordner, ${ab}) WHERE ordner = ${alt} OR ordner LIKE ${unter}`,
  ]);
}

/** Ordnerstruktur einrichten. Gibt zurück, was gemacht wurde. */
export async function ordnerEinrichten() {
  let h = await hauptOrdner();
  const erledigt: string[] = [];
  for (const u of UMBENENNEN) {
    // Neue Namen neben den vorhandenen Ordnern (bei IONOS unter „INBOX/“)
    const alt = h.basis + u.alt;
    const neu = h.basis + u.neu;
    if (h.nr[u.nr] === alt && !h.alle.includes(neu)) {
      await ordnerUmbenennen(alt, neu);
      await pfadeNachziehen(alt, neu, h.trenner);
      erledigt.push(`„${u.alt}“ heißt jetzt „${u.neu}“`);
    } else if (!h.nr[u.nr]) {
      await ordnerAnlegen(neu);
      erledigt.push(`„${u.neu}“ angelegt`);
    }
  }
  if (!h.nr[2]) {
    await ordnerAnlegen(`${h.basis}2 Lieferanten`);
    erledigt.push("„2 Lieferanten“ angelegt");
    h = await hauptOrdner();
  }
  if (!h.makito && h.nr[2]) {
    await ordnerAnlegen(`${h.nr[2]}${h.trenner}${MAKITO}`);
    erledigt.push(`„${MAKITO}“ in „${h.nr[2]}“ angelegt`);
  }
  h = await hauptOrdner();
  const regeln = h.makito ? await makitoRegeln(h) : 0;
  if (regeln) erledigt.push(`${regeln} Makito-${regeln === 1 ? "Regel" : "Regeln"} aktiv`);
  return erledigt;
}

/**
 * Makito-Absender finden (aus „2 Lieferanten“ und dem Posteingang) und als Regeln für den
 * Makito-Ordner übernehmen. Vorhandene Makito-Regeln zeigen danach auch dorthin.
 */
async function makitoRegeln(h: Haupt) {
  const ziel = h.makito!;
  const mails = [...(await posteingangLesen()), ...(h.nr[2] ? await posteingangLesen(h.nr[2]) : []), ...(await posteingangLesen(ziel))];
  const domains = new Set(mails.map((m) => m.absender.split("@")[1] ?? "").filter((d) => MAKITO_WORT.test(d)));
  for (const wert of domains) {
    await prisma.mailRegel.upsert({
      where: { feld_wert: { feld: "DOMAIN", wert } },
      create: { feld: "DOMAIN", wert, zielOrdner: ziel, status: "AUTOMATISCH" },
      update: { zielOrdner: ziel, status: "AUTOMATISCH" },
    });
  }
  const r = await prisma.mailRegel.updateMany({ where: { wert: { contains: "makito", mode: "insensitive" } }, data: { zielOrdner: ziel, status: "AUTOMATISCH" } });
  return Math.max(r.count, domains.size);
}

export type Gruppe = { von: string; nach: string; grund: string; mails: { mail: PosteingangMail; ziel: Ziel }[] };

/** Was würde das Aufräumen verschieben? Posteingang und „2 Lieferanten“ (ohne Unterordner). */
export async function aufraeumPlan(): Promise<Gruppe[]> {
  const eigene = (process.env.MAIL_USER ?? "").toLowerCase();
  const [regeln, h, gesperrt] = await Promise.all([prisma.mailRegel.findMany({ where: { status: "AUTOMATISCH" } }), hauptOrdner(), gesperrteMails()]);
  const plan: { von: string; mail: PosteingangMail; ziel: Ziel }[] = [];
  const frei = (m: PosteingangMail) => !m.markiert && !(m.messageId && gesperrt.has(m.messageId)) && !(eigene && m.absender === eigene);

  for (const mail of (await posteingangLesen()).filter(frei)) {
    const ziel = zielFuer(mail, regeln, h);
    if (ziel) plan.push({ von: "INBOX", mail, ziel });
  }

  if (h.nr[2]) {
    const makito: MailRegel[] = h.makito ? regeln.filter((r) => r.zielOrdner === h.makito) : [];
    for (const mail of (await posteingangLesen(h.nr[2])).filter(frei)) {
      if (mail.rechnung && h.nr[4]) plan.push({ von: h.nr[2], mail, ziel: { ordner: h.nr[4], grund: "Rechnung" } });
      else {
        const regel = regelFuer(mail, makito);
        if (regel) plan.push({ von: h.nr[2], mail, ziel: { ordner: regel.zielOrdner, regel } });
      }
    }
  }

  const gruppen = new Map<string, Gruppe>();
  for (const p of plan) {
    const grund = p.ziel.grund ?? "Regel";
    const key = `${p.von}→${p.ziel.ordner}→${grund}`;
    const g = gruppen.get(key) ?? { von: p.von, nach: p.ziel.ordner, grund, mails: [] };
    g.mails.push({ mail: p.mail, ziel: p.ziel });
    gruppen.set(key, g);
  }
  return [...gruppen.values()].sort((a, b) => b.mails.length - a.mails.length);
}

/** Aufräumen ausführen. Gibt die Anzahl und die Kennung des Laufs zurück. */
export async function aufraeumen() {
  const gruppen = await aufraeumPlan();
  const lauf = `aufraeumen-${new Date().toISOString()}`;
  let anzahl = 0;
  const vonOrdner = [...new Set(gruppen.map((g) => g.von))];
  for (const von of vonOrdner) {
    const eigene = gruppen.filter((g) => g.von === von);
    const ziele = new Map<string, number[]>();
    for (const g of eigene) ziele.set(g.nach, [...(ziele.get(g.nach) ?? []), ...g.mails.map((m) => m.mail.uid)]);
    const neu = await ausPosteingangVerschieben(ziele, von);
    const erledigt = eigene.flatMap((g) => g.mails).filter((m) => neu.has(m.mail.uid));
    await protokollieren(
      erledigt.map((m) => ({ mail: m.mail, ziel: { ...m.ziel, grund: `Aufräumen: ${m.ziel.grund ?? "Regel"}` } })),
      von,
      neu,
      lauf,
    );
    anzahl += erledigt.length;
  }
  return { anzahl, lauf };
}

/** Bisherige Aufräum-Läufe (für „Ganzen Lauf rückgängig“). */
export async function aufraeumLaeufe() {
  const z = await prisma.mailVerschiebung.groupBy({
    by: ["lauf"],
    where: { lauf: { not: null } },
    _count: true,
    _min: { createdAt: true },
    orderBy: { lauf: "desc" },
    take: 10,
  });
  const offen = await prisma.mailVerschiebung.groupBy({ by: ["lauf"], where: { lauf: { in: z.map((x) => x.lauf!) }, rueckgaengig: false }, _count: true });
  return z.map((x) => ({ lauf: x.lauf!, anzahl: x._count, am: x._min.createdAt, offen: offen.find((o) => o.lauf === x.lauf)?._count ?? 0 }));
}

/** Ganzen Aufräum-Lauf zurücknehmen: jede Mail zurück in den Ordner, aus dem sie kam. */
export async function laufZuruecknehmen(lauf: string) {
  const liste = await prisma.mailVerschiebung.findMany({ where: { lauf, rueckgaengig: false, uid: { not: null } } });
  let anzahl = 0;
  const paare = new Map<string, typeof liste>();
  for (const v of liste) paare.set(`${v.nach}\u0000${v.von}`, [...(paare.get(`${v.nach}\u0000${v.von}`) ?? []), v]);
  for (const [key, eintraege] of paare) {
    const [nach, von] = key.split("\u0000");
    const neu = await ausPosteingangVerschieben(new Map([[von, eintraege.map((e) => e.uid!)]]), nach);
    const zurueck = eintraege.filter((e) => neu.has(e.uid!));
    await prisma.mailVerschiebung.updateMany({ where: { id: { in: zurueck.map((e) => e.id) } }, data: { rueckgaengig: true } });
    anzahl += zurueck.length;
  }
  return anzahl;
}
