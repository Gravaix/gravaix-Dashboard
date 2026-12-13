import "server-only";
import sharp from "sharp";

/** Rasterbilder, die sharp lesen kann (HEIC wandelt das iPhone beim Hochladen meist schon in JPEG um). */
export const RASTERBILD = /^image\/(png|jpe?g|webp|gif|tiff|avif)$/i;

const VORSCHAU_PX = 480;
const FOTO_PX = 2400;

/** Kleines Vorschaubild als JPEG; null, wenn das Bild nicht lesbar ist. */
export async function vorschauErstellen(inhalt: Uint8Array, typ: string): Promise<Uint8Array<ArrayBuffer> | null> {
  if (!RASTERBILD.test(typ)) return null;
  try {
    const buf = await sharp(inhalt, { failOn: "none" })
      .rotate() // Handy-Fotos nach EXIF drehen
      .resize(VORSCHAU_PX, VORSCHAU_PX, { fit: "inside", withoutEnlargement: true })
      .flatten({ background: "#ffffff" }) // transparente PNG-Logos auf Weiß
      .jpeg({ quality: 78, mozjpeg: true })
      .toBuffer();
    return new Uint8Array(buf);
  } catch {
    return null;
  }
}

/**
 * Foto vom fertigen Stück: gedreht, auf max. 2400 px verkleinert, als JPEG, ohne Standortdaten.
 * Gibt null zurück, wenn das Bild nicht lesbar ist – dann wird das Original gespeichert.
 */
export async function fotoVerkleinern(inhalt: Uint8Array, typ: string): Promise<Uint8Array<ArrayBuffer> | null> {
  if (!RASTERBILD.test(typ)) return null;
  try {
    const buf = await sharp(inhalt, { failOn: "none" })
      .rotate()
      .resize(FOTO_PX, FOTO_PX, { fit: "inside", withoutEnlargement: true })
      .flatten({ background: "#ffffff" })
      .jpeg({ quality: 85, mozjpeg: true }) // ohne withMetadata(): EXIF/GPS fällt weg
      .toBuffer();
    return new Uint8Array(buf);
  } catch {
    return null;
  }
}

/** „IMG_1234.HEIC“ → „IMG_1234.jpg“ */
export function alsJpgName(name: string) {
  return name.replace(/\.[^.]{1,5}$/, "") + ".jpg";
}
