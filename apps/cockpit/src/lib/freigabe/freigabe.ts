// Gravurfreigabe per Link – gemeinsame Helfer für Cockpit und öffentliche Seite.
import type { FreigabeStatus } from "@/generated/prisma/browser";
import type { Ton } from "@/components/ton";

export const GUELTIG_TAGE = 30;

/** Dateien, die als Vorschau gezeigt werden können (Bilder, SVG, PDF) */
export const FREIGABE_TYP = /^(image\/(png|jpe?g|webp|gif|svg\+xml)|application\/pdf)$/i;

export const FREIGABE_STATUS: Record<FreigabeStatus, { name: string; ton: Ton }> = {
  OFFEN: { name: "Wartet auf Kunde", ton: "blau" },
  FREIGEGEBEN: { name: "Freigegeben", ton: "gruen" },
  AENDERUNG: { name: "Änderung gewünscht", ton: "gold" },
  ERSETZT: { name: "Ersetzt / gesperrt", ton: "grau" },
};

export function abgelaufen(f: { status: FreigabeStatus; gueltigBis: Date }, jetzt = new Date()) {
  return f.status === "OFFEN" && f.gueltigBis.getTime() < jetzt.getTime();
}

export function freigabeLink(token: string) {
  return `${(process.env.BETTER_AUTH_URL || "https://cockpit.gravaix.de").replace(/\/$/, "")}/f/${token}`;
}

export const ZEIT = { timeZone: "Europe/Berlin", dateStyle: "medium", timeStyle: "short" } as const;
