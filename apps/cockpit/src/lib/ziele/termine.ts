import "server-only";
import { createHash } from "node:crypto";
import ICAL from "ical.js";
import type { PlanTermin } from "@/generated/prisma/client";
import { centZuEuro, centZuEuroRund } from "@/lib/auftrag/geld";
import { prisma } from "@/lib/db";
import { finde, verbinden } from "@/lib/kalender/caldav";
import { KALENDER } from "@/lib/kalender/liste";
import { tagPlus } from "@/lib/kalender/zeit";
import { ART_NAME } from "@/lib/ziele/termin-arten";

// Termine aus dem Geschäftsplan als ganztägige Einträge im Kalender „Termine“.
// Das Cockpit verwaltet nur seine eigenen Dateien („gravaix-plan-<id>.ics“) –
// alles andere in „Termine“ bleibt unangetastet. Erledigte Termine verschwinden aus dem Kalender.

const PRAEFIX = "gravaix-plan-";

function planId(datei: string) {
  const treffer = new RegExp(`^${PRAEFIX}(\\d+)\\.ics$`).exec(datei);
  return treffer ? Number(treffer[1]) : null;
}

function tagVonDatum(d: Date) {
  return d.toISOString().slice(0, 10);
}

/** Fingerabdruck – nur bei Änderungen wird neu geschrieben. */
function stand(t: PlanTermin) {
  const roh = JSON.stringify([1, t.titel, t.art, t.betragCent, t.notiz, tagVonDatum(t.datum)]);
  return createHash("sha256").update(roh).digest("hex").slice(0, 16);
}

function titelMitBetrag(t: PlanTermin) {
  if (t.betragCent === null) return t.titel;
  return `${t.titel} (${t.betragCent % 100 ? centZuEuro(t.betragCent) : centZuEuroRund(t.betragCent)})`;
}

function terminIcs(t: PlanTermin) {
  const tag = tagVonDatum(t.datum);
  const vcal = new ICAL.Component("vcalendar");
  vcal.updatePropertyWithValue("prodid", "-//Gravaix//Cockpit//DE");
  vcal.updatePropertyWithValue("version", "2.0");
  const v = new ICAL.Component("vevent");
  const jetzt = ICAL.Time.fromJSDate(new Date(), true);
  v.updatePropertyWithValue("uid", `${PRAEFIX}${t.id}@cockpit.gravaix.de`);
  v.updatePropertyWithValue("dtstamp", jetzt);
  v.updatePropertyWithValue("last-modified", jetzt);
  v.updatePropertyWithValue("summary", `${ART_NAME[t.art]}: ${titelMitBetrag(t)}`);
  v.updatePropertyWithValue("dtstart", ICAL.Time.fromDateString(tag));
  v.updatePropertyWithValue("dtend", ICAL.Time.fromDateString(tagPlus(tag, 1)));
  v.updatePropertyWithValue("transp", "TRANSPARENT");
  v.updatePropertyWithValue(
    "description",
    [...(t.notiz ? [t.notiz, ""] : []), "Aus dem Geschäftsplan – wird im Cockpit unter Ziele → Termine gepflegt."].join("\n"),
  );
  v.updatePropertyWithValue("url", `${(process.env.BETTER_AUTH_URL || "https://cockpit.gravaix.de").replace(/\/$/, "")}/ziele/termine`);
  v.updatePropertyWithValue("x-gravaix-stand", stand(t));

  // Erinnerungen: eine Woche vorher und am Vortag, jeweils 9 Uhr
  for (const [vorher, text] of [
    ["-P6DT15H", `In einer Woche: ${t.titel}`],
    ["-PT15H", `Morgen: ${t.titel}`],
  ]) {
    const alarm = new ICAL.Component("valarm");
    alarm.updatePropertyWithValue("action", "DISPLAY");
    alarm.updatePropertyWithValue("description", text);
    alarm.updatePropertyWithValue("trigger", ICAL.Duration.fromString(vorher));
    v.addSubcomponent(alarm);
  }

  vcal.addSubcomponent(v);
  return vcal.toString();
}

function dateiName(url: string) {
  return decodeURIComponent(url.replace(/\/$/, "").split("/").pop() ?? "");
}

/** Kalender „Termine“ mit den offenen Plan-Terminen abgleichen. */
export async function planTermineAbgleichen() {
  const client = await verbinden();
  const cal = finde(await client.fetchCalendars(), KALENDER.find((k) => k.slug === "termine")!);
  if (!cal) return { eingetragen: 0, entfernt: 0, fehlt: true };

  const termine = await prisma.planTermin.findMany({ where: { erledigt: false } });
  const vorhanden = new Map<number, { url: string; data: string }>();
  for (const o of await client.fetchCalendarObjects({ calendar: cal })) {
    const id = planId(dateiName(o.url));
    if (id !== null) vorhanden.set(id, { url: o.url, data: typeof o.data === "string" ? o.data : "" });
  }

  let eingetragen = 0;
  let entfernt = 0;
  const basis = cal.url.replace(/\/?$/, "/");
  for (const t of termine) {
    const alt = vorhanden.get(t.id);
    vorhanden.delete(t.id);
    if (alt?.data.includes(`X-GRAVAIX-STAND:${stand(t)}`)) continue;
    const antwort = await client.updateCalendarObject({
      calendarObject: { url: alt?.url ?? new URL(`${PRAEFIX}${t.id}.ics`, basis).href, data: terminIcs(t) },
    });
    if (!antwort.ok) throw new Error(`Termin „${t.titel}“ ließ sich nicht eintragen (${antwort.status})`);
    eingetragen++;
  }
  for (const { url } of vorhanden.values()) {
    const antwort = await client.deleteCalendarObject({ calendarObject: { url } });
    if (!antwort.ok && antwort.status !== 404) throw new Error(`Alter Termin ließ sich nicht entfernen (${antwort.status})`);
    entfernt++;
  }
  return { eingetragen, entfernt, fehlt: false };
}

/** Nach jeder Änderung: abgleichen, aber ein Kalenderproblem darf das Speichern nie verhindern. */
export async function planTermineNachziehen() {
  try {
    await planTermineAbgleichen();
  } catch (fehler) {
    console.error("Plan-Termine im Kalender:", fehler);
  }
}

/** Überfällige (nicht erledigte) und die nächsten offenen Termine. */
export async function naechsteTermine(heute: string, anzahl: number) {
  const grenze = new Date(`${heute}T00:00:00Z`);
  const [ueberfaellig, kommend] = await Promise.all([
    prisma.planTermin.findMany({ where: { erledigt: false, datum: { lt: grenze } }, orderBy: [{ datum: "asc" }, { id: "asc" }] }),
    prisma.planTermin.findMany({ where: { erledigt: false, datum: { gte: grenze } }, orderBy: [{ datum: "asc" }, { id: "asc" }], take: anzahl }),
  ]);
  return { ueberfaellig, kommend };
}
