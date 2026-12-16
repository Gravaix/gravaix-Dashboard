"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { belegeAbholen } from "@/lib/belege/abholen";
import { prisma } from "@/lib/db";
import { belegSenden, offeneSenden } from "@/lib/lexware/belege";
import { lexwareEingerichtet, lexwareFirma } from "@/lib/lexware/client";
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
  await prisma.beleg.updateMany({ where: { id }, data: { status, erledigtAm: status === "OFFEN" ? null : new Date(), lexwareFehler: null } });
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
  redirect(`/belege?${new URLSearchParams(r.ok ? { meldung: `Postfach geprüft: ${r.meldung}.` } : { fehler: `Postfach nicht erreichbar: ${r.meldung}` })}`);
}

function zurueck(ergebnis: { meldung: string } | { fehler: string }): never {
  revalidatePath("/belege");
  revalidatePath("/");
  redirect(`/belege?${new URLSearchParams(ergebnis)}`);
}

const grund = (f: unknown) => (f instanceof Error ? f.message : String(f));

/** Einen Beleg an Lexware senden (landet dort unter „Zu prüfen“). */
export async function anLexware(form: FormData) {
  await angemeldet();
  const id = Number(form.get("id"));
  if (!Number.isInteger(id) || id < 1) return;
  const r = await belegSenden(id).catch((f) => ({ fehler: grund(f) }));
  if (typeof r === "object") zurueck({ fehler: `Nicht gesendet: ${r.fehler}.` });
  zurueck(r ? { meldung: "An Lexware gesendet – liegt dort unter „Zu prüfen“." } : { fehler: "Lexware hat den Beleg nicht angenommen. Der Grund steht am Beleg." });
}

/** Alle offenen Belege senden (mit Rückfrage im Browser). */
export async function alleAnLexware() {
  await angemeldet();
  const r = await offeneSenden().catch((f) => grund(f));
  if (typeof r === "string") zurueck({ fehler: `Abgebrochen: ${r}. Was schon gesendet wurde, ist abgehakt.` });
  const text = `${r.gesendet === 1 ? "1 Beleg" : `${r.gesendet} Belege`} an Lexware gesendet`;
  zurueck(r.fehler ? { fehler: `${text}, ${r.fehler} nicht angenommen. Der Grund steht am Beleg.` } : { meldung: `${text} – liegen dort unter „Zu prüfen“.` });
}

/** Testet Schlüssel und Tarif, ohne etwas zu senden. */
export async function lexwareTesten() {
  await angemeldet();
  const r = await lexwareFirma().then((firma) => ({ meldung: `Verbindung steht: ${firma}.` })).catch((f) => ({ fehler: `${grund(f)}.` }));
  zurueck(r);
}

/** Automatik ein- oder ausschalten. Eingeschaltet gehen nur Belege raus, die ab jetzt gefunden werden. */
export async function lexwareAutomatik(form: FormData) {
  await angemeldet();
  const an = form.get("an") === "1";
  if (an && !lexwareEingerichtet()) return;
  const daten = { autoSeit: an ? new Date() : null };
  await prisma.lexwareEinstellung.upsert({ where: { id: 1 }, create: { id: 1, ...daten }, update: daten });
  zurueck({ meldung: an ? "Automatik ist an. Neue Belege gehen von selbst an Lexware." : "Automatik ist aus. Belege gehen nur noch per Klick raus." });
}
