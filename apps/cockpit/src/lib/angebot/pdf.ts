import "server-only";
import { PDFDocument, type PDFFont, type PDFPage, StandardFonts, rgb } from "pdf-lib";
import { centZuEuro } from "@/lib/auftrag/geld";
import { auftragNummer } from "@/lib/auftrag/status";
import { type Position, angebotSummen, datumText, mengeText, positionSumme, positionenLesen } from "./angebot";
import { prisma } from "@/lib/db";
import { type Firma, firmendatenLaden } from "./firma";

// Angebot als A4-PDF, angelehnt an DIN 5008 (Anschrift passt ins Fenster eines DL-Umschlags).
// Standardschrift Helvetica: kennt äöüß und €, Sonderzeichen außerhalb davon werden ersetzt.

export type AngebotDaten = {
  nummer: string;
  kunde: string;
  kundeAdresse: string | null;
  datum: Date;
  gueltigBis: Date;
  mwstSatz: number | null;
  positionen: Position[];
  einleitung: string | null;
  schluss: string | null;
  auftragId: number | null;
};

const MM = 72 / 25.4;
const BREITE = 210 * MM;
const HOEHE = 297 * MM;
const LINKS = 25 * MM;
const RECHTS = BREITE - 20 * MM;
const FUSS_OBEN = 30 * MM; // Unterkante des Inhalts
const SCHWARZ = rgb(0.1, 0.09, 0.08);
const GRAU = rgb(0.42, 0.4, 0.37);
const LINIE = rgb(0.82, 0.8, 0.77);
const GOLD = rgb(0.72, 0.54, 0.23);

/** Zeichen, die Helvetica (WinAnsi) nicht kann (Emojis, Häkchen …), weglassen – sonst bricht pdf-lib ab. */
function sauber(text: string, font: PDFFont) {
  return Array.from(text.replace(/\t/g, "  ").replace(/\r/g, ""))
    .map((z) => {
      if (z === "\n") return z;
      try {
        font.encodeText(z);
        return z;
      } catch {
        return z === "→" ? "->" : "";
      }
    })
    .join("");
}

/** Text in Zeilen umbrechen, die höchstens `breite` breit sind. */
function umbrechen(text: string, font: PDFFont, groesse: number, breite: number) {
  const zeilen: string[] = [];
  for (const absatz of sauber(text, font).split("\n")) {
    let zeile = "";
    for (const wort of absatz.split(" ")) {
      const probe = zeile ? `${zeile} ${wort}` : wort;
      if (font.widthOfTextAtSize(probe, groesse) <= breite) {
        zeile = probe;
        continue;
      }
      if (zeile) zeilen.push(zeile);
      // Sehr lange Wörter (URLs) hart trennen
      zeile = wort;
      while (font.widthOfTextAtSize(zeile, groesse) > breite && zeile.length > 1) {
        let n = zeile.length - 1;
        while (n > 1 && font.widthOfTextAtSize(zeile.slice(0, n), groesse) > breite) n--;
        zeilen.push(zeile.slice(0, n));
        zeile = zeile.slice(n);
      }
    }
    zeilen.push(zeile);
  }
  return zeilen;
}

