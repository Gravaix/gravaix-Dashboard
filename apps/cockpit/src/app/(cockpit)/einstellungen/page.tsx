import type { Metadata } from "next";
import { FirmaFormular } from "@/components/angebot/firma-formular";
import { PageHeader } from "@/components/page-header";
import { firmendatenLaden } from "@/lib/angebot/firma";

export const metadata: Metadata = { title: "Einstellungen" };

export default async function EinstellungenPage() {
  const firma = await firmendatenLaden();
  return (
    <>
      <PageHeader title="Einstellungen" description="Firmendaten für Briefkopf und Fußzeile der Angebote" />
      <FirmaFormular werte={firma} />
    </>
  );
}
