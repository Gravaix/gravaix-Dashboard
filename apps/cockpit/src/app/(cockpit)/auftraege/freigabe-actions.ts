"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { FREIGABE_TYP, GUELTIG_TAGE } from "@/lib/freigabe/freigabe";
import { getSession } from "@/lib/session";

async function angemeldet() {
  const session = await getSession();
  if (!session?.user.twoFactorEnabled) throw new Error("Nicht angemeldet");
}

export type FreigabeStand = { fehler?: string; neu?: number };

/** Neue Freigabe-Version anlegen; ältere offene Versionen werden gesperrt („ersetzt“). */
export async function freigabeErstellen(_vorher: FreigabeStand, form: FormData): Promise<FreigabeStand> {
  await angemeldet();
  const auftragId = Number(form.get("auftragId"));
  if (!Number.isInteger(auftragId) || auftragId < 1) return { fehler: "Ungültiger Auftrag." };
  const dateiIds = form
    .getAll("datei")
    .map(Number)
    .filter((n) => Number.isInteger(n) && n > 0);
  const text = (feld: string, max: number) => String(form.get(feld) ?? "").trim().slice(0, max) || null;
  const produkt = text("produkt", 200);
  const gravurtext = text("gravurtext", 4000);
  const hinweis = text("hinweis", 2000);
  const mengeText = String(form.get("menge") ?? "").trim();
  const menge = mengeText ? Number(mengeText) : null;
  if (menge !== null && (!Number.isInteger(menge) || menge < 1 || menge > 1_000_000)) return { fehler: "Menge bitte als ganze Zahl." };

  // Nur Vorschau-taugliche Dateien dieses Auftrags
  const erlaubt = await prisma.auftragDatei.findMany({ where: { id: { in: dateiIds }, auftragId }, select: { id: true, typ: true } });
  const ids = erlaubt.filter((d) => FREIGABE_TYP.test(d.typ)).map((d) => d.id);
  if (ids.length === 0 && !gravurtext) return { fehler: "Bitte mindestens eine Vorschau-Datei wählen oder den Gravurtext eintragen." };

  const neu = await prisma.$transaction(async (tx) => {
    const letzte = await tx.freigabe.findFirst({ where: { auftragId }, orderBy: { version: "desc" }, select: { version: true } });
    await tx.freigabe.updateMany({ where: { auftragId, status: "OFFEN" }, data: { status: "ERSETZT" } });
    return tx.freigabe.create({
      data: {
        auftragId,
        token: randomBytes(24).toString("base64url"), // 32 Zeichen, nicht zu erraten
        version: (letzte?.version ?? 0) + 1,
        produkt,
        menge,
        gravurtext,
        hinweis,
        dateiIds: ids,
        gueltigBis: new Date(Date.now() + GUELTIG_TAGE * 86_400_000),
      },
    });
  });
  revalidatePath(`/auftraege/${auftragId}`);
  return { neu: neu.id };
}

/** Link sofort sperren (z. B. falsche Datei verschickt). */
export async function freigabeSperren(form: FormData) {
  await angemeldet();
  const id = Number(form.get("id"));
  if (!Number.isInteger(id) || id < 1) return;
  const f = await prisma.freigabe.findUnique({ where: { id }, select: { auftragId: true } });
  if (!f) return;
  // Nur offene Links – eine Entscheidung des Kunden bleibt erhalten
  await prisma.freigabe.updateMany({ where: { id, status: "OFFEN" }, data: { status: "ERSETZT" } });
  revalidatePath(`/auftraege/${f.auftragId}`);
  revalidatePath("/");
}
