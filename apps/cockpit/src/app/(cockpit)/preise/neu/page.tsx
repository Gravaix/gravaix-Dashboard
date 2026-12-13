import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { PreisFormular } from "@/components/preis/preis-formular";

export const metadata: Metadata = { title: "Neuer Posten" };

export default function NeuerPreisPage() {
  return (
    <>
      <PageHeader title="Neuer Posten" />
      <PreisFormular werte={{ name: "", art: "ROHLING", preis: "", einkauf: "", einmalig: false, minuten: "", notiz: "" }} />
    </>
  );
}
