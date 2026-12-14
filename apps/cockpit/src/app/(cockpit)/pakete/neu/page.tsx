import type { Metadata } from "next";
import { ChevronLeft } from "lucide-react";
import { KopfLink } from "@/components/liste";
import { PageHeader } from "@/components/page-header";
import { SendungFormular } from "@/components/sendung/sendung-formular";
import { ABGESCHLOSSEN, auftragNummer } from "@/lib/auftrag/status";
import { prisma } from "@/lib/db";

export const metadata: Metadata = { title: "Paket eintragen" };

export default async function PaketNeuPage({ searchParams }: PageProps<"/pakete/neu">) {
  const sp = await searchParams;
  const auftragId = Number(sp.auftrag) || undefined;
  const auftraege = await prisma.auftrag.findMany({
    where: { OR: [{ status: { notIn: ABGESCHLOSSEN } }, ...(auftragId ? [{ id: auftragId }] : [])] },
    orderBy: { id: "desc" },
    select: { id: true, titel: true, kunde: true },
    take: 100,
  });
  const richtung = sp.richtung === "AUSGEHEND" || auftragId ? "AUSGEHEND" : "EINGEHEND";
  return (
    <>
      <PageHeader title="Paket eintragen" description="Meist nicht nötig – der Worker findet Sendungsnummern in deinen Mails selbst.">
        <KopfLink href={auftragId ? `/auftraege/${auftragId}` : "/pakete"}>
          <span className="-ml-2 inline-flex items-center">
            <ChevronLeft className="size-6" strokeWidth={2.4} />
            {auftragId ? "Auftrag" : "Pakete"}
          </span>
        </KopfLink>
        <span className="flex-1" />
      </PageHeader>
      <SendungFormular
        richtung={richtung}
        auftragId={auftragId}
        auftraege={auftraege.map((a) => ({ id: a.id, text: `${auftragNummer(a.id)} ${a.titel} (${a.kunde})` }))}
      />
    </>
  );
}
