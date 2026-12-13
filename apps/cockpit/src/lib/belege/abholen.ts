import "server-only";
import { prisma } from "@/lib/db";
import { belegeSuchen } from "@/lib/mail/imap";

// Rechnungs-PDFs aus dem Postfach in die Liste „Belege für Lexware“ übernehmen.
// Läuft alle paar Minuten im Worker (und auf Knopfdruck im Cockpit). Das Postfach
// wird dabei nur gelesen – nichts wird verschoben, markiert oder gelöscht.

/** So weit zurück wird jedes Mal gesucht. Ältere Rechnungen sind in der Regel schon in Lexware. */
export const BELEGE_TAGE = 30;

export async function belegeAbholen() {
  const seit = new Date(Date.now() - BELEGE_TAGE * 86_400_000);
  const bekannt = new Set((await prisma.beleg.findMany({ select: { mailId: true }, distinct: ["mailId"] })).map((b) => b.mailId));
  const funde = await belegeSuchen(seit, bekannt);

  let neu = 0;
  for (const f of funde) {
    if (!f.neu) {
      // Mail wurde vielleicht verschoben (z. B. vom Posteingang nach „4 Rechnungen“) – Ort nachziehen.
      await prisma.beleg.updateMany({ where: { mailId: f.mailId, NOT: { ordner: f.ordner, uid: f.uid } }, data: { ordner: f.ordner, uid: f.uid } });
      continue;
    }
    for (const a of f.neu.anhaenge) {
      const angelegt = await prisma.beleg.createMany({
        data: [
          {
            mailId: f.mailId,
            anhangNr: a.nr,
            dateiname: a.dateiname.slice(0, 200),
            groesse: a.groesse,
            absender: f.neu.absender,
            betreff: f.neu.betreff,
            datum: f.neu.datum,
            ordner: f.ordner,
            uid: f.uid,
          },
        ],
        skipDuplicates: true,
      });
      neu += angelegt.count;
    }
  }
  return { geprueft: funde.length, neu };
}
