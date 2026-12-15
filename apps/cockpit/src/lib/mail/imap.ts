import "server-only";
import { ImapFlow, type FetchMessageObject, type MessageStructureObject } from "imapflow";
import { simpleParser, type ParsedMail } from "mailparser";
import { bitsFuer, FARB_BITS, farbeAus, type Farbe } from "@/lib/mail/faehnchen";

// Zugriff aufs IONOS-Postfach. Das Postfach bleibt die Quelle der Wahrheit:
// Ordner werden zum Lesen nur lesend geöffnet (EXAMINE). Das Einzige, was das
// Cockpit ändert, sind Markierungen (gelesen, beantwortet), das Verschieben in
// andere Ordner und das Ablegen gesendeter Mails in „Gesendet“ – gelöscht wird nie etwas.

export class MailNichtEingerichtet extends Error {}

function config() {
  const user = process.env.MAIL_USER;
  const pass = process.env.MAIL_PASSWORD;
  if (!user || !pass) throw new MailNichtEingerichtet("MAIL_USER/MAIL_PASSWORD fehlen");
  return {
    host: process.env.MAIL_IMAP_HOST || "imap.ionos.de",
    port: Number(process.env.MAIL_IMAP_PORT || 993),
    secure: process.env.MAIL_IMAP_TLS !== "false",
    auth: { user, pass },
  };
}

async function mitPostfach<T>(fn: (client: ImapFlow) => Promise<T>): Promise<T> {
  const client = new ImapFlow({ ...config(), logger: false, connectionTimeout: 15_000 });
  await client.connect();
  try {
    return await fn(client);
  } finally {
    await client.logout().catch(() => client.close());
  }
}

async function mitOrdner<T>(pfad: string, fn: (client: ImapFlow) => Promise<T>, schreiben = false): Promise<T> {
  return mitPostfach(async (client) => {
    const lock = await client.getMailboxLock(pfad, { readOnly: !schreiben });
    try {
      return await fn(client);
    } finally {
      lock.release();
    }
  });
}

// ---------------------------------------------------------------------------
// Ordner

export type Ordner = {
  pfad: string;
  name: string;
  tiefe: number;
  ungelesen: number;
  anzahl: number;
  spezial?: string;
};

const SPEZIAL_NAMEN: Record<string, string> = {
  "\\Inbox": "Posteingang",
  "\\Sent": "Gesendet",
  "\\Drafts": "Entwürfe",
  "\\Junk": "Spam",
  "\\Trash": "Papierkorb",
  "\\Archive": "Archiv",
};
// Posteingang zuerst, dann eigene Ordner (1, 2, 3 …), System-Ordner am Ende.
const SPEZIAL_REIHENFOLGE = ["\\Inbox", "", "\\Drafts", "\\Sent", "\\Archive", "\\Junk", "\\Trash"];

/**
 * Pfadteile ohne führendes „INBOX“: Bei IONOS liegen die eigenen Ordner unter dem Posteingang
 * („INBOX/4 Rechnungen“), bei anderen Anbietern ganz oben („4 Rechnungen“). Beides zählt gleich.
 */
export function ordnerTeile(pfad: string, trenner = "/") {
  const teile = pfad.split(trenner);
  return teile.length > 1 && teile[0].toUpperCase() === "INBOX" ? teile.slice(1) : teile;
}

/** Name des Hauptordners, z. B. „4 Rechnungen“ für „INBOX/4 Rechnungen/2026“. */
export function hauptName(pfad: string, trenner = "/") {
  return ordnerTeile(pfad, trenner)[0];
}

/** Voller Pfad des Hauptordners, z. B. „INBOX/1 Kunden & Anfragen“ für „…/Erledigt“. */
export function hauptPfad(pfad: string, trenner = "/") {
  const teile = pfad.split(trenner);
  const n = teile.length - ordnerTeile(pfad, trenner).length + 1;
  return teile.slice(0, n).join(trenner);
}

export async function ordnerListe(): Promise<Ordner[]> {
  const liste = await mitPostfach((c) => c.list({ statusQuery: { messages: true, unseen: true } }));
  return liste
    .filter((o) => !o.flags.has("\\Noselect") && !o.flags.has("\\NonExistent"))
    .map((o) => ({
      pfad: o.path,
      name: (o.specialUse && SPEZIAL_NAMEN[o.specialUse]) || o.name,
      tiefe: ordnerTeile(o.path, o.delimiter).length - 1,
      ungelesen: o.status?.unseen ?? 0,
      anzahl: o.status?.messages ?? 0,
      spezial: o.specialUse,
    }))
    .sort((a, b) => {
      const ra = SPEZIAL_REIHENFOLGE.indexOf(a.spezial ?? "");
      const rb = SPEZIAL_REIHENFOLGE.indexOf(b.spezial ?? "");
      if (ra !== rb) return ra - rb;
      return a.pfad.localeCompare(b.pfad, "de", { numeric: true, sensitivity: "base" });
    });
}

// ---------------------------------------------------------------------------
// Mail-Liste

export type Adresse = { name?: string; adresse?: string };

export type MailKopf = {
  uid: number;
  betreff: string;
  von: Adresse[];
  an: Adresse[];
  datum: Date | null;
  gelesen: boolean;
  markiert: boolean;
  /** Farbe des Fähnchens (wie in Apple Mail), null = kein Fähnchen */
  farbe: Farbe | null;
  beantwortet: boolean;
  hatAnhang: boolean;
};

export const PRO_SEITE = 50;

function adressen(liste?: { name?: string; address?: string }[]): Adresse[] {
  return (liste ?? []).map((a) => ({ name: a.name || undefined, adresse: a.address || undefined }));
}

function hatAnhang(teil?: MessageStructureObject): boolean {
  if (!teil) return false;
  if (teil.disposition === "attachment") return true;
  return (teil.childNodes ?? []).some(hatAnhang);
}

function zuKopf(m: FetchMessageObject): MailKopf {
  const datum = m.envelope?.date ?? m.internalDate;
  return {
    uid: m.uid,
    betreff: m.envelope?.subject || "(kein Betreff)",
    von: adressen(m.envelope?.from),
    an: adressen(m.envelope?.to),
    datum: datum ? new Date(datum) : null,
    gelesen: m.flags?.has("\\Seen") ?? false,
    markiert: m.flags?.has("\\Flagged") ?? false,
    farbe: farbeAus(m.flags),
    beantwortet: m.flags?.has("\\Answered") ?? false,
    hatAnhang: hatAnhang(m.bodyStructure),
  };
}

