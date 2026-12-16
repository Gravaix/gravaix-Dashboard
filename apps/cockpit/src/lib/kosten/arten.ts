// Kostenarten – ohne Datenbank, darum auch im Browser nutzbar.
export const ARTEN = [
  { art: "FIX", name: "Fixkosten", hinweis: "Abos, Versicherungen, Beiträge, Miete" },
  { art: "VARIABEL", name: "Variable Kosten", hinweis: "Ware, Verpackung, Porto, Zahlungsgebühren" },
  { art: "SONSTIGE", name: "Werbung & Sonstiges", hinweis: "Messe, Werbung, Werkzeug, Büromaterial" },
  { art: "INVESTITION", name: "Anschaffungen", hinweis: "Maschinen, Möbel, Geräte" },
] as const;
export type Art = (typeof ARTEN)[number]["art"];

export const RHYTHMEN = [
  { monate: 1, name: "monatlich" },
  { monate: 3, name: "vierteljährlich" },
  { monate: 6, name: "halbjährlich" },
  { monate: 12, name: "jährlich" },
] as const;

export const istArt = (w: unknown): w is Art => ARTEN.some((a) => a.art === w);
/** Von Hand geht auch eine einzelne Zahlung. */
export const EINMALIG = { monate: 0, name: "einmalig" } as const;

export const istRhythmus = (w: number) => RHYTHMEN.some((r) => r.monate === w);
