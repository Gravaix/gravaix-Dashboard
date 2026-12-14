import "server-only";
import { prisma } from "@/lib/db";
import { ABGESCHLOSSEN } from "@/lib/auftrag/status";
import { berlinTeile, heute, tagPlus } from "@/lib/kalender/zeit";
import { hinweisSenden, pushEingerichtet, type Art, type Nachricht } from "@/lib/push/senden";

// Welche Ereignisse einen Push-Hinweis auslösen (läuft im Worker alle 10 Minuten):
//   Anfragen   – die KI hat eine neue Kundenanfrage erkannt
//   Pakete     – ein Paket kommt heute, ist abholbereit, hat ein Problem oder ist da
//   Deadlines  – morgens: Auftrag mit Deadline heute oder morgen
//   Freigaben  – ein Kunde hat die Gravur freigegeben oder Änderungen gewünscht
// Jeder Hinweis kommt nur einmal. Nachts (22–7 Uhr) wird nichts geschickt; was in der Nacht
// passiert, kommt morgens. Ältere Ereignisse als 24 Stunden (oder von vor dem Einschalten)
// werden nicht nachgeschickt.

const RUHE_AB = 22;
const RUHE_BIS = 7;
const FENSTER_MS = 24 * 3600_000;

const PAKET_TEXT: Partial<Record<string, [string, string]>> = {
  HEUTE: ["Paket kommt heute", "Zustellung heute"],
  ABHOLBEREIT: ["Paket abholbereit", "Liegt zur Abholung bereit"],
  PROBLEM: ["Problem mit Paket", "Bitte Sendung prüfen"],
  ZUGESTELLT: ["Paket ist da", "Zugestellt"],
};

export async function hinweiseSenden() {
  if (!pushEingerichtet()) return { eingerichtet: false as const };
  const abos = await prisma.pushAbo.findMany();
  if (!abos.length) return { eingerichtet: true as const, geraete: 0, gesendet: 0, ruhe: false };
  const stunde = berlinTeile(new Date()).stunde;
  if (stunde >= RUHE_AB || stunde < RUHE_BIS) return { eingerichtet: true as const, geraete: abos.length, gesendet: 0, ruhe: true };

  const erstesAbo = Math.min(...abos.map((a) => a.createdAt.getTime()));
  const seit = new Date(Math.max(Date.now() - FENSTER_MS, erstesAbo));
  const liste: { schluessel: string; art: Art; n: Nachricht }[] = [];

  // Anfragen
  const anfragen = await prisma.mailAnalyse.findMany({ where: { status: "NEU", createdAt: { gte: seit } }, orderBy: { createdAt: "asc" } });
  for (const a of anfragen) {
    const wer = a.firma || a.kunde || a.absenderName || a.absender;
    const was = [a.menge ? `${a.menge}×` : null, a.produkt || a.betreff].filter(Boolean).join(" ");
    liste.push({ schluessel: `anfrage:${a.id}`, art: "anfragen", n: { titel: `Neue Anfrage: ${wer}`, text: was, url: "/mails/anfragen" } });
  }

  // Pakete
  const pakete = await prisma.sendung.findMany({
    where: { ausgeblendet: false, updatedAt: { gte: seit }, status: { in: ["HEUTE", "ABHOLBEREIT", "PROBLEM", "ZUGESTELLT"] } },
  });
  for (const p of pakete) {
    // Nicht melden, was Celiano selbst eingetragen hat oder was nach 14 Tagen automatisch abgeschlossen wurde
    if (p.meldung?.startsWith("Seit 14 Tagen") || p.meldung?.startsWith("Von Hand")) continue;
    const [titel, standard] = PAKET_TEXT[p.status]!;
    const raus = p.richtung === "AUSGEHEND";
    liste.push({
      schluessel: `paket:${p.id}:${p.status}`,
      art: "pakete",
      n: {
        titel: raus && p.status === "ZUGESTELLT" ? "Paket beim Kunden angekommen" : titel,
        text: `${p.titel} · ${p.meldung || standard}`,
        url: `/pakete/${p.id}`,
      },
    });
  }

  // Deadlines: einmal am Tag (morgens, beim ersten Lauf nach 7 Uhr)
  const tag = heute();
  const morgen = tagPlus(tag, 1);
  const faellig = await prisma.auftrag.findMany({
    where: { status: { notIn: ABGESCHLOSSEN }, deadline: { gte: new Date(`${tag}T00:00:00Z`), lte: new Date(`${morgen}T00:00:00Z`) } },
    select: { id: true, titel: true, kunde: true, deadline: true },
  });
  for (const a of faellig) {
    const istHeute = a.deadline!.toISOString().slice(0, 10) === tag;
    liste.push({
      schluessel: `deadline:${a.id}:${tag}`,
      art: "deadlines",
      n: { titel: istHeute ? "Deadline heute" : "Deadline morgen", text: `${a.titel}${a.kunde ? ` · ${a.kunde}` : ""}`, url: `/auftraege/${a.id}` },
    });
  }

  // Gravurfreigaben
  const freigaben = await prisma.freigabe.findMany({
    where: { status: { in: ["FREIGEGEBEN", "AENDERUNG"] }, entschiedenAm: { gte: seit } },
    include: { auftrag: { select: { id: true, titel: true } } },
  });
  for (const f of freigaben) {
    const ok = f.status === "FREIGEGEBEN";
    liste.push({
      schluessel: `freigabe:${f.id}`,
      art: "freigaben",
      n: {
        titel: ok ? "Gravur freigegeben" : "Änderungswunsch zur Gravur",
        text: `${f.auftrag.titel}${f.kundeName ? ` · ${f.kundeName}` : ""}${!ok && f.kommentar ? `: ${f.kommentar}` : ""}`,
        url: `/auftraege/${f.auftrag.id}`,
      },
    });
  }

  let gesendet = 0;
  for (const h of liste) if (await hinweisSenden(h.schluessel, h.art, h.n, abos)) gesendet++;
  return { eingerichtet: true as const, geraete: abos.length, gesendet, ruhe: false };
}
