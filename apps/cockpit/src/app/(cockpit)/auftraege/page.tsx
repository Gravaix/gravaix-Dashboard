import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { AuftragKarte } from "@/components/auftrag/auftrag-karte";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { ABGESCHLOSSEN, auftragNummer, SPALTEN } from "@/lib/auftrag/status";
import { prisma } from "@/lib/db";

export const metadata: Metadata = { title: "Aufträge" };

// Von „Erledigt“ nur die letzten paar zeigen, sonst wird die Spalte endlos.
const ERLEDIGT_ANZAHL = 15;
const ABGESAGT_ANZAHL = 20;

export default async function AuftraegePage() {
  const [offen, erledigt, abgesagt] = await Promise.all([
    prisma.auftrag.findMany({
      where: { status: { notIn: ABGESCHLOSSEN } },
      // Dringendes zuerst: nach Deadline, Aufträge ohne Deadline danach
      orderBy: [{ deadline: { sort: "asc", nulls: "last" } }, { createdAt: "asc" }],
    }),
    prisma.auftrag.findMany({
      where: { status: "ERLEDIGT" },
      orderBy: { erledigtAm: { sort: "desc", nulls: "last" } },
      take: ERLEDIGT_ANZAHL,
    }),
    prisma.auftrag.findMany({
      where: { status: "ABGESAGT" },
      orderBy: { updatedAt: "desc" },
      take: ABGESAGT_ANZAHL,
      select: { id: true, titel: true, kunde: true },
    }),
  ]);
  const alle = [...offen, ...erledigt];

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <PageHeader title="Aufträge" description={`${offen.length} offen`} />
        <Button nativeButton={false} render={<Link href="/auftraege/neu" />}>
          <Plus />
          Neuer Auftrag
        </Button>
      </div>

      {/* Am Handy nebeneinander zum Wischen, am Mac fünf Spalten */}
      <div className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-4 md:mx-0 md:grid md:grid-cols-5 md:overflow-visible md:px-0">
        {SPALTEN.map((spalte) => {
          const karten = alle.filter((a) => a.status === spalte.status);
          return (
            <section key={spalte.status} className="w-[78%] shrink-0 snap-start rounded-xl bg-muted/50 p-2 md:w-auto">
              <h2 className="flex items-center justify-between px-1.5 pt-1 pb-2 text-sm font-semibold">
                {spalte.name}
                <span className="text-xs font-normal text-muted-foreground tabular-nums">{karten.length}</span>
              </h2>
              {karten.length === 0 ? (
                <p className="px-1.5 pb-2 text-xs text-muted-foreground">Leer</p>
              ) : (
                <ul className="grid gap-2">
                  {karten.map((a) => (
                    <AuftragKarte key={a.id} auftrag={a} />
                  ))}
                </ul>
              )}
              {spalte.status === "ERLEDIGT" && karten.length === ERLEDIGT_ANZAHL && (
                <p className="px-1.5 pt-2 text-xs text-muted-foreground">Die letzten {ERLEDIGT_ANZAHL}.</p>
              )}
            </section>
          );
        })}
      </div>

      {abgesagt.length > 0 && (
        <details className="mt-2 rounded-xl bg-muted/50 p-3 text-sm">
          <summary className="cursor-pointer font-medium">
            Abgesagt <span className="font-normal text-muted-foreground">(die letzten {abgesagt.length})</span>
          </summary>
          <ul className="mt-2 grid gap-1">
            {abgesagt.map((a) => (
              <li key={a.id}>
                <Link href={`/auftraege/${a.id}`} className="-mx-2 flex min-w-0 gap-2 rounded-lg px-2 py-1 hover:bg-muted">
                  <span className="shrink-0 text-xs text-muted-foreground tabular-nums">{auftragNummer(a.id)}</span>
                  <span className="truncate">
                    {a.titel} <span className="text-muted-foreground">· {a.kunde}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </details>
      )}
    </>
  );
}
