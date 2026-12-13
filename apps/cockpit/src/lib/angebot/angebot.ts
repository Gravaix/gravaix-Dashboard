// Angebote: Positionen, Summen und fortlaufende Nummer (AN-2026-001, pro Jahr neu ab 001).

import { preisRechnung } from "@/lib/auftrag/steuer";

/** Eine Zeile im Angebot. Preise netto in Cent, Menge darf Nachkommastellen haben (z. B. 1,5 Std.). */
export type Position = { text: string; menge: number; einzelCent: number };

export const GUELTIG_TAGE = 30;
export const MAX_POSITIONEN = 50;

export function positionSumme(p: Position) {
  return Math.round(p.menge * p.einzelCent);
}

export function angebotSummen(positionen: Position[], satz: number | null) {
  return preisRechnung(
    positionen.reduce((s, p) => s + positionSumme(p), 0),
    satz,
  );
}

/** Positionen aus der Datenbank (JSON) sicher lesen. */
export function positionenLesen(json: unknown): Position[] {
  if (!Array.isArray(json)) return [];
  return json.flatMap((p) => {
    if (!p || typeof p !== "object") return [];
    const { text, menge, einzelCent } = p as Record<string, unknown>;
    if (typeof text !== "string" || typeof menge !== "number" || typeof einzelCent !== "number") return [];
    return [{ text, menge, einzelCent }];
  });
}

/** 1,5 → „1,5“; 50 → „50“ */
export function mengeText(menge: number) {
  return menge.toLocaleString("de-DE", { maximumFractionDigits: 2 });
}

/** „1,5“ → 1.5; null bei Unsinn oder ≤ 0. */
export function mengeAusText(text: string): number | null {
  const sauber = text.trim().replace(",", ".");
  if (!/^\d+(\.\d{1,2})?$/.test(sauber)) return null;
  const menge = Number(sauber);
  return menge > 0 && menge <= 1_000_000 ? menge : null;
}

/** JJJJ-MM-TT plus Tage. */
export function tagPlus(tag: string, tage: number) {
  const d = new Date(`${tag}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + tage);
  return d.toISOString().slice(0, 10);
}

/** Date (@db.Date) → „13.12.2026“ */
export function datumText(d: Date) {
  return d.toLocaleDateString("de-DE", { timeZone: "UTC", day: "2-digit", month: "2-digit", year: "numeric" });
}

export const NUMMER_MUSTER = /^AN-(\d{4})-(\d{3,})$/;

/** Nächste freie Nummer aus den schon vergebenen Nummern des Jahres. */
export function naechsteNummer(jahr: number, vergeben: string[]) {
  const hoechste = vergeben.reduce((max, n) => {
    const m = NUMMER_MUSTER.exec(n);
    return m && Number(m[1]) === jahr ? Math.max(max, Number(m[2])) : max;
  }, 0);
  return `AN-${jahr}-${String(hoechste + 1).padStart(3, "0")}`;
}

export const EINLEITUNG_STANDARD = "Sehr geehrte Damen und Herren,\n\nvielen Dank für Ihre Anfrage. Gerne biete ich Ihnen Folgendes an:";

export function schlussStandard(unterschrift: string) {
  return `Bei Fragen melden Sie sich gerne. Ich freue mich auf Ihren Auftrag.\n\nMit freundlichen Grüßen\n${unterschrift}`.trim();
}

export const ANGEBOT_STATUS = {
  OFFEN: { name: "Offen", ton: "lila" },
  ANGENOMMEN: { name: "Angenommen", ton: "gruen" },
  ABGELEHNT: { name: "Abgelehnt", ton: "grau" },
} as const;
