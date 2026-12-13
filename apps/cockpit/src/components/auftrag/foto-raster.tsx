import Link from "next/link";

export type GalerieFoto = { id: number; name: string; createdAt: Date; auftrag: { id: number; titel: string; kunde: string } };

const DATUM = { timeZone: "Europe/Berlin", dateStyle: "medium" } as const;

/** Raster mit Fotos fertiger Stücke; Bild öffnet das Foto groß, Text führt zum Auftrag. */
export function FotoRaster({ fotos, ohneKunde = false }: { fotos: GalerieFoto[]; ohneKunde?: boolean }) {
  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
      {fotos.map((f) => {
        const link = `/api/auftraege/dateien/${f.id}`;
        return (
          <li key={f.id} className="grid content-start gap-1.5">
            <a href={link} target="_blank" rel="noopener" className="block overflow-hidden rounded-xl ring-1 ring-border">
              {/* eslint-disable-next-line @next/next/no-img-element -- privat, ohne Bild-Optimierung */}
              <img src={`${link}?klein=1`} alt={f.auftrag.titel} loading="lazy" className="aspect-square w-full bg-muted object-cover transition hover:scale-[1.02]" />
            </a>
            <Link href={`/auftraege/${f.auftrag.id}#fotos`} className="min-w-0 text-xs leading-snug hover:underline">
              <span className="block truncate font-medium">{f.auftrag.titel}</span>
              <span className="block truncate text-muted-foreground">
                {ohneKunde ? "" : `${f.auftrag.kunde} · `}
                {f.createdAt.toLocaleDateString("de-DE", DATUM)}
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