export async function angebotPdf(a: AngebotDaten, firma: Firma) {
  const doc = await PDFDocument.create();
  doc.setTitle(`Angebot ${a.nummer}`);
  doc.setAuthor(firma.name);
  doc.setCreator("Gravaix Cockpit");
  doc.setLanguage("de-DE");
  const normal = await doc.embedFont(StandardFonts.Helvetica);
  const fett = await doc.embedFont(StandardFonts.HelveticaBold);

  const seiten: PDFPage[] = [];
  let seite!: PDFPage;
  let y = 0;

  const text = (t: string, x: number, yy: number, o: { font?: PDFFont; groesse?: number; farbe?: typeof SCHWARZ; rechts?: boolean } = {}) => {
    const font = o.font ?? normal;
    const groesse = o.groesse ?? 10;
    const s = sauber(t, font);
    const xx = o.rechts ? x - font.widthOfTextAtSize(s, groesse) : x;
    seite.drawText(s, { x: xx, y: yy, size: groesse, font, color: o.farbe ?? SCHWARZ });
  };
  const linie = (y0: number, farbe = LINIE, dicke = 0.6) =>
    seite.drawLine({ start: { x: LINKS, y: y0 }, end: { x: RECHTS, y: y0 }, thickness: dicke, color: farbe });

  const neueSeite = () => {
    seite = doc.addPage([BREITE, HOEHE]);
    seiten.push(seite);
    // Kopf auf jeder Seite
    text(firma.name, LINKS, HOEHE - 20 * MM, { font: fett, groesse: 15 });
    seite.drawRectangle({ x: LINKS, y: HOEHE - 23 * MM, width: 18 * MM, height: 1.2, color: GOLD });
    y = HOEHE - 32 * MM;
  };

  /** Platz prüfen, sonst neue Seite (mit kurzem Hinweis oben). */
  const platz = (hoehe: number) => {
    if (y - hoehe >= FUSS_OBEN) return false;
    neueSeite();
    text(`Angebot ${a.nummer} – Fortsetzung`, LINKS, y, { groesse: 9, farbe: GRAU });
    y -= 8 * MM;
    return true;
  };

  neueSeite();

  // Kontakt rechts oben
  const kontakt = [firma.strasse, firma.plzOrt, firma.telefon && `Tel. ${firma.telefon}`, firma.email, firma.web].filter(Boolean);
  kontakt.forEach((z, i) => text(z, RECHTS, HOEHE - 16 * MM - i * 11, { groesse: 8.5, farbe: GRAU, rechts: true }));

  // Absenderzeile und Anschrift (Fenster: 45 mm von oben, 20 mm von links)
  const absender = [firma.name, firma.strasse, firma.plzOrt].filter(Boolean).join(" · ");
  text(absender, 20 * MM, HOEHE - 50 * MM, { groesse: 7, farbe: GRAU });
  const anschrift = [a.kunde, ...(a.kundeAdresse ?? "").split("\n")].map((z) => z.trim()).filter(Boolean).slice(0, 6);
  anschrift.forEach((z, i) => text(z, 20 * MM, HOEHE - 57 * MM - i * 13, { groesse: 10 }));

  // Angebotsdaten rechts neben der Anschrift
  const info: [string, string][] = [
    ["Angebot-Nr.", a.nummer],
    ["Datum", datumText(a.datum)],
    ["Gültig bis", datumText(a.gueltigBis)],
  ];
  if (a.auftragId) info.push(["Ihr Vorgang", auftragNummer(a.auftragId)]);
  info.forEach(([k, v], i) => {
    const yy = HOEHE - 57 * MM - i * 13;
    text(k, RECHTS - 38 * MM, yy, { groesse: 9, farbe: GRAU });
    text(v, RECHTS, yy, { groesse: 9, rechts: true });
  });

  y = HOEHE - 103 * MM;
  text(`Angebot ${a.nummer}`, LINKS, y, { font: fett, groesse: 14 });
  y -= 10 * MM;

  const absatz = (inhalt: string) => {
    for (const z of umbrechen(inhalt, normal, 10, RECHTS - LINKS)) {
      platz(14);
      if (z) text(z, LINKS, y);
      y -= 14;
    }
  };

  if (a.einleitung) {
    absatz(a.einleitung);
    y -= 4 * MM;
  }

  // Tabelle
  const SP = { pos: LINKS, text: LINKS + 10 * MM, menge: RECHTS - 62 * MM, einzel: RECHTS - 28 * MM, gesamt: RECHTS };
  const textBreite = SP.menge - 14 * MM - SP.text;
  const kopf = () => {
    text("Pos.", SP.pos, y, { font: fett, groesse: 9 });
    text("Beschreibung", SP.text, y, { font: fett, groesse: 9 });
    text("Menge", SP.menge, y, { font: fett, groesse: 9, rechts: true });
    text("Einzelpreis", SP.einzel, y, { font: fett, groesse: 9, rechts: true });
    text("Gesamt", SP.gesamt, y, { font: fett, groesse: 9, rechts: true });
    y -= 6;
    linie(y, SCHWARZ, 0.8);
    y -= 14;
  };
  platz(40);
  kopf();
  a.positionen.forEach((p, i) => {
    const zeilen = umbrechen(p.text, normal, 10, textBreite);
    // Kurze Positionen nicht über zwei Seiten verteilen
    if (platz(Math.min(zeilen.length, 6) * 13 + 8)) kopf();
    text(String(i + 1), SP.pos, y, { groesse: 10 });
    text(mengeText(p.menge), SP.menge, y, { rechts: true });
    text(centZuEuro(p.einzelCent), SP.einzel, y, { rechts: true });
    text(centZuEuro(positionSumme(p)), SP.gesamt, y, { rechts: true });
    zeilen.forEach((z, j) => {
      if (j > 0 && platz(13)) kopf();
      text(z, SP.text, y);
      y -= 13;
    });
    y -= 3;
    linie(y + 8);
    y -= 4;
  });

  // Summen
  const s = angebotSummen(a.positionen, a.mwstSatz);
  platz(70);
  y -= 4;
  const summe = (k: string, v: string, f = normal) => {
    text(k, SP.einzel - 4 * MM, y, { font: f, rechts: true });
    text(v, SP.gesamt, y, { font: f, rechts: true });
    y -= 15;
  };
  if (a.mwstSatz === null) {
    summe("Gesamtbetrag", centZuEuro(s.brutto), fett);
    y -= 2;
    absatz("Gemäß § 19 UStG wird keine Umsatzsteuer berechnet.");
  } else {
    summe("Summe netto", centZuEuro(s.netto));
    summe(`zzgl. ${a.mwstSatz} % MwSt.`, centZuEuro(s.mwst));
    seite.drawLine({ start: { x: SP.einzel - 40 * MM, y: y + 11 }, end: { x: RECHTS, y: y + 11 }, thickness: 0.8, color: SCHWARZ });
    summe("Gesamtbetrag", centZuEuro(s.brutto), fett);
  }
  y -= 4 * MM;

  absatz(`Dieses Angebot ist gültig bis zum ${datumText(a.gueltigBis)}.`);
  if (a.schluss) {
    y -= 3 * MM;
    absatz(a.schluss);
  }

  // Fußzeile auf jeder Seite
  const spalten = [
    [firma.name, firma.inhaber && `Inhaber: ${firma.inhaber}`, firma.strasse, firma.plzOrt],
    [firma.telefon && `Tel. ${firma.telefon}`, firma.email, firma.web],
    [firma.bank, firma.iban && `IBAN ${firma.iban}`, firma.bic && `BIC ${firma.bic}`, firma.steuernummer && `St.-Nr. ${firma.steuernummer}`, firma.ustId && `USt-IdNr. ${firma.ustId}`],
  ].map((sp) => sp.filter(Boolean) as string[]);
  const spaltenBreite = (RECHTS - LINKS) / 3;
  seiten.forEach((sei, n) => {
    seite = sei;
    linie(24 * MM);
    spalten.forEach((sp, i) => sp.slice(0, 5).forEach((z, j) => text(z, LINKS + i * spaltenBreite, 20 * MM - j * 9, { groesse: 7, farbe: GRAU })));
    if (seiten.length > 1) text(`Seite ${n + 1} von ${seiten.length}`, RECHTS, 25.5 * MM, { groesse: 7, farbe: GRAU, rechts: true });
  });

  return doc.save();
}

/** Angebot aus der Datenbank als PDF samt Dateiname; null, wenn es das Angebot nicht gibt. */
export async function angebotAlsPdf(id: number) {
  const a = await prisma.angebot.findUnique({ where: { id } });
  if (!a) return null;
  const inhalt = await angebotPdf({ ...a, positionen: positionenLesen(a.positionen) }, await firmendatenLaden());
  return { name: `Angebot-${a.nummer}.pdf`, inhalt, nummer: a.nummer };
}
