"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { PreisArt } from "@/generated/prisma/client";
import { euroZuCent } from "@/lib/auftrag/geld";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/session";

async function angemeldet() {
  const session = await getSession();
  if (!session?.user.twoFactorEnabled) throw new Error("Nicht angemeldet");
}

const ARTEN: PreisArt[] = ["ROHLING", "GRAVUR", "EINRICHTUNG", "SONSTIGES"];

export type PreisStand = { fehler?: string; gespeichert?: boolean };

export async function preisSpeichern(_vorher: PreisStand, form: FormData): Promise<PreisStand> {
  await angemeldet();
  const name = String(form.get("name") ?? "").trim().slice(0, 200);
  const art = String(form.get("art")) as PreisArt;
  const preisCent = euroZuCent(String(form.get("preis") ?? ""));
  const einkaufCent = euroZuCent(String(form.get("einkauf") ?? ""));
  const einmalig = form.get("einmalig") === "on";
  const notiz = String(form.get("notiz") ?? "").trim().slice(0, 2000) || null;
  const minutenText = String(form.get("minuten") ?? "").trim().replace(",", ".");
  const minuten = minutenText ? Number(minutenText) : null;

  if (!name) return { fehler: "Bitte einen Namen angeben." };
  if (!ARTEN.includes(art)) return { fehler: "Unbekannte Art." };
  if (preisCent === null || Number.isNaN(preisCent)) return { fehler: "Bitte einen Verkaufspreis angeben, z. B. 3,50." };
  if (Number.isNaN(einkaufCent)) return { fehler: "Der Einkaufspreis sieht ungültig aus." };
  if (minuten !== null && (!Number.isFinite(minuten) || minuten < 0 || minuten > 10_000))
    return { fehler: "Die Arbeitszeit bitte in Minuten angeben, z. B. 2,5." };

  const daten = { name, art, preisCent, einkaufCent, einmalig, minuten, notiz };
  const id = Number(form.get("id"));
  if (id) await prisma.preis.update({ where: { id }, data: daten });
  else await prisma.preis.create({ data: { ...daten, sortierung: 1000 } });
  revalidatePath("/preise");
  revalidatePath("/preise/rechner");
  redirect("/preise");
}

export async function preisLoeschen(form: FormData) {
  await angemeldet();
  await prisma.preis.deleteMany({ where: { id: Number(form.get("id")) } });
  revalidatePath("/preise");
  redirect("/preise");
}

export async function staffelnSpeichern(_vorher: PreisStand, form: FormData): Promise<PreisStand> {
  await angemeldet();
  const ab = form.getAll("abMenge").map((x) => String(x).trim());
  const rabatt = form.getAll("rabatt").map((x) => String(x).trim().replace("%", ""));
  const staffeln: { abMenge: number; rabattProzent: number }[] = [];
  for (let i = 0; i < ab.length; i++) {
    if (!ab[i] && !rabatt[i]) continue;
    const abMenge = Number(ab[i]);
    const rabattProzent = Number(rabatt[i]);
    if (!Number.isInteger(abMenge) || abMenge < 2) return { fehler: `Zeile ${i + 1}: „ab Stück“ muss eine ganze Zahl ab 2 sein.` };
    if (!Number.isInteger(rabattProzent) || rabattProzent < 1 || rabattProzent > 90) return { fehler: `Zeile ${i + 1}: Rabatt zwischen 1 und 90 %.` };
    if (staffeln.some((s) => s.abMenge === abMenge)) return { fehler: `${abMenge} Stück steht doppelt drin.` };
    staffeln.push({ abMenge, rabattProzent });
  }
  await prisma.$transaction([prisma.preisStaffel.deleteMany(), prisma.preisStaffel.createMany({ data: staffeln })]);
  revalidatePath("/preise");
  revalidatePath("/preise/rechner");
  return { gespeichert: true };
}
