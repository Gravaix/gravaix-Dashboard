"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { mailFinden, verschieben } from "@/lib/mail/imap";
import { posteingangSortieren, regelnLernen } from "@/lib/mail/regeln";
import { getSession } from "@/lib/session";
import { jobLaufen } from "@/lib/worker/status";

// Server-Aktionen sind per POST direkt erreichbar – daher hier selbst den Login prüfen.
async function angemeldet() {
  const session = await getSession();
  if (!session?.user.twoFactorEnabled) throw new Error("Nicht angemeldet");
}

const ZIEL = "/mails/regeln";
function zurueck(werte: Record<string, string>): never {
  revalidatePath(ZIEL);
  revalidatePath("/");
  redirect(`${ZIEL}?${new URLSearchParams(werte)}`);
}

const STATUS = ["VORSCHLAG", "AUTOMATISCH", "ABGELEHNT"] as const;

/** Regel übernehmen, pausieren (zurück zu Vorschlag) oder ablehnen. */
export async function regelStatus(form: FormData) {
  await angemeldet();
  const id = Number(form.get("id"));
  const status = STATUS.find((s) => s === form.get("status"));
  if (!id || !status) return;
  await prisma.mailRegel.updateMany({ where: { id }, data: { status } });
  revalidatePath(ZIEL);
  revalidatePath("/");
}

export async function alleUebernehmen() {
  await angemeldet();
  const r = await prisma.mailRegel.updateMany({ where: { status: "VORSCHLAG" }, data: { status: "AUTOMATISCH" } });
  zurueck({ meldung: `${r.count} Regeln übernommen. Der Worker sortiert ab jetzt alle 10 Minuten – oder gleich mit „Jetzt sortieren“.` });
}

/** Eigene Regel anlegen – gilt sofort (automatisch). */
export async function regelAnlegen(form: FormData) {
  await angemeldet();
  const feld = form.get("feld");
  const wert = String(form.get("wert") ?? "").trim().toLowerCase().replace(/^@/, "").slice(0, 200);
  const zielOrdner = String(form.get("zielOrdner") ?? "").slice(0, 300);
  if (feld !== "ADRESSE" && feld !== "DOMAIN" && feld !== "BETREFF") zurueck({ fehler: "Bitte wählen, worauf die Regel achtet." });
  if (!wert || !zielOrdner) zurueck({ fehler: "Bitte Absender/Betreff und Zielordner angeben." });
  if (feld === "ADRESSE" && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(wert)) zurueck({ fehler: "Das sieht nicht wie eine Mail-Adresse aus." });
  if (feld === "DOMAIN" && !/^[a-z0-9.-]+\.[a-z]{2,}$/.test(wert)) zurueck({ fehler: "Die Domain bitte ohne @ eingeben, z. B. trotec.de" });
  if (feld === "BETREFF" && wert.length < 4) zurueck({ fehler: "Der Betreff-Text sollte mindestens 4 Zeichen lang sein." });
  await prisma.mailRegel.upsert({
    where: { feld_wert: { feld, wert } },
    create: { feld, wert, zielOrdner, status: "AUTOMATISCH" },
    update: { zielOrdner, status: "AUTOMATISCH" },
  });
  zurueck({ meldung: "Regel gespeichert." });
}

/** Verschiebung zurücknehmen: Mail zurück in den Posteingang. Sie wird danach nicht wieder automatisch verschoben. */
export async function rueckgaengig(form: FormData) {
  await angemeldet();
  const id = Number(form.get("id"));
  const v = id ? await prisma.mailVerschiebung.findUnique({ where: { id } }) : null;
  if (!v || v.rueckgaengig) zurueck({});
  let fehler: string | null = null;
  try {
    const tipp = v.uid ? { pfad: v.nach, uid: v.uid } : undefined;
    const ort = v.messageId ? await mailFinden(v.messageId, tipp) : (tipp ?? null);
    if (!ort) fehler = "Die Mail wurde nicht mehr gefunden – vielleicht schon verschoben.";
    else if (ort.pfad !== v.von) await verschieben(ort.pfad, ort.uid, v.von);
  } catch (e) {
    fehler = e instanceof Error ? e.message.slice(0, 200) : "Postfach nicht erreichbar";
  }
  if (fehler) zurueck({ fehler });
  await prisma.mailVerschiebung.update({ where: { id: v.id }, data: { rueckgaengig: true } });
  zurueck({ meldung: v.von === "INBOX" ? "Mail liegt wieder im Posteingang und bleibt dort." : `Mail liegt wieder in „${v.von}“.` });
}

export async function jetztSortieren() {
  await angemeldet();
  const r = await jobLaufen("sortieren", async () => {
    const e = await posteingangSortieren();
    return e.verschoben === 1 ? "1 Mail einsortiert" : `${e.verschoben} Mails einsortiert`;
  });
  zurueck(r.ok ? { meldung: r.meldung } : { fehler: r.meldung });
}

export async function jetztLernen() {
  await angemeldet();
  const r = await jobLaufen("lernen", async () => {
    const e = await regelnLernen();
    return `${e.mails} Mails ausgewertet, ${e.neu} neue Vorschläge`;
  });
  zurueck(r.ok ? { meldung: r.meldung } : { fehler: r.meldung });
}
