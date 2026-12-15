import { revalidatePath } from "next/cache";
import { FOTO_FEHLER } from "@/lib/datei-typen";
import { alsJpgName, fotoVerkleinern, vorschauErstellen } from "@/lib/datei/bild";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/session";

const MAX_DATEI = 25 * 1024 * 1024; // 25 MB pro Datei
const MAX_GESAMT = 60 * 1024 * 1024; // 60 MB pro Upload
const MAX_ANZAHL = 10;

/**
 * Dateien zu einem Auftrag hochladen (Formular mit <input type="file" name="dateien" multiple>).
 * Feld „art“: FOTO = Foto vom fertigen Stück (wird verkleinert), sonst Gravurdatei/Vorlage (bleibt unverändert).
 */
export async function POST(request: Request, { params }: RouteContext<"/api/auftraege/[id]/dateien">) {
  const session = await getSession();
  if (!session?.user.twoFactorEnabled) return new Response("Nicht angemeldet", { status: 401 });

  const id = Number((await params).id);
  if (!Number.isInteger(id) || id < 1) return new Response("Ungültiger Auftrag", { status: 400 });
  // Nur der Pfad, keine ganze Adresse: Hinter Caddy steht in request.url „localhost:3000“,
  // damit landete der Browser nach dem Hochladen auf einer Fehlerseite.
  const zurueck = (extra: Record<string, string>) =>
    new Response(null, {
      status: 303,
      headers: { Location: `/auftraege/${id}?${new URLSearchParams(extra)}#${extra.foto ? "fotos" : "dateien"}` },
    });

  if (Number(request.headers.get("content-length") ?? 0) > MAX_GESAMT + 1024 * 1024) {
    return zurueck({ fehler: "Zu groß: höchstens 60 MB auf einmal." });
  }
  if (!(await prisma.auftrag.count({ where: { id } }))) return new Response("Auftrag nicht gefunden", { status: 404 });

  const form = await request.formData();
  const art = form.get("art") === "FOTO" ? "FOTO" : "VORLAGE";
  const dateien = form.getAll("dateien").filter((d): d is File => d instanceof File && d.size > 0);
  if (dateien.length === 0) return zurueck({ fehler: "Keine Datei ausgewählt." });
  if (dateien.length > MAX_ANZAHL) return zurueck({ fehler: `Höchstens ${MAX_ANZAHL} Dateien auf einmal.` });
  const zuGross = dateien.find((d) => d.size > MAX_DATEI);
  if (zuGross) return zurueck({ fehler: `„${zuGross.name}“ ist größer als 25 MB.` });

  if (art === "FOTO" && dateien.some((d) => !d.type.startsWith("image/"))) return zurueck({ fehler: FOTO_FEHLER, foto: "1" });

  for (const d of dateien) {
    let inhalt = new Uint8Array(await d.arrayBuffer());
    let typ = d.type || "application/octet-stream";
    let name = d.name.slice(0, 255) || "datei";
    if (art === "FOTO") {
      const klein = await fotoVerkleinern(inhalt, typ);
      if (klein) {
        inhalt = klein;
        typ = "image/jpeg";
        name = alsJpgName(name);
      }
    }
    await prisma.auftragDatei.create({
      data: { auftragId: id, art, name, typ, groesse: inhalt.byteLength, inhalt, vorschau: await vorschauErstellen(inhalt, typ) },
    });
  }
  revalidatePath(`/auftraege/${id}`);
  revalidatePath("/galerie");
  return zurueck({ hochgeladen: String(dateien.length), ...(art === "FOTO" ? { foto: "1" } : {}) });
}
