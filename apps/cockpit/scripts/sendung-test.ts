// Prüft die Erkennung von Sendungen in Mails: npx tsx scripts/sendung-test.ts
import { ankunftFinden, sendungenFinden, statusFinden, absenderAusText, ereignisSatz, namenSaeubern, parteienFinden } from "../src/lib/sendung/erkennen";

let fehler = 0;
function gleich(name: string, ist: unknown, soll: unknown) {
  const a = JSON.stringify(ist), b = JSON.stringify(soll);
  if (a !== b) { fehler++; console.log(`✗ ${name}\n   ist:  ${a}\n   soll: ${b}`); } else console.log(`✓ ${name}`);
}
const mo = new Date("2026-12-14T09:00:00+01:00"); // Montag

gleich("DHL Link", sendungenFinden("", '<a href="https://www.dhl.de/de/privatkunden/pakete-empfangen/verfolgen.html?lang=de&amp;idc=00340434161234567890">Verfolgen</a>').map((f) => [f.dienst, f.nummer]), [["DHL", "00340434161234567890"]]);
gleich("DPD Link", sendungenFinden("Paket verfolgen: https://tracking.dpd.de/status/de_DE/parcel/01234567890123").map((f) => [f.dienst, f.nummer]), [["DPD", "01234567890123"]]);
gleich("GLS Link", sendungenFinden("", '<a href="https://gls-group.eu/DE/de/paketverfolgung?match=ZK3X9QPA">x</a>').map((f) => [f.dienst, f.nummer]), [["GLS", "ZK3X9QPA"]]);
gleich("Hermes Link", sendungenFinden("https://www.myhermes.de/empfangen/sendungsverfolgung/sendungsinformation#H1003453212345678901").map((f) => [f.dienst, f.nummer]), [["HERMES", "H1003453212345678901"]]);
gleich("UPS ohne Beschriftung", sendungenFinden("Ihre Sendung 1Z999AA10123456784 ist unterwegs").map((f) => [f.dienst, f.nummer]), [["UPS", "1Z999AA10123456784"]]);
gleich("Beschriftet + DHL-Hinweis", sendungenFinden("Ihre Bestellung 4711-2026 wurde an DHL übergeben.\nSendungsnummer: 0034 0434 1612 3456 7890").map((f) => [f.dienst, f.nummer]), [["DHL", "00340434161234567890"]]);
gleich("Nummer mit Text dahinter", sendungenFinden("DHL Sendungsnummer: 00340434161234567890 Zustellung am Mittwoch").map((f) => [f.dienst, f.nummer]), [["DHL", "00340434161234567890"]]);
gleich("Hermes-Nummer mit Hinweis", sendungenFinden("Hermes Sendungsnummer 12345678901234 ist auf dem Weg").map((f) => [f.dienst, f.nummer]), [["HERMES", "12345678901234"]]);
gleich("Bestellnummer wird nicht erkannt", sendungenFinden("Bestellnummer: 302-1234567-1234567, Rechnungsnummer 2026-0042"), []);
gleich("Trackingnummer DPD per Absender", sendungenFinden("Trackingnummer: 05123456789012", "", "Makito <versand@makito.es> via DPD").map((f) => [f.dienst, f.nummer]), [["DPD", "05123456789012"]]);
gleich("Amazon TBA", sendungenFinden("Sendungsnummer TBA312345678901").map((f) => [f.dienst, f.nummer]), [["AMAZON", "TBA312345678901"]]);

