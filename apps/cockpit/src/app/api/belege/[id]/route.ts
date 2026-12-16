import { belegDatei } from "@/lib/belege/datei";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/session";

/** PDF eines Belegs direkt aus dem Postfach – auch wenn die Mail inzwischen verschoben wurde. */
export async function GET(_request: Request, { params }: RouteContext<"/api/belege/[id]">) {
  const session = await getSession();
  if (!session?.user.twoFactorEnabled) return new Response("Nicht angemeldet", { status: 401 });

  const id = Number((await params).id);
  const beleg = Number.isInteger(id) && id > 0 ? await prisma.beleg.findUnique({ where: { id } }) : null;
  if (!beleg) return new Response("Beleg nicht gefunden", { status: 404 });

  const datei = await belegDatei(beleg);
  if ("fehlt" in datei) return new Response(datei.fehlt, { status: 404 });
  return new Response(new Uint8Array(datei.inhalt), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(beleg.dateiname)}`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}
