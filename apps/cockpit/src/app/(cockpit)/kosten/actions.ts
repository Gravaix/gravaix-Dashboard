"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { euroZuCent } from "@/lib/auftrag/geld";
import { prisma } from "@/lib/db";
import { istArt, istRhythmus } from "@/lib/kosten/arten";
import { getSession } from "@/lib/session";

// Server-Aktionen sind per POST direkt erreichbar – daher hier selbst den Login prüfen.
async function angemeldet() {
  const session = await getSession();
  if (!session?.user.twoFactorEnabled) throw new Error("Nicht angemeldet");
}

const text = (form: FormData, feld: string) => String(form.get(feld) ?? "").trim();

/** Einen Posten aus Lexware anders einordnen; leer = wieder automatisch. */
export async function kostenEinordnen(form: FormData) {
  await angemeldet();
  const schluessel = text(form, "schluessel").slice(0, 300);
  if (!schluessel.includes("|")) return;
  const wahl = text(form, "art");
  const art = istArt(wahl) ? wahl : null;
  const monate = Number(text(form, "rhythmus"));
  const rhythmus = art !== null && istRhythmus(monate) ? monate : null;
  const daten = { name: text(form, "name").slice(0, 120), art, rhythmus };
  if (art === null) await prisma.kostenPosten.deleteMany({ where: { schluessel } });
  else await prisma.kostenPosten.upsert({ where: { schluessel }, create: { schluessel, ...daten }, update: daten });
  revalidatePath("/kosten");
}

export type FixStand = { fehler?: string; gespeichert?: number };

/** Feste Kosten eintragen, für die es keinen Beleg in Lexware gibt. */
export async function fixpostenAnlegen(_vorher: FixStand, form: FormData): Promise<FixStand> {
  await angemeldet();
  const name = text(form, "name").slice(0, 120);
  const cent = euroZuCent(text(form, "betrag"));
  const rhythmus = Number(text(form, "rhythmus"));
  if (!name) return { fehler: "Bitte einen Namen eintragen, z. B. Miete Werkstatt." };
  if (!cent || Number.isNaN(cent) || cent > 10_000_000) return { fehler: "Der Betrag sieht ungültig aus, z. B. 450 oder 39,90." };
  if (!istRhythmus(rhythmus)) return { fehler: "Bitte wählen, wie oft gezahlt wird." };
  await prisma.kostenPosten.create({ data: { schluessel: `manuell:${randomUUID()}`, name, art: "FIX", rhythmus, manuellCent: cent } });
  revalidatePath("/kosten");
  return { gespeichert: Date.now() };
}

/** Einen von Hand eingetragenen Posten entfernen (Rückfrage im Browser). */
export async function fixpostenLoeschen(form: FormData) {
  await angemeldet();
  const schluessel = text(form, "schluessel");
  if (!schluessel.startsWith("manuell:")) return;
  await prisma.kostenPosten.deleteMany({ where: { schluessel } });
  revalidatePath("/kosten");
}