const KOPF_FELDER = { uid: true, envelope: true, flags: true, internalDate: true, bodyStructure: true } as const;

function sortieren<T extends MailKopf>(mails: T[]) {
  return mails.sort((a, b) => (b.datum?.getTime() ?? 0) - (a.datum?.getTime() ?? 0) || b.uid - a.uid);
}

/**
 * Neueste Mails zuerst, seitenweise (Seite 1 = die neuesten 50).
 * Mit Suchbegriff: nur Mails im Ordner, die ihn in Absender, Empfänger, Betreff oder Text enthalten.
 */
export async function mailListe(pfad: string, seite = 1, suche = "") {
  return mitOrdner(pfad, async (c) => {
    if (suche) {
      const treffer = (await c.search({ text: suche }, { uid: true })) || [];
      treffer.sort((a, b) => b - a); // höhere UID = später angekommen
      const gesamt = treffer.length;
      const seiten = Math.max(1, Math.ceil(gesamt / PRO_SEITE));
      const uids = treffer.slice((seite - 1) * PRO_SEITE, seite * PRO_SEITE);
      const mails: MailKopf[] = [];
      if (uids.length) {
        for await (const m of c.fetch(uids.join(","), KOPF_FELDER, { uid: true })) mails.push(zuKopf(m));
      }
      return { mails: sortieren(mails), gesamt, seiten };
    }

    const gesamt = c.mailbox ? c.mailbox.exists : 0;
    const seiten = Math.max(1, Math.ceil(gesamt / PRO_SEITE));
    const bis = gesamt - (seite - 1) * PRO_SEITE;
    if (bis < 1) return { mails: [] as MailKopf[], gesamt, seiten };
    const von = Math.max(1, bis - PRO_SEITE + 1);
    const mails: MailKopf[] = [];
    for await (const m of c.fetch(`${von}:${bis}`, KOPF_FELDER)) mails.push(zuKopf(m));
    return { mails: sortieren(mails), gesamt, seiten };
  });
}

/**
 * Ungelesene Mails in Posteingang und „1 Kunden & Anfragen“ (ohne Unterordner wie „Erledigt“)
 * für die Übersicht: Anzahl und die neuesten `max` Mails. Nur lesend.
 */
export async function neueAnfragen(max = 5) {
  return mitPostfach(async (c) => {
    const ordner = (await c.list())
      .filter((o) => !o.flags.has("\\Noselect") && !o.flags.has("\\NonExistent"))
      .filter((o) => o.specialUse === "\\Inbox" || /^1\s/.test(o.name));
    let anzahl = 0;
    const mails: (MailKopf & { pfad: string })[] = [];
    for (const o of ordner) {
      const lock = await c.getMailboxLock(o.path, { readOnly: true });
      try {
        const uids = ((await c.search({ seen: false }, { uid: true })) || []).sort((a, b) => b - a);
        anzahl += uids.length;
        if (uids.length && max > 0) {
          for await (const m of c.fetch(uids.slice(0, max).join(","), KOPF_FELDER, { uid: true })) mails.push({ ...zuKopf(m), pfad: o.path });
        }
      } finally {
        lock.release();
      }
    }
    return { anzahl, mails: sortieren(mails).slice(0, max) };
  });
}

export type Ansicht = "unbeantwortet" | "markiert";

/** Wie weit „Unbeantwortet“ zurückschaut. */
export const UNBEANTWORTET_TAGE = 60;

/**
 * Ordnerübergreifende Ansichten (wie Suchordner in Outlook), nur lesend:
 * - „unbeantwortet“: Mails in „1 Kunden & Anfragen“ (ohne Unterordner wie „Erledigt“), die noch
 *   nicht beantwortet sind (letzte 60 Tage, ohne eigene Mails)
 * - „markiert“: alle Mails mit Fähnchen, außer in Papierkorb und Spam
 */
export async function ansichtListe(art: Ansicht) {
  const eigene = (process.env.MAIL_USER ?? "").toLowerCase();
  return mitPostfach(async (c) => {
    const ordner = (await c.list())
      .filter((o) => !o.flags.has("\\Noselect") && !o.flags.has("\\NonExistent"))
      .filter((o) =>
        art === "unbeantwortet" ? ordnerTeile(o.path, o.delimiter).length === 1 && /^1\s/.test(o.name) : o.specialUse !== "\\Trash" && o.specialUse !== "\\Junk",
      );
    const seit = new Date(Date.now() - UNBEANTWORTET_TAGE * 86_400_000);
    const mails: (MailKopf & { pfad: string })[] = [];
    for (const o of ordner) {
      const lock = await c.getMailboxLock(o.path, { readOnly: true });
      try {
        const suche = art === "unbeantwortet" ? { answered: false, since: seit } : { flagged: true };
        const uids = ((await c.search(suche, { uid: true })) || []).sort((a, b) => b - a).slice(0, 300);
        if (!uids.length) continue;
        for await (const m of c.fetch(uids.join(","), KOPF_FELDER, { uid: true })) {
          const kopf = zuKopf(m);
          if (art === "unbeantwortet" && kopf.von.some((a) => a.adresse?.toLowerCase() === eigene)) continue;
          mails.push({ ...kopf, pfad: o.path });
        }
      } finally {
        lock.release();
      }
    }
    return sortieren(mails).slice(0, 300);
  });
}

/** Gelesen-Status im Postfach setzen – gilt danach auch in Apple Mail und am iPhone. */
export async function gelesenSetzen(pfad: string, uid: number, gelesen: boolean) {
  await mitOrdner(
    pfad,
    async (c) => {
      if (gelesen) await c.messageFlagsAdd(String(uid), ["\\Seen"], { uid: true });
      else await c.messageFlagsRemove(String(uid), ["\\Seen"], { uid: true });
    },
    true,
  );
}

/**
 * Fähnchen setzen (mit Farbe) oder entfernen. Die Farbe steht in Schlüsselwörtern wie bei
 * Apple Mail; nimmt der Server keine Schlüsselwörter an, bleibt es beim normalen Fähnchen.
 */
