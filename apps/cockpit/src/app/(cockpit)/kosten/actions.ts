"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { euroZuCent } from "@/lib/auftrag/geld";
import { prisma } from "@/lib/db";
import { EINMALIG, istArt, istRhythmus } from "@/lib/kosten/arten";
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

const istMonat = (t: string) => /^20[2-4]\d-(0[1-9]|1[0-2])$/.test(t);

/** Kosten ohne Beleg in Lexware eintragen oder ändern (mit „schluessel“). */
export async function postenSpeichern(_vorher: FixStand, form: FormData): Promise<FixStand> {
  await angemeldet();
  const name = text(form, "name").slice(0, 120);
  const cent = euroZuCent(text(form, "betrag"));
  const rhythmus = Number(text(form, "rhythmus"));
  const art = text(form, "art");
  const abMonat = text(form, "ab");
  const bisMonat = rhythmus === 0 ? null : text(form, "bis") || null;
  if (!name) return { fehler: "Bitte einen Namen eintragen, z. B. Miete Werkstatt." };
  if (!cent || Number.isNaN(cent) || cent > 10_000_000) return { fehler: "Der Betrag sieht ungültig aus, z. B. 450 oder 39,90." };
  if (rhythmus !== EINMALIG.monate && !istRhythmus(rhythmus)) return { fehler: "Bitte wählen, wie oft gezahlt wird." };
  if (!istArt(art)) return { fehler: "Bitte eine Kostenart wählen." };
  if (!istMonat(abMonat)) return { fehler: "Bitte den ersten Monat eintragen, z. B. 2026-10." };
  if (bisMonat && (!istMonat(bisMonat) || bisMonat < abMonat)) return { fehler: "Der letzte Monat muss nach dem ersten liegen." };
  const daten = { name, art, rhythmus, manuellCent: cent, abMonat, bisMonat };
  const schluessel = text(form, "schluessel");
  if (schluessel) {
    if (!schluessel.startsWith("manuell:")) return { fehler: "Diesen Posten gibt es nicht." };
    await prisma.kostenPosten.updateMany({ where: { schluessel }, data: daten });
  } else await prisma.kostenPosten.create({ data: { schluessel: `manuell:${randomUUID()}`, ...daten } });
  revalidatePath("/kosten");
  revalidatePath("/ziele");
  return { gespeichert: Date.now() };
}

/** Einen von Hand eingetragenen Posten entfernen (Rückfrage im Browser). */
export async function fixpostenLoeschen(form: FormData) {
  await angemeldet();
  const schluessel = text(form, "schluessel");
  if (!schluessel.startsWith("manuell:")) return;
  await prisma.kostenPosten.deleteMany({ where: { schluessel } });
  revalidatePath("/kosten");
  revalidatePath("/ziele");
}
