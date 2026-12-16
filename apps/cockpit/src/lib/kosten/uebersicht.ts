import "server-only";
import { prisma } from "@/lib/db";
import { istArt, type Art } from "@/lib/kosten/arten";
import { lexwareAusgaben } from "@/lib/lexware/zahlen";

// Kosten aus Lexware, eingeteilt in fix, variabel, sonstige und Anschaffungen.
// Die Einteilung schlägt das Cockpit nach Kategorie und Regelmäßigkeit vor, Celiano kann sie je
// Posten (Lieferant + Kategorie) ändern. Feste Kosten ohne Lexware-Beleg trägt er von Hand ein.

type Ausgabe = Awaited<ReturnType<typeof lexwareAusgaben>>[number];

export type KostenEintrag = {
  schluessel: string;
  name: string;
  kategorie: string;
  art: Art;
  /** selbst eingeordnet (sonst Vorschlag des Cockpits) */
  vonHand: boolean;
  rhythmus: number;
  /** Cent je Monat im gewählten Jahr (Index 0 = Januar) */
  monate: number[];
  summeCent: number;
  belege: number;
};

export type Fixposten = {
  schluessel: string;
  name: string;
  kategorie: string;
  rhythmus: number;
  proMonatCent: number;
  proJahrCent: number;
  /** letzte Zahlung; null = von Hand eingetragen */
  zuletzt: { jahr: number; monat: number } | null;
  manuell: boolean;
  aktiv: boolean;
};

const ALLGEMEIN = /^(deutsche|online|stadt|hong|shenzhen|shanghai|international|europe|german|germany|gesellschaft)$/;

/** „Anthropic, Pbc“ und „Anthropic Ireland“ sind derselbe Anbieter: das erste Wort zählt, wenn es eindeutig genug ist. */
export function lieferantKurz(name: string) {
  const woerter = name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim().split(" ");
  return woerter[0].length >= 5 && !ALLGEMEIN.test(woerter[0]) ? woerter[0] : woerter.join(" ");
}

const FIX = /versicherung|beitr[äa]ge|miete|pacht|leasing|telefon|telekommunikation|internet|\bstrom\b|\bgas\b|heizung|reinigung|steuerberat|buchführung|zinsen|rundfunk/i;
/** Meist Abos – fix nur, wenn wirklich mehrfach gezahlt */
const ABO = /lizenz|software|abo|hosting|cloud|edv|it-kosten/i;
const VARIABEL = /porto|verpackung|versand|geldverkehr|fremdleistung|provision|\bware/i;

function vorschlag(kategorie: string, gruppe: string, zahlMonate: number): Art {
  if (/anlageverm/i.test(gruppe)) return "INVESTITION";
  if (/material|waren/i.test(gruppe)) return "VARIABEL";
  if (FIX.test(kategorie)) return "FIX";
  if (ABO.test(kategorie)) return zahlMonate >= 2 ? "FIX" : "SONSTIGE";
  return VARIABEL.test(kategorie) ? "VARIABEL" : "SONSTIGE";
}

function mitte(werte: number[]) {
  const s = [...werte].sort((a, b) => a - b);
  return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
}

/** Abstand der Zahlungen schätzen; eine einzige Zahlung gilt als jährlich (Versicherung, Beitrag). */
function rhythmusSchaetzen(zahlMonate: number[]) {
  if (zahlMonate.length < 2) return 12;
  const abstand = mitte(zahlMonate.slice(1).map((m, i) => m - zahlMonate[i]));
  return abstand >= 10 ? 12 : abstand >= 5 ? 6 : abstand >= 2.5 ? 3 : 1;
}

type Einordnung = {
  schluessel: string;
  name: string;
  art: string | null;
  rhythmus: number | null;
  manuellCent: number | null;
  abMonat: string | null;
  bisMonat: string | null;
};

const alsZahl = (monat: string) => Number(monat.slice(0, 4)) * 12 + Number(monat.slice(5, 7));

/** Zahlungen eines Postens von Hand im Jahr, je Monat – nur bis zum laufenden Monat. */
export function zahlungenVonHand(r: Einordnung, jahr: number, heute: { jahr: number; monat: number }) {
  return Array.from({ length: 12 }, (_, i) => {
    const m = jahr * 12 + i + 1;
    if (r.manuellCent === null || !r.abMonat || m > heute.jahr * 12 + heute.monat) return 0;
    const seitStart = m - alsZahl(r.abMonat);
    if (seitStart < 0 || (r.bisMonat && m > alsZahl(r.bisMonat))) return 0;
    const faellig = r.rhythmus ? seitStart % r.rhythmus === 0 : seitStart === 0;
    return faellig ? r.manuellCent : 0;
  });
}

