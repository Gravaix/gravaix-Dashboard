import "server-only";
import sharp from "sharp";

const MAX_PX = 1600;

/** Bild oder SVG → JPEG (max. 1600 px) für die Kundenseite. SVG wird dabei zu einem Bild – Skripte o. Ä. fallen weg. */
export async function vorschauBild(inhalt: Uint8Array, typ: string): Promise<Buffer> {
  const svg = /svg/i.test(typ);
  return sharp(inhalt, { failOn: "none", ...(svg ? { density: 200 } : {}) })
    .rotate()
    .resize(MAX_PX, MAX_PX, { fit: "inside", withoutEnlargement: !svg })
    .flatten({ background: "#ffffff" })
    .jpeg({ quality: 88, mozjpeg: true })
    .toBuffer();
}
