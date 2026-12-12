import "server-only";
import type { AuftragStatus } from "@/generated/prisma/client";
import { prisma } from "@/lib/db";
import { berlinTeile } from "@/lib/kalender/zeit";
import { MARKETING_BUDGET, QUELLE_PLAN } from "@/lib/ziele/plan";
import type { stichtag } from "@/lib/ziele/umsatz";

// Kennzahlen aus dem Geschäftsplan („Messgrößen für die Erfolgskontrolle“), berechnet aus dem Auftragsboard.
// Kunden werden am Namen erkannt (Groß-/Kleinschreibung und Leerzeichen egal).

const GEWONNEN: AuftragStatus[] = ["PRODUKTION", "VERSAND", "ERLEDIGT"];

export function kundenSchluessel(name: string) {
  return name.trim().toLowerCase().replace(/\s+/g, " ");
}

export type Kennzahlen = Awaited<ReturnType<typeof kennzahlenJahr>>;

export async function kennzahlenJahr(jahr: number, heute: ReturnType<typeof stichtag>) {
  const [auftraege, monate] = await Promise.all([
    prisma.auftrag.findMany({
      select: { kunde: true, status: true, quelle: true, preisCent: true, materialCent: true, createdAt: true, erledigtAm: true },
      orderBy: { createdAt: "asc" },
    }),
    prisma.umsatzMonat.findMany({ where: { jahr }, select: { monat: true, marketingCent: true } }),
  ]);
  const imJahr = (d: Date | null) => d !== null && berlinTeile(d).jahr === jahr;

  // Anfragen und Auftragsquote: Aufträge, die in diesem Jahr angelegt wurden
  const neu = auftraege.filter((a) => imJahr(a.createdAt));
  const gewonnen = neu.filter((a) => GEWONNEN.includes(a.status)).length;
  const abgesagt = neu.filter((a) => a.status === "ABGESAGT").length;
  const offen = neu.length - gewonnen - abgesagt;

  // Neukunden: erster (nicht abgesagter) Auftrag des Kunden in diesem Jahr
  const ersterAuftrag = new Map<string, Date>();
  for (const a of auftraege) {
    if (a.status === "ABGESAGT") continue;
    const k = kundenSchluessel(a.kunde);
    if (!ersterAuftrag.has(k)) ersterAuftrag.set(k, a.createdAt);
  }
  const neukunden = [...ersterAuftrag.values()].filter((d) => imJahr(d)).length;

  // Umsatz: erledigte Aufträge mit Preis, nach Erledigt-Datum
  const erledigt = auftraege.filter((a) => a.status === "ERLEDIGT" && imJahr(a.erledigtAm));
  const mitPreis = erledigt.filter((a) => a.preisCent !== null);
  const umsatzCent = mitPreis.reduce((s, a) => s + a.preisCent!, 0);

  // Stammkunden: Kunden mit Umsatz im Jahr, die insgesamt mindestens zwei gewonnene Aufträge haben
  const gewonneneProKunde = new Map<string, number>();
  for (const a of auftraege) {
    if (!GEWONNEN.includes(a.status)) continue;
    const k = kundenSchluessel(a.kunde);
    gewonneneProKunde.set(k, (gewonneneProKunde.get(k) ?? 0) + 1);
  }
  const kundenImJahr = new Map<string, number>(); // Kunde → Umsatz im Jahr
  for (const a of mitPreis) {
    const k = kundenSchluessel(a.kunde);
    kundenImJahr.set(k, (kundenImJahr.get(k) ?? 0) + a.preisCent!);
  }
  const stamm = [...kundenImJahr.entries()].filter(([k]) => (gewonneneProKunde.get(k) ?? 0) >= 2);

  // Materialquote: nur Aufträge, bei denen Preis und Materialkosten eingetragen sind
  const mitMaterial = mitPreis.filter((a) => a.materialCent !== null);
  const materialCent = mitMaterial.reduce((s, a) => s + a.materialCent!, 0);
  const materialUmsatzCent = mitMaterial.reduce((s, a) => s + a.preisCent!, 0);

  // Umsatz nach Quelle
  const quelle = { LASERGRAFICS: 0, EIGEN: 0 };
  for (const a of mitPreis) quelle[a.quelle] += a.preisCent!;

  // Marketing: Ausgaben gegen Budget, „bis heute“ anteilig nach Monaten
  const marketingCent = monate.reduce((s, m) => s + m.marketingCent, 0);
  const budgetCent = MARKETING_BUDGET[jahr] ?? 0;
  const monateBisHeute = jahr < heute.jahr ? 12 : jahr > heute.jahr ? 0 : heute.monat;
  const budgetBisHeuteCent = Math.round((budgetCent * monateBisHeute) / 12);

  return {
    anfragen: { anzahl: neu.length, offen },
    quote: { gewonnen, abgesagt, prozent: gewonnen + abgesagt > 0 ? Math.round((gewonnen / (gewonnen + abgesagt)) * 100) : null },
    neukunden,
    stammkunden: {
      anzahl: stamm.length,
      von: kundenImJahr.size,
      umsatzAnteil: umsatzCent > 0 ? Math.round((stamm.reduce((s, [, c]) => s + c, 0) / umsatzCent) * 100) : null,
    },
    durchschnittCent: mitPreis.length > 0 ? Math.round(umsatzCent / mitPreis.length) : null,
    erledigtAnzahl: erledigt.length,
    material: {
      prozent: materialUmsatzCent > 0 ? Math.round((materialCent / materialUmsatzCent) * 1000) / 10 : null,
      mit: mitMaterial.length,
      von: mitPreis.length,
    },
    quelle: { ist: quelle, plan: QUELLE_PLAN[jahr] ?? null },
    marketing: { ausgabenCent: marketingCent, budgetCent, budgetBisHeuteCent },
  };
}
