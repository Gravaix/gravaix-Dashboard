// Stundensatz aus der Finanzplanung: (Betriebskosten + Privatbedarf) ÷ produktive Stunden, plus Gewinnaufschlag.

export type Kalkulation = { fixkostenCent: number; privatCent: number; stundenProJahr: number; aufschlagProzent: number };

/** Werte aus Finanzplanung_3_Jahre_Gravaix.xlsx (Jahr 1), Stunden geschätzt. Gelten, solange nichts gespeichert ist. */
export const KALKULATION_START: Kalkulation = { fixkostenCent: 4_738_400, privatCent: 4_080_000, stundenProJahr: 1250, aufschlagProzent: 0 };

/** Mindest-Stundensatz in Cent */
export function stundensatz(k: Kalkulation) {
  if (k.stundenProJahr <= 0) return 0;
  return Math.round(((k.fixkostenCent + k.privatCent) / k.stundenProJahr) * (1 + k.aufschlagProzent / 100));
}
