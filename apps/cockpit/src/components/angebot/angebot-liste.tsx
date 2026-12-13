import Link from "next/link";
import { FileText, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Marke } from "@/components/ton";
import { ANGEBOT_STATUS, angebotSummen, datumText, positionenLesen } from "@/lib/angebot/angebot";
import type { AngebotStatus } from "@/generated/prisma/client";
import { centZuEuro } from "@/lib/auftrag/geld";

type Eintrag = { id: number; nummer: string; datum: Date; gueltigBis: Date; mwstSatz: number | null; positionen: unknown; status: AngebotStatus };

/** Angebote zu einem Auftrag, mit Knopf für ein neues. */
export function AngebotListe({ auftragId, angebote }: { auftragId: number; angebote: Eintrag[] }) {
  return (
    <section id="angebote" className="mt-10 grid max-w-2xl scroll-mt-20 gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold">Angebote</h2>
        <Button variant="outline" nativeButton={false} render={<Link href={`/auftraege/${auftragId}/angebot/neu`} />}>
          <Plus /> Neues Angebot
        </Button>
      </div>
      {angebote.length === 0 ? (
        <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">Noch kein Angebot – „Neues Angebot“ übernimmt Kunde, Produkt und Preis aus dem Auftrag.</p>
      ) : (
        <ul className="divide-y divide-border overflow-hidden rounded-2xl bg-card ring-1 ring-border">
          {angebote.map((a) => (
            <li key={a.id} className="flex items-center gap-3 px-3 py-2.5">
              <Link href={`/angebote/${a.id}`} className="flex min-w-0 flex-1 items-center gap-3 hover:text-brand">
                <FileText className="size-4 shrink-0 text-brand" />
                <span className="min-w-0">
                  <span className="block text-sm font-medium">{a.nummer}</span>
                  <span className="block text-xs text-muted-foreground">
                    {datumText(a.datum)} · gültig bis {datumText(a.gueltigBis)}
                  </span>
                </span>
              </Link>
              <Marke ton={ANGEBOT_STATUS[a.status].ton} className="hidden sm:inline-flex">
                {ANGEBOT_STATUS[a.status].name}
              </Marke>
              <span className="text-sm font-semibold tabular-nums">{centZuEuro(angebotSummen(positionenLesen(a.positionen), a.mwstSatz).brutto)}</span>
              <a href={`/api/angebote/${a.id}`} target="_blank" rel="noopener" className="rounded-md px-2 py-1 text-xs font-medium text-brand hover:bg-muted">
                PDF
              </a>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
