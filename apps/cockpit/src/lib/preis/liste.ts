import "server-only";
import { prisma } from "@/lib/db";

/** Aktive Preisliste für die Auswahl im Angebotsformular. */
export function preislisteFuerAngebot() {
  return prisma.preis.findMany({
    where: { archiviert: false },
    orderBy: [{ art: "asc" }, { sortierung: "asc" }, { name: "asc" }],
    select: { id: true, name: true, preisCent: true, einmalig: true },
  });
}
