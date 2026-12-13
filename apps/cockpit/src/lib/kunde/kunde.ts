import "server-only";
import { prisma } from "@/lib/db";

/**
 * Kunden zum Namen aus dem Auftrag finden (Groß-/Kleinschreibung egal) oder neu anlegen.
 * Fehlt in der Kartei noch die E-Mail, wird sie aus dem Auftrag übernommen.
 */
export async function kundeZuordnen(name: string, email: string | null) {
  const sauber = name.trim();
  const vorhanden = await prisma.kunde.findFirst({
    where: { name: { equals: sauber, mode: "insensitive" } },
    orderBy: { id: "asc" },
    select: { id: true, email: true },
  });
  if (!vorhanden) return (await prisma.kunde.create({ data: { name: sauber, email }, select: { id: true } })).id;
  if (email && !vorhanden.email) await prisma.kunde.update({ where: { id: vorhanden.id }, data: { email } });
  return vorhanden.id;
}

/** Für die Vorschlagsliste im Auftragsformular: Name → E-Mail. */
export async function kundenVorschlaege() {
  return prisma.kunde.findMany({ select: { name: true, email: true }, orderBy: { name: "asc" }, take: 2000 });
}
