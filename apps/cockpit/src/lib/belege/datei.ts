import "server-only";
import { prisma } from "@/lib/db";
import { anhangLaden, mailFinden } from "@/lib/mail/imap";

type Ort = { mailId: string; anhangNr: number; ordner: string; uid: number };

/** PDF eines Belegs aus dem Postfach holen – auch wenn die Mail inzwischen verschoben wurde. */
export async function belegDatei(beleg: Ort): Promise<{ inhalt: Uint8Array } | { fehlt: string }> {
  let ort = { pfad: beleg.ordner, uid: beleg.uid };
  if (beleg.mailId.startsWith("<")) {
    const gefunden = await mailFinden(beleg.mailId, ort);
    if (!gefunden) return { fehlt: "Die Mail liegt nicht mehr im Postfach." };
    if (gefunden.pfad !== ort.pfad || gefunden.uid !== ort.uid) {
      await prisma.beleg.updateMany({ where: { mailId: beleg.mailId }, data: { ordner: gefunden.pfad, uid: gefunden.uid } });
      ort = gefunden;
    }
  }
  const anhang = await anhangLaden(ort.pfad, ort.uid, beleg.anhangNr);
  return anhang ? { inhalt: anhang.inhalt } : { fehlt: "Anhang nicht gefunden" };
}
