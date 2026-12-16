// Gravaix Worker – Hintergrundjobs ohne Bildschirm.
// Läuft auf dem Server als eigener Container (docker compose: „worker“) aus demselben
// Image wie das Cockpit und nutzt dieselben Bausteine (Datenbank, Postfach, Kalender).
//
// Feste Regeln gelten hier genauso: Mails werden nie gelöscht und nie versendet. Verschoben
// wird nach festen Regeln (Rechnungen, übernommene Mail-Regeln, Newsletter) und von der KI
// (Kundenanfragen; andere Mails nur, wenn sie sich beim Ordner sicher ist) – jede Verschiebung
// steht im Protokoll und lässt sich zurücknehmen.
// Belege (Rechnungs-PDFs) gehen nur an Lexware, wenn Celiano die Automatik eingeschaltet hat.
// Aufträge legt Celiano selbst an. Pakete werden nur aus Mails gelesen, bei den Paketdiensten
// wird nichts abgefragt.
//
// Starten (im Container):  npm run worker
// Einmal alles laufen lassen und beenden (zum Testen):  npm run worker -- --einmal
import { belegeAbholen } from "@/lib/belege/abholen";
import { prisma } from "@/lib/db";
import { zahlenAbgleichen } from "@/lib/lexware/zahlen";
import { automatischSenden } from "@/lib/lexware/belege";
import { lexwareEingerichtet } from "@/lib/lexware/client";
import { deadlinesAbgleichen } from "@/lib/kalender/deadlines";
import { MailNichtEingerichtet } from "@/lib/mail/imap";
import { posteingangSortieren, regelnLernen } from "@/lib/mail/regeln";
import { anfragenErkennen } from "@/lib/ki/anfragen";
import { paketeAbholen, paketeMeldung } from "@/lib/sendung/abholen";
import { hinweiseSenden } from "@/lib/push/hinweise";
import { KiNichtEingerichtet, kiEingerichtet, kiFehlertext } from "@/lib/ki/claude";
import { KalenderNichtEingerichtet } from "@/lib/kalender/caldav";
import { tagesplanEintragen } from "@/lib/tagesplan-kalender";
import { JOBS, jobLaufen, type JobName } from "@/lib/worker/status";
import { planTermineAbgleichen } from "@/lib/ziele/termine";

const log = (text: string) => console.log(`[${new Date().toISOString()}] ${text}`);

