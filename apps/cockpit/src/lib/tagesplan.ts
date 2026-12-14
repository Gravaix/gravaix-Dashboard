import "server-only";
import { NACHFASSEN_TAGE, faelligeAngebote } from "@/lib/angebot/nachfassen";
import { ABGESCHLOSSEN } from "@/lib/auftrag/status";
import { prisma } from "@/lib/db";
import { heute, tagPlus } from "@/lib/kalender/zeit";
import { nachbestellen } from "@/lib/lager/kategorien";
import { neueAnfragen } from "@/lib/mail/imap";
import { jobStand } from "@/lib/worker/status";

/** Nach so vielen Tagen erinnert die Übersicht an eine offene Freigabe; so lange zeigt sie eine neue Freigabe an */
const FREIGABE_MELDEN_TAGE = 3;

// „Heute zu tun“: alles, was Celiano heute anfassen sollte, aus allen Bereichen –
// dringend zuerst. Wird auf der Übersicht angezeigt und vom Worker jeden Morgen
// als ein Eintrag „Gravaix heute“ in den Kalender geschrieben.

/** kurz + anzahl ergeben die Kurzfassung im Kalendertitel (z. B. „3 Anfragen“). */
export type Punkt = { text: string; href: string; dringend: boolean; kurz: string; anzahl?: number };


function tageZwischen(von: string, bis: string) {
  return Math.round((Date.parse(`${bis}T00:00:00Z`) - Date.parse(`${von}T00:00:00Z`)) / 86_400_000);
}

const mehrzahl = (n: number, eins: string, viele: string) => `${n} ${n === 1 ? eins : viele}`;

