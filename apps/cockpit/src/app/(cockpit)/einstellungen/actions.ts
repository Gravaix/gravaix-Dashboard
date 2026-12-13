"use server";

import { revalidatePath } from "next/cache";
import { FIRMA_LEER, type Firma } from "@/lib/angebot/firma";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/session";

export type FirmaStand = { fehler?: string; gespeichert?: boolean };

export async function firmendatenSpeichern(_vorher: FirmaStand, form: FormData): Promise<FirmaStand> {
  const session = await getSession();
  if (!session?.user.twoFactorEnabled) throw new Error("Nicht angemeldet");

  const daten = Object.fromEntries(
    (Object.keys(FIRMA_LEER) as (keyof Firma)[]).map((k) => [k, String(form.get(k) ?? "").trim().slice(0, 200)]),
  ) as Firma;
  if (!daten.name) return { fehler: "Bitte den Firmennamen angeben." };
  daten.iban = daten.iban.replace(/\s+/g, "").toUpperCase().replace(/(.{4})(?=.)/g, "$1 ");

  await prisma.firmendaten.upsert({ where: { id: 1 }, create: { id: 1, ...daten }, update: daten });
  revalidatePath("/einstellungen");
  return { gespeichert: true };
}