export async function faehnchenSetzen(pfad: string, uid: number, farbe: Farbe | null) {
  await mitOrdner(
    pfad,
    async (c) => {
      const id = String(uid);
      if (!farbe) {
        await c.messageFlagsRemove(id, ["\\Flagged"], { uid: true });
      } else {
        await c.messageFlagsAdd(id, ["\\Flagged"], { uid: true });
      }
      try {
        await c.messageFlagsRemove(id, [...FARB_BITS], { uid: true });
        const bits = farbe ? bitsFuer(farbe) : [];
        if (bits.length) await c.messageFlagsAdd(id, bits, { uid: true });
      } catch {
        // Server ohne eigene Schlüsselwörter: Fähnchen ohne Farbe
      }
    },
    true,
  );
}

// ---------------------------------------------------------------------------
// Einzelne Mail

async function ladeMail(pfad: string, uid: number): Promise<{ kopf: MailKopf; mail: ParsedMail } | null> {
  return mitOrdner(pfad, async (c) => {
    const m = await c.fetchOne(String(uid), { ...KOPF_FELDER, source: true }, { uid: true });
    if (!m || !m.source) return null;
    return { kopf: zuKopf(m), mail: await simpleParser(m.source) };
  });
}

export type Anhang = { nr: number; name: string; typ: string; groesse: number };

export type MailInhalt = MailKopf & {
  messageId?: string;
  referenzen: string[];
  cc: Adresse[];
  antwortAn: Adresse[];
  html: string | null;
  text: string | null;
  anhaenge: Anhang[];
};

function zuAdressen(feld: ParsedMail["to"]): Adresse[] {
  const liste = Array.isArray(feld) ? feld : feld ? [feld] : [];
  return liste.flatMap((a) => a.value.map((v) => ({ name: v.name || undefined, adresse: v.address || undefined })));
}

export async function mailLesen(pfad: string, uid: number): Promise<MailInhalt | null> {
  const geladen = await ladeMail(pfad, uid);
  if (!geladen) return null;
  const { kopf, mail } = geladen;

  // Eingebettete Bilder (cid:) direkt ins HTML legen, damit nichts von außen nachgeladen werden muss.
  let html = typeof mail.html === "string" ? mail.html : null;
  if (html) {
    for (const a of mail.attachments) {
      if (a.cid && a.contentType.startsWith("image/") && a.size < 5_000_000) {
        const data = `data:${a.contentType};base64,${a.content.toString("base64")}`;
        html = html.replaceAll(`cid:${a.cid}`, data);
      }
    }
  }

  return {
    ...kopf,
    messageId: mail.messageId,
    referenzen: typeof mail.references === "string" ? [mail.references] : (mail.references ?? []),
    cc: zuAdressen(mail.cc),
    antwortAn: zuAdressen(mail.replyTo),
    html,
    text: mail.text ?? null,
    anhaenge: mail.attachments
      .map((a, nr) => ({ a, nr }))
      .filter(({ a }) => !(a.related && a.cid)) // eingebettete Bilder nicht als Anhang zeigen
      .map(({ a, nr }) => ({ nr, name: a.filename || `anhang-${nr + 1}`, typ: a.contentType, groesse: a.size })),
  };
}

/** Kennung, Betreff und ausgewählte Anhänge einer Mail – zum Übernehmen in einen Auftrag. */
export async function mailFuerAuftrag(pfad: string, uid: number, nrs: number[]) {
  const geladen = await ladeMail(pfad, uid);
  if (!geladen) return null;
  const { kopf, mail } = geladen;
  return {
    messageId: mail.messageId,
    betreff: kopf.betreff,
    anhaenge: nrs
      .map((nr) => ({ nr, a: mail.attachments[nr] }))
      .filter(({ a }) => !!a)
      .map(({ nr, a }) => ({ name: a.filename || `anhang-${nr + 1}`, typ: a.contentType, inhalt: a.content })),
  };
}

/**
 * Wo liegt die Mail mit dieser Message-ID gerade? Erst am zuletzt bekannten Ort nachsehen,
 * sonst alle Ordner durchsuchen (die Mail kann inzwischen verschoben worden sein).
 */
export async function mailFinden(messageId: string, tipp?: { pfad: string; uid: number }) {
  return mitPostfach(async (c) => {
    if (tipp) {
      const lock = await c.getMailboxLock(tipp.pfad, { readOnly: true }).catch(() => null);
      if (lock) {
        try {
          const m = await c.fetchOne(String(tipp.uid), { envelope: true }, { uid: true });
          if (m && m.envelope?.messageId === messageId) return tipp;
        } finally {
          lock.release();
        }
      }
    }
    const ordner = (await c.list())
      .filter((o) => !o.flags.has("\\Noselect") && !o.flags.has("\\NonExistent"))
      .map((o) => o.path)
      .sort((a, b) => Number(b === "INBOX") - Number(a === "INBOX"));
    for (const pfad of ordner) {
      const lock = await c.getMailboxLock(pfad, { readOnly: true });
      try {
        const treffer = (await c.search({ header: { "message-id": messageId } }, { uid: true })) || [];
        if (treffer.length) return { pfad, uid: Math.max(...treffer) };
      } finally {
        lock.release();
      }
    }
    return null;
  });
}

export async function anhangLaden(pfad: string, uid: number, nr: number) {
  const geladen = await ladeMail(pfad, uid);
  const a = geladen?.mail.attachments[nr];
  if (!a) return null;
  return { name: a.filename || `anhang-${nr + 1}`, typ: a.contentType, inhalt: a.content };
}

/** Ziele fürs Verschieben: alle Ordner außer Papierkorb (Löschen gibt es im Cockpit nicht). */
export function verschiebeZiele(ordner: Ordner[], aktuell: string) {
  return ordner.filter((o) => o.pfad !== aktuell && o.spezial !== "\\Trash");
}

/** Der Ordner „Erledigt“ (bei Gravaix: 1 Kunden & Anfragen/Erledigt). */
export function erledigtOrdner(ordner: Ordner[]) {
  return ordner.find((o) => /(^|\/)erledigt$/i.test(o.pfad));
}

/** Mail in einen anderen Ordner verschieben. Gibt die neue UID im Zielordner zurück (falls der Server sie meldet). */
export async function verschieben(pfad: string, uid: number, ziel: string): Promise<number | undefined> {
  return mitOrdner(
    pfad,
    async (c) => {
      const ergebnis = await c.messageMove(String(uid), ziel, { uid: true });
      if (!ergebnis) throw new Error("Mail nicht gefunden – vielleicht schon verschoben?");
      return ergebnis.uidMap?.get(uid);
    },
    true,
  );
}

