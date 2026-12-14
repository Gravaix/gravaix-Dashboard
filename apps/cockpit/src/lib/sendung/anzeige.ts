import type { Paketdienst, SendungStatus } from "@/generated/prisma/browser";
import { DIENST_NAME, trackingLink } from "@/lib/sendung/erkennen";

// Texte und Farben für die Pakete-Seite.

export const STATUS_TEXT: Record<SendungStatus, { name: string; klasse: string }> = {
  ANGEKUENDIGT: { name: "Angekündigt", klasse: "text-muted-foreground" },
  UNTERWEGS: { name: "Unterwegs", klasse: "text-muted-foreground" },
  HEUTE: { name: "Kommt heute", klasse: "text-ton-gruen font-medium" },
  ABHOLBEREIT: { name: "Abholen", klasse: "text-ton-gold font-medium" },
  PROBLEM: { name: "Problem", klasse: "text-destructive font-medium" },
  ZUGESTELLT: { name: "Zugestellt", klasse: "text-ton-gruen" },
};

export const DIENSTE = Object.keys(DIENST_NAME) as Paketdienst[];

export function dienstName(d: Paketdienst) {
  return DIENST_NAME[d];
}

export function linkFuer(s: { dienst: Paketdienst; nummer: string; link: string | null }) {
  return s.link || trackingLink(s.dienst, s.nummer);
}

/** „2026-12-16“ → „Mittwoch, 16. Dezember“ */
export function tagText(d: Date, kurz = false) {
  return d.toLocaleDateString("de-DE", { timeZone: "UTC", weekday: kurz ? "short" : "long", day: "numeric", month: kurz ? "short" : "long" });
}
