"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { paketeAbholen, paketeMeldung } from "@/lib/sendung/abholen";
import { DIENSTE } from "@/lib/sendung/anzeige";
import { berlinTag, dienstRaten, nummerPasst } from "@/lib/sendung/erkennen";
import { getSession } from "@/lib/session";
import { jobLaufen } from "@/lib/worker/status";
import type { Paketdienst } from "@/generated/prisma/client";

// Server-Aktionen sind per POST direkt erreichbar – daher hier selbst den Login prüfen.
async function angemeldet() {
  const session = await getSession();
  if (!session?.user.twoFactorEnabled) throw new Error("Nicht angemeldet");
}

function neuLaden(id?: number, auftragId?: number | null) {
  revalidatePath("/pakete");
  revalidatePath("/");
  if (id) revalidatePath(`/pakete/${id}`);
  if (auftragId) revalidatePath(`/auftraege/${auftragId}`);
}

/** Nicht auf den Worker warten: jetzt gleich im Postfach nachsehen. */
export async function paketeJetzt() {
  await angemeldet();
  const r = await jobLaufen("pakete", async () => paketeMeldung(await paketeAbholen()));
  neuLaden();
  redirect(`/pakete?${new URLSearchParams(r.ok ? { meldung: r.meldung } : { fehler: r.meldung })}`);
}

export type FormStand = { fehler?: string };

/** Paket von Hand eintragen (z. B. eine Sendungsnummer vom Paketschein). */
export async function sendungAnlegen(_: FormStand, form: FormData): Promise<FormStand> {
  await angemeldet();
  const nummer = String(form.get("nummer") ?? "").replace(/\s+/g, "").toUpperCase();
  if (!/^[A-Z0-9]{6,35}$/.test(nummer)) return { fehler: "Bitte eine gültige Sendungsnummer eingeben (6 bis 35 Buchstaben und Ziffern)." };
  const gewaehlt = String(form.get("dienst") ?? "auto");
  const dienst: Paketdienst = DIENSTE.find((d) => d === gewaehlt) ?? dienstRaten(nummer);
  if (dienst !== "SONSTIGE" && !nummerPasst(dienst, nummer)) {
    return { fehler: `Diese Nummer sieht nicht nach ${dienst} aus. Bitte den Paketdienst prüfen oder „Anderer“ wählen.` };
  }
  const richtung = form.get("richtung") === "AUSGEHEND" ? "AUSGEHEND" : "EINGEHEND";
  const titel = String(form.get("titel") ?? "").trim().slice(0, 120);
  const ankunftText = String(form.get("ankunft") ?? "");
  const ankunft = /^\d{4}-\d{2}-\d{2}$/.test(ankunftText) ? new Date(`${ankunftText}T00:00:00Z`) : null;
  const auftragId = Number(form.get("auftragId")) || null;
  if (auftragId && !(await prisma.auftrag.findUnique({ where: { id: auftragId }, select: { id: true } }))) return { fehler: "Diesen Auftrag gibt es nicht." };

  const daten = { richtung, titel: titel || (richtung === "AUSGEHEND" ? "Paket an Kunde" : "Paket"), ankunft, auftragId, vonHand: true, ausgeblendet: false } as const;
  const s = await prisma.sendung.upsert({
    where: { dienst_nummer: { dienst, nummer } },
    create: { dienst, nummer, ...daten, status: richtung === "AUSGEHEND" ? "UNTERWEGS" : "ANGEKUENDIGT", meldung: "Von Hand eingetragen", meldungAm: new Date() },
    update: daten,
  });
  neuLaden(s.id, auftragId);
  redirect(`/pakete/${s.id}`);
}

const AKTIONEN = ["ausblenden", "einblenden", "zugestellt", "richtung", "auftrag"] as const;

/** Kleine Änderungen auf der Paket-Seite. */
export async function sendungAktion(form: FormData) {
  await angemeldet();
  const id = Number(form.get("id"));
  const was = AKTIONEN.find((a) => a === form.get("was"));
  if (!Number.isInteger(id) || id < 1 || !was) throw new Error("Ungültige Anfrage");
  const s = await prisma.sendung.findUnique({ where: { id } });
  if (!s) return;
  let auftragId = s.auftragId;
  switch (was) {
    case "ausblenden":
    case "einblenden":
      await prisma.sendung.update({ where: { id }, data: { ausgeblendet: was === "ausblenden" } });
      break;
    case "zugestellt":
      await prisma.sendung.update({ where: { id }, data: { status: "ZUGESTELLT", ankunft: s.ankunft && s.ankunft < new Date() ? s.ankunft : new Date(`${berlinTag(new Date())}T00:00:00Z`), ankunftBis: null, meldung: "Von Hand als angekommen markiert", meldungAm: new Date() } });
      break;
    case "richtung":
      await prisma.sendung.update({ where: { id }, data: { richtung: s.richtung === "EINGEHEND" ? "AUSGEHEND" : "EINGEHEND", vonHand: true } });
      break;
    case "auftrag": {
      const neu = Number(form.get("auftragId")) || null;
      if (neu && !(await prisma.auftrag.findUnique({ where: { id: neu }, select: { id: true } }))) return;
      await prisma.sendung.update({ where: { id }, data: { auftragId: neu, vonHand: true, ...(neu ? { richtung: "AUSGEHEND" } : {}) } });
      auftragId = neu ?? s.auftragId;
      break;
    }
  }
  neuLaden(id, auftragId);
  if (s.auftragId && s.auftragId !== auftragId) revalidatePath(`/auftraege/${s.auftragId}`);
}
