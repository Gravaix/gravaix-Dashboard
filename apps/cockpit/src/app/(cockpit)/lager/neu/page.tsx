import type { Metadata } from "next";
import { artikelSpeichern } from "@/app/(cockpit)/lager/actions";
import { ArtikelFormular } from "@/components/lager/artikel-formular";
import { PageHeader } from "@/components/page-header";

export const metadata: Metadata = { title: "Neuer Lagerartikel" };

export default function NeuerArtikelPage() {
  return (
    <>
      <PageHeader title="Neuer Lagerartikel" />
      <ArtikelFormular
        aktion={artikelSpeichern}
        werte={{ name: "", kategorie: "ROHLING", einheit: "Stück", bestand: "", mindestbestand: "", lieferant: "", bestellLink: "", notiz: "" }}
      />
    </>
  );
}
