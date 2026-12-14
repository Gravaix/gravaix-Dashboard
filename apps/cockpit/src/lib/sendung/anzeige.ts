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

/** Firmenfarben der Paketdienste (Hintergrund und Schrift), damit man sie auf einen Blick erkennt. */
export const DIENST_FARBE: Record<Paketdienst, { bg: string; fg: string; kurz: string }> = {
  DHL: { bg: "#FFCC00", fg: "#D40511", kurz: "DHL" },
  DPD: { bg: "#DC0032", fg: "#FFFFFF", kurz: "DPD" },
  GLS: { bg: "#061AB1", fg: "#FFD100", kurz: "GLS" },
  HERMES: { bg: "#0091CD", fg: "#FFFFFF", kurz: "H" },
  UPS: { bg: "#351C15", fg: "#FFB500", kurz: "UPS" },
  FEDEX: { bg: "#4D148C", fg: "#FF6600", kurz: "FX" },
  AMAZON: { bg: "#232F3E", fg: "#FF9900", kurz: "a" },
  SONSTIGE: { bg: "#8E8E93", fg: "#FFFFFF", kurz: "?" },
};

/** Schritte der Fortschrittsleiste; Abholbereit/heute zählen als „In Zustellung“. */
export const SCHRITTE = ["Angekündigt", "Unterwegs", "In Zustellung", "Zugestellt"] as const;
export const SCHRITT: Record<SendungStatus, number> = { ANGEKUENDIGT: 0, UNTERWEGS: 1, PROBLEM: 1, HEUTE: 2, ABHOLBEREIT: 2, ZUGESTELLT: 3 };

/** „Heute, 17:20 Uhr“, „Gestern, 9:05 Uhr“, sonst „Mi., 9.12.2026, 4:11 Uhr“. `heute` als „JJJJ-MM-TT“ (Berlin). */
export function zeitpunkt(d: Date, heute: string, gestern: string) {
  const tag = d.toLocaleDateString("sv-SE", { timeZone: "Europe/Berlin" });
  const uhr = `${d.toLocaleTimeString("de-DE", { timeZone: "Europe/Berlin", hour: "numeric", minute: "2-digit" })} Uhr`;
  if (tag === heute) return `Heute, ${uhr}`;
  if (tag === gestern) return `Gestern, ${uhr}`;
  return `${d.toLocaleDateString("de-DE", { timeZone: "Europe/Berlin", weekday: "short", day: "numeric", month: "numeric", year: "numeric" })}, ${uhr}`;
}

/** Sendungsnummer in Vierergruppen, leichter abzulesen. */
export function nummerGruppiert(n: string) {
  return n.replace(/(.{4})(?=.)/g, "$1 ");
}
