import type { Metadata } from "next";
import Link from "next/link";
import { Search, UserPlus } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Initialen, Marke } from "@/components/ton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { centZuEuroRund } from "@/lib/auftrag/geld";
import { ABGESCHLOSSEN } from "@/lib/auftrag/status";
import { prisma } from "@/lib/db";

export const metadata: Metadata = { title: "Kunden" };

const DATUM = { timeZone: "Europe/Berlin", day: "2-digit", month: "2-digit", year: "numeric" } as const;

export default async function KundenPage({ searchParams }: PageProps<"/kunden">) {
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q.trim().slice(0, 100) : "";
  const kunden = await prisma.kunde.findMany({
    where: q
      ? {
          OR: [
            { name: { contains: q, mode: "insensitive" } },
            { ansprechpartner: { contains: q, mode: "insensitive" } },
            { email: { contains: q, mode: "insensitive" } },
            { anschrift: { contains: q, mode: "insensitive" } },
          ],
        }
      : undefined,
    include: { auftraege: { select: { status: true, preisCent: true, createdAt: true } } },
  });

  // Wer zuletzt einen Auftrag hatte, steht oben
  const zeilen = kunden
    .map((k) => {
      const letzter = k.auftraege.reduce<Date | null>((m, a) => (!m || a.createdAt > m ? a.createdAt : m), null);
      return {
        ...k,
        letzter,
        anzahl: k.auftraege.length,
        offen: k.auftraege.filter((a) => !ABGESCHLOSSEN.includes(a.status)).length,
        umsatz: k.auftraege.filter((a) => a.status === "ERLEDIGT").reduce((s, a) => s + (a.preisCent ?? 0), 0),
      };
    })
    .sort((a, b) => (b.letzter?.getTime() ?? b.createdAt.getTime()) - (a.letzter?.getTime() ?? a.createdAt.getTime()));
  const stammkunden = zeilen.filter((z) => z.anzahl >= 2).length;

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <PageHeader
          title="Kunden"
          description={q ? `${zeilen.length} Treffer` : `${zeilen.length} Kunden · ${stammkunden} mit mehreren Aufträgen`}
        />
        <Button nativeButton={false} render={<Link href="/kunden/neu" />}>
          <UserPlus />
          Neuer Kunde
        </Button>
      </div>

      <form className="relative mb-5 max-w-md">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input name="q" defaultValue={q} placeholder="Name, E-Mail, Ort …" aria-label="Kunden suchen" className="h-10 pl-9" />
      </form>

      {zeilen.length === 0 ? (
        <p className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
          {q ? "Kein Kunde gefunden." : "Noch keine Kunden. Sie entstehen automatisch, sobald du einen Auftrag anlegst."}
        </p>
      ) : (
        <ul className="divide-y divide-border overflow-hidden rounded-2xl bg-card ring-1 ring-border">
          {zeilen.map((k) => (
            <li key={k.id}>
              <Link href={`/kunden/${k.id}`} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-3 py-3 hover:bg-muted/50 md:px-4">
                <Initialen name={k.name} />
                <span className="min-w-0">
                  <span className="flex items-center gap-2">
                    <span className="truncate text-sm font-medium">{k.name}</span>
                    {k.offen > 0 && <Marke ton="blau">{k.offen} offen</Marke>}
                  </span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {[k.ansprechpartner, k.email].filter(Boolean).join(" · ") || "keine Kontaktdaten"}
                  </span>
                </span>
                <span className="text-right">
                  <span className="block text-sm font-semibold tabular-nums">{k.umsatz ? centZuEuroRund(k.umsatz) : "–"}</span>
                  <span className="block text-xs text-muted-foreground">
                    {k.anzahl === 1 ? "1 Auftrag" : `${k.anzahl} Aufträge`}
                    <span className="hidden sm:inline">{k.letzter && ` · ${k.letzter.toLocaleDateString("de-DE", DATUM)}`}</span>
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
