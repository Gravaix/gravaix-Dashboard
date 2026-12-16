import "server-only";
import { prisma } from "@/lib/db";
import { lexwareMonate, type LexwareMonat } from "@/lib/lexware/zahlen";
import { berlinTeile, berlinZuDate } from "@/lib/kalender/zeit";

// Umsatz: Plan (Tabelle umsatz_monat) gegen Ist.
// Ist = Einnahmen aus Lexware (Rechnungsdatum) + Korrektur von Hand.
// Ohne Lexware: erledigte Aufträge (Preis netto, Monat des Erledigt-Datums) + Korrektur.
// Nie beides zusammen, sonst zählt ein Auftrag mit Rechnung doppelt.

export { MONATE, MONATE_KURZ } from "@/lib/ziele/monate";

/** Ab diesem Anteil am Ziel gilt ein Quartal als „deutlich unter Plan“ (Geschäftsplan, Seite 21). */
export const WARN_QUOTE = 0.8;

export type UmsatzMonatDaten = {
  monat: number; // 1–12
  zielCent: number;
  boardCent: number;
  /** Zahlen aus Lexware; null = nicht verbunden oder Jahr vor 2026 */
  lexware: LexwareMonat | null;
  korrekturCent: number;
  istCent: number;
  auftraege: number;
  ohnePreis: number;
  notiz: string | null;
};

export function istJahr(wert: unknown): wert is number {
  return typeof wert === "number" && Number.isInteger(wert) && wert >= 2025 && wert <= 2040;
}

/** Heute in deutscher Zeit: Jahr, Monat, Tag und Tage im Monat. */
export function stichtag(jetzt = new Date()) {
  const t = berlinTeile(jetzt);
  const tageImMonat = new Date(Date.UTC(t.jahr, t.monat, 0)).getUTCDate();
  return { jahr: t.jahr, monat: t.monat, tag: t.tag, tageImMonat };
}

/** Plan und Ist für alle zwölf Monate eines Jahres. */
export async function umsatzJahr(jahr: number): Promise<UmsatzMonatDaten[]> {
  const [lexware, plan, erledigt] = await Promise.all([
    lexwareMonate(jahr),
    prisma.umsatzMonat.findMany({ where: { jahr } }),
    prisma.auftrag.findMany({
      where: {
        status: "ERLEDIGT",
        erledigtAm: { gte: berlinZuDate(`${jahr}-01-01`), lt: berlinZuDate(`${jahr + 1}-01-01`) },
      },
      select: { preisCent: true, erledigtAm: true },
    }),
  ]);

  const monate: UmsatzMonatDaten[] = Array.from({ length: 12 }, (_, i) => {
    const p = plan.find((z) => z.monat === i + 1);
    return {
      monat: i + 1,
      zielCent: p?.zielCent ?? 0,
      boardCent: 0,
      lexware: lexware?.[i] ?? null,
      korrekturCent: p?.korrekturCent ?? 0,
      istCent: 0,
      auftraege: 0,
      ohnePreis: 0,
      notiz: p?.notiz ?? null,
    };
  });
  for (const a of erledigt) {
    const m = monate[berlinTeile(a.erledigtAm!).monat - 1];
    m.auftraege++;
    if (a.preisCent === null) m.ohnePreis++;
    else m.boardCent += a.preisCent;
  }
  for (const m of monate) m.istCent = (m.lexware ? m.lexware.umsatzCent : m.boardCent) + m.korrekturCent;
  return monate;
}

/** Jahre mit Plan, plus das aktuelle – für die Auswahl oben. */
export async function planJahre(aktuell: number) {
  const zeilen = await prisma.umsatzMonat.findMany({ distinct: ["jahr"], select: { jahr: true }, orderBy: { jahr: "asc" } });
  return [...new Set([...zeilen.map((z) => z.jahr), aktuell])].sort((a, b) => a - b);
}

/**
 * Wie weit sollte man bis heute sein? Abgelaufene Monate voll, der laufende anteilig nach Tagen.
 * Vergangene Jahre zählen ganz, zukünftige gar nicht.
 */
export function zielBisHeute(monate: UmsatzMonatDaten[], jahr: number, heute = stichtag()) {
  if (jahr < heute.jahr) return summe(monate, "zielCent");
  if (jahr > heute.jahr) return 0;
  return monate.reduce((s, m) => {
    if (m.monat < heute.monat) return s + m.zielCent;
    if (m.monat === heute.monat) return s + Math.round((m.zielCent * heute.tag) / heute.tageImMonat);
    return s;
  }, 0);
}

export function summe(monate: UmsatzMonatDaten[], feld: "zielCent" | "istCent" | "boardCent" | "korrekturCent") {
  return monate.reduce((s, m) => s + m[feld], 0);
}

export type Quartal = { nr: number; zielCent: number; istCent: number; abgeschlossen: boolean };

export function quartale(monate: UmsatzMonatDaten[], jahr: number, heute = stichtag()): Quartal[] {
  return [1, 2, 3, 4].map((nr) => {
    const teil = monate.slice((nr - 1) * 3, nr * 3);
    const letzterMonat = nr * 3;
    return {
      nr,
      zielCent: summe(teil, "zielCent"),
      istCent: summe(teil, "istCent"),
      abgeschlossen: jahr < heute.jahr || (jahr === heute.jahr && letzterMonat < heute.monat),
    };
  });
}

/** Zwei abgeschlossene Quartale in Folge deutlich unter Plan? Dann die beiden Nummern, sonst null. */
export function fruehwarnung(qs: Quartal[]): [number, number] | null {
  const unter = (q: Quartal) => q.abgeschlossen && q.zielCent > 0 && q.istCent < q.zielCent * WARN_QUOTE;
  for (let i = qs.length - 1; i > 0; i--) {
    if (unter(qs[i]) && unter(qs[i - 1])) return [qs[i - 1].nr, qs[i].nr];
  }
  return null;
}

/** Anteil in Prozent, gerundet; null ohne Ziel. */
export function prozent(ist: number, ziel: number) {
  return ziel > 0 ? Math.round((ist / ziel) * 100) : null;
}
