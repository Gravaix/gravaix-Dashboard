"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { belegeAbholen } from "@/lib/belege/abholen";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/session";
import { jobLaufen } from "@/lib/worker/status";

// Server-Aktionen sind per POST direkt erreichbar – daher hier selbst den Login prüfen.
async function angemeldet() {
  const session = await getSession();
  if (!session?.user.twoFactorEnabled) throw new Error("Nicht angemeldet");
}

const STATUS = ["OFFEN", "ERLEDIGT", "IGNORIERT"] as const;

/** Beleg abhaken („In Lexware“), ignorieren oder wieder öffnen. */
export async function belegStatus(form: FormData) {
  await angemeldet();
  const id = Number(form.get("id"));
  const status = STATUS.find((s) => s === form.get("status"));
  if (!id || !status) return;
  await prisma.beleg.updateMany({ where: { id }, data: { status, erledigtAm: status === "OFFEN" ? null : new Date() } });
  revalidatePath("/belege");
  revalidatePath("/");
}

/** Nicht auf den Worker warten: jetzt gleich im Postfach nachsehen. */
export async function belegeJetzt() {
  await angemeldet();
  const r = await jobLaufen("belege", async () => {
    const e = await belegeAbholen();
    return e.neu === 1 ? "1 neuer Beleg" : `${e.neu} neue Belege (${e.geprueft} Mails mit PDF geprüft)`;
  });
  revalidatePath("/belege");
  revalidatePath("/");
  redirect(`/belege?${new URLSearchParams(r.ok ? { meldung: r.meldung } : { fehler: r.meldung })}`);
}