// ---------------------------------------------------------------------------
// Verlauf (wie die Unterhaltungsansicht in Outlook)

async function gesendetPfad(c: ImapFlow) {
  const liste = await c.list();
  return (
    liste.find((o) => o.specialUse === "\\Sent")?.path ??
    liste.find((o) => /^(gesendet|gesendete objekte|sent|sent items)$/i.test(o.name))?.path
  );
}

export type VerlaufEintrag = MailKopf & { pfad: string; vorschau: string; messageId?: string };

const MAX_VERLAUF = 30;

/** Nur den neuen Teil einer Mail: ohne Zitate („> …“) und ohne das, was ab „Am … schrieb“ / „Von:“ folgt. */
export function vorschau(text: string, max = 600) {
  const zeilen: string[] = [];
  for (const z of text.split("\n")) {
    if (/^\s*(Am .+ schrieb|On .+ wrote|-{2,}\s*(Original|Ursprüngliche)|Von:\s|From:\s)/i.test(z)) break;
    if (/^\s*>/.test(z)) continue;
    zeilen.push(z);
  }
  const kurz = zeilen.join("\n").replace(/\n{3,}/g, "\n\n").trim();
  return kurz.length > max ? `${kurz.slice(0, max)} …` : kurz;
}

/**
 * Alle Mails, die zu dieser Mail gehören – aus dem aktuellen Ordner, dem Posteingang
 * und „Gesendet“. Zusammengehörig sind Mails über ihre Message-ID: Antworten verweisen
 * mit In-Reply-To/References auf frühere Mails. Älteste zuerst.
 */
export async function verlauf(pfad: string, uid: number): Promise<VerlaufEintrag[]> {
  return mitPostfach(async (c) => {
    // 1. Kennungen dieser Mail und aller Mails, auf die sie sich bezieht
    let ids: string[] = [];
    {
      const lock = await c.getMailboxLock(pfad, { readOnly: true });
      try {
        const m = await c.fetchOne(String(uid), { envelope: true, headers: ["references"] }, { uid: true });
        if (!m) return [];
        const bezuege = m.headers?.toString().match(/<[^<>\s]+>/g) ?? [];
        ids = [m.envelope?.messageId, m.envelope?.inReplyTo, ...bezuege].filter((x): x is string => !!x);
      } finally {
        lock.release();
      }
    }
    ids = [...new Set(ids)].slice(-20);
    if (ids.length === 0) return [];

    // 2. In den Ordnern nach diesen Mails und nach Antworten darauf suchen
    const ordner = [...new Set([pfad, "INBOX", await gesendetPfad(c)].filter((x): x is string => !!x))];
    const kopfzeile = (name: string, id: string) => ({ header: { [name]: id } });
    const suche = { or: ids.flatMap((id) => [kopfzeile("message-id", id), kopfzeile("references", id)]) };
    const gefunden = new Map<string, VerlaufEintrag>();

    for (const ordnerPfad of ordner) {
      const lock = await c.getMailboxLock(ordnerPfad, { readOnly: true });
      try {
        const treffer = ((await c.search(suche, { uid: true })) || []).sort((a, b) => b - a).slice(0, MAX_VERLAUF);
        if (treffer.length === 0) continue;
        const koepfe: { kopf: MailKopf; id: string; groesse: number }[] = [];
        for await (const m of c.fetch(treffer.join(","), { ...KOPF_FELDER, size: true }, { uid: true })) {
          const id = m.envelope?.messageId ?? `${ordnerPfad}/${m.uid}`;
          if (!gefunden.has(id)) koepfe.push({ kopf: zuKopf(m), id, groesse: m.size ?? 0 });
        }
        for (const { kopf, id, groesse } of koepfe) {
          let text = "";
          if (groesse < 3_000_000) {
            const roh = await c.fetchOne(String(kopf.uid), { source: true }, { uid: true });
            if (roh && roh.source) text = (await simpleParser(roh.source)).text ?? "";
          }
          gefunden.set(id, { ...kopf, pfad: ordnerPfad, vorschau: vorschau(text), messageId: id.startsWith("<") ? id : undefined });
        }
      } finally {
        lock.release();
      }
    }

    return [...gefunden.values()]
      .sort((a, b) => (a.datum?.getTime() ?? 0) - (b.datum?.getTime() ?? 0))
      .slice(-MAX_VERLAUF);
  });
}

// ---------------------------------------------------------------------------
// Adressbuch für Vorschläge beim Schreiben

export type Kontakt = { name?: string; adresse: string; anzahl: number; zuletzt: number };

// Automatische Absender nicht vorschlagen.
const KEIN_KONTAKT = /(no-?reply|do-?not-?reply|mailer-daemon|postmaster|bounce|notification|benachrichtigung)/i;
const ADRESSBUCH_GUELTIG = 30 * 60_000;
let adressbuch: { stand: number; kontakte: Kontakt[]; laden?: Promise<Kontakt[]> } | null = null;

/**
 * Alle Adressen, mit denen Mails ausgetauscht wurden (Absender, Empfänger, Cc aus allen
 * Ordnern außer Spam/Papierkorb). Häufige und kürzliche zuerst. Wird 30 Minuten im
 * Speicher gehalten, das Zusammensuchen dauert ein paar Sekunden.
 */