export function auswerten(ausgaben: Ausgabe[], regeln: Einordnung[], jahr: number, heute: { jahr: number; monat: number }) {
  const gruppen = new Map<string, Ausgabe[]>();
  for (const a of ausgaben) {
    const k = `${lieferantKurz(a.lieferant)}|${a.kategorie}`;
    gruppen.set(k, [...(gruppen.get(k) ?? []), a]);
  }
  const regel = new Map(regeln.map((r) => [r.schluessel, r]));
  const jetzt = heute.jahr * 12 + heute.monat;

  const eintraege: KostenEintrag[] = [];
  const fix: Fixposten[] = [];
  for (const [schluessel, liste] of gruppen) {
    const proZahlMonat = new Map<number, number>();
    for (const a of liste) proZahlMonat.set(a.jahr * 12 + a.monat, (proZahlMonat.get(a.jahr * 12 + a.monat) ?? 0) + a.cent);
    const zahlMonate = [...proZahlMonat].filter(([, c]) => c > 0).map(([m]) => m).sort((a, b) => a - b);
    const r = regel.get(schluessel);
    const { kategorie, gruppe } = liste[0];
    const name = [...liste].sort((a, b) => a.lieferant.length - b.lieferant.length)[0].lieferant;
    const art = (r?.art as Art | null) ?? vorschlag(kategorie, gruppe, zahlMonate.length);
    const rhythmus = r?.rhythmus ?? rhythmusSchaetzen(zahlMonate);

    const monate = Array<number>(12).fill(0);
    const imJahr = liste.filter((a) => a.jahr === jahr);
    for (const a of imJahr) monate[a.monat - 1] += a.cent;
    if (imJahr.length) eintraege.push({ schluessel, name, kategorie, art, vonHand: !!r?.art, rhythmus, monate, summeCent: monate.reduce((s, c) => s + c, 0), belege: imJahr.length });

    if (art === "FIX" && zahlMonate.length) {
      // Aktueller Preis: Schnitt der letzten (höchstens drei) Zahlungen
      const letzte = zahlMonate.slice(-3).map((m) => proZahlMonat.get(m)!);
      const proZahlung = letzte.reduce((s, c) => s + c, 0) / letzte.length;
      const zuletzt = zahlMonate.at(-1)!;
      fix.push({
        schluessel,
        name,
        kategorie,
        rhythmus,
        proMonatCent: Math.round(proZahlung / rhythmus),
        proJahrCent: Math.round((proZahlung * 12) / rhythmus),
        zuletzt: { jahr: Math.floor((zuletzt - 1) / 12), monat: ((zuletzt - 1) % 12) + 1 },
        manuell: false,
        // Kam die nächste Zahlung seit über einem Monat nicht, gilt der Posten als beendet
        aktiv: jetzt - zuletzt <= rhythmus + 1,
      });
    }
  }
  for (const r of regeln) {
    if (r.manuellCent === null) continue;
    const art = istArt(r.art) ? r.art : "FIX";
    const monate = zahlungenVonHand(r, jahr, heute);
    const summeCent = monate.reduce((s, c) => s + c, 0);
    const belege = monate.filter(Boolean).length;
    if (belege) eintraege.push({ schluessel: r.schluessel, name: r.name, kategorie: `${r.name} (von Hand)`, art, vonHand: true, rhythmus: r.rhythmus ?? 1, monate, summeCent, belege });
    if (art !== "FIX" || r.rhythmus === 0) continue;
    const rhythmus = r.rhythmus ?? 1;
    fix.push({
      schluessel: r.schluessel,
      name: r.name,
      kategorie: "von Hand",
      rhythmus,
      proMonatCent: Math.round(r.manuellCent / rhythmus),
      proJahrCent: Math.round((r.manuellCent * 12) / rhythmus),
      zuletzt: null,
      manuell: true,
      aktiv: !r.bisMonat || alsZahl(r.bisMonat) >= jetzt,
    });
  }
  eintraege.sort((a, b) => b.summeCent - a.summeCent);
  fix.sort((a, b) => b.proJahrCent - a.proJahrCent);
  return { eintraege, fix };
}

/** Ausgaben ohne Beleg je Monat – für „Ziele & Umsatz“. */
export async function kostenVonHand(jahr: number, heute: { jahr: number; monat: number }) {
  const regeln = await prisma.kostenPosten.findMany({ where: { manuellCent: { not: null } } });
  const je = regeln.map((r) => zahlungenVonHand(r, jahr, heute));
  return Array.from({ length: 12 }, (_, i) => je.reduce((s, m) => s + m[i], 0));
}

export async function kostenLaden(jahr: number, heute: { jahr: number; monat: number }) {
  const [ausgaben, regeln] = await Promise.all([lexwareAusgaben(), prisma.kostenPosten.findMany()]);
  const vonHand = regeln.filter((r) => r.manuellCent !== null).sort((a, b) => a.name.localeCompare(b.name, "de"));
  return { ...auswerten(ausgaben, regeln, jahr, heute), vonHand, jahre: [...new Set([...ausgaben.map((a) => a.jahr), heute.jahr])].sort((a, b) => a - b) };
}
