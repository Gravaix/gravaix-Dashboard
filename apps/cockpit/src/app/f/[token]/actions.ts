"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";

// Öffentliche Aktion (ohne Login): Kunde gibt die Gravur frei oder wünscht eine Änderung.
// Erlaubt nur mit gültigem Link-Code, nur einmal und nur solange der Link offen ist.

export type EntscheidungStand = { fehler?: string; erledigt?: boolean };

export async function freigabeEntscheiden(_vorher: EntscheidungStand, form: FormData): Promise<EntscheidungStand> {
  const token = String(form.get("token") ?? "");
  const entscheidung = form.get("entscheidung") === "FREIGEBEN" ? "FREIGEGEBEN" : "AENDERUNG";
  const name = String(form.get("name") ?? "").trim().slice(0, 120) || null;
  const kommentar = String(form.get("kommentar") ?? "").trim().slice(0, 4000) || null;

  if (!/^[A-Za-z0-9_-]{20,64}$/.test(token)) return { fehler: "Dieser Link ist ungültig." };
  if (entscheidung === "FREIGEGEBEN" && form.get("geprueft") !== "on") {
    return { fehler: "Bitte bestätigen Sie, dass Sie Text, Schreibweise und Position geprüft haben." };
  }
  if (entscheidung === "AENDERUNG" && !kommentar) return { fehler: "Bitte beschreiben Sie kurz, was geändert werden soll." };

  // updateMany mit Bedingung: nur offene, nicht abgelaufene Freigaben – zweimal klicken ändert nichts
  const r = await prisma.freigabe.updateMany({
    where: { token, status: "OFFEN", gueltigBis: { gt: new Date() } },
    data: { status: entscheidung, entschiedenAm: new Date(), kundeName: name, kommentar },
  });
  if (r.count === 0) return { fehler: "Diese Freigabe ist nicht mehr offen. Bitte laden Sie die Seite neu." };

  const f = await prisma.freigabe.findUnique({ where: { token }, select: { auftragId: true } });
  if (f) revalidatePath(`/auftraege/${f.auftragId}`);
  revalidatePath("/");
  revalidatePath(`/f/${token}`);
  return { erledigt: true };
}
