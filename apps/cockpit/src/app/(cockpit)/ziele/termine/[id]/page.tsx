import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { terminSpeichern } from "@/app/(cockpit)/ziele/actions";
import { PageHeader } from "@/components/page-header";
import { TerminFormular } from "@/components/ziele/termin-formular";
import { TerminLoeschen } from "@/components/ziele/termin-loeschen";
import { centZuEingabe } from "@/lib/auftrag/geld";
import { prisma } from "@/lib/db";

export const metadata: Metadata = { title: "Termin bearbeiten" };

export default async function TerminBearbeitenPage({ params }: PageProps<"/ziele/termine/[id]">) {
  const id = Number((await params).id);
  const t = Number.isInteger(id) && id > 0 ? await prisma.planTermin.findUnique({ where: { id } }) : null;
  if (!t) notFound();

  return (
    <>
      <PageHeader title="Termin bearbeiten" description={t.titel} />
      <TerminFormular
        aktion={terminSpeichern}
        werte={{
          id: t.id,
          datum: t.datum.toISOString().slice(0, 10),
          titel: t.titel,
          art: t.art,
          betrag: t.betragCent ? centZuEingabe(t.betragCent) : "",
          notiz: t.notiz ?? "",
        }}
      />
      <TerminLoeschen id={t.id} titel={t.titel} />
    </>
  );
}
