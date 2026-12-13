import type { Metadata } from "next";
import Link from "next/link";
import { BellRing } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Marke } from "@/components/ton";
import { ANGEBOT_STATUS, angebotSummen, datumText, positionenLesen } from "@/lib/angebot/angebot";
import { NACHFASSEN_TAGE, tageOhneAntwort } from "@/lib/angebot/nachfassen";
import { centZuEuro, centZuEuroRund } from "@/lib/auftrag/geld";
import { ABGESCHLOSSEN } from "@/lib/auftrag/status";
import { prisma } from "@/lib/db";
import { cn } from "@/lib/utils";
import type { AngebotStatus } from "@/generated/prisma/client";

export const metadata: Metadata = { title: "Angebote" };

const FILTER: { wert: string; name: string }[] = [
  { wert: "OFFEN", name: "Offen" },
  { wert: "ANGENOMMEN", name: "Angenommen" },
  { wert: "ABGELEHNT", name: "Abgelehnt" },
  { wert: "alle", name: "Alle" },
];

export default async function AngebotePage({ searchParams }: PageProps<"/angebote">) {
  const params = await searchParams;
  const filter = FILTER.some((f) => f.wert === params.status) ? String(params.status) : "OFFEN";
  const alle = await prisma.angebot.findMany({
    orderBy: { id: "desc" },
    select: { id: true, nummer: true, kunde: true, datum: true, createdAt: true, mwstSatz: true, positionen: true, status: true, gesendetAm: true, nachgefasstAm: true, auftrag: { select: { status: true } } },
  });
  const zeilen = alle
    .filter((a) => filter === "alle" || a.status === filter)
    .map((a) => ({ ...a, summe: angebotSummen(positionenLesen(a.positionen), a.mwstSatz).brutto }));

  // Kennzahlen über alle Angebote
  const summe = (s: AngebotStatus) => alle.filter((a) => a.status === s).reduce((x, a) => x + angebotSummen(positionenLesen(a.positionen), a.mwstSatz).brutto, 0);
  const angenommen = alle.filter((a) => a.status === "ANGENOMMEN").length;
  const entschieden = angenommen + alle.filter((a) => a.status === "ABGELEHNT").length;
  const kacheln = [
    { name: "Offen", wert: centZuEuroRund(summe("OFFEN")) },
    { name: "Angenommen", wert: centZuEuroRund(summe("ANGENOMMEN")) },
    { name: "Annahmequote", wert: entschieden ? `${Math.round((angenommen / entschieden) * 100)} %` : "–" },
    { name: "Angebote", wert: String(alle.length) },
  ];

  return (
    <>
      <PageHeader title="Angebote" description="Neue Angebote schreibst du im jeweiligen Auftrag." />
      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        {kacheln.map((k) => (
          <div key={k.name} className="rounded-2xl bg-card p-4 ring-1 ring-border">
            <p className="text-xs text-muted-foreground">{k.name}</p>
            <p className="mt-1 text-lg font-semibold tabular-nums">{k.wert}</p>
          </div>
        ))}
      </div>

      <nav className="mb-4 flex flex-wrap gap-2" aria-label="Filter">
        {FILTER.map((f) => (
          <Link
            key={f.wert}
            href={f.wert === "OFFEN" ? "/angebote" : `/angebote?status=${f.wert}`}
            aria-current={filter === f.wert ? "page" : undefined}
            className={cn(
              "rounded-full px-3 py-1.5 text-sm ring-1 ring-border",
              filter === f.wert ? "bg-brand text-brand-foreground ring-brand" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {f.name}
          </Link>
        ))}
      </nav>

      {zeilen.length === 0 ? (
        <p className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">Keine Angebote in dieser Ansicht.</p>
      ) : (
        <ul className="divide-y divide-border overflow-hidden rounded-2xl bg-card ring-1 ring-border">
          {zeilen.map((a) => {
            const tage = tageOhneAntwort(a);
            // wie in „Heute zu tun“: nur solange der Auftrag nicht erledigt oder abgesagt ist
            const faellig = a.status === "OFFEN" && tage >= NACHFASSEN_TAGE && !(a.auftrag && ABGESCHLOSSEN.includes(a.auftrag.status));
            return (
              <li key={a.id}>
                <Link href={`/angebote/${a.id}`} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-3 py-3 hover:bg-muted/50 md:px-4">
                  <span className="min-w-0">
                    <span className="flex items-center gap-2">
                      <span className="text-sm font-medium">{a.nummer}</span>
                      <Marke ton={ANGEBOT_STATUS[a.status].ton}>{ANGEBOT_STATUS[a.status].name}</Marke>
                      {faellig && (
                        <span className="inline-flex items-center gap-1 text-xs text-ton-gold">
                          <BellRing className="size-3.5" /> nachfassen
                        </span>
                      )}
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {a.kunde} · {datumText(a.datum)}
                      {a.gesendetAm ? "" : " · nicht gesendet"}
                    </span>
                  </span>
                  <span className="text-sm font-semibold tabular-nums">{centZuEuro(a.summe)}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
