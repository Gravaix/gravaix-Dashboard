import { prisma } from "@/lib/db";
import { FREIGABE_TYP } from "@/lib/freigabe/freigabe";
import { vorschauBild } from "@/lib/freigabe/vorschau";

// Öffentlich (ohne Login): Vorschau-Datei einer Gravurfreigabe. Bilder und SVGs gehen als JPEG raus, PDFs unverändert.
// Erreichbar nur über den geheimen Link-Code und nur für die Dateien, die Celiano für diese Freigabe gewählt hat.

const KOPF = {
  "X-Content-Type-Options": "nosniff",
  "X-Robots-Tag": "noindex, nofollow",
  "Cache-Control": "private, max-age=300",
};

export async function GET(_request: Request, { params }: RouteContext<"/api/f/[token]/[dateiId]">) {
  const { token, dateiId } = await params;
  const id = Number(dateiId);
  const nichtDa = () => new Response("Nicht gefunden", { status: 404 });
  if (!/^[A-Za-z0-9_-]{20,64}$/.test(token) || !Number.isInteger(id) || id < 1) return nichtDa();

  const f = await prisma.freigabe.findUnique({ where: { token }, select: { auftragId: true, version: true, dateiIds: true, status: true } });
  if (!f || f.status === "ERSETZT" || !f.dateiIds.includes(id)) return nichtDa();
  if (await prisma.freigabe.count({ where: { auftragId: f.auftragId, version: { gt: f.version } } })) return nichtDa();
  const d = await prisma.auftragDatei.findFirst({ where: { id, auftragId: f.auftragId }, select: { typ: true, inhalt: true } });
  if (!d || !FREIGABE_TYP.test(d.typ)) return nichtDa();

  try {
    if (d.typ === "application/pdf") {
      return new Response(new Uint8Array(d.inhalt), {
        headers: { ...KOPF, "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="Gravurvorschau.pdf"` },
      });
    }
    const bild = await vorschauBild(d.inhalt, d.typ);
    return new Response(new Uint8Array(bild), {
      headers: { ...KOPF, "Content-Type": "image/jpeg", "Content-Disposition": `inline; filename="Gravurvorschau.jpg"` },
    });
  } catch {
    return new Response("Vorschau nicht verfügbar", { status: 415 });
  }
}
