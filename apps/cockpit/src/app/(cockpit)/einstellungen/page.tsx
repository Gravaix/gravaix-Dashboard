import type { Metadata } from "next";
import Link from "next/link";
import { FirmaFormular } from "@/components/angebot/firma-formular";
import { PageHeader } from "@/components/page-header";
import { firmendatenLaden } from "@/lib/angebot/firma";

export const metadata: Metadata = { title: "Einstellungen" };

export default async function EinstellungenPage() {
  const firma = await firmendatenLaden();
  return (
    <>
      <PageHeader title="Einstellungen" description="Firmendaten für Briefkopf und Fußzeile der Angebote" />
      <p className="-mt-3 mb-6 text-sm">
        <Link href="/preise" className="text-muted-foreground underline underline-offset-2 hover:text-foreground">
          Preisliste und Mengenrabatte bearbeiten →
        </Link>
      </p>
      <FirmaFormular werte={firma} />
    </>
  );
}
