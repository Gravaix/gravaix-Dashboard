import "server-only";
import { prisma } from "@/lib/db";
import { heuteTag } from "@/lib/auftrag/steuer";
import { tagPlus } from "@/lib/kalender/zeit";
import { tagText } from "@/lib/sendung/anzeige";
import type { Sendung, SendungRichtung } from "@/generated/prisma/client";

/** Ohne neue Nachricht so lange noch in der Liste „Kommt an“/„Verschickt“. */
const AKTUELL_TAGE = 45;

/** Offene Pakete einer Richtung (nicht zugestellt, nicht ausgeblendet, nicht uralt). */
export async function offenePakete(richtung: SendungRichtung) {
  const grenze = new Date(Date.now() - AKTUELL_TAGE * 86_400_000);
  return prisma.sendung.findMany({
    where: { richtung, ausgeblendet: false, status: { not: "ZUGESTELLT" }, OR: [{ meldungAm: { gte: grenze } }, { createdAt: { gte: grenze } }] },
    orderBy: [{ ankunft: { sort: "asc", nulls: "last" } }, { createdAt: "asc" }],
    include: { auftrag: { select: { id: true, titel: true } } },
  });
}

export type PaketMitAuftrag = Awaited<ReturnType<typeof offenePakete>>[number];

function tag(d: Date | null) {
  return d ? d.toISOString().slice(0, 10) : null;
}

/** In Gruppen nach Ankunft: Achtung, Heute, Morgen, einzelne Tage, sollte schon da sein, ohne Termin. */
export function nachTagen<T extends Pick<Sendung, "status" | "ankunft">>(pakete: T[]) {
  const heute = heuteTag();
  const morgen = tagPlus(heute, 1);
  const gruppen = new Map<string, { titel: string; pakete: T[] }>();
  const rein = (key: string, titel: string, p: T) => {
    if (!gruppen.has(key)) gruppen.set(key, { titel, pakete: [] });
    gruppen.get(key)!.pakete.push(p);
  };
  for (const p of pakete) {
    const t = tag(p.ankunft);
    if (p.status === "PROBLEM" || p.status === "ABHOLBEREIT") rein("0", "Achtung", p);
    else if (p.status === "HEUTE" || t === heute) rein("1", "Heute", p);
    else if (t === morgen) rein("2", "Morgen", p);
    else if (t && t > morgen) rein(`3-${t}`, tagText(p.ankunft!), p);
    else if (t && t < heute) rein("8", "Sollte schon da sein", p);
    else rein("9", "Ohne Termin", p);
  }
  return [...gruppen.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([, g]) => g);
}

/** Zugestellte Pakete der letzten 30 Tage, neueste zuerst. */
export async function angekommenePakete() {
  return prisma.sendung.findMany({
    where: { ausgeblendet: false, status: "ZUGESTELLT", meldungAm: { gte: new Date(Date.now() - 30 * 86_400_000) } },
    orderBy: [{ ankunft: { sort: "desc", nulls: "last" } }, { meldungAm: "desc" }],
    include: { auftrag: { select: { id: true, titel: true } } },
    take: 50,
  });
}
