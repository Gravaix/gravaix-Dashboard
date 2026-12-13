import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, ExternalLink, Plus } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { SchnellBuchen } from "@/components/lager/schnell-buchen";
import { Button } from "@/components/ui/button";
import { prisma } from "@/lib/db";
import { KATEGORIEN, nachbestellen } from "@/lib/lager/kategorien";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Lager" };

export default async function LagerPage({ searchParams }: PageProps<"/lager">) {
  const params = await searchParams;
  const archiv = params.archiv === "1";
  const artikel = await prisma.lagerArtikel.findMany({ where: { archiviert: archiv }, orderBy: [{ name: "asc" }] });
  const knapp = artikel.filter(nachbestellen);

  return (
    <>
      <PageHeader title="Lager" description="Rohlinge, Verpackung und Ersatzteile – mit Warnung, wenn der Mindestbestand erreicht ist." />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <nav className="flex gap-1" aria-label="Ansicht">
          <Link href="/lager" aria-current={!archiv ? "page" : undefined} className="rounded-lg px-3 py-1.5 text-sm font-medium text-muted-foreground hover:bg-muted aria-[current=page]:bg-muted aria-[current=page]:text-foreground">
            Aktuell
          </Link>
          <Link href="/lager?archiv=1" aria-current={archiv ? "page" : undefined} className="rounded-lg px-3 py-1.5 text-sm font-medium text-muted-foreground hover:bg-muted aria-[current=page]:bg-muted aria-[current=page]:text-foreground">
            Archiv
          </Link>
        </nav>
        <Button size="sm" nativeButton={false} render={<Link href="/lager/neu" />}>
          <Plus /> Neuer Artikel
        </Button>
      </div>

      {!archiv && knapp.length > 0 && (
        <section className="mb-6 rounded-xl border border-destructive/30 bg-destructive/5 p-4">
          <h2 className="mb-2 flex items-center gap-2 text-sm font-medium text-destructive">
            <AlertTriangle className="size-4" /> Nachbestellen ({knapp.length})
          </h2>
          <ul className="grid gap-1 text-sm">
            {knapp.map((a) => (
              <li key={a.id} className="flex flex-wrap items-baseline gap-x-2">
                <Link href={`/lager/${a.id}`} className="font-medium hover:underline">
                  {a.name}
                </Link>
                <span className="text-muted-foreground tabular-nums">
                  noch {a.bestand} {a.einheit} (Minimum {a.mindestbestand})
                </span>
                {a.bestellLink && (
                  <a href={a.bestellLink} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-brand hover:underline">
                    bestellen{a.lieferant ? ` bei ${a.lieferant}` : ""} <ExternalLink className="size-3" />
                  </a>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {artikel.length === 0 ? (
        <p className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
          {archiv ? "Keine archivierten Artikel." : "Noch keine Artikel. Leg mit „Neuer Artikel“ deine Rohlinge, Verpackungen und Ersatzteile an."}
        </p>
      ) : (
        <div className="grid gap-6">
          {KATEGORIEN.map((k) => {
            const liste = artikel.filter((a) => a.kategorie === k.wert);
            if (!liste.length) return null;
            return (
              <section key={k.wert}>
                <h2 className="mb-2 text-sm font-medium text-muted-foreground">{k.name}</h2>
                <ul className="divide-y overflow-hidden rounded-xl border">
                  {liste.map((a) => {
                    const warn = nachbestellen(a);
                    return (
                      <li key={a.id} className="flex items-center gap-3 px-4 py-2.5">
                        <Link href={`/lager/${a.id}`} className="min-w-0 flex-1 hover:underline">
                          <span className="block truncate text-sm font-medium">{a.name}</span>
                          <span className="block truncate text-xs text-muted-foreground">
                            {a.mindestbestand > 0 ? `Minimum ${a.mindestbestand}` : "ohne Mindestbestand"}
                            {a.lieferant && ` · ${a.lieferant}`}
                          </span>
                        </Link>
                        <span className={cn("w-20 shrink-0 text-right tabular-nums", warn && "font-medium text-destructive")}>
                          <span className="text-lg font-semibold">{a.bestand}</span> <span className="text-xs">{a.einheit}</span>
                        </span>
                        {!archiv && <SchnellBuchen id={a.id} bestand={a.bestand} einheit={a.einheit} />}
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
        </div>
      )}
    </>
  );
}
