"use server";

import { revalidatePath } from "next/cache";
import { euroZuCent } from "@/lib/auftrag/geld";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/session";

export type KalkulationStand = { fehler?: string; gespeichert?: boolean };

export async function kalkulationSpeichern(_vorher: KalkulationStand, form: FormData): Promise<KalkulationStand> {
  const session = await getSession();
  if (!session?.user.twoFactorEnabled) throw new Error("Nicht angemeldet");

  const fixkostenCent = euroZuCent(String(form.get("fixkosten") ?? ""));
  const privatCent = euroZuCent(String(form.get("privat") ?? ""));
  const stundenProJahr = Number(String(form.get("stunden") ?? "").replace(/\./g, "").trim());
  const aufschlagProzent = Number(String(form.get("aufschlag") ?? "0").replace("%", "").trim() || 0);

  if (fixkostenCent === null || Number.isNaN(fixkostenCent) || fixkostenCent < 0) return { fehler: "Bitte die Betriebskosten pro Jahr angeben, z. B. 47.384." };
  if (privatCent === null || Number.isNaN(privatCent) || privatCent < 0) return { fehler: "Bitte deinen Privatbedarf pro Jahr angeben, z. B. 40.800." };
  if (!Number.isInteger(stundenProJahr) || stundenProJahr < 50 || stundenProJahr > 4000) return { fehler: "Stunden pro Jahr bitte als ganze Zahl zwischen 50 und 4.000." };
  if (!Number.isInteger(aufschlagProzent) || aufschlagProzent < 0 || aufschlagProzent > 200) return { fehler: "Gewinnaufschlag bitte zwischen 0 und 200 %." };

  const daten = { fixkostenCent, privatCent, stundenProJahr, aufschlagProzent };
  await prisma.kalkulation.upsert({ where: { id: 1 }, create: { id: 1, ...daten }, update: daten });
  revalidatePath("/einstellungen");
  revalidatePath("/preise");
  revalidatePath("/preise/rechner");
  return { gespeichert: true };
}
