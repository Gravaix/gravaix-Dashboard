"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { aufraeumen, laufZuruecknehmen, ordnerEinrichten } from "@/lib/mail/aufraeumen";
import { getSession } from "@/lib/session";

// Server-Aktionen sind per POST direkt erreichbar – daher hier selbst den Login prüfen.
async function angemeldet() {
  const session = await getSession();
  if (!session?.user.twoFactorEnabled) throw new Error("Nicht angemeldet");
}

const ZIEL = "/mails/aufraeumen";
function zurueck(werte: Record<string, string>): never {
  revalidatePath(ZIEL);
  revalidatePath("/mails", "layout");
  redirect(`${ZIEL}?${new URLSearchParams(werte)}`);
}

function fehlertext(e: unknown) {
  return e instanceof Error ? e.message.slice(0, 200) : "Postfach nicht erreichbar";
}

export async function einrichtenAktion() {
  await angemeldet();
  let erledigt: string[] = [];
  let fehler: string | null = null;
  try {
    erledigt = await ordnerEinrichten();
  } catch (e) {
    fehler = fehlertext(e);
  }
  if (fehler) zurueck({ fehler: `Einrichten hat nicht geklappt: ${fehler}` });
  zurueck({ meldung: erledigt.length ? `Erledigt: ${erledigt.join(", ")}.` : "Die Ordnerstruktur war schon vollständig." });
}

export async function aufraeumenAktion() {
  await angemeldet();
  let ergebnis = { anzahl: 0 };
  let fehler: string | null = null;
  try {
    ergebnis = await aufraeumen();
  } catch (e) {
    fehler = fehlertext(e);
  }
  if (fehler) zurueck({ fehler: `Aufräumen hat nicht geklappt: ${fehler}` });
  zurueck({ meldung: `${ergebnis.anzahl === 1 ? "1 Mail" : `${ergebnis.anzahl} Mails`} einsortiert. Unten kannst du den ganzen Lauf zurücknehmen.` });
}

export async function laufZurueckAktion(form: FormData) {
  await angemeldet();
  const lauf = String(form.get("lauf") ?? "");
  if (!lauf.startsWith("aufraeumen-")) zurueck({});
  let anzahl = 0;
  let fehler: string | null = null;
  try {
    anzahl = await laufZuruecknehmen(lauf);
  } catch (e) {
    fehler = fehlertext(e);
  }
  if (fehler) zurueck({ fehler: `Zurücknehmen hat nicht geklappt: ${fehler}` });
  zurueck({ meldung: `${anzahl === 1 ? "1 Mail liegt" : `${anzahl} Mails liegen`} wieder dort, wo sie vorher waren.` });
}
