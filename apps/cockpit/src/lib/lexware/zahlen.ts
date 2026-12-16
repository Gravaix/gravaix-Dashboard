import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db";
import { lexwareLesen } from "@/lib/lexware/client";

// Einnahmen und Ausgaben aus Lexware für „Ziele & Umsatz“. Gelesen wird nur, in Lexware ändert
// sich nichts. Gespeichert werden Beträge, Datum und bei Ausgaben Lieferant und Kategorie – keine Kundennamen.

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
  contactName: string | null;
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

export type Posten = { kategorie: string; gruppe: string; cent: number };
type Kategorien = Map<string, { name: string; groupName: string }>;

/** Eine Ausgabe einzeln lesen: Betrag, der zählt, und aufgeteilt nach Kategorie. */
async function ausgabeLesen(z: Zeile, netto: boolean, kategorien: Kategorien) {
  const r = await lexwareLesen<{
    totalGrossAmount: number;
    totalTaxAmount?: number;
    taxType?: string;
    voucherItems?: { amount: number; taxAmount?: number; categoryId?: string }[];
  }>(`vouchers/${z.id}`);
  const steuer = cent(r.totalTaxAmount);
  const nettoCent = cent(r.totalGrossAmount) - (netto ? steuer : 0);
  const posten = new Map<string, Posten>();
  for (const i of r.voucherItems ?? []) {
    const k = kategorien.get(i.categoryId ?? "");
    const name = k?.name ?? "Ohne Kategorie";
    // „amount“ ist bei taxType „net“ ohne, sonst mit Steuer
    const brutto = cent(i.amount) + (r.taxType === "net" ? cent(i.taxAmount) : 0);
    const alt = posten.get(name) ?? { kategorie: name, gruppe: k?.groupName ?? "", cent: 0 };
    alt.cent += brutto - (netto ? cent(i.taxAmount) : 0);
    posten.set(name, alt);
  }
  const liste = [...posten.values()];
  if (!liste.length) liste.push({ kategorie: "Ohne Kategorie", gruppe: "", cent: 0 });
  // Rundung: Die Posten ergeben zusammen immer genau den Belegbetrag
  liste[0].cent += nettoCent - liste.reduce((s, p) => s + p.cent, 0);
  return { nettoCent, posten: liste };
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
  let kategorien: Kategorien | undefined;
  for (const z of alle) {
    if (!z.voucherDate) continue;
    // „2026-12-01T00:00:00.000+01:00“ ist schon deutsche Zeit
    const [jahr, monat] = z.voucherDate.split("-").map(Number);
    const alt = bekannt.get(z.id);
    const bruttoCent = cent(z.totalAmount);
    const ausgabe = AUSGABEN.includes(z.voucherType);
    const gleich = alt && alt.geaendert === z.updatedDate && alt.bruttoCent === bruttoCent;
    const zaehlt = !ZAEHLT_NICHT.includes(z.voucherStatus);
    const netto = jahr >= REGELBESTEUERUNG_AB;
    const unveraendert = gleich && alt.status === z.voucherStatus;
    let nettoCent = bruttoCent;
    let posten: Posten[] | undefined;
    if (zaehlt && ausgabe) {
      if (unveraendert && alt.posten) {
        nettoCent = alt.nettoCent;
        posten = alt.posten as Posten[];
      } else {
        kategorien ??= new Map((await lexwareLesen<{ id: string; name: string; groupName: string }[]>("posting-categories")).map((k) => [k.id, k]));
        ({ nettoCent, posten } = await ausgabeLesen(z, netto, kategorien));
      }
    } else if (zaehlt && netto) nettoCent = unveraendert ? alt.nettoCent : await nettoLesen(z);
    const lieferant = ausgabe ? (z.contactName?.slice(0, 120) ?? null) : null;
    const daten = { lieferant, posten: posten ?? Prisma.DbNull, typ: z.voucherType, status: z.voucherStatus, jahr, monat, bruttoCent, nettoCent, offenCent: cent(z.openAmount), geaendert: z.updatedDate };
    if (unveraendert && (!posten || alt.posten) && alt.lieferant === lieferant && alt.offenCent === daten.offenCent && alt.jahr === jahr && alt.monat === monat) continue;
    await prisma.lexwareZahl.upsert({ where: { id: z.id }, create: { id: z.id, ...daten }, update: daten });
  }
  await prisma.lexwareZahl.deleteMany({ where: { id: { notIn: alle.map((z) => z.id) } } });
  return alle.length;
}

/** Alle Ausgaben, die zählen – ein Eintrag je Beleg und Kategorie, Gutschriften negativ. */
export async function lexwareAusgaben() {
  const zeilen = await prisma.lexwareZahl.findMany({ where: { typ: { in: AUSGABEN }, status: { notIn: ZAEHLT_NICHT } } });
  return zeilen.flatMap((z) => {
    const posten = (z.posten as Posten[] | null) ?? [{ kategorie: "Ohne Kategorie", gruppe: "", cent: z.nettoCent }];
    const vorzeichen = MINUS.includes(z.typ) ? -1 : 1;
    return posten.map((p) => ({ jahr: z.jahr, monat: z.monat, lieferant: z.lieferant ?? "Ohne Name", kategorie: p.kategorie, gruppe: p.gruppe, cent: p.cent * vorzeichen }));
  });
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
