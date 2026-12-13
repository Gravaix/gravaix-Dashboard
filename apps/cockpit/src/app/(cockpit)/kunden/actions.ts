"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/session";

async function angemeldet() {
  const session = await getSession();
  if (!session?.user.twoFactorEnabled) throw new Error("Nicht angemeldet");
}

export type KundeStand = { fehler?: string; gespeichert?: boolean };

function felder(form: FormData) {
  const text = (name: string, max: number) => String(form.get(name) ?? "").trim().slice(0, max) || null;
  const name = text("name", 200);
  const email = text("email", 200);
  if (!name) return { fehler: "Bitte einen Namen angeben." } as const;
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { fehler: "Die E-Mail-Adresse sieht ungültig aus." } as const;
  return {
    daten: {
      name,
      email,
      ansprechpartner: text("ansprechpartner", 200),
      telefon: text("telefon", 100),
      anschrift: text("anschrift", 500),
      notizen: text("notizen", 20_000),
    },
  } as const;
}

export async function kundeSpeichern(_vorher: KundeStand, form: FormData): Promise<KundeStand> {
  await angemeldet();
  const f = felder(form);
  if ("fehler" in f) return { fehler: f.fehler };
  const id = Number(form.get("id"));

  if (!id) {
    const doppelt = await prisma.kunde.findFirst({ where: { name: { equals: f.daten.name, mode: "insensitive" } }, select: { id: true } });
    if (doppelt) return { fehler: "Einen Kunden mit diesem Namen gibt es schon." };
    const neu = await prisma.kunde.create({ data: f.daten });
    revalidatePath("/kunden");
    redirect(`/kunden/${neu.id}`);
  }

  const alt = await prisma.kunde.findUnique({ where: { id }, select: { name: true } });
  if (!alt) return { fehler: "Diesen Kunden gibt es nicht mehr." };
  await prisma.kunde.update({ where: { id }, data: f.daten });
  // Umbenannt: Aufträge zeigen den neuen Namen
  if (alt.name !== f.daten.name) await prisma.auftrag.updateMany({ where: { kundeId: id }, data: { kunde: f.daten.name } });
  revalidatePath("/kunden");
  revalidatePath(`/kunden/${id}`);
  revalidatePath("/auftraege");
  return { gespeichert: true };
}

/** Doppelten Kunden in einen anderen überführen: Aufträge wandern mit, leere Angaben werden ergänzt. */
export async function kundeZusammenfuehren(form: FormData) {
  await angemeldet();
  const von = Number(form.get("id"));
  const nach = Number(form.get("ziel"));
  if (!von || !nach || von === nach) throw new Error("Ungültige Auswahl");
  const [a, b] = await Promise.all([prisma.kunde.findUnique({ where: { id: von } }), prisma.kunde.findUnique({ where: { id: nach } })]);
  if (!a || !b) redirect("/kunden");

  await prisma.$transaction([
    prisma.auftrag.updateMany({ where: { kundeId: von }, data: { kundeId: nach, kunde: b.name } }),
    prisma.kunde.update({
      where: { id: nach },
      data: {
        ansprechpartner: b.ansprechpartner ?? a.ansprechpartner,
        email: b.email ?? a.email,
        telefon: b.telefon ?? a.telefon,
        anschrift: b.anschrift ?? a.anschrift,
        notizen: [b.notizen, a.notizen].filter(Boolean).join("\n\n") || null,
      },
    }),
    prisma.kunde.delete({ where: { id: von } }),
  ]);
  revalidatePath("/kunden");
  revalidatePath("/auftraege");
  redirect(`/kunden/${nach}?zusammengefuehrt=1`);
}

/** Nur Kunden ohne Aufträge – alles andere bleibt für den Umsatz nachvollziehbar. */
export async function kundeLoeschen(form: FormData) {
  await angemeldet();
  const id = Number(form.get("id"));
  const anzahl = await prisma.auftrag.count({ where: { kundeId: id } });
  if (anzahl > 0) throw new Error("Kunde hat noch Aufträge");
  await prisma.kunde.deleteMany({ where: { id } });
  revalidatePath("/kunden");
  redirect("/kunden");
}
