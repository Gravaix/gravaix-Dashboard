import type { Metadata } from "next";
import { KundeFormular } from "@/components/kunde/kunde-formular";
import { PageHeader } from "@/components/page-header";

export const metadata: Metadata = { title: "Neuer Kunde" };

export default function NeuerKundePage() {
  return (
    <>
      <PageHeader title="Neuer Kunde" description="Kunden entstehen auch automatisch, wenn du einen Auftrag anlegst." />
      <div className="max-w-2xl">
        <KundeFormular werte={{ name: "", ansprechpartner: "", email: "", telefon: "", anschrift: "", notizen: "" }} />
      </div>
    </>
  );
}
