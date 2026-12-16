import "server-only";
import { getDocumentProxy } from "unpdf";

// Rechnungsbetrag aus dem PDF lesen – nur als Hilfe in der Belegliste, gebucht wird in Lexware.
// Zuerst aus den eingebauten E-Rechnungsdaten (ZUGFeRD), sonst aus dem Text neben Wörtern wie
// „Gesamtbetrag“. Passiert alles auf dem Server, das PDF geht dafür nirgendwohin.

export type Betrag = { cent: number; waehrung: string };
type Zeile = { x: number; text: string }[];

// 1.234,56 · 1,234.56 · 1 234,56 · 12.34 – immer mit zwei Nachkommastellen, keine Prozente, kein Datum
const ZAHL = /(?<![\d.,])(-\s?)?(\d{1,3}(?:[.,'   ]\d{3})+|\d+)[.,](\d{2})(?![\d%]|[.,]\d|\s?%)/g;
/** Worte neben dem Endbetrag, das sicherste zuerst. */
const WORTE = [
  /auszahlungsbetrag/i,
  /zu zahlen|zahlbetrag|zahlungsbetrag|rechnungsbetrag|rechnungssumme|gesamtbetrag|gesamtsumme|endbetrag|endsumme|bruttobetrag|bruttosumme|gesamt\s*\(?brutto|summe\s*\(?brutto|f[äa]lliger betrag|betrag f[äa]llig|amount (due|paid|payable)|total (amount|due|paid)|grand total|invoice (total|amount)|balance due|do zap[łl]aty/i,
  /\b(gesamt|gesamtpreis|total|summe|brutto|betrag|razem)\b/i,
];
const NICHT = /netto|zwischensumme|subtotal|sub-total|zzgl|exkl|excl|ohne\s*(mwst|ust)|rabatt|skonto|discount|versand|shipping|einzelpreis|unit price/i;
const NUR_STEUER = /mwst|\bust\b|umsatzsteuer|mehrwertsteuer|steuerbetrag|\bvat\b|\btax\b/i;

function zahlen(text: string) {
  return [...text.matchAll(ZAHL)]
    .filter((m) => !(/^\.(?!\d)/.test(text.slice(m.index + m[0].length)) && Number(m[2]) <= 31 && Number(m[3]) <= 12 && m[0].includes(".")))
    .map((m) => Number(m[2].replace(/\D/g, "") + m[3]) * (m[1] ? -1 : 1));
}

function waehrung(text: string) {
  if (/€|\bEUR\b/i.test(text)) return "EUR";
  if (/\$|\bUSD\b/.test(text)) return "USD";
  if (/£|\bGBP\b/.test(text)) return "GBP";
  if (/\bCHF\b/.test(text)) return "CHF";
  if (/\bPLN\b/.test(text)) return "PLN";
  return null;
}

type Fund = { cent: number; waehrung: string | null };

function besterFund(funde: Fund[]) {
  // Mit Währung daneben ist sicherer, Euro am besten; sonst zählt der größte
  const rang = (f: Fund) => (f.waehrung === "EUR" ? 2 : f.waehrung && f.waehrung !== "PLN" ? 1 : 0);
  return funde.sort((a, b) => rang(b) - rang(a) || Math.abs(b.cent) - Math.abs(a.cent))[0];
}

/** Betrag aus Textzeilen (von oben nach unten) heraussuchen. */
export function betragAusZeilen(roh: string[]): Betrag | null {
  // Manche Shops schreiben „101,980 €“
  const zeilen = roh.map((z) => (/brutto|summe/i.test(z) ? z.replace(/(\d,\d{2})0(?=\s?€)/g, "$1") : z));
  const nurZahlen = (z = "") => !/[a-z]/i.test(z.replace(/\b(EUR|USD)\b/g, ""));
  const ganzes = zeilen.join(" ");

  for (const wort of WORTE) {
    const funde: Fund[] = [];
    zeilen.forEach((zeile, i) => {
      const treffer = zeile.match(wort);
      if (!treffer || NICHT.test(zeile)) return;
      if (NUR_STEUER.test(zeile) && !/ink|inc/i.test(zeile)) return;
      // Steht in der Zeile keine Zahl, dann oft direkt darunter. Bei mehreren (Netto, MwSt., Brutto) zählt die letzte.
      const cent = zahlen(zeile.slice(treffer.index)).at(-1) ?? (nurZahlen(zeilen[i + 1]) ? zahlen(zeilen[i + 1] ?? "").at(-1) : undefined);
      if (cent) funde.push({ cent, waehrung: waehrung(zeile) });
    });
    // Tabellenfuß „Netto | MwSt | TOTAL EURO“, Zahlen in der Zeile darunter
    zeilen.forEach((zeile, i) => {
      if (!/\b(total|gesamt|brutto|gesamtbetrag|summe)\s*(€|eur|euro)?$/i.test(zeile) || zahlen(zeile).length || !nurZahlen(zeilen[i + 1])) return;
      const cent = zahlen(zeilen[i + 1] ?? "").at(-1);
      if (cent) funde.push({ cent, waehrung: waehrung(zeile) ?? (/euro$/i.test(zeile) ? "EUR" : null) });
    });
    const fund = besterFund(funde);
    if (fund) return { cent: fund.cent, waehrung: fund.waehrung ?? waehrung(ganzes) ?? "EUR" };
  }
  return null;
}

/** Betrag aus den eingebauten Daten einer E-Rechnung (ZUGFeRD/Factur-X). */
export function betragAusXml(xml: string): Betrag | null {
  const m = xml.match(/<(?:\w+:)?GrandTotalAmount(?:\s[^>]*)?>\s*(-?\d+(?:\.\d+)?)\s*</);
  if (!m) return null;
  const w = xml.match(/<(?:\w+:)?InvoiceCurrencyCode>\s*([A-Z]{3})/)?.[1];
  return { cent: Math.round(Number(m[1]) * 100), waehrung: w ?? "EUR" };
}

export async function zeilenAusPdf(inhalt: Uint8Array) {
  const pdf = await getDocumentProxy(new Uint8Array(inhalt));
  try {
    const anhaenge = ((await pdf.getAttachments().catch(() => null)) ?? {}) as Record<string, { content?: Uint8Array }>;
    const xml = Object.values(anhaenge)
      .map((a) => (a.content ? new TextDecoder().decode(a.content) : ""))
      .filter((t) => t.includes("GrandTotalAmount"));
    const zeilen: string[] = [];
    for (let s = 1; s <= Math.min(pdf.numPages, 15); s++) {
      const inhaltSeite = await (await pdf.getPage(s)).getTextContent();
      const reihen: { y: number; teile: Zeile }[] = [];
      for (const t of inhaltSeite.items) {
        if (!("str" in t) || !t.str.trim()) continue;
        const [x, y] = [t.transform[4], t.transform[5]];
        const reihe = reihen.find((r) => Math.abs(r.y - y) < 3);
        if (reihe) reihe.teile.push({ x, text: t.str });
        else reihen.push({ y, teile: [{ x, text: t.str }] });
      }
      reihen.sort((a, b) => b.y - a.y);
      for (const r of reihen) zeilen.push(r.teile.sort((a, b) => a.x - b.x).map((t) => t.text).join(" ").replace(/\s+/g, " "));
    }
    return { xml, zeilen };
  } finally {
    await pdf.loadingTask.destroy();
  }
}

/** null = kein Betrag gefunden (z. B. eingescannte Rechnung ohne Text). */
export async function betragLesen(inhalt: Uint8Array): Promise<Betrag | null> {
  const { xml, zeilen } = await zeilenAusPdf(inhalt);
  for (const x of xml) {
    const b = betragAusXml(x);
    if (b) return b;
  }
  return betragAusZeilen(zeilen);
}