export async function adressbuchLaden(): Promise<Kontakt[]> {
  if (adressbuch && Date.now() - adressbuch.stand < ADRESSBUCH_GUELTIG) return adressbuch.kontakte;
  if (adressbuch?.laden) return adressbuch.laden;

  const laden = mitPostfach(async (c) => {
    const eigene = (process.env.MAIL_USER ?? "").toLowerCase();
    const sammlung = new Map<string, Kontakt>();
    const ordner = (await c.list()).filter(
      (o) => !o.flags.has("\\Noselect") && !o.flags.has("\\NonExistent") && o.specialUse !== "\\Junk" && o.specialUse !== "\\Trash",
    );
    for (const o of ordner) {
      const lock = await c.getMailboxLock(o.path, { readOnly: true });
      try {
        if (!c.mailbox || !c.mailbox.exists) continue;
        for await (const m of c.fetch("1:*", { envelope: true, internalDate: true })) {
          const zeit = new Date(m.envelope?.date ?? m.internalDate ?? 0).getTime() || 0;
          for (const a of [...(m.envelope?.from ?? []), ...(m.envelope?.to ?? []), ...(m.envelope?.cc ?? [])]) {
            const adresse = a.address?.trim().toLowerCase();
            if (!adresse || adresse === eigene || KEIN_KONTAKT.test(adresse)) continue;
            const k = sammlung.get(adresse) ?? { adresse, anzahl: 0, zuletzt: 0 };
            k.anzahl++;
            if (zeit >= k.zuletzt) {
              k.zuletzt = zeit;
              if (a.name && a.name !== a.address) k.name = a.name;
            }
            sammlung.set(adresse, k);
          }
        }
      } finally {
        lock.release();
      }
    }
    return [...sammlung.values()].sort((a, b) => b.anzahl - a.anzahl || b.zuletzt - a.zuletzt);
  });

  adressbuch = { stand: adressbuch?.stand ?? 0, kontakte: adressbuch?.kontakte ?? [], laden };
  try {
    const kontakte = await laden;
    adressbuch = { stand: Date.now(), kontakte };
    return kontakte;
  } catch (fehler) {
    adressbuch = adressbuch.kontakte.length ? { stand: adressbuch.stand, kontakte: adressbuch.kontakte } : null;
    throw fehler;
  }
}

/** Nach dem Senden neu laden, damit neue Empfänger gleich vorgeschlagen werden. */
export function adressbuchVeraltet() {
  if (adressbuch) adressbuch.stand = 0;
}

// ---------------------------------------------------------------------------
// Nach dem Senden

/** Selbst gesendete Mail im Ordner „Gesendet“ ablegen (IONOS macht das beim Senden nicht von selbst). */
export async function gesendetAblegen(roh: Buffer) {
  await mitPostfach(async (c) => {
    const gesendet = await gesendetPfad(c);
    if (!gesendet) throw new Error("Ordner „Gesendet“ nicht gefunden");
    await c.append(gesendet, roh, ["\\Seen"]);
  });
}

/** Ursprüngliche Mail als beantwortet markieren (wie Apple Mail, Pfeil-Symbol). */
export async function beantwortetMarkieren(pfad: string, uid: number) {
  await mitOrdner(pfad, (c) => c.messageFlagsAdd(String(uid), ["\\Answered"], { uid: true }), true);
}

// ---------------------------------------------------------------------------
// Rechnungs-PDFs für Lexware (läuft im Worker, nur lesend)

/** Wörter, an denen eine Rechnung im Posteingang zu erkennen ist (Betreff oder Dateiname). */
// „Factura“ (Spanisch, z. B. Makito), „Facture“, „Fattura“
const RECHNUNG_WORT = /rechnung|invoice|beleg|quittung|receipt|gutschrift|faktura|factura|facture|fattura/i;

/** Rechnung = PDF im Anhang und Betreff oder Dateiname klingt nach Rechnung. */
export function siehtNachRechnungAus(betreff: string, pdfs: string[]) {
  return pdfs.length > 0 && (RECHNUNG_WORT.test(betreff) || pdfs.some((n) => RECHNUNG_WORT.test(n)));
}

/** Kopfzeilen, an denen man Newsletter, Verteiler und automatische Mails erkennt. */
const MASSEN_KOPF = ["list-unsubscribe", "list-id", "precedence", "auto-submitted"];

/** Newsletter/Werbung: hat einen Abmelde-Link oder ist ein Verteiler/Massenversand. */
function istNewsletter(kopf: string) {
  return /^(list-unsubscribe|list-id):/m.test(kopf) || /^precedence:\s*(bulk|list|junk)/m.test(kopf);
}

/** Automatische Antwort (Abwesenheitsnotiz, Systemmail). */
function istAutomatisch(kopf: string, von: string) {
  return /^auto-submitted:\s*(?!no\b)/m.test(kopf) || /^(no-?reply|noreply|mailer-daemon|postmaster)@/.test(von);
}

function istPdf(typ: string | undefined, name: string | undefined) {
  return typ?.toLowerCase() === "application/pdf" || /\.pdf$/i.test(name ?? "");
}

/** Namen aller PDF-Teile laut Mail-Struktur (ohne die Mail herunterzuladen). */
function pdfNamen(teil?: MessageStructureObject): string[] {
  if (!teil) return [];
  const name = teil.dispositionParameters?.filename ?? teil.parameters?.name;
  const eigen = !teil.childNodes?.length && istPdf(teil.type, name) ? [name ?? ""] : [];
  return [...eigen, ...(teil.childNodes ?? []).flatMap(pdfNamen)];
}

export type BelegFund = {
  mailId: string;
  ordner: string;
  uid: number;
  /** Nur bei Mails, die noch nicht bekannt waren */
  neu?: {
    absender: string;
    betreff: string;
    datum: Date;
    anhaenge: { nr: number; dateiname: string; groesse: number }[];
  };
};

/**
 * Mails mit PDF-Anhang seit `seit`: alle aus dem Ordner „4 Rechnungen“ (samt Unterordnern),
 * aus Posteingang und „2 Lieferanten“ (samt Unterordnern) nur die, deren Betreff oder
 * Dateiname nach Rechnung aussieht.
 * Eigene Mails (von MAIL_USER) zählen nicht. Bereits bekannte Mails werden nicht
 * heruntergeladen – für sie kommt nur der aktuelle Ort zurück.
 */
