import "server-only";
import { ABGESCHLOSSEN } from "@/lib/auftrag/status";
import { prisma } from "@/lib/db";
import { heute, tagPlus } from "@/lib/kalender/zeit";
import { datumText } from "./angebot";

// Angebote nachfassen: offene Angebote ohne Rückmeldung nach NACHFASSEN_TAGE Tagen.
// Nach MAX_ERINNERUNGEN Erinnerungen wird statt einer weiteren Mail „abhaken“ vorgeschlagen.

export const NACHFASSEN_TAGE = 7;
export const MAX_ERINNERUNGEN = 2;
const TAG_MS = 86_400_000;

type Kontakt = { datum: Date; createdAt: Date; gesendetAm: Date | null; nachgefasstAm: Date | null };

/** Wann zuletzt etwas an den Kunden ging (bzw. das Angebot entstand). */
export function letzterKontakt(a: Kontakt) {
  return a.nachgefasstAm ?? a.gesendetAm ?? a.createdAt;
}

export type FaelligesAngebot = {
  id: number;
  nummer: string;
  kunde: string;
  tage: number;
  /** schon MAX_ERINNERUNGEN-mal erinnert → abhaken statt erneut schreiben */
  abhaken: boolean;
  hinweis: string;
  dringend: boolean;
};

export async function faelligeAngebote(): Promise<FaelligesAngebot[]> {
  const grenze = new Date(Date.now() - NACHFASSEN_TAGE * TAG_MS);
  const tag = heute();
  const bald = new Date(`${tagPlus(tag, 3)}T00:00:00Z`);
  const heuteDatum = new Date(`${tag}T00:00:00Z`);
  const offen = await prisma.angebot.findMany({
    where: {
      status: "OFFEN",
      OR: [{ auftragId: null }, { auftrag: { status: { notIn: ABGESCHLOSSEN } } }],
    },
    orderBy: { id: "asc" },
    select: { id: true, nummer: true, kunde: true, datum: true, gueltigBis: true, createdAt: true, gesendetAm: true, nachgefasstAm: true, nachgefasst: true },
  });
  return offen
    .filter((a) => letzterKontakt(a) < grenze)
    .map((a) => {
      const tage = Math.floor((Date.now() - letzterKontakt(a).getTime()) / TAG_MS);
      const abgelaufen = a.gueltigBis < heuteDatum;
      const laeuftAb = !abgelaufen && a.gueltigBis <= bald;
      const hinweis = abgelaufen
        ? `abgelaufen am ${datumText(a.gueltigBis)}`
        : laeuftAb
          ? `läuft am ${datumText(a.gueltigBis)} ab`
          : a.nachgefasst > 0
            ? `${a.nachgefasst}× erinnert, seit ${tage} Tagen still`
            : `seit ${tage} Tagen ohne Antwort`;
      return { id: a.id, nummer: a.nummer, kunde: a.kunde, tage, abhaken: a.nachgefasst >= MAX_ERINNERUNGEN || abgelaufen, hinweis, dringend: laeuftAb };
    });
}

/** Tage seit dem letzten Kontakt. */
export function tageOhneAntwort(a: Kontakt) {
  return Math.floor((Date.now() - letzterKontakt(a).getTime()) / TAG_MS);
}
