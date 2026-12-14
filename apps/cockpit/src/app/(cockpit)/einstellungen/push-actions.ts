"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { anGeraet, ARTEN, pushEingerichtet } from "@/lib/push/senden";
import { getSession } from "@/lib/session";

async function pruefen() {
  const session = await getSession();
  if (!session?.user.twoFactorEnabled) throw new Error("Nicht angemeldet");
}

const ALLE_ARTEN = ARTEN.map((a) => a.wert) as string[];

function gueltigerEndpoint(endpoint: unknown): endpoint is string {
  if (typeof endpoint !== "string" || endpoint.length > 1000) return false;
  try {
    return new URL(endpoint).protocol === "https:";
  } catch {
    return false;
  }
}

/** Dieses Gerät anmelden (oder auffrischen). */
export async function pushSpeichern(abo: { endpoint?: string; keys?: { p256dh?: string; auth?: string } }, geraet: string) {
  await pruefen();
  const { endpoint } = abo;
  const p256dh = abo.keys?.p256dh;
  const auth = abo.keys?.auth;
  if (!gueltigerEndpoint(endpoint) || !p256dh || !auth || p256dh.length > 200 || auth.length > 100) return { fehler: "Ungültige Anmeldung vom Browser." };
  const name = geraet.trim().slice(0, 60) || "Gerät";
  const gespeichert = await prisma.pushAbo.upsert({
    where: { endpoint },
    create: { endpoint, p256dh, auth, geraet: name },
    update: { p256dh, auth, geraet: name },
  });
  revalidatePath("/einstellungen");
  return { arten: gespeichert.arten };
}

/** Was ist für dieses Gerät gespeichert? null = unbekannt. */
export async function pushStand(endpoint: string) {
  await pruefen();
  if (!gueltigerEndpoint(endpoint)) return null;
  const abo = await prisma.pushAbo.findUnique({ where: { endpoint }, select: { arten: true } });
  return abo ? { arten: abo.arten } : null;
}

export async function pushAbmelden(endpoint: string) {
  await pruefen();
  if (gueltigerEndpoint(endpoint)) await prisma.pushAbo.deleteMany({ where: { endpoint } });
  revalidatePath("/einstellungen");
}

export async function pushArtenSpeichern(endpoint: string, arten: string[]) {
  await pruefen();
  if (!gueltigerEndpoint(endpoint)) return;
  await prisma.pushAbo.updateMany({ where: { endpoint }, data: { arten: arten.filter((a) => ALLE_ARTEN.includes(a)) } });
}

/** Probe-Mitteilung an dieses Gerät. */
export async function pushTesten(endpoint: string) {
  await pruefen();
  if (!pushEingerichtet()) return { fehler: "Push ist auf dem Server noch nicht eingerichtet." };
  const abo = gueltigerEndpoint(endpoint) ? await prisma.pushAbo.findUnique({ where: { endpoint } }) : null;
  if (!abo) return { fehler: "Dieses Gerät ist nicht angemeldet." };
  const ok = await anGeraet(abo, { titel: "Gravaix Cockpit", text: "Mitteilungen funktionieren 👍", url: "/einstellungen" });
  return ok ? { ok: true } : { fehler: "Konnte nicht zugestellt werden. Bitte aus- und wieder einschalten." };
}

/** Ein Gerät aus der Liste entfernen (z. B. altes iPhone). */
export async function pushGeraetEntfernen(form: FormData) {
  await pruefen();
  const id = Number(form.get("id"));
  if (Number.isInteger(id)) await prisma.pushAbo.deleteMany({ where: { id } });
  revalidatePath("/einstellungen");
}
