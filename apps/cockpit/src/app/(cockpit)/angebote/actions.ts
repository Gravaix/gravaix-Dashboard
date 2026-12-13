"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Prisma } from "@/generated/prisma/client";
import { MAX_POSITIONEN, type Position, mengeAusText, naechsteNummer } from "@/lib/angebot/angebot";
import { euroZuCent } from "@/lib/auftrag/geld";
import { satzAusText } from "@/lib/auftrag/steuer";
import { prisma } from "@/lib/db";
import { deadlinesNachziehen } from "@/lib/kalender/deadlines";
import { getSession } from "@/lib/session";

async function angemeldet() {
  const session = await getSession();
  if (!session?.user.twoFactorEnabled) throw new Error("Nicht angemeldet");
}

export type AngebotStand = { fehler?: string };

const TAG = /^\d{4}-\d{2}-\d{2}$/;

function felder(form: FormData) {
  const text = (name: string, max: number) => String(form.get(name) ?? "").trim().slice(0, max);
  const kunde = text("kunde", 200);
  const kundeAdresse = text("kundeAdresse", 500) || null;
  const datum = text("datum", 10);
  const gueltigBis = text("gueltigBis", 10);
  const mwstSatz = satzAusText(text("steuer", 5));
  const einleitung = text("einleitung", 5_000) || null;
  const schluss = text("schluss", 5_000) || null;

  if (!kunde) return { fehler: "Bitte einen Kunden angeben." } as const;
  if (!TAG.test(datum) || !TAG.test(gueltigBis)) return { fehler: "Bitte Datum und „Gültig bis“ angeben." } as const;
  if (gueltigBis < datum) return { fehler: "„Gültig bis“ liegt vor dem Angebotsdatum." } as const;
  if (mwstSatz === undefined) return { fehler: "Unbekannter MwSt.-Satz." } as const;

  let roh: unknown;
  try {
    roh = JSON.parse(String(form.get("positionen") ?? "[]"));
  } catch {
    return { fehler: "Positionen konnten nicht gelesen werden." } as const;
  }
  if (!Array.isArray(roh)) return { fehler: "Positionen konnten nicht gelesen werden." } as const;
  const positionen: Position[] = [];
  for (const [i, p] of roh.slice(0, MAX_POSITIONEN + 1).entries()) {
    const t = String(p?.text ?? "").trim().slice(0, 2_000);
    const menge = mengeAusText(String(p?.menge ?? ""));
    const einzelCent = euroZuCent(String(p?.einzel ?? ""));
    if (!t && !String(p?.einzel ?? "").trim()) continue; // leere Zeile
    if (!t) return { fehler: `Position ${i + 1}: Beschreibung fehlt.` } as const;
    if (menge === null) return { fehler: `Position ${i + 1}: Menge ist ungültig.` } as const;
    if (einzelCent === null || Number.isNaN(einzelCent)) return { fehler: `Position ${i + 1}: Einzelpreis ist ungültig.` } as const;
    positionen.push({ text: t, menge, einzelCent });
  }
  if (positionen.length === 0) return { fehler: "Bitte mindestens eine Position angeben." } as const;
  if (positionen.length > MAX_POSITIONEN) return { fehler: `Höchstens ${MAX_POSITIONEN} Positionen.` } as const;

  return {
    daten: {
      kunde,
      kundeAdresse,
      datum: new Date(`${datum}T00:00:00Z`),
      gueltigBis: new Date(`${gueltigBis}T00:00:00Z`),
      mwstSatz,
      positionen,
      einleitung,
      schluss,
    },
  } as const;
}

