import "server-only";

// Lexware Office Public API (Tarif XL nötig). Doku: https://developers.lexware.io/docs/
// Der Schlüssel steht nur in infra/.env (LEXWARE_API_KEY). Einrichten: docs/lexware.md

const BASIS = (process.env.LEXWARE_API_URL?.trim() || "https://api.lexware.io").replace(/\/$/, "");
/** Lexware erlaubt 2 Anfragen pro Sekunde – wir bleiben darunter. */
const ABSTAND_MS = 700;
const ZEITLIMIT_MS = 45_000;
/** Größte Datei, die Lexware als Beleg annimmt. */
export const MAX_BELEG = 5 * 1024 * 1024;

export class LexwareNichtEingerichtet extends Error {
  constructor() {
    super("Lexware ist noch nicht verbunden (LEXWARE_API_KEY fehlt)");
  }
}

/** Liegt an der Verbindung (Schlüssel, Tarif, Netz, Überlast): später noch mal versuchen. */
export class LexwareVerbindung extends Error {}

/** Zu viele Anfragen auf einmal */
class LexwareBremst extends LexwareVerbindung {}

/** Liegt an dieser einen Datei: noch mal versuchen hilft nicht. */
export class BelegAbgelehnt extends Error {}

const schluessel = () => process.env.LEXWARE_API_KEY?.trim() || "";
export const lexwareEingerichtet = () => !!schluessel();

let naechste = 0;
async function warten() {
  const jetzt = Date.now();
  const start = Math.max(jetzt, naechste);
  naechste = start + ABSTAND_MS;
  if (start > jetzt) await new Promise((r) => setTimeout(r, start - jetzt));
}

async function anfrage(pfad: string, init: RequestInit = {}) {
  if (!lexwareEingerichtet()) throw new LexwareNichtEingerichtet();
  await warten();
  let antwort: Response;
  try {
    antwort = await fetch(`${BASIS}/v1/${pfad}`, {
      ...init,
      headers: { Authorization: `Bearer ${schluessel()}`, Accept: "application/json" },
      signal: AbortSignal.timeout(ZEITLIMIT_MS),
      cache: "no-store",
    });
  } catch {
    throw new LexwareVerbindung("Lexware ist gerade nicht erreichbar – bitte später noch mal versuchen");
  }
  if (antwort.ok) return antwort;
  const s = antwort.status;
  if (s === 401) throw new LexwareVerbindung("Lexware nimmt den API-Schlüssel nicht an (falsch eingetragen oder abgelaufen)");
  if (s === 402) throw new LexwareVerbindung("Lexware meldet ein Problem mit dem Vertrag – die Schnittstelle braucht den Tarif XL");
  if (s === 403) throw new LexwareVerbindung("Dem API-Schlüssel fehlt die Berechtigung dafür – in Lexware einen neuen mit vollen Rechten erstellen");
  if (s === 429) throw new LexwareBremst("Zu viele Anfragen an Lexware – bitte in ein paar Minuten noch mal versuchen");
  if (s === 400 || s === 406 || s === 413 || s === 415) throw new BelegAbgelehnt(`Lexware nimmt die Datei nicht an (Fehler ${s})`);
  throw new LexwareVerbindung(`Lexware antwortet mit Fehler ${s} – bitte später noch mal versuchen`);
}

/** Daten lesen. Bremst Lexware (429), zweimal kurz warten und wiederholen. */
export async function lexwareLesen<T>(pfad: string): Promise<T> {
  for (let versuch = 0; ; versuch++) {
    try {
      return (await (await anfrage(pfad)).json()) as T;
    } catch (f) {
      if (!(f instanceof LexwareBremst) || versuch >= 2) throw f;
      await new Promise((r) => setTimeout(r, 3000 * (versuch + 1)));
    }
  }
}

/** Verbindungstest: Firmenname des verbundenen Kontos. */
export async function lexwareFirma() {
  const p = (await (await anfrage("profile")).json()) as { companyName?: string };
  return p.companyName?.trim() || "Lexware-Konto";
}

/**
 * Beleg hochladen. Er landet in Lexware unter „Zu prüfen“, gebucht wird dort von Hand.
 * Dieselbe Datei noch mal hochladen legt nichts doppelt an (Lexware vergleicht den Inhalt).
 */
export async function belegHochladen(name: string, inhalt: Uint8Array) {
  if (inhalt.byteLength > MAX_BELEG) throw new BelegAbgelehnt("Größer als 5 MB – bitte von Hand in Lexware hochladen");
  if (Buffer.from(inhalt.subarray(0, 1024)).indexOf("%PDF-") < 0) throw new BelegAbgelehnt("Die Datei ist kein lesbares PDF");
  const form = new FormData();
  form.set("type", "voucher");
  form.set("file", new Blob([new Uint8Array(inhalt)], { type: "application/pdf" }), /\.pdf$/i.test(name) ? name : `${name}.pdf`);
  const r = (await (await anfrage("files", { method: "POST", body: form })).json()) as { id?: string; voucherId?: string };
  const id = r.voucherId ?? r.id;
  if (!id) throw new LexwareVerbindung("Lexware hat keine Beleg-Nummer zurückgegeben – bitte in Lexware unter „Zu prüfen“ nachsehen");
  return id;
}
