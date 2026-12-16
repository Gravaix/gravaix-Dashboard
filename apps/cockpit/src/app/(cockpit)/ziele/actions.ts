"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { euroZuCent } from "@/lib/auftrag/geld";
import { prisma } from "@/lib/db";
import { zahlenAbgleichen } from "@/lib/lexware/zahlen";
import { istTag } from "@/lib/kalender/zeit";
import { getSession } from "@/lib/session";
import { jobLaufen } from "@/lib/worker/status";
import { istArt } from "@/lib/ziele/termin-arten";
import { planTermineNachziehen } from "@/lib/ziele/termine";
import { MONATE, istJahr } from "@/lib/ziele/umsatz";

// Server-Aktionen sind per POST direkt erreichbar – daher hier selbst den Login prüfen.
async function angemeldet() {
  const session = await getSession();
  if (!session?.user.twoFactorEnabled) throw new Error("Nicht angemeldet");
}

export type ZieleStand = { fehler?: string };

const MAX_CENT = 100_000_000; // 1 Mio. € pro Monat

/** „-150,50“ → -15050; leer → 0; Unsinn → NaN */
function betrag(text: string, negativErlaubt: boolean) {
  const t = text.trim();
  const minus = negativErlaubt && /^[-−]/.test(t);
  const cent = euroZuCent(minus ? t.slice(1) : t);
  if (cent === null) return 0;
  if (Number.isNaN(cent) || cent > MAX_CENT) return NaN;
  return minus ? -cent : cent;
}

/** Ziele, Korrekturen und Notizen für alle zwölf Monate eines Jahres speichern. */
export async function zieleSpeichern(_vorher: ZieleStand, form: FormData): Promise<ZieleStand> {
  await angemeldet();
  const jahr = Number(form.get("jahr"));
  if (!istJahr(jahr)) return { fehler: "Ungültiges Jahr." };

  const zeilen = [];
  for (let monat = 1; monat <= 12; monat++) {
    const zielCent = betrag(String(form.get(`ziel-${monat}`) ?? ""), false);
    const korrekturCent = betrag(String(form.get(`korrektur-${monat}`) ?? ""), true);
    const marketingCent = betrag(String(form.get(`marketing-${monat}`) ?? ""), false);
    const notiz = String(form.get(`notiz-${monat}`) ?? "").trim().slice(0, 300) || null;
    if (Number.isNaN(zielCent)) return { fehler: `${MONATE[monat - 1]}: Das Ziel sieht ungültig aus, z. B. 8.000 oder 8000,00.` };
    if (Number.isNaN(korrekturCent)) return { fehler: `${MONATE[monat - 1]}: Die Korrektur sieht ungültig aus, z. B. 250 oder -120,50.` };
    if (Number.isNaN(marketingCent)) return { fehler: `${MONATE[monat - 1]}: Die Marketing-Ausgaben sehen ungültig aus, z. B. 250.` };
    zeilen.push({ jahr, monat, zielCent, korrekturCent, marketingCent, notiz });
  }

  await prisma.$transaction(
    zeilen.map((z) =>
      prisma.umsatzMonat.upsert({
        where: { jahr_monat: { jahr: z.jahr, monat: z.monat } },
        create: z,
        update: { zielCent: z.zielCent, korrekturCent: z.korrekturCent, marketingCent: z.marketingCent, notiz: z.notiz },
      }),
    ),
  );
  revalidatePath("/ziele");
  revalidatePath("/");
  redirect(`/ziele?jahr=${jahr}`);
}

// ---------- Termine & Meilensteine aus dem Geschäftsplan ----------

function termineNeuLaden() {
  revalidatePath("/ziele");
  revalidatePath("/ziele/termine");
  revalidatePath("/");
}

/** Plan-Termin anlegen (ohne id) oder ändern (mit id). */
export async function terminSpeichern(_vorher: ZieleStand, form: FormData): Promise<ZieleStand> {
  await angemeldet();
  const id = Number(form.get("id")) || null;
  const datum = String(form.get("datum") ?? "");
  const titel = String(form.get("titel") ?? "").trim().slice(0, 120);
  const art = form.get("art");
  const betragCent = betrag(String(form.get("betrag") ?? ""), false);
  const notiz = String(form.get("notiz") ?? "").trim().slice(0, 1000) || null;

  if (!istTag(datum)) return { fehler: "Bitte ein Datum wählen." };
  if (!titel) return { fehler: "Bitte einen Titel eintragen." };
  if (!istArt(art)) return { fehler: "Bitte eine Art wählen." };
  if (Number.isNaN(betragCent)) return { fehler: "Der Betrag sieht ungültig aus, z. B. 7.500 oder 844,00." };

  const daten = { datum: new Date(`${datum}T00:00:00Z`), titel, art, betragCent: betragCent || null, notiz };
  if (id) await prisma.planTermin.update({ where: { id }, data: daten });
  else await prisma.planTermin.create({ data: daten });

  await planTermineNachziehen();
  termineNeuLaden();
  redirect("/ziele/termine");
}

/** Termin abhaken (oder wieder öffnen) – erledigte verschwinden aus dem Kalender. */
export async function terminErledigt(form: FormData) {
  await angemeldet();
  const id = Number(form.get("id"));
  if (!id) return;
  await prisma.planTermin.updateMany({ where: { id }, data: { erledigt: form.get("erledigt") !== "nein" } });
  await planTermineNachziehen();
  termineNeuLaden();
}

export async function terminLoeschen(form: FormData) {
  await angemeldet();
  const id = Number(form.get("id"));
  if (id) await prisma.planTermin.deleteMany({ where: { id } });
  await planTermineNachziehen();
  termineNeuLaden();
  redirect("/ziele/termine");
}

/** Nicht auf den Worker warten: Umsatz und Ausgaben jetzt aus Lexware holen. */
export async function lexwareZahlenJetzt(form: FormData) {
  await angemeldet();
  const jahr = Number(form.get("jahr"));
  await jobLaufen("zahlen", async () => `${await zahlenAbgleichen()} Einnahmen- und Ausgabenbelege abgeglichen`);
  revalidatePath("/ziele");
  revalidatePath("/");
  redirect(istJahr(jahr) ? `/ziele?jahr=${jahr}` : "/ziele");
}