export async function tagesplan(): Promise<Punkt[]> {
  const tag = heute();
  const morgen = new Date(`${tagPlus(tag, 1)}T00:00:00Z`);
  const nachfassenBis = new Date(Date.now() - NACHFASSEN_TAGE * 86_400_000);
  const terminBis = new Date(`${tagPlus(tag, 7)}T00:00:00Z`);

  const [deadlines, angebote, pdfAngebote, belege, vorschlaege, lager, termine, jobs, anfragen, erkannt, freigaben] = await Promise.all([
    prisma.auftrag.findMany({
      where: { status: { notIn: ABGESCHLOSSEN }, deadline: { lte: morgen } },
      orderBy: [{ deadline: "asc" }, { id: "asc" }],
      select: { id: true, titel: true, kunde: true, deadline: true },
    }),
    // Aufträge auf „Angebot“ ohne Angebot aus dem Cockpit (z. B. per Mail selbst geschrieben)
    prisma.auftrag.findMany({
      where: { status: "ANGEBOT", updatedAt: { lt: nachfassenBis }, angebote: { none: {} } },
      orderBy: { updatedAt: "asc" },
      select: { id: true, kunde: true, titel: true, updatedAt: true },
    }),
    faelligeAngebote(),
    prisma.beleg.count({ where: { status: "OFFEN" } }),
    prisma.mailRegel.count({ where: { status: "VORSCHLAG" } }),
    prisma.lagerArtikel.findMany({
      where: { archiviert: false, mindestbestand: { gt: 0 } },
      select: { name: true, bestand: true, mindestbestand: true },
      orderBy: { name: "asc" },
    }),
    prisma.planTermin.findMany({ where: { erledigt: false, datum: { lte: terminBis } }, orderBy: [{ datum: "asc" }, { id: "asc" }] }),
    jobStand(),
    neueAnfragen(0).catch(() => null),
    prisma.mailAnalyse.findMany({ where: { status: "NEU" }, select: { deadline: true } }),
    // Gravurfreigaben: Änderungswunsch, frisch freigegeben (3 Tage) oder seit 3 Tagen unbeantwortet
    prisma.freigabe.findMany({
      where: {
        auftrag: { status: { notIn: [...ABGESCHLOSSEN, "VERSAND"] } },
        OR: [
          { status: "AENDERUNG" },
          { status: "FREIGEGEBEN", entschiedenAm: { gte: new Date(Date.now() - FREIGABE_MELDEN_TAGE * 86_400_000) } },
          { status: "OFFEN", createdAt: { lt: new Date(Date.now() - FREIGABE_MELDEN_TAGE * 86_400_000) }, gueltigBis: { gt: new Date() } },
        ],
      },
      orderBy: { createdAt: "asc" },
      select: { status: true, createdAt: true, auftrag: { select: { id: true, titel: true, kunde: true } } },
    }),
  ]);

  const punkte: Punkt[] = [];

  for (const a of deadlines) {
    const n = tageZwischen(tag, a.deadline!.toISOString().slice(0, 10));
    const wann = n < 0 ? `überfällig seit ${mehrzahl(-n, "Tag", "Tagen")}` : n === 0 ? "heute" : "morgen";
    punkte.push({ text: `Deadline ${wann}: ${a.titel} (${a.kunde})`, href: `/auftraege/${a.id}`, dringend: n <= 0, kurz: "Deadline" });
  }
  for (const t of termine) {
    const n = tageZwischen(tag, t.datum.toISOString().slice(0, 10));
    const wann = n < 0 ? "überfällig" : n === 0 ? "heute" : n === 1 ? "morgen" : `in ${n} Tagen`;
    punkte.push({ text: `Plan-Termin ${wann}: ${t.titel}`, href: "/ziele/termine", dringend: n <= 1, kurz: "Plan-Termin" });
  }
  // Ohne KI nur ein grober Hinweis auf ungelesene Mails; mit KI zählen allein die erkannten Anfragen (unten).
  const kiJob = jobs.find((j) => j.name === "anfragen");
  const kiLaeuft = !!kiJob?.meldung && !kiJob.meldung.startsWith("KI nicht eingerichtet");
  if (!kiLaeuft && anfragen && anfragen.anzahl > 0) {
    punkte.push({ text: `${mehrzahl(anfragen.anzahl, "ungelesene Mail", "ungelesene Mails")} im Posteingang`, href: "/mails", dringend: false, kurz: "Mail", anzahl: anfragen.anzahl });
  }
  if (erkannt.length > 0) {
    // Dringend, wenn ein Kunde etwas in den nächsten 7 Tagen braucht
    const eilig = erkannt.some((a) => a.deadline && a.deadline <= terminBis);
    punkte.push({
      text: `${mehrzahl(erkannt.length, "erkannte Anfrage", "erkannte Anfragen")} ohne Auftrag${eilig ? " – eine mit naher Deadline" : ""}`,
      href: "/mails/anfragen",
      dringend: eilig,
      kurz: "Neue Anfrage",
      anzahl: erkannt.length,
    });
  }
  for (const f of freigaben) {
    const wo = `${f.auftrag.titel} (${f.auftrag.kunde})`;
    const href = `/auftraege/${f.auftrag.id}#freigabe`;
    if (f.status === "AENDERUNG") punkte.push({ text: `Änderungswunsch zur Gravur: ${wo}`, href, dringend: true, kurz: "Freigabe" });
    else if (f.status === "FREIGEGEBEN") punkte.push({ text: `Gravur freigegeben – kann gelasert werden: ${wo}`, href, dringend: false, kurz: "Freigabe" });
    else {
      const n = Math.floor((Date.now() - f.createdAt.getTime()) / 86_400_000);
      punkte.push({ text: `Freigabe seit ${n} Tagen nicht geprüft – nachhaken? ${wo}`, href, dringend: false, kurz: "Freigabe" });
    }
  }
  for (const a of pdfAngebote) {
    punkte.push({
      text: a.abhaken
        ? `Angebot ${a.nummer} an ${a.kunde} (${a.hinweis}) – angenommen oder abgelehnt?`
        : `Nachfassen: Angebot ${a.nummer} an ${a.kunde} (${a.hinweis})`,
      href: `/angebote/${a.id}`,
      dringend: a.dringend,
      kurz: "Angebot",
    });
  }
  for (const a of angebote.slice(0, 5)) {
    const n = Math.floor((Date.now() - a.updatedAt.getTime()) / 86_400_000);
    punkte.push({ text: `Nachfassen: Angebot „${a.titel}“ an ${a.kunde} (seit ${n} Tagen offen)`, href: `/auftraege/${a.id}`, dringend: false, kurz: "Angebot" });
  }
  if (angebote.length > 5) {
    punkte.push({ text: `und ${angebote.length - 5} weitere Angebote ohne Rückmeldung`, href: "/auftraege", dringend: false, kurz: "Angebot", anzahl: angebote.length - 5 });
  }
  const knapp = lager.filter(nachbestellen);
  if (knapp.length) {
    const namen = knapp.slice(0, 3).map((a) => a.name).join(", ") + (knapp.length > 3 ? " …" : "");
    punkte.push({ text: `Nachbestellen: ${namen}`, href: "/lager", dringend: knapp.some((a) => a.bestand === 0), kurz: "Lager" });
  }
  if (belege > 0) {
    punkte.push({ text: `${mehrzahl(belege, "Rechnung", "Rechnungen")} noch nicht in Lexware`, href: "/belege", dringend: false, kurz: "Beleg", anzahl: belege });
  }
  if (vorschlaege > 0) {
    punkte.push({ text: `${mehrzahl(vorschlaege, "Vorschlag", "Vorschläge")} zum Sortieren deiner Mails prüfen`, href: "/mails/regeln", dringend: false, kurz: "Mail-Regel", anzahl: vorschlaege });
  }
  // Pakete: abholen, Probleme, und an Kunden zugestellt, während der Auftrag noch auf „Versand“ steht
  const pakete = await prisma.sendung.findMany({
    where: {
      ausgeblendet: false,
      meldungAm: { gte: new Date(Date.now() - 14 * 86_400_000) },
      OR: [{ status: { in: ["ABHOLBEREIT", "PROBLEM"] } }, { status: "ZUGESTELLT", auftrag: { status: "VERSAND" } }],
    },
    select: { id: true, titel: true, status: true, auftrag: { select: { id: true, titel: true, kunde: true } } },
    take: 10,
  });
  for (const p of pakete) {
    if (p.status === "ABHOLBEREIT") punkte.push({ text: `Paket abholen: ${p.titel}`, href: `/pakete/${p.id}`, dringend: true, kurz: "Paket" });
    else if (p.status === "PROBLEM") punkte.push({ text: `Problem mit Paket: ${p.titel}`, href: `/pakete/${p.id}`, dringend: true, kurz: "Paket" });
    else if (p.auftrag)
      punkte.push({ text: `Paket zugestellt – Auftrag erledigt?: ${p.auftrag.titel} (${p.auftrag.kunde})`, href: `/auftraege/${p.auftrag.id}`, dringend: false, kurz: "Paket" });
  }
  for (const j of jobs.filter((j) => j.letzterLauf && (j.veraltet || j.ok === false))) {
    punkte.push({ text: `Worker: „${j.titel}“ ${j.ok === false ? "mit Fehler" : "läuft nicht mehr"}`, href: "/belege", dringend: true, kurz: "Worker" });
  }

  return [...punkte.filter((p) => p.dringend), ...punkte.filter((p) => !p.dringend)];
}

/** „2 Deadlines · 3 Anfragen · 1 Beleg“ – für den Kalendertitel. */
export function kurzfassung(punkte: Punkt[]) {
  const zaehler = new Map<string, number>();
  for (const p of punkte) zaehler.set(p.kurz, (zaehler.get(p.kurz) ?? 0) + (p.anzahl ?? 1));
  const mehr: Record<string, string> = { Deadline: "Deadlines", "Plan-Termin": "Plan-Termine", Mail: "ungelesene Mails", "Neue Anfrage": "neue Anfragen", Angebot: "Angebote", Lager: "Lager", Beleg: "Belege", Worker: "Worker", "Mail-Regel": "Mail-Regeln", Freigabe: "Freigaben" };
  return [...zaehler].map(([k, n]) => (k === "Lager" || k === "Worker" ? k : n === 1 ? `1 ${k === "Neue Anfrage" ? "neue Anfrage" : k === "Mail" ? "ungelesene Mail" : k}` : `${n} ${mehr[k]}`)).join(" · ");
}
