import "server-only";
import * as webpushModul from "web-push";
import type { PushAbo } from "@/generated/prisma/client";
import { prisma } from "@/lib/db";

// Push-Hinweise an Celianos Geräte (iPhone als Home-Bildschirm-App, Browser am Mac/PC).
// Die Schlüssel (VAPID) stehen nur in infra/.env auf dem Server. Fehlen sie, passiert nichts.
// Gesendet wird nur an die eigenen Geräte – nie an Kunden.

export const ARTEN = [
  { wert: "anfragen", name: "Neue Anfragen" },
  { wert: "pakete", name: "Pakete" },
  { wert: "deadlines", name: "Deadlines" },
  { wert: "freigaben", name: "Gravurfreigaben" },
] as const;
export type Art = (typeof ARTEN)[number]["wert"];

export function pushEingerichtet() {
  return !!process.env.VAPID_PUBLIC_KEY && !!process.env.VAPID_PRIVATE_KEY;
}

export function oeffentlicherSchluessel() {
  return process.env.VAPID_PUBLIC_KEY || null;
}

// web-push ist ein CommonJS-Paket: je nach Umgebung (Next oder Worker) liegt es unter default.
const webpush = ((webpushModul as unknown as { default?: typeof webpushModul }).default ?? webpushModul) as typeof webpushModul;

let bereit = false;
function vorbereiten() {
  if (bereit) return;
  webpush.setVapidDetails(process.env.VAPID_SUBJECT || "mailto:info@gravaix.de", process.env.VAPID_PUBLIC_KEY!, process.env.VAPID_PRIVATE_KEY!);
  bereit = true;
}

export type Nachricht = { titel: string; text: string; url: string };

/** An ein Gerät senden. Abgemeldete Geräte (404/410) werden entfernt. */
export async function anGeraet(abo: PushAbo, n: Nachricht) {
  try {
    vorbereiten();
    await webpush.sendNotification(
      { endpoint: abo.endpoint, keys: { p256dh: abo.p256dh, auth: abo.auth } },
      JSON.stringify({ titel: n.titel.slice(0, 120), text: n.text.slice(0, 300), url: n.url }),
      { TTL: 24 * 3600, urgency: "normal" },
    );
    return true;
  } catch (fehler) {
    const code = (fehler as { statusCode?: number }).statusCode;
    if (code === 404 || code === 410) await prisma.pushAbo.deleteMany({ where: { id: abo.id } });
    else console.error("Push fehlgeschlagen:", code ?? fehler);
    return false;
  }
}

/**
 * Einen Hinweis einmalig an alle Geräte senden, die diese Art wollen. `schluessel` sorgt
 * dafür, dass er nie zweimal kommt. Gibt true zurück, wenn er neu war.
 */
export async function hinweisSenden(schluessel: string, art: Art, n: Nachricht, abos: PushAbo[]) {
  const ziel = abos.filter((a) => a.arten.includes(art));
  if (!ziel.length) return false;
  try {
    await prisma.pushHinweis.create({ data: { schluessel, titel: n.titel.slice(0, 200), text: n.text.slice(0, 500) } });
  } catch {
    return false; // schon verschickt
  }
  let geraete = 0;
  for (const a of ziel) if (await anGeraet(a, n)) geraete++;
  if (!geraete) {
    // Nichts angekommen: beim nächsten Lauf nochmal versuchen
    await prisma.pushHinweis.deleteMany({ where: { schluessel } });
    return false;
  }
  await prisma.pushHinweis.update({ where: { schluessel }, data: { geraete } });
  return true;
}
