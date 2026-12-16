import "server-only";
import { prisma } from "@/lib/db";
import { lexwareLesen } from "@/lib/lexware/client";

// Einnahmen und Ausgaben aus Lexware für „Ziele & Umsatz“. Gelesen wird nur, in Lexware ändert
// sich nichts. Gespeichert werden Beträge und Datum, keine Kunden- oder Lieferantennamen.

/** Ab hier zählt Lexware als Quelle für den Umsatz (vorher: erledigte Aufträge). */
export const LEXWARE_AB = 2026;
/** Ab 2027 gilt die Regelbesteuerung: dann zählt netto, dafür muss jeder Beleg einzeln gelesen werden. */
const REGELBESTEUERUNG_AB = 2027;

const EINNAHMEN = ["invoice", "salesinvoice", "creditnote", "salescreditnote"];
const AUSGABEN = ["purchaseinvoice", "purchasecreditnote"];
// Gutschriften und Rechnungskorrekturen ziehen ab. Abschlagsrechnungen fehlen bewusst:
// der volle Betrag steht in der Schlussrechnung und würde sonst doppelt zählen.
const MINUS = ["creditnote", "salescreditnote", "purchasecreditnote"];
/** Entwürfe und Stornos zählen nie, „zu prüfen“ erst, wenn der Beleg fertig erfasst ist. */
const ZAEHLT_NICHT = ["draft", "voided", "unchecked"];

type Zeile = {
  id: string;
  voucherType: string;
  voucherStatus: string;
  voucherDate: string | null;
  updatedDate: string;
  totalAmount: number | null;
  openAmount: number | null;
};

const cent = (euro: number | null | undefined) => Math.round((euro ?? 0) * 100);

async function nettoLesen(z: Zeile) {
  if (z.voucherType === "invoice" || z.voucherType === "creditnote") {
    const pfad = z.voucherType === "invoice" ? "invoices" : "credit-notes";
    const r = await lexwareLesen<{ totalPrice: { totalNetAmount: number } }>(`${pfad}/${z.id}`);
    return cent(r.totalPrice.totalNetAmount);
  }
  const r = await lexwareLesen<{ totalGrossAmount: number; totalTaxAmount?: number }>(`vouchers/${z.id}`);
  return cent(r.totalGrossAmount) - cent(r.totalTaxAmount);
}

/** Alle Belege ab 2026 abgleichen: neue dazu, geänderte neu, in Lexware gelöschte weg. */
export async function zahlenAbgleichen() {
  const alle: Zeile[] = [];
  for (let seite = 0; ; seite++) {
    const suche = new URLSearchParams({
      voucherType: [...EINNAHMEN, ...AUSGABEN].join(","),
      voucherStatus: "any",
      voucherDateFrom: `${LEXWARE_AB}-01-01`,
      sort: "createdDate,ASC",
      size: "250",
      page: String(seite),
    });
    const r = await lexwareLesen<{ content: Zeile[]; last: boolean }>(`voucherlist?${suche}`);
    alle.push(...r.content);
    if (r.last || !r.content.length) break;
  }

  const bekannt = new Map((await prisma.lexwareZahl.findMany()).map((z) => [z.id, z]));
  for (const z of alle) {
    if (!z.voucherDate) continue;
    // „2026-12-01T00:00:00.000+01:00“ ist schon deutsche Zeit
    const [jahr, monat] = z.voucherDate.split("-").map(Number);
    const alt = bekannt.get(z.id);
    const bruttoCent = cent(z.totalAmount);
    const gleich = alt && alt.geaendert === z.updatedDate && alt.bruttoCent === bruttoCent;
    const zaehlt = !ZAEHLT_NICHT.includes(z.voucherStatus);
    const nettoCent =
      jahr < REGELBESTEUERUNG_AB || !zaehlt ? bruttoCent : gleich && alt.status === z.voucherStatus ? alt.nettoCent : await nettoLesen(z);
    const daten = { typ: z.voucherType, status: z.voucherStatus, jahr, monat, bruttoCent, nettoCent, offenCent: cent(z.openAmount), geaendert: z.updatedDate };
    if (gleich && alt.status === daten.status && alt.offenCent === daten.offenCent && alt.jahr === jahr && alt.monat === monat) continue;
    await prisma.lexwareZahl.upsert({ where: { id: z.id }, create: { id: z.id, ...daten }, update: daten });
  }
  await prisma.lexwareZahl.deleteMany({ where: { id: { notIn: alle.map((z) => z.id) } } });
  return alle.length;
}

export type LexwareMonat = { umsatzCent: number; einnahmenBelege: number; ausgabenCent: number; offenCent: number; ungeprueft: number };

/** Summen je Monat (Belegdatum). null = für dieses Jahr gibt es keine Zahlen aus Lexware. */
export async function lexwareMonate(jahr: number): Promise<LexwareMonat[] | null> {
  if (jahr < LEXWARE_AB || !(await prisma.lexwareZahl.findFirst({ select: { id: true } }))) return null;
  const monate = Array.from({ length: 12 }, () => ({ umsatzCent: 0, einnahmenBelege: 0, ausgabenCent: 0, offenCent: 0, ungeprueft: 0 }));
  for (const z of await prisma.lexwareZahl.findMany({ where: { jahr } })) {
    const m = monate[z.monat - 1];
    if (z.status === "unchecked") m.ungeprueft++;
    if (ZAEHLT_NICHT.includes(z.status)) continue;
    const betrag = z.nettoCent * (MINUS.includes(z.typ) ? -1 : 1);
    if (AUSGABEN.includes(z.typ)) m.ausgabenCent += betrag;
    else {
      m.umsatzCent += betrag;
      m.einnahmenBelege++;
      if (z.typ === "invoice" || z.typ === "salesinvoice") m.offenCent += z.offenCent;
    }
  }
  return monate;
}