export async function belegeSuchen(seit: Date, bekannt: Set<string>): Promise<BelegFund[]> {
  const eigene = (process.env.MAIL_USER ?? "").toLowerCase();
  return mitPostfach(async (c) => {
    const ordner = (await c.list())
      .filter((o) => !o.flags.has("\\Noselect") && !o.flags.has("\\NonExistent"))
      .map((o) => {
        const haupt = hauptName(o.path, o.delimiter || "/");
        // „2 Lieferanten“ (samt Makito …) als Sicherheitsnetz, falls dort eine Rechnung landet
        return { pfad: o.path, posteingang: o.specialUse === "\\Inbox", rechnungen: /^4\s/.test(haupt), lieferanten: /^2\s/.test(haupt) };
      })
      .filter((o) => o.posteingang || o.rechnungen || o.lieferanten);

    const funde: BelegFund[] = [];
    for (const o of ordner) {
      const lock = await c.getMailboxLock(o.pfad, { readOnly: true });
      try {
        const uids = (await c.search({ since: seit }, { uid: true })) || [];
        if (!uids.length) continue;
        const kandidaten: { uid: number; mailId: string }[] = [];
        for await (const m of c.fetch(uids.join(","), { uid: true, envelope: true, bodyStructure: true }, { uid: true })) {
          const namen = pdfNamen(m.bodyStructure);
          if (!namen.length) continue;
          const von = m.envelope?.from?.[0]?.address?.toLowerCase();
          if (eigene && von === eigene) continue;
          if (!o.rechnungen && !siehtNachRechnungAus(m.envelope?.subject ?? "", namen)) continue;
          const validity = c.mailbox ? String(c.mailbox.uidValidity) : "0";
          kandidaten.push({ uid: m.uid, mailId: m.envelope?.messageId || `${o.pfad}#${validity}#${m.uid}` });
        }

        for (const k of kandidaten) {
          if (bekannt.has(k.mailId)) {
            funde.push({ mailId: k.mailId, ordner: o.pfad, uid: k.uid });
            continue;
          }
          const m = await c.fetchOne(String(k.uid), { uid: true, source: true }, { uid: true });
          if (!m || !m.source) continue;
          const mail = await simpleParser(m.source);
          const anhaenge = mail.attachments
            .map((a, nr) => ({ a, nr }))
            .filter(({ a }) => istPdf(a.contentType, a.filename))
            .map(({ a, nr }) => ({ nr, dateiname: a.filename || `anhang-${nr + 1}.pdf`, groesse: a.size }));
          if (!anhaenge.length) continue;
          const von = zuAdressen(mail.from)[0];
          funde.push({
            mailId: k.mailId,
            ordner: o.pfad,
            uid: k.uid,
            neu: {
              absender: (von?.name || von?.adresse || "(unbekannt)").slice(0, 200),
              betreff: (mail.subject || "(kein Betreff)").slice(0, 300),
              datum: mail.date ?? new Date(),
              anhaenge,
            },
          });
        }
      } finally {
        lock.release();
      }
    }
    return funde;
  });
}

// ---------------------------------------------------------------------------
// Sortieren nach Regeln (läuft im Worker)

/** Ordner, aus denen nichts gelernt und in die nie sortiert wird. */
const NICHT_SORTIEREN = new Set(["\\Inbox", "\\Sent", "\\Drafts", "\\Trash", "\\Junk", "\\Archive", "\\All", "\\Flagged"]);

const SYSTEM_NAME = /^(inbox|posteingang|gesendet|gesendete objekte|sent|entwürfe|drafts|spam|junk|papierkorb|gelöschte objekte|trash|archiv|archive)$/i;

function sortierbar(o: { flags: Set<string>; specialUse?: string; name: string; path: string; delimiter: string }) {
  if (o.flags.has("\\Noselect") || o.flags.has("\\NonExistent")) return false;
  if (o.specialUse && NICHT_SORTIEREN.has(o.specialUse)) return false;
  // Auch nichts in Unterordner von Papierkorb, Spam, Gesendet … (z. B. „Papierkorb/7 Werbung“)
  const oben = o.path.split(o.delimiter || "/")[0];
  if (!/^inbox$/i.test(oben) && SYSTEM_NAME.test(oben)) return false;
  return !SYSTEM_NAME.test(o.name);
}

/**
 * Wer liegt wo? Für jede Mail seit `seit` in den eigenen Ordnern: Absenderadresse und
 * Hauptordner (Unterordner wie „1 Kunden & Anfragen/Erledigt“ zählen zum Hauptordner).
 */
export async function absenderNachOrdner(seit: Date): Promise<{ ordner: string; adresse: string }[]> {
  return mitPostfach(async (c) => {
    const liste = await c.list();
    const vorhanden = new Set(liste.map((o) => o.path));
    const ergebnis: { ordner: string; adresse: string }[] = [];
    for (const o of liste.filter(sortierbar)) {
      // „Erledigt“/„Archiv“-Unterordner zählen zum Hauptordner, echte Unterordner wie
      // „2 Lieferanten/Makito“ bleiben eigene Ziele.
      const haupt = hauptPfad(o.path, o.delimiter || "/");
      const ablage = o.path !== haupt && /erledigt|archiv/i.test(o.name);
      const ziel = ablage && vorhanden.has(haupt) ? haupt : o.path;
      const lock = await c.getMailboxLock(o.path, { readOnly: true });
      try {
        const uids = (await c.search({ since: seit }, { uid: true })) || [];
        if (!uids.length) continue;
        for await (const m of c.fetch(uids.join(","), { uid: true, envelope: true }, { uid: true })) {
          const adresse = m.envelope?.from?.[0]?.address?.toLowerCase();
          if (adresse) ergebnis.push({ ordner: ziel, adresse });
        }
      } finally {
        lock.release();
      }
    }
    return ergebnis;
  });
}

export type PosteingangMail = {
  uid: number;
  messageId?: string;
  absender: string;
  absenderName: string;
  betreff: string;
  markiert: boolean;
  /** PDF im Anhang und Betreff/Dateiname klingt nach Rechnung */
  rechnung: boolean;
  /** Newsletter, Verteiler, Massenversand */
  newsletter: boolean;
};

/** Kopfdaten zum Sortieren: wer, was, Rechnung? Newsletter? */
function zuSortierMail(m: FetchMessageObject): PosteingangMail {
  const von = m.envelope?.from?.[0];
  const betreff = m.envelope?.subject || "(kein Betreff)";
  const kopf = m.headers?.toString("utf8").toLowerCase() ?? "";
  return {
    uid: m.uid,
    messageId: m.envelope?.messageId,
    absender: von?.address?.toLowerCase() ?? "",
    absenderName: von?.name || von?.address || "(unbekannt)",
    betreff,
    markiert: m.flags?.has("\\Flagged") ?? false,
    rechnung: siehtNachRechnungAus(betreff, pdfNamen(m.bodyStructure)),
    newsletter: istNewsletter(kopf),
  };
}

const SORTIER_FELDER = { uid: true, envelope: true, flags: true, bodyStructure: true, headers: MASSEN_KOPF } as const;

