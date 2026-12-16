import "server-only";
import { belegDatei } from "@/lib/belege/datei";
import { prisma } from "@/lib/db";
import { BelegAbgelehnt, belegHochladen } from "@/lib/lexware/client";

// Belege aus dem Postfach an Lexware Office senden. Die Mail bleibt unverändert im Postfach.
// Automatisch geht nur raus, was NACH dem Einschalten gefunden wurde – alte Belege, die
// vielleicht schon von Hand hochgeladen sind, schickt nur Celiano per Klick.

/** Höchstens so viele auf einmal (Lexware bremst bei 2 Anfragen pro Sekunde). */
export const MAX_AUF_EINMAL = 25;

export async function autoSeit() {
  return (await prisma.lexwareEinstellung.findUnique({ where: { id: 1 } }))?.autoSeit ?? null;
}

/** Einen offenen Beleg senden und abhaken. false = die Datei geht nicht (Grund steht am Beleg). Verbindungsfehler fliegen weiter. */
export async function belegSenden(id: number): Promise<boolean> {
  const b = await prisma.beleg.findUnique({ where: { id } });
  if (!b || b.status !== "OFFEN") return true;
  try {
    const datei = await belegDatei(b);
    if ("fehlt" in datei) throw new BelegAbgelehnt(datei.fehlt);
    const lexwareId = await belegHochladen(b.dateiname, datei.inhalt);
    const jetzt = new Date();
    await prisma.beleg.update({ where: { id }, data: { status: "ERLEDIGT", erledigtAm: jetzt, lexwareId, lexwareAm: jetzt, lexwareFehler: null } });
    return true;
  } catch (f) {
    if (!(f instanceof BelegAbgelehnt)) throw f;
    await prisma.beleg.update({ where: { id }, data: { lexwareFehler: f.message.slice(0, 300) } });
    return false;
  }
}

async function alleSenden(ids: number[]) {
  let gesendet = 0;
  let fehler = 0;
  for (const id of ids) {
    if (await belegSenden(id)) gesendet++;
    else fehler++;
  }
  return { gesendet, fehler };
}

/** Auf Knopfdruck: alle offenen Belege (älteste zuerst). */
export async function offeneSenden() {
  const offen = await prisma.beleg.findMany({ where: { status: "OFFEN", lexwareFehler: null }, orderBy: [{ datum: "asc" }, { id: "asc" }], take: MAX_AUF_EINMAL, select: { id: true } });
  return alleSenden(offen.map((b) => b.id));
}

/** Im Worker: neue Belege senden, wenn die Automatik an ist. null = aus. */
export async function automatischSenden() {
  const seit = await autoSeit();
  if (!seit) return null;
  const neu = await prisma.beleg.findMany({
    // lexwareId: was schon einmal drüben war und zurückgeholt wurde, geht nicht von selbst wieder raus
    where: { status: "OFFEN", lexwareFehler: null, lexwareId: null, createdAt: { gte: seit } },
    orderBy: { id: "asc" },
    take: MAX_AUF_EINMAL,
    select: { id: true },
  });
  return alleSenden(neu.map((b) => b.id));
}
