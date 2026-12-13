// Farbige Fähnchen wie in Apple Mail: das normale Mail-Fähnchen (\Flagged) plus
// Farb-Bits als Schlüsselwörter. So erscheinen die Farben auch auf iPhone und Mac;
// Outlook und andere Programme zeigen ein normales Fähnchen.

export type Farbe = "rot" | "orange" | "gelb" | "gruen" | "blau" | "lila" | "grau";

/** Diese Farben kann Celiano im Cockpit setzen. */
export const WAEHLBAR: Farbe[] = ["rot", "gelb", "gruen"];

export const FARB_BITS = ["$MailFlagBit0", "$MailFlagBit1", "$MailFlagBit2"] as const;

// Apple-Nummerierung: Bit0 = 1, Bit1 = 2, Bit2 = 4
const NACH_ZAHL: Farbe[] = ["rot", "orange", "gelb", "gruen", "blau", "lila", "grau", "grau"];

export const FARB_NAME: Record<Farbe, string> = {
  rot: "Rot",
  orange: "Orange",
  gelb: "Gelb",
  gruen: "Grün",
  blau: "Blau",
  lila: "Lila",
  grau: "Grau",
};

/** Tailwind-Klassen für das Fähnchen-Symbol */
export const FARB_KLASSE: Record<Farbe, string> = {
  rot: "text-red-600 fill-red-600",
  orange: "text-orange-500 fill-orange-500",
  gelb: "text-yellow-500 fill-yellow-400",
  gruen: "text-green-600 fill-green-600",
  blau: "text-blue-600 fill-blue-600",
  lila: "text-purple-600 fill-purple-600",
  grau: "text-gray-500 fill-gray-400",
};

/** Farbe aus den Markierungen einer Mail – null, wenn sie kein Fähnchen hat. */
export function farbeAus(flags: Set<string> | undefined): Farbe | null {
  if (!flags?.has("\\Flagged")) return null;
  const zahl = FARB_BITS.reduce((n, bit, i) => (flags.has(bit) ? n | (1 << i) : n), 0);
  return NACH_ZAHL[zahl];
}

/** Welche Farb-Bits gehören zu einer Farbe? */
export function bitsFuer(farbe: Farbe): string[] {
  const zahl = NACH_ZAHL.indexOf(farbe);
  return FARB_BITS.filter((_, i) => zahl & (1 << i));
}

export function istFarbe(wert: unknown): wert is Farbe {
  return typeof wert === "string" && wert in FARB_NAME;
}