/** Mails eines Ordners (nur Kopfdaten), standardmäßig der Posteingang. */
export async function posteingangLesen(pfad = "INBOX"): Promise<PosteingangMail[]> {
  return mitOrdner(pfad, async (c) => {
    const mails: PosteingangMail[] = [];
    if (!c.mailbox || !c.mailbox.exists) return mails;
    for await (const m of c.fetch("1:*", SORTIER_FELDER)) mails.push(zuSortierMail(m));
    return mails;
  });
}

/**
 * Die Hauptordner nach ihrer Nummer („1 Kunden & Anfragen“ → 1) und der Makito-Unterordner
 * von „2 Lieferanten“, falls vorhanden. Dazu das Trennzeichen für Unterordner.
 */
export async function hauptOrdner() {
  const liste = await mitPostfach((c) => c.list());
  const nr: Record<number, string> = {};
  let trenner = "/";
  for (const o of liste) {
    if (o.flags.has("\\Noselect") || o.flags.has("\\NonExistent")) continue;
    if (o.delimiter) trenner = o.delimiter;
    const t = /^(\d)\s/.exec(o.name);
    if (t && ordnerTeile(o.path, o.delimiter || "/").length === 1 && sortierbar(o)) nr[Number(t[1])] = o.path;
  }
  const makito = nr[2] ? liste.find((o) => o.path.startsWith(nr[2] + (o.delimiter || "/")) && ordnerTeile(o.path, o.delimiter || "/").length === 2 && /^makito$/i.test(o.name))?.path : undefined;
  // Wo die eigenen Ordner liegen: „INBOX/“ (IONOS) oder ganz oben – neue Ordner kommen dazu
  const beispiel = Object.values(nr)[0];
  const basis = beispiel ? beispiel.slice(0, beispiel.length - hauptName(beispiel, trenner).length) : "";
  // Nur Ordner, in die sortiert werden darf (nie Papierkorb, Spam oder deren Unterordner)
  return { nr, makito, trenner, basis, alle: liste.filter(sortierbar).map((o) => o.path) };
}

/** Ordner, in die sortiert werden darf (für die Auswahl bei eigenen Regeln). */
export async function sortierOrdner(): Promise<string[]> {
  const liste = await mitPostfach((c) => c.list());
  return liste
    .filter(sortierbar)
    .map((o) => o.path)
    .sort((a, b) => a.localeCompare(b, "de", { numeric: true, sensitivity: "base" }));
}

/** Mehrere Mails aus dem Posteingang (oder `von`) verschieben: Ziel → UIDs. Gibt alte UID → neue UID zurück. */
export async function ausPosteingangVerschieben(gruppen: Map<string, number[]>, von = "INBOX") {
  return mitOrdner(
    von,
    async (c) => {
      const neu = new Map<number, number | undefined>();
      for (const [ziel, uids] of gruppen) {
        if (!uids.length) continue;
        const ergebnis = await c.messageMove(uids.join(","), ziel, { uid: true });
        // Mit UIDPLUS meldet der Server jede verschobene Mail; fehlt eine, war sie nicht (mehr) da.
        if (ergebnis) for (const uid of uids) if (!ergebnis.uidMap || ergebnis.uidMap.has(uid)) neu.set(uid, ergebnis.uidMap?.get(uid));
      }
      return neu;
    },
    true,
  );
}

// ---------------------------------------------------------------------------
// KI-Prüfung: neue Mails in Posteingang und „1 Kunden & Anfragen“

export type PruefMail = {
  pfad: string;
  uid: number;
  messageId: string;
  absender: string;
  absenderName: string;
  betreff: string;
  datum: Date | null;
  text: string;
  markiert: boolean;
  anhaenge: string[];
  /** Systemmail (noreply, Auto-Submitted) – nur zum Einsortieren, keine Anfrage */
  automatisch: boolean;
};

/**
 * Mails seit `seit` aus Posteingang und „1 Kunden & Anfragen“ (ohne Unterordner), die noch
 * nicht geprüft wurden. Ausgelassen werden eigene Mails und Newsletter/Verteiler (die sortieren
 * die Regeln). Automatische Mails (Systemmails, noreply) nur aus dem Posteingang und mit
 * `automatisch: true` – sie werden nur einsortiert. Nur lesend; höchstens `max` Mails.
 */
export async function mailsZumPruefen(seit: Date, bekannt: Set<string>, max: number, maxAutomatisch = max, maxMensch = max): Promise<PruefMail[]> {
  const eigene = (process.env.MAIL_USER ?? "").toLowerCase();
  return mitPostfach(async (c) => {
    const ordner = (await c.list())
      .filter((o) => !o.flags.has("\\Noselect") && !o.flags.has("\\NonExistent"))
      .filter((o) => o.specialUse === "\\Inbox" || /^1\s/.test(o.name));
    const kandidaten: { pfad: string; uid: number; datum: number; markiert: boolean; automatisch: boolean }[] = [];
    for (const o of ordner) {
      const lock = await c.getMailboxLock(o.path, { readOnly: true });
      try {
        const uids = (await c.search({ since: seit }, { uid: true })) || [];
        if (!uids.length) continue;
        const felder = { uid: true, envelope: true, internalDate: true, flags: true, headers: MASSEN_KOPF };
        for await (const m of c.fetch(uids.join(","), felder, { uid: true })) {
          const id = m.envelope?.messageId;
          const von = m.envelope?.from?.[0]?.address?.toLowerCase() ?? "";
          if (!id || bekannt.has(id) || !von || von === eigene) continue;
          const kopf = m.headers?.toString("utf8").toLowerCase() ?? "";
          if (istNewsletter(kopf)) continue;
          const automatisch = istAutomatisch(kopf, von);
          if (automatisch && o.specialUse !== "\\Inbox") continue;
          const datum = m.envelope?.date ?? m.internalDate;
          kandidaten.push({ pfad: o.path, uid: m.uid, datum: datum ? new Date(datum).getTime() : 0, markiert: m.flags?.has("\\Flagged") ?? false, automatisch });
        }
      } finally {
        lock.release();
      }
    }

    // Mails von Menschen vor Systemmails (eine neue Anfrage wartet nie hinter einem Stapel
    // Versandmails), innerhalb davon älteste zuerst, damit beim Nachholen nichts übersprungen wird
    kandidaten.sort((a, b) => Number(a.automatisch) - Number(b.automatisch) || a.datum - b.datum);
    let system = 0;
    let mensch = 0;
    const auswahl = kandidaten.filter((k) => (k.automatisch ? system++ < maxAutomatisch : mensch++ < maxMensch)).slice(0, max);
    const ergebnis: PruefMail[] = [];
    for (const k of auswahl) {
      const lock = await c.getMailboxLock(k.pfad, { readOnly: true });
      try {
        const m = await c.fetchOne(String(k.uid), { uid: true, source: true }, { uid: true });
        if (!m || !m.source) continue;
        const mail = await simpleParser(m.source);
        const von = mail.from?.value[0];
        if (!mail.messageId) continue;
        ergebnis.push({
          pfad: k.pfad,
          uid: k.uid,
          messageId: mail.messageId,
          absender: von?.address?.toLowerCase() ?? "",
          absenderName: von?.name || von?.address || "",
          betreff: mail.subject || "(kein Betreff)",
          datum: mail.date ?? null,
          text: mail.text ?? "",
          markiert: k.markiert,
          automatisch: k.automatisch,
          anhaenge: mail.attachments.filter((a) => !(a.related && a.cid)).map((a) => a.filename || a.contentType),
        });
      } finally {
        lock.release();
      }
    }
    return ergebnis;
  });
}

