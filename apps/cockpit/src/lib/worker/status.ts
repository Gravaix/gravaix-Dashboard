import "server-only";
import { prisma } from "@/lib/db";

// Lebenszeichen der Hintergrundjobs. Der Worker schreibt nach jedem Lauf hierher,
// das Cockpit zeigt an, wann zuletzt etwas lief und ob es Fehler gab.

export const JOBS = {
  belege: { name: "Belege abholen", alleMinuten: 10 },
  lexware: { name: "Belege an Lexware", alleMinuten: 10 },
  zahlen: { name: "Umsatz aus Lexware", alleMinuten: 360 },
  kalender: { name: "Kalender abgleichen", alleMinuten: 360 },
  tagesplan: { name: "Tagesplan im Kalender", alleMinuten: 30 },
  sortieren: { name: "Posteingang sortieren", alleMinuten: 10 },
  anfragen: { name: "Anfragen erkennen (KI)", alleMinuten: 10 },
  lernen: { name: "Mail-Regeln lernen", alleMinuten: 1440 },
  pakete: { name: "Pakete aus Mails", alleMinuten: 10 },
  hinweise: { name: "Push-Hinweise", alleMinuten: 10 },
} as const;

export type JobName = keyof typeof JOBS;

/** Eine Aufgabe ausführen und das Ergebnis festhalten. Fehler werden gemeldet, aber nicht weitergeworfen. */
export async function jobLaufen(name: JobName, aufgabe: () => Promise<string>) {
  const start = Date.now();
  let ok = true;
  let meldung: string;
  try {
    meldung = await aufgabe();
  } catch (fehler) {
    ok = false;
    meldung = fehler instanceof Error ? fehler.message : String(fehler);
  }
  const daten = { letzterLauf: new Date(), ok, meldung: meldung.slice(0, 500), dauerMs: Date.now() - start };
  await prisma.workerJob.upsert({ where: { name }, create: { name, ...daten }, update: daten });
  return { ok, meldung };
}

/** Stand aller Jobs für die Anzeige im Cockpit. „veraltet“ = deutlich länger nicht gelaufen als geplant. */
export async function jobStand() {
  const zeilen = await prisma.workerJob.findMany();
  const jetzt = Date.now();
  return (Object.keys(JOBS) as JobName[]).map((name) => {
    const z = zeilen.find((j) => j.name === name);
    const grenze = JOBS[name].alleMinuten * 3 * 60_000;
    return {
      name,
      titel: JOBS[name].name,
      letzterLauf: z?.letzterLauf ?? null,
      ok: z?.ok ?? null,
      meldung: z?.meldung ?? null,
      veraltet: !z || jetzt - z.letzterLauf.getTime() > grenze,
    };
  });
}

/**
 * Läuft die KI-Anfragen-Erkennung? Das Cockpit selbst kennt den API-Schlüssel nicht (nur der Worker),
 * deshalb zählt der letzte Lauf des Jobs „anfragen“.
 */
export async function kiAktiv() {
  const job = await prisma.workerJob.findUnique({ where: { name: "anfragen" }, select: { meldung: true } });
  return !!job?.meldung && !job.meldung.startsWith("KI nicht eingerichtet");
}
