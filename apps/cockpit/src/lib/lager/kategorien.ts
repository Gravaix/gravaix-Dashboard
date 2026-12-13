// Lager-Kategorien – ohne Datenbank, darum auch im Browser nutzbar.
import type { LagerKategorie } from "@/generated/prisma/enums";

export const KATEGORIEN: { wert: LagerKategorie; name: string; beispiel: string }[] = [
  { wert: "ROHLING", name: "Rohlinge & Material", beispiel: "z. B. Schiefer-Untersetzer, Holzbretter, Acrylplatten" },
  { wert: "VERPACKUNG", name: "Verpackung", beispiel: "z. B. Versandkartons, Geschenkboxen, Polster" },
  { wert: "ERSATZTEIL", name: "Ersatzteile", beispiel: "z. B. Linsen, Spiegel, Filter" },
  { wert: "SONSTIGES", name: "Sonstiges", beispiel: "" },
];

export function istKategorie(wert: unknown): wert is LagerKategorie {
  return KATEGORIEN.some((k) => k.wert === wert);
}

export function kategorieName(wert: LagerKategorie) {
  return KATEGORIEN.find((k) => k.wert === wert)?.name ?? wert;
}

/** Nachbestellen, wenn der Bestand den Mindestbestand erreicht oder unterschreitet (und ein Mindestbestand gesetzt ist). */
export function nachbestellen(a: { bestand: number; mindestbestand: number }) {
  return a.mindestbestand > 0 && a.bestand <= a.mindestbestand;
}