// ---------------------------------------------------------------------------
// Ordner anlegen und umbenennen (Einrichtung der Ordnerstruktur, nur auf Klick)

export async function ordnerAnlegen(pfad: string) {
  await mitPostfach(async (c) => {
    await c.mailboxCreate(pfad);
    await c.mailboxSubscribe(pfad).catch(() => {});
  });
}

/** Ordner umbenennen – die Mails darin bleiben erhalten (auch in Apple Mail). */
export async function ordnerUmbenennen(alt: string, neu: string) {
  await mitPostfach(async (c) => {
    await c.mailboxRename(alt, neu);
    await c.mailboxSubscribe(neu).catch(() => {});
  });
}

// ---------------------------------------------------------------------------
// Pakete (läuft im Worker)

export type VersandMail = {
  mailId: string;
  ordner: string;
  uid: number;
  /** Aus „Gesendet“: Celiano hat die Nummer selbst verschickt → Paket an einen Kunden */
  gesendet: boolean;
  absender: string;
  absenderName: string;
  empfaenger: string[];
  betreff: string;
  datum: Date;
  text: string;
  html: string;
};

/** Betreff oder Absender, die nach Versand aussehen (für Posteingang und „2 Lieferanten“). */
const VERSAND_HINWEIS =
  /(versand|versandt|verschickt|sendung|paket|lieferung|zustellung|tracking|unterwegs|liefertermin|abholbereit|zugestellt|shipped|shipment|delivery|parcel|dhl|dpd|gls|hermes|ups|fedex|amazon)/i;

/**
 * Mails seit `seit`, die Sendungsnummern enthalten können und noch nicht geprüft wurden:
 * alles aus „3 Versand & Tracking“ (samt Unterordnern), aus Posteingang und „2 Lieferanten“
 * nur Mails mit passendem Betreff/Absender, aus „Gesendet“ alle eigenen Mails.
 * Nur lesend; höchstens `max` Mails pro Lauf (älteste zuerst).
 */
export async function versandMailsSuchen(seit: Date, bekannt: Set<string>, max = 60): Promise<VersandMail[]> {
  return mitPostfach(async (c) => {
    const ordner = (await c.list())
      .filter((o) => !o.flags.has("\\Noselect") && !o.flags.has("\\NonExistent"))
      .map((o) => {
        const haupt = hauptName(o.path, o.delimiter || "/");
        return {
          pfad: o.path,
          gesendet: o.specialUse === "\\Sent",
          alle: /^3\s/.test(haupt),
          gefiltert: o.specialUse === "\\Inbox" || /^2\s/.test(haupt),
        };
      })
      .filter((o) => o.gesendet || o.alle || o.gefiltert);

    const kandidaten: { pfad: string; uid: number; mailId: string; gesendet: boolean; datum: number }[] = [];
    for (const o of ordner) {
      const lock = await c.getMailboxLock(o.pfad, { readOnly: true });
      try {
        const uids = (await c.search({ since: seit }, { uid: true })) || [];
        if (!uids.length) continue;
        const validity = c.mailbox ? String(c.mailbox.uidValidity) : "0";
        for await (const m of c.fetch(uids.join(","), { uid: true, envelope: true, internalDate: true }, { uid: true })) {
          const mailId = m.envelope?.messageId || `${o.pfad}#${validity}#${m.uid}`;
          if (bekannt.has(mailId)) continue;
          const von = `${m.envelope?.from?.[0]?.name ?? ""} ${m.envelope?.from?.[0]?.address ?? ""}`;
          if (o.gefiltert && !VERSAND_HINWEIS.test(`${m.envelope?.subject ?? ""} ${von}`)) continue;
          const datum = m.envelope?.date ?? m.internalDate;
          kandidaten.push({ pfad: o.pfad, uid: m.uid, mailId, gesendet: o.gesendet, datum: datum ? new Date(datum).getTime() : 0 });
        }
      } finally {
        lock.release();
      }
    }

    kandidaten.sort((a, b) => a.datum - b.datum);
    const ergebnis: VersandMail[] = [];
    for (const k of kandidaten.slice(0, max)) {
      const lock = await c.getMailboxLock(k.pfad, { readOnly: true });
      try {
        const m = await c.fetchOne(String(k.uid), { uid: true, source: true }, { uid: true });
        if (!m || !m.source) continue;
        const mail = await simpleParser(m.source);
        const von = mail.from?.value[0];
        ergebnis.push({
          mailId: k.mailId,
          ordner: k.pfad,
          uid: k.uid,
          gesendet: k.gesendet,
          absender: von?.address?.toLowerCase() ?? "",
          absenderName: von?.name || von?.address || "",
          empfaenger: zuAdressen(mail.to).map((a) => (a.adresse ?? "").toLowerCase()).filter(Boolean),
          betreff: (mail.subject || "(kein Betreff)").slice(0, 300),
          datum: mail.date ?? new Date(k.datum || Date.now()),
          text: (mail.text ?? "").slice(0, 30_000),
          html: typeof mail.html === "string" ? mail.html.slice(0, 200_000) : "",
        });
      } finally {
        lock.release();
      }
    }
    return ergebnis;
  });
}
