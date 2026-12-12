import type { AuftragQuelle, AuftragStatus } from "@/generated/prisma/client";

// Die Spalten des Boards, in dieser Reihenfolge.
export const SPALTEN: { status: AuftragStatus; name: string }[] = [
  { status: "ANFRAGE", name: "Anfrage" },
  { status: "ANGEBOT", name: "Angebot" },
  { status: "PRODUKTION", name: "Produktion" },
  { status: "VERSAND", name: "Versand" },
  { status: "ERLEDIGT", name: "Erledigt" },
];

/** „Abgesagt“ ist keine Spalte auf dem Board, aber im Formular wählbar. */
export const ABGESAGT = { status: "ABGESAGT", name: "Abgesagt" } as const;
export const STATUS_AUSWAHL: { status: AuftragStatus; name: string }[] = [...SPALTEN, ABGESAGT];
export const STATUS_WERTE = STATUS_AUSWAHL.map((s) => s.status);

/** Abgeschlossen: weder auf dem Board als offen noch mit Deadline im Kalender. */
export const ABGESCHLOSSEN: AuftragStatus[] = ["ERLEDIGT", "ABGESAGT"];

export function statusName(status: AuftragStatus) {
  return STATUS_AUSWAHL.find((s) => s.status === status)?.name ?? status;
}

export const QUELLEN: { wert: AuftragQuelle; name: string }[] = [
  { wert: "EIGEN", name: "Eigene Kunden" },
  { wert: "LASERGRAFICS", name: "Lasergrafics-Übernahme" },
];

export function istQuelle(wert: unknown): wert is AuftragQuelle {
  return QUELLEN.some((q) => q.wert === wert);
}

/** Nächste bzw. vorige Spalte, oder undefined am Rand. */
export function nachbar(status: AuftragStatus, schritt: 1 | -1) {
  const i = SPALTEN.findIndex((s) => s.status === status);
  return i < 0 ? undefined : SPALTEN[i + schritt]?.status;
}

/** „A-0007“ – kurze Nummer zum Nennen am Telefon oder im Betreff. */
export function auftragNummer(id: number) {
  return `A-${String(id).padStart(4, "0")}`;
}