gleich("Ankunft Datum", ankunftFinden("Voraussichtliche Zustellung: Mittwoch, 16.12.2026 zwischen 10:00 und 14:00 Uhr", mo), { ankunft: "2026-12-16" });
gleich("Ankunft Monatsname ohne Jahr", ankunftFinden("Ihre Lieferung erfolgt voraussichtlich am 17. Dezember.", mo), { ankunft: "2026-12-17" });
gleich("Ankunft heute", ankunftFinden("Gute Nachrichten: Ihr Paket kommt heute zwischen 13:30 und 15:30 Uhr.", mo), { ankunft: "2026-12-14" });
gleich("Ankunft Wochentag", ankunftFinden("Zustellung voraussichtlich am Donnerstag", mo), { ankunft: "2026-12-17" });
gleich("Ankunft Zeitfenster", ankunftFinden("Lieferung voraussichtlich zwischen dem 16.12. und 18.12.", mo), { ankunft: "2026-12-16", bis: "2026-12-18" });
gleich("Jahreswechsel", ankunftFinden("Voraussichtliche Zustellung am 2.1.", new Date("2026-12-30T10:00:00Z")), { ankunft: "2027-01-02" });
gleich("Bestelldatum zählt nicht", ankunftFinden("Bestelldatum: 10.12.2026. Vielen Dank!", mo), null);

gleich("Status zugestellt", statusFinden("Ihr DHL Paket wurde zugestellt", ""), "ZUGESTELLT");
gleich("Status wird heute zugestellt", statusFinden("Ihr Paket kommt heute", "Ihr Paket wird heute zugestellt."), "HEUTE");
gleich("Status Problem", statusFinden("Zustellversuch", "Wir konnten Ihr Paket leider nicht zustellen. Ihr Paket konnte nicht zugestellt werden."), "PROBLEM");
gleich("Status abholbereit", statusFinden("Ihr Paket liegt zur Abholung bereit", ""), "ABHOLBEREIT");
gleich("Status versandt", statusFinden("Ihre Bestellung wurde versandt", ""), "UNTERWEGS");
gleich("Status wird zugestellt (Zukunft)", statusFinden("Ankündigung", "Ihr Paket wird voraussichtlich am Mittwoch zugestellt."), "ANGEKUENDIGT");
gleich("Shop vor „kann“", absenderAusText("Ihr Paket von Lasershop24 kann im PaketShop abgeholt werden."), "Lasershop24");
gleich("Shop im Text", absenderAusText("Ihr Paket von Makito Promotions ist unterwegs"), "Makito Promotions");

gleich("Name Support", namenSaeubern("Relaxdays Support"), "Relaxdays");
gleich("Name Marktplatz", namenSaeubern("Kaufland Marktplatz"), "Kaufland");
gleich("Name via", namenSaeubern("Lasershop24 via Amazon"), "Lasershop24");
gleich("Name bleibt", namenSaeubern("Makito"), "Makito");
gleich("Name nur Service bleibt", namenSaeubern("Service"), "Service");

const gls = "Hallo Celiano,\n\nDas Paket wurde durch GLS übernommen.\nPaketnummer: 20142458042\n\nAbsender:\nPanex Smart SCM GmbH\nVollhöfner Weiden 17\n21129 Hamburg, DE\n\nEmpfänger:\nCeliano Brunkartz\nMusterstr. 1\n52078 Aachen\n\nImpressum unter https://gls-group.eu";
gleich("Satz übernommen", ereignisSatz("Ihr GLS Paket", gls, "UNTERWEGS"), "Das Paket wurde durch GLS übernommen.");
gleich("Satz Standard", ereignisSatz("Info", "Hallo, danke für Ihren Einkauf bei uns.", "ZUGESTELLT"), "Paket wurde zugestellt");
gleich("Satz aus Betreff", ereignisSatz("Ihr Paket wurde zugestellt", "", "ZUGESTELLT"), "Ihr Paket wurde zugestellt");
gleich("Parteien", parteienFinden(gls), { absender: { name: "Panex Smart SCM GmbH", adresse: "Vollhöfner Weiden 17, 21129 Hamburg, DE" }, empfaenger: { name: "Celiano Brunkartz", adresse: "Musterstr. 1, 52078 Aachen" } });
gleich("Absender in einer Zeile", parteienFinden("Absender: Makito Promotions\nIhr Paket kommt bald").absender, { name: "Makito Promotions" });
gleich("Keine Parteien", parteienFinden("Ihr Paket ist unterwegs."), {});

console.log(fehler ? `\n${fehler} Fehler` : "\nAlles ok");
process.exit(fehler ? 1 : 0);
