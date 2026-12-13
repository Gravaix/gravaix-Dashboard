import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AngebotFormular, type PositionEingabe } from "@/components/angebot/angebot-formular";
import { FirmaHinweis } from "@/components/angebot/firma-hinweis";
import { PageHeader } from "@/components/page-header";
import { EINLEITUNG_STANDARD, GUELTIG_TAGE, schlussStandard, tagPlus } from "@/lib/angebot/angebot";
import { firmaUnvollstaendig, firmendatenLaden } from "@/lib/angebot/firma";
import { centZuEingabe } from "@/lib/auftrag/geld";
import { auftragNummer } from "@/lib/auftrag/status";
import { heuteTag, satzZuText } from "@/lib/auftrag/steuer";
import { prisma } from "@/lib/db";
import { preislisteFuerAngebot } from "@/lib/preis/liste";

export const metadata: Metadata = { title: "Neues Angebot" };

export default async function NeuesAngebotPage({ params }: PageProps<"/auftraege/[id]/angebot/neu">) {
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id < 1) notFound();
  const [a, firma] = await Promise.all([prisma.auftrag.findUnique({ where: { id }, include: { kundeKartei: { select: { anschrift: true, ansprechpartner: true } } } }), firmendatenLaden()]);
  if (!a) notFound();
  const preisliste = await preislisteFuerAngebot();

  // Erste Position aus dem Auftrag. Geht der Gesamtpreis nicht glatt durch die Menge auf, als Pauschale.
  const beschreibung = [a.produkt || a.titel, a.gravur && `Gravur: ${a.gravur}`].filter(Boolean).join("\n");
  const menge = a.menge && a.menge > 0 ? a.menge : 1;
  let position: PositionEingabe;
  if (a.preisCent === null) position = { text: beschreibung, menge: String(menge), einzel: "" };
  else if (a.preisCent % menge === 0) position = { text: beschreibung, menge: String(menge), einzel: centZuEingabe(a.preisCent / menge) };
  else position = { text: `${menge} × ${beschreibung}`, menge: "1", einzel: centZuEingabe(a.preisCent) };

  const heute = heuteTag();
  // MwSt.-Satz kommt aus dem Auftrag – der richtet sich nach dem Liefertag.

  return (
    <>
      <PageHeader title="Neues Angebot" description={`Zu ${auftragNummer(a.id)} · ${a.titel}`} />
      {firmaUnvollstaendig(firma) && <FirmaHinweis />}
      <AngebotFormular
        preisliste={preisliste}
        abbrechen={`/auftraege/${a.id}`}
        werte={{
          auftragId: a.id,
          kunde: a.kunde,
          kundeAdresse: [a.kundeKartei?.ansprechpartner && `z. Hd. ${a.kundeKartei.ansprechpartner}`, a.kundeKartei?.anschrift]
            .filter(Boolean)
            .join("\n"),
          datum: heute,
          gueltigBis: tagPlus(heute, GUELTIG_TAGE),
          steuer: satzZuText(a.mwstSatz),
          positionen: [position],
          einleitung: EINLEITUNG_STANDARD,
          schluss: schlussStandard(firma.inhaber || firma.name),
        }}
      />
    </>
  );
}
