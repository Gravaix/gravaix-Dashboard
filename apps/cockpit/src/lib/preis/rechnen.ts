// Preisrechner: Stückpreise (mit Mengenrabatt) + einmalige Posten. Alles netto in Cent.

import type { PreisArt } from "@/generated/prisma/browser";

export const PREIS_ARTEN: { art: PreisArt; name: string; hinweis: string }[] = [
  { art: "ROHLING", name: "Rohlinge", hinweis: "je Stück" },
  { art: "GRAVUR", name: "Gravur & Veredelung", hinweis: "je Stück" },
  { art: "EINRICHTUNG", name: "Einrichtung", hinweis: "einmalig je Auftrag" },
  { art: "SONSTIGES", name: "Verpackung & Versand", hinweis: "" },
];

export type Posten = { id: number; name: string; art: PreisArt; preisCent: number; einkaufCent: number | null; einmalig: boolean };
export type Staffel = { abMenge: number; rabattProzent: number };

/** Rabatt für diese Menge: höchste Staffel, die erreicht ist. */
export function staffelRabatt(menge: number, staffeln: Staffel[]) {
  return staffeln.filter((s) => menge >= s.abMenge).reduce((max, s) => Math.max(max, s.rabattProzent), 0);
}

export function kalkulation(menge: number, posten: Posten[], staffeln: Staffel[]) {
  const stueck = posten.filter((p) => !p.einmalig);
  const einmal = posten.filter((p) => p.einmalig);
  const rabatt = staffelRabatt(menge, staffeln);
  const stueckListe = stueck.reduce((s, p) => s + p.preisCent, 0);
  const stueckPreis = Math.round((stueckListe * (100 - rabatt)) / 100);
  const einmalSumme = einmal.reduce((s, p) => s + p.preisCent, 0);
  const netto = stueckPreis * menge + einmalSumme;
  const material = stueck.reduce((s, p) => s + (p.einkaufCent ?? 0), 0) * menge + einmal.reduce((s, p) => s + (p.einkaufCent ?? 0), 0);
  return {
    rabatt,
    stueckListe,
    stueckPreis,
    einmalSumme,
    netto,
    material,
    /** Rohertrag: Verkauf minus Material/Einkauf */
    rohertrag: netto - material,
    materialQuote: netto > 0 ? Math.round((material / netto) * 100) : 0,
  };
}
