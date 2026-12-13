import "server-only";
import ICAL from "ical.js";
import { finde, verbinden } from "@/lib/kalender/caldav";
import { KALENDER } from "@/lib/kalender/liste";
import { berlinTeile, heute, tagPlus } from "@/lib/kalender/zeit";
import { kurzfassung, tagesplan } from "@/lib/tagesplan";

// Jeden Morgen ein einziger Eintrag „Gravaix heute“ im Kalender „Termine“ – mit
// Erinnerung um 7:30 Uhr, damit das iPhone Bescheid gibt. Es gibt immer nur diesen
// einen Eintrag (Datei „gravaix-tagesplan.ics“), er wird jeden Tag ersetzt.
// Ist nichts zu tun, verschwindet er.

const DATEI = "gravaix-tagesplan.ics";
/** Ab dieser Stunde (Berliner Zeit) wird der Tagesplan geschrieben. */
export const TAGESPLAN_AB_STUNDE = 6;

function ics(tag: string, titel: string, text: string) {
  const vcal = new ICAL.Component("vcalendar");
  vcal.updatePropertyWithValue("prodid", "-//Gravaix//Cockpit//DE");
  vcal.updatePropertyWithValue("version", "2.0");
  const v = new ICAL.Component("vevent");
  const jetzt = ICAL.Time.fromJSDate(new Date(), true);
  v.updatePropertyWithValue("uid", "gravaix-tagesplan@cockpit.gravaix.de");
  v.updatePropertyWithValue("dtstamp", jetzt);
  v.updatePropertyWithValue("last-modified", jetzt);
  v.updatePropertyWithValue("summary", titel);
  v.updatePropertyWithValue("dtstart", ICAL.Time.fromDateString(tag));
  v.updatePropertyWithValue("dtend", ICAL.Time.fromDateString(tagPlus(tag, 1)));
  v.updatePropertyWithValue("transp", "TRANSPARENT");
  v.updatePropertyWithValue("description", text);
  v.updatePropertyWithValue("url", `${(process.env.BETTER_AUTH_URL || "https://cockpit.gravaix.de").replace(/\/$/, "")}/`);
  const alarm = new ICAL.Component("valarm");
  alarm.updatePropertyWithValue("action", "DISPLAY");
  alarm.updatePropertyWithValue("description", titel);
  alarm.updatePropertyWithValue("trigger", ICAL.Duration.fromString("PT7H30M")); // 7:30 Uhr am Tag selbst
  v.addSubcomponent(alarm);
  vcal.addSubcomponent(v);
  return vcal.toString();
}

/** Einmal am Tag (ab 6 Uhr): Eintrag für heute schreiben. Läuft öfter, tut dann aber nichts. */
export async function tagesplanEintragen(): Promise<string> {
  const tag = heute();
  if (berlinTeile(new Date()).stunde < TAGESPLAN_AB_STUNDE) return "noch zu früh";

  const client = await verbinden();
  const cal = finde(await client.fetchCalendars(), KALENDER.find((k) => k.slug === "termine")!);
  if (!cal) return "Kalender „Termine“ fehlt";
  const vorhanden = (await client.fetchCalendarObjects({ calendar: cal })).find((o) => o.url.replace(/\/$/, "").endsWith(`/${DATEI}`));
  const stempel = `DTSTART;VALUE=DATE:${tag.replaceAll("-", "")}`;
  if (typeof vorhanden?.data === "string" && vorhanden.data.includes(stempel)) return "heute schon eingetragen";

  const punkte = await tagesplan();
  if (!punkte.length) {
    if (vorhanden) await client.deleteCalendarObject({ calendarObject: { url: vorhanden.url } });
    return "nichts zu tun – kein Eintrag";
  }
  const titel = `Gravaix heute: ${kurzfassung(punkte)}`;
  const text = [...punkte.map((p) => `${p.dringend ? "‼️ " : "• "}${p.text}`), "", "Alles Weitere im Cockpit."].join("\n");
  const antwort = await client.updateCalendarObject({
    calendarObject: { url: vorhanden?.url ?? new URL(DATEI, cal.url.replace(/\/?$/, "/")).href, data: ics(tag, titel, text) },
  });
  if (!antwort.ok) throw new Error(`Tagesplan ließ sich nicht eintragen (${antwort.status})`);
  return `${punkte.length} Punkte eingetragen`;
}