export async function angebotSpeichern(_vorher: AngebotStand, form: FormData): Promise<AngebotStand> {
  await angemeldet();
  const f = felder(form);
  if ("fehler" in f) return { fehler: f.fehler };
  const id = Number(form.get("id"));

  if (id) {
    const alt = await prisma.angebot.findUnique({ where: { id }, select: { auftragId: true } });
    if (!alt) return { fehler: "Angebot nicht gefunden." };
    await prisma.angebot.update({ where: { id }, data: f.daten });
    if (alt.auftragId) revalidatePath(`/auftraege/${alt.auftragId}`);
    redirect(`/angebote/${id}?gespeichert=1`);
  }

  const auftragId = Number(form.get("auftragId")) || null;
  const auftrag = auftragId
    ? await prisma.auftrag.findUnique({ where: { id: auftragId }, select: { kundeKartei: { select: { id: true, anschrift: true } } } })
    : null;
  if (auftragId && !auftrag) return { fehler: "Auftrag nicht gefunden." };
  // Anschrift merken, wenn die Kundenkarte noch keine hat (ohne „z. Hd.“-Zeile)
  const kartei = auftrag?.kundeKartei;
  const anschrift = f.daten.kundeAdresse
    ?.split("\n")
    .filter((z) => !/^\s*z\.\s*hd\./i.test(z))
    .join("\n")
    .trim();
  if (kartei && !kartei.anschrift && anschrift) {
    await prisma.kunde.update({ where: { id: kartei.id }, data: { anschrift } });
  }

  // Nummer vergeben: höchste des Jahres + 1. Bei gleichzeitigem Anlegen hilft der eindeutige Index – dann neu versuchen.
  const jahr = f.daten.datum.getUTCFullYear();
  let neuId = 0;
  for (let versuch = 0; versuch < 3 && !neuId; versuch++) {
    const vergeben = await prisma.angebot.findMany({ where: { nummer: { startsWith: `AN-${jahr}-` } }, select: { nummer: true } });
    try {
      const neu = await prisma.angebot.create({
        data: { ...f.daten, nummer: naechsteNummer(jahr, vergeben.map((v) => v.nummer)), auftragId },
      });
      neuId = neu.id;
    } catch (e) {
      if (!(e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002")) throw e;
    }
  }
  if (!neuId) return { fehler: "Nummer konnte nicht vergeben werden – bitte noch einmal speichern." };

  if (auftragId) {
    // Angebot geschrieben → Auftrag rückt von „Anfrage“ nach „Angebot“
    await prisma.auftrag.updateMany({ where: { id: auftragId, status: "ANFRAGE" }, data: { status: "ANGEBOT" } });
    revalidatePath(`/auftraege/${auftragId}`);
    revalidatePath("/auftraege");
    revalidatePath("/");
  }
  redirect(`/angebote/${neuId}?neu=1`);
}

export async function angebotLoeschen(form: FormData) {
  await angemeldet();
  const id = Number(form.get("id"));
  const a = await prisma.angebot.findUnique({ where: { id }, select: { auftragId: true } });
  if (!a) redirect("/auftraege");
  await prisma.angebot.delete({ where: { id } });
  if (a.auftragId) {
    revalidatePath(`/auftraege/${a.auftragId}`);
    redirect(`/auftraege/${a.auftragId}`);
  }
  redirect("/auftraege");
}

/** Angebot angenommen / abgelehnt / wieder offen. Zieht den Auftrag mit, solange er noch auf „Angebot“ steht. */
export async function angebotStatusSetzen(form: FormData) {
  await angemeldet();
  const id = Number(form.get("id"));
  const status = String(form.get("status"));
  if (!Number.isInteger(id) || id < 1 || !["OFFEN", "ANGENOMMEN", "ABGELEHNT"].includes(status)) throw new Error("Ungültige Anfrage");
  const a = await prisma.angebot.update({
    where: { id },
    data: { status: status as "OFFEN" | "ANGENOMMEN" | "ABGELEHNT" },
    select: { auftragId: true },
  });
  if (a.auftragId) {
    if (status === "ANGENOMMEN") {
      await prisma.auftrag.updateMany({ where: { id: a.auftragId, status: { in: ["ANFRAGE", "ANGEBOT"] } }, data: { status: "PRODUKTION" } });
    } else if (status === "ABGELEHNT") {
      // Nur absagen, wenn kein anderes Angebot zum Auftrag mehr offen ist
      const nochOffen = await prisma.angebot.count({ where: { auftragId: a.auftragId, status: "OFFEN" } });
      if (nochOffen === 0) await prisma.auftrag.updateMany({ where: { id: a.auftragId, status: "ANGEBOT" }, data: { status: "ABGESAGT" } });
    }
    revalidatePath(`/auftraege/${a.auftragId}`);
    revalidatePath("/auftraege");
    await deadlinesNachziehen();
  }
  revalidatePath("/");
  revalidatePath("/angebote");
  revalidatePath(`/angebote/${id}`);
}
