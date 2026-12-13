"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { istKategorie } from "@/lib/lager/kategorien";
import { getSession } from "@/lib/session";

// Server-Aktionen sind per POST direkt erreichbar – daher hier selbst den Login prüfen.
async function angemeldet() {
  const session = await getSession();
  if (!session?.user.twoFactorEnabled) throw new Error("Nicht angemeldet");
}

export type LagerStand = { fehler?: string };

const MAX = 1_000_000;

function neuLaden(id?: number) {
  revalidatePath("/lager");
  if (id) revalidatePath(`/lager/${id}`);
  revalidatePath("/");
}

/** Ganze Zahl ≥ 0 aus dem Formular; leer → 0; Unsinn → null */
function zahl(wert: FormDataEntryValue | null) {
  const t = String(wert ?? "").trim().replace(/\./g, "");
  if (!t) return 0;
  if (!/^\d+$/.test(t)) return null;
  const n = Number(t);
  return n <= MAX ? n : null;
}

/** Artikel anlegen (ohne id) oder ändern (mit id). Der Bestand wird beim Anlegen als erste Buchung erfasst. */
export async function artikelSpeichern(_vorher: LagerStand, form: FormData): Promise<LagerStand> {
  await angemeldet();
  const id = Number(form.get("id")) || null;
  const text = (name: string, max: number) => String(form.get(name) ?? "").trim().slice(0, max);
  const name = text("name", 120);
  const kategorie = form.get("kategorie");
  const einheit = text("einheit", 30) || "Stück";
  const mindestbestand = zahl(form.get("mindestbestand"));
  const bestand = zahl(form.get("bestand"));
  const lieferant = text("lieferant", 120) || null;
  const bestellLink = text("bestellLink", 500) || null;
  const notiz = text("notiz", 1000) || null;

  if (!name) return { fehler: "Bitte einen Namen eintragen." };
  if (!istKategorie(kategorie)) return { fehler: "Bitte eine Kategorie wählen." };
  if (mindestbestand === null) return { fehler: "Der Mindestbestand muss eine ganze Zahl sein, z. B. 10." };
  if (!id && bestand === null) return { fehler: "Der Bestand muss eine ganze Zahl sein, z. B. 25." };
  if (bestellLink && !/^https?:\/\//i.test(bestellLink)) return { fehler: "Der Bestell-Link muss mit https:// beginnen." };

  const daten = { name, kategorie, einheit, mindestbestand, lieferant, bestellLink, notiz };
  if (id) {
    await prisma.lagerArtikel.update({ where: { id }, data: daten });
    neuLaden(id);
    redirect(`/lager/${id}`);
  }
  const start = bestand ?? 0;
  const neu = await prisma.lagerArtikel.create({
    data: { ...daten, bestand: start, bewegungen: start ? { create: { menge: start, bestand: start, grund: "Anfangsbestand" } } : undefined },
  });
  neuLaden(neu.id);
  redirect("/lager");
}

/** Bestand verändern: „menge“ positiv = Zugang, negativ = Verbrauch. Unter 0 geht es nicht. */
export async function bestandBuchen(form: FormData) {
  await angemeldet();
  const id = Number(form.get("id"));
  const roh = zahl(form.get("menge"));
  const richtung = form.get("richtung") === "ab" ? -1 : 1;
  const grund = String(form.get("grund") ?? "").trim().slice(0, 200) || null;
  if (!id || !roh) return;

  await prisma.$transaction(async (tx) => {
    const a = await tx.lagerArtikel.findUnique({ where: { id }, select: { bestand: true } });
    if (!a) return;
    const neu = Math.max(0, a.bestand + richtung * roh);
    const menge = neu - a.bestand;
    if (menge === 0) return;
    await tx.lagerArtikel.update({ where: { id }, data: { bestand: neu } });
    await tx.lagerBewegung.create({ data: { artikelId: id, menge, bestand: neu, grund } });
  });
  neuLaden(id);
}

/** Artikel nicht mehr führen (oder wieder führen). Gelöscht wird nichts – der Verlauf bleibt. */
export async function artikelArchivieren(form: FormData) {
  await angemeldet();
  const id = Number(form.get("id"));
  if (!id) return;
  const archiviert = form.get("archiviert") !== "nein";
  await prisma.lagerArtikel.updateMany({ where: { id }, data: { archiviert } });
  neuLaden(id);
  if (archiviert) redirect("/lager");
}
