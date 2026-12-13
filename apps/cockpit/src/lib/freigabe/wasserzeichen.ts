import "server-only";
import { PDFDocument, StandardFonts, degrees, rgb } from "pdf-lib";
import sharp from "sharp";
import { WASSERZEICHEN_BREITE, WASSERZEICHEN_PFAD } from "./wasserzeichen-pfad";

const MAX_PX = 1600;

/** Schräg wiederholtes „GRAVAIX · VORSCHAU“ als SVG in Bildgröße (als Pfad, ohne Schriftdatei). */
function muster(breite: number, hoehe: number) {
  const schrift = Math.max(14, Math.round(Math.min(breite, hoehe) / 14));
  const skala = schrift / 100;
  const schrittX = WASSERZEICHEN_BREITE * skala + schrift * 2;
  const schrittY = schrift * 4;
  const zeilen: string[] = [];
  // Großzügig über den Rand hinaus, damit nach dem Drehen alles bedeckt ist
  for (let y = -hoehe, i = 0; y < hoehe * 2; y += schrittY, i++) {
    const versatz = (i % 2) * (schrittX / 2);
    for (let x = -breite; x < breite * 2; x += schrittX) {
      zeilen.push(`<use href="#w" transform="translate(${(x + versatz).toFixed(1)} ${y.toFixed(1)}) scale(${skala.toFixed(4)})"/>`);
    }
  }
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${breite}" height="${hoehe}">` +
      `<defs><path id="w" d="${WASSERZEICHEN_PFAD}"/></defs>` +
      `<g transform="rotate(-30 ${breite / 2} ${hoehe / 2})" fill="#ffffff" fill-opacity="0.5" stroke="#000000" stroke-opacity="0.35" stroke-width="${(2.2).toFixed(1)}" vector-effect="non-scaling-stroke">` +
      zeilen.join("") +
      `</g></svg>`,
  );
}

/** Bild oder SVG → JPEG (max. 1600 px) mit Wasserzeichen. SVG wird dabei zu einem Bild – Skripte o. Ä. fallen weg. */
export async function bildMitWasserzeichen(inhalt: Uint8Array, typ: string): Promise<Buffer> {
  const svg = /svg/i.test(typ);
  const basis = await sharp(inhalt, { failOn: "none", ...(svg ? { density: 200 } : {}) })
    .rotate()
    .resize(MAX_PX, MAX_PX, { fit: "inside", withoutEnlargement: !svg })
    .flatten({ background: "#ffffff" })
    .toBuffer({ resolveWithObject: true });
  const { width, height } = basis.info;
  return sharp(basis.data)
    .composite([{ input: muster(width, height), top: 0, left: 0 }])
    .jpeg({ quality: 82, mozjpeg: true })
    .toBuffer();
}

/** PDF mit Wasserzeichen auf jeder Seite (liegt über dem Inhalt). */
export async function pdfMitWasserzeichen(inhalt: Uint8Array): Promise<Uint8Array> {
  const pdf = await PDFDocument.load(inhalt, { ignoreEncryption: true });
  const schrift = await pdf.embedFont(StandardFonts.HelveticaBold);
  const text = "GRAVAIX - VORSCHAU"; // Standardschrift kennt keinen Mittelpunkt
  for (const seite of pdf.getPages()) {
    const { width, height } = seite.getSize();
    const groesse = Math.max(12, Math.min(width, height) / 14);
    const breite = schrift.widthOfTextAtSize(text, groesse);
    for (let y = -height; y < height * 2; y += groesse * 4) {
      for (let x = -width; x < width * 2; x += breite + groesse * 3) {
        seite.drawText(text, { x, y, size: groesse, font: schrift, color: rgb(0.45, 0.45, 0.45), opacity: 0.3, rotate: degrees(30) });
      }
    }
  }
  pdf.setTitle("Gravurvorschau");
  return pdf.save();
}