const AUFGABEN: Record<JobName, () => Promise<string>> = {
  async belege() {
    try {
      const r = await belegeAbholen();
      return r.neu === 1 ? "1 neuer Beleg" : `${r.neu} neue Belege (${r.geprueft} Mails mit PDF geprüft)`;
    } catch (fehler) {
      if (fehler instanceof MailNichtEingerichtet) return "Postfach nicht eingerichtet – übersprungen";
      throw fehler;
    }
  },
  async lexware() {
    if (!lexwareEingerichtet()) return "Lexware nicht verbunden – übersprungen";
    const r = await automatischSenden();
    if (!r) return "Automatik aus – Belege gehen nur per Klick raus";
    const fehler = r.fehler ? `, ${r.fehler} nicht angenommen (Grund steht am Beleg)` : "";
    return `${r.gesendet === 1 ? "1 Beleg" : `${r.gesendet} Belege`} gesendet${fehler}`;
  },
  async zahlen() {
    if (!lexwareEingerichtet()) return "Lexware nicht verbunden – übersprungen";
    return `${await zahlenAbgleichen()} Einnahmen- und Ausgabenbelege abgeglichen`;
  },
  async kalender() {
    try {
      const d = await deadlinesAbgleichen();
      const p = await planTermineAbgleichen();
      if (d.fehlt || p.fehlt) return "Kalender „Aufträge“ oder „Termine“ fehlt – im Cockpit unter Kalender anlegen";
      return `Deadlines ${d.eingetragen}/${d.entfernt}, Plan-Termine ${p.eingetragen}/${p.entfernt} (eingetragen/entfernt)`;
    } catch (fehler) {
      if (fehler instanceof KalenderNichtEingerichtet) return "Kalender nicht eingerichtet – übersprungen";
      throw fehler;
    }
  },
  async sortieren() {
    try {
      const r = await posteingangSortieren();
      return r.verschoben === 1 ? "1 Mail einsortiert" : `${r.verschoben} Mails einsortiert`;
    } catch (fehler) {
      if (fehler instanceof MailNichtEingerichtet) return "Postfach nicht eingerichtet – übersprungen";
      throw fehler;
    }
  },
  async anfragen() {
    if (!kiEingerichtet()) return "KI nicht eingerichtet (ANTHROPIC_API_KEY fehlt) – übersprungen";
    try {
      const r = await anfragenErkennen();
      if (r.gebremst) return "Tageslimit für KI-Prüfungen erreicht (KI_MAX_PRO_TAG) – Pause bis morgen";
      const einsortiert = r.verschoben ? `, ${r.verschoben === 1 ? "1 Mail" : `${r.verschoben} Mails`} einsortiert` : "";
      const fehler = r.fehler ? `, ${r.fehler === 1 ? "1 Mail" : `${r.fehler} Mails`} nicht auswertbar` : "";
      return `${r.geprueft === 1 ? "1 Mail" : `${r.geprueft} Mails`} geprüft, ${r.anfragen === 1 ? "1 Anfrage" : `${r.anfragen} Anfragen`} erkannt${einsortiert}${fehler}`;
    } catch (fehler) {
      if (fehler instanceof MailNichtEingerichtet) return "Postfach nicht eingerichtet – übersprungen";
      if (fehler instanceof KiNichtEingerichtet) return "KI nicht eingerichtet – übersprungen";
      throw new Error(kiFehlertext(fehler));
    }
  },
  async lernen() {
    try {
      const r = await regelnLernen();
      return `${r.mails} Mails ausgewertet, ${r.neu} neue Vorschläge`;
    } catch (fehler) {
      if (fehler instanceof MailNichtEingerichtet) return "Postfach nicht eingerichtet – übersprungen";
      throw fehler;
    }
  },
  async pakete() {
    try {
      return paketeMeldung(await paketeAbholen());
    } catch (fehler) {
      if (fehler instanceof MailNichtEingerichtet) return "Postfach nicht eingerichtet – übersprungen";
      throw fehler;
    }
  },
  async hinweise() {
    const r = await hinweiseSenden();
    if (!r.eingerichtet) return "Push nicht eingerichtet (VAPID-Schlüssel fehlen) – übersprungen";
    if (!r.geraete) return "Noch kein Gerät eingeschaltet (Einstellungen → Mitteilungen)";
    if (r.ruhe) return `Nachtruhe (22–7 Uhr) – ${r.geraete === 1 ? "1 Gerät" : `${r.geraete} Geräte`}`;
    return `${r.gesendet === 1 ? "1 Hinweis" : `${r.gesendet} Hinweise`} an ${r.geraete === 1 ? "1 Gerät" : `${r.geraete} Geräte`} geschickt`;
  },
  async tagesplan() {
    try {
      return await tagesplanEintragen();
    } catch (fehler) {
      if (fehler instanceof KalenderNichtEingerichtet) return "Kalender nicht eingerichtet – übersprungen";
      throw fehler;
    }
  },
};

let beenden = false;
const naechster: Record<string, number> = {};

/**
 * Wachhund: Hängt eine Aufgabe länger als das (z. B. tote Verbindung zum Postfach), blockiert
 * sie sonst alle anderen. Dann beendet sich der Worker und Docker startet ihn sofort neu.
 */
const HAENGT_NACH_MS = 15 * 60_000;

function wachhund(name: JobName) {
  const t = setTimeout(async () => {
    const meldung = `Hing länger als ${HAENGT_NACH_MS / 60_000} Minuten – Worker wurde neu gestartet`;
    log(`${JOBS[name].name}: ${meldung}`);
    await prisma.workerJob
      .upsert({ where: { name }, create: { name, letzterLauf: new Date(), ok: false, meldung, dauerMs: HAENGT_NACH_MS }, update: { letzterLauf: new Date(), ok: false, meldung } })
      .catch(() => {});
    process.exit(1);
  }, HAENGT_NACH_MS);
  return () => clearTimeout(t);
}

async function runde() {
  for (const name of Object.keys(AUFGABEN) as JobName[]) {
    if (beenden || Date.now() < (naechster[name] ?? 0)) continue;
    const fertig = wachhund(name);
    const r = await jobLaufen(name, AUFGABEN[name]).finally(fertig);
    log(`${JOBS[name].name}: ${r.ok ? "ok" : "FEHLER"} – ${r.meldung}`);
    naechster[name] = Date.now() + JOBS[name].alleMinuten * 60_000;
  }
}

async function main() {
  const einmal = process.argv.includes("--einmal");
  log(einmal ? "Worker: ein Durchlauf" : "Worker gestartet");
  for (const signal of ["SIGTERM", "SIGINT"] as const) {
    process.on(signal, () => {
      log(`${signal} – beende nach der laufenden Aufgabe`);
      beenden = true;
    });
  }
  do {
    await runde();
    for (let i = 0; i < 60 && !beenden && !einmal; i++) await new Promise((r) => setTimeout(r, 1000));
  } while (!beenden && !einmal);
  await prisma.$disconnect();
  log("Worker beendet");
}

main().catch(async (fehler) => {
  console.error(fehler);
  await prisma.$disconnect().catch(() => {});
  process.exit(1);
});
