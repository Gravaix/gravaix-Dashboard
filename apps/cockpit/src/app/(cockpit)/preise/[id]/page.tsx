import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/page-header";
import { PreisFormular } from "@/components/preis/preis-formular";
import { centZuEingabe } from "@/lib/auftrag/geld";
import { prisma } from "@/lib/db";

export const metadata: Metadata = { title: "Preis" };

export default async function PreisPage({ params }: PageProps<"/preise/[id]">) {
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id < 1) notFound();
  const p = await prisma.preis.findUnique({ where: { id } });
  if (!p) notFound();
  return (
    <>
      <PageHeader title={p.name} description={p.notiz === "Beispielpreis" ? "Beispielpreis – beim Speichern wird die Markierung entfernt." : undefined} />
      <PreisFormular
        werte={{
          id: p.id,
          name: p.name,
          art: p.art,
          preis: centZuEingabe(p.preisCent),
          einkauf: centZuEingabe(p.einkaufCent),
          einmalig: p.einmalig,
          minuten: p.minuten === null ? "" : p.minuten.toLocaleString("de-DE"),
          // Die Beispiel-Markierung fällt beim ersten Speichern weg
          notiz: p.notiz === "Beispielpreis" ? "" : (p.notiz ?? ""),
        }}
      />
    </>
  );
}
