import { prisma } from "@/lib/db";
import { anhangLaden, mailFinden } from "@/lib/mail/imap";
import { getSession } from "@/lib/session";

/** PDF eines Belegs direkt aus dem Postfach – auch wenn die Mail inzwischen verschoben wurde. */
export async function GET(_request: Request, { params }: RouteContext<"/api/belege/[id]">) {
  const session = await getSession();
  if (!session?.user.twoFactorEnabled) return new Response("Nicht angemeldet", { status: 401 });

  const id = Number((await params).id);
  const beleg = Number.isInteger(id) && id > 0 ? await prisma.beleg.findUnique({ where: { id } }) : null;
  if (!beleg) return new Response("Beleg nicht gefunden", { status: 404 });

  let ort = { pfad: beleg.ordner, uid: beleg.uid };
  if (beleg.mailId.startsWith("<")) {
    const gefunden = await mailFinden(beleg.mailId, ort);
    if (!gefunden) return new Response("Die Mail liegt nicht mehr im Postfach.", { status: 404 });
    if (gefunden.pfad !== ort.pfad || gefunden.uid !== ort.uid) {
      await prisma.beleg.updateMany({ where: { mailId: beleg.mailId }, data: { ordner: gefunden.pfad, uid: gefunden.uid } });
      ort = gefunden;
    }
  }

  const anhang = await anhangLaden(ort.pfad, ort.uid, beleg.anhangNr);
  if (!anhang) return new Response("Anhang nicht gefunden", { status: 404 });
  return new Response(new Uint8Array(anhang.inhalt), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(beleg.dateiname)}`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}
