import type { Metadata } from "next";
import { Search } from "lucide-react";
import { FotoRaster } from "@/components/auftrag/foto-raster";
import { PageHeader } from "@/components/page-header";
import { Input } from "@/components/ui/input";
import { prisma } from "@/lib/db";

export const metadata: Metadata = { title: "Galerie" };

const MAX = 240;

export default async function GaleriePage({ searchParams }: PageProps<"/galerie">) {
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q.trim().slice(0, 100) : "";
  const fotos = await prisma.auftragDatei.findMany({
    where: {
      art: "FOTO",
      ...(q
        ? {
            auftrag: {
              OR: [
                { titel: { contains: q, mode: "insensitive" } },
                { kunde: { contains: q, mode: "insensitive" } },
                { produkt: { contains: q, mode: "insensitive" } },
                { gravur: { contains: q, mode: "insensitive" } },
              ],
            },
          }
        : {}),
    },
    orderBy: { createdAt: "desc" },
    take: MAX,
    select: { id: true, name: true, createdAt: true, auftrag: { select: { id: true, titel: true, kunde: true } } },
  });

  return (
    <>
      <PageHeader
        title="Galerie"
        description={q ? `${fotos.length} Fotos zu „${q}“` : "Fotos deiner fertigen Stücke – zum Zeigen, für Instagram und als Muster für Nachbestellungen."}
      />
      <form className="relative mb-5 max-w-md">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input name="q" defaultValue={q} placeholder="Produkt, Kunde, Gravur …" aria-label="Fotos suchen" className="h-10 pl-9" />
      </form>
      {fotos.length === 0 ? (
        <p className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
          {q ? "Keine Fotos gefunden." : "Noch keine Fotos. Im Auftrag unter „Fotos vom fertigen Stück“ auf „Foto aufnehmen“ tippen."}
        </p>
      ) : (
        <FotoRaster fotos={fotos} />
      )}
      {fotos.length === MAX && <p className="mt-4 text-xs text-muted-foreground">Die neuesten {MAX} Fotos – für ältere die Suche nutzen.</p>}
    </>
  );
}
