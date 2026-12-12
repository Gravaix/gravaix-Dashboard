import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { terminSpeichern } from "@/app/(cockpit)/ziele/actions";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { TerminFormular } from "@/components/ziele/termin-formular";
import { TerminListe } from "@/components/ziele/termin-liste";
import { prisma } from "@/lib/db";
import { heute as heuteTag } from "@/lib/kalender/zeit";

export const metadata: Metadata = { title: "Termine & Meilensteine" };

export default async function TerminePage() {
  const heute = heuteTag();
  const termine = await prisma.planTermin.findMany({ orderBy: [{ datum: "asc" }, { id: "asc" }] });
  const offen = termine.filter((t) => !t.erledigt);
  const erledigt = termine.filter((t) => t.erledigt);

  return (
    <>
      <PageHeader
        title="Termine & Meilensteine"
        description="Zahlungen und Prüfpunkte aus dem Geschäftsplan. Offene Termine stehen automatisch in deinem Kalender „Termine“ – mit Erinnerung eine Woche und einen Tag vorher."
      />
      <Button variant="ghost" size="sm" className="mb-3" nativeButton={false} render={<Link href="/ziele" />}>
        <ArrowLeft /> Zu den Zielen
      </Button>

      <section className="mb-8 rounded-xl border bg-card px-4 py-2">
        {offen.length ? <TerminListe termine={offen} heute={heute} bearbeiten /> : <p className="py-3 text-sm text-muted-foreground">Keine offenen Termine.</p>}
      </section>

      <h2 className="mb-3 text-base font-semibold">Neuer Termin</h2>
      <TerminFormular aktion={terminSpeichern} werte={{ datum: "", titel: "", art: "ERINNERUNG", betrag: "", notiz: "" }} />

      {erledigt.length > 0 && (
        <details className="mt-8">
          <summary className="cursor-pointer text-sm font-medium text-muted-foreground">Erledigt ({erledigt.length})</summary>
          <div className="mt-2 rounded-xl border bg-card px-4 py-2">
            <TerminListe termine={erledigt} heute={heute} bearbeiten />
          </div>
        </details>
      )}
    </>
  );
}
