// Feste Planwerte aus dem Geschäftsplan (KfW, Stand Dezember 2026).
// Umsatzziele pro Monat stehen in der Datenbank (änderbar), diese hier ändern sich selten.

/** Marketingbudget pro Jahr in Cent (Geschäftsplan Kapitel 6). */
export const MARKETING_BUDGET: Record<number, number> = {
  2027: 300_000,
  2028: 350_000,
  2029: 400_000,
};

/** Planwert Materialquote: Material/Waren = 20 % vom Umsatz. */
export const MATERIAL_QUOTE_PLAN = 20;

/** Umsatz nach Quelle in Cent – nur für Jahr 1 im Plan beziffert (60 % Übernahme, 40 % eigene Kunden). */
export const QUELLE_PLAN: Record<number, { LASERGRAFICS: number; EIGEN: number }> = {
  2027: { LASERGRAFICS: 6_000_000, EIGEN: 4_000_000 },
};
