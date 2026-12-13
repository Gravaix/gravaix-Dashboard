"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/session";

// Server-Aktionen sind per POST direkt erreichbar – daher hier selbst den Login prüfen.
async function angemeldet() {
  const session = await getSession();
  if (!session?.user.twoFactorEnabled) throw new Error("Nicht angemeldet");
}

const STATUS = ["NEU", "VERWORFEN"] as const;

/** Erkannte Anfrage zurückstellen („keine Anfrage“ / erledigt) oder wieder öffnen. */
export async function analyseStatus(form: FormData) {
  await angemeldet();
  const id = Number(form.get("id"));
  const status = STATUS.find((s) => s === form.get("status"));
  if (!Number.isInteger(id) || id < 1 || !status) return;
  // „Wieder öffnen“ macht aus einer vermeintlichen Nicht-Anfrage eine Anfrage
  await prisma.mailAnalyse.updateMany({ where: { id, status: { not: "UEBERNOMMEN" } }, data: { status, ...(status === "NEU" ? { istAnfrage: true } : {}) } });
  revalidatePath("/mails/anfragen");
  revalidatePath("/");
}
