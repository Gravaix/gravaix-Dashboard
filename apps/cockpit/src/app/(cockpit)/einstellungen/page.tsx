import type { Metadata } from "next";
import Link from "next/link";
import { FirmaFormular } from "@/components/angebot/firma-formular";
import { PageHeader } from "@/components/page-header";
import { KalkulationFormular } from "@/components/preis/kalkulation-formular";
import { firmendatenLaden } from "@/lib/angebot/firma";
import { kalkulationLaden } from "@/lib/preis/kalkulation-laden";

export const metadata: Metadata = { title: "Einstellungen" };

export default async function EinstellungenPage() {
  const [firma, kalk] = await Promise.all([firmendatenLaden(), kalkulationLaden()]);
  return (
    <>
      <PageHeader title="Einstellungen" description="Firmendaten für die Angebote und dein Stundensatz für den Preisrechner" />
      <p className="-mt-3 mb-6 text-sm">
        <Link href="/preise" className="text-muted-foreground underline underline-offset-2 hover:text-foreground">
          Preisliste und Mengenrabatte bearbeiten →
        </Link>
      </p>
      <FirmaFormular werte={firma} />
      <div className="mt-8">
        <KalkulationFormular werte={kalk} />
      </div>
    </>
  );
}
