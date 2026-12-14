import { FileText } from "lucide-react";
import { AlsFotoMarkieren } from "@/components/auftrag/datei-art";
import { DateiEntfernen } from "@/components/auftrag/datei-entfernen";
import { DateiHochladen } from "@/components/auftrag/datei-hochladen";
import { VORSCHAU } from "@/lib/datei-typen";
import { groesse } from "@/lib/mail/format";
import { cn } from "@/lib/utils";

type Datei = { id: number; name: string; typ: string; groesse: number; art: "VORLAGE" | "FOTO" };

/** Fotos vom fertigen Stück + Gravurdateien/Vorlagen zum Auftrag. */
export function AuftragDateien({
  auftragId,
  dateien,
  fertig,
  hinweis,
  fehler,
  beiFotos = false,
}: {
  auftragId: number;
  dateien: Datei[];
  /** Auftrag ist im Versand oder erledigt → Foto-Erinnerung hervorheben */
  fertig: boolean;
  hinweis?: string;
  fehler?: string;
  /** Meldung über den Fotos statt über den Vorlagen zeigen (dorthin springt die Seite nach dem Hochladen) */
  beiFotos?: boolean;
}) {
  const meldung = (
    <>
      {hinweis && <p className="rounded-lg bg-ton-gruen/12 px-3 py-2 text-sm text-ton-gruen">{hinweis}</p>}
      {fehler && (
        <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {fehler}
        </p>
      )}
    </>
  );
  const fotos = dateien.filter((d) => d.art === "FOTO");
  const vorlagen = dateien.filter((d) => d.art !== "FOTO");

  return (
    <div id="dateien" className="mt-10 grid max-w-2xl scroll-mt-20 gap-10">
      <section id="fotos" className="grid scroll-mt-20 gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-[20px] font-bold tracking-tight">Fotos vom fertigen Stück</h2>
          <DateiHochladen auftragId={auftragId} art="FOTO" />
        </div>
        {beiFotos && meldung}
        {fotos.length === 0 ? (
          <p
            className={cn(
              "rounded-xl border border-dashed p-5 text-center text-sm",
              fertig ? "border-brand/50 bg-brand/8 text-foreground" : "text-muted-foreground",
            )}
          >
            {fertig
              ? "Noch kein Foto – kurz das fertige Stück fotografieren: für die Galerie, Instagram und wenn der Kunde nachbestellt."
              : "Noch keine Fotos. Wenn das Stück fertig ist: „Foto aufnehmen“ – am Handy öffnet sich die Kamera."}
          </p>
        ) : (
          <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {fotos.map((d) => {
              const link = `/api/auftraege/dateien/${d.id}`;
              return (
                <li key={d.id} className="group relative">
                  <a href={link} target="_blank" rel="noopener" className="block overflow-hidden rounded-xl ring-1 ring-border">
                    {/* eslint-disable-next-line @next/next/no-img-element -- privat, ohne Bild-Optimierung */}
                    <img src={`${link}?klein=1`} alt={d.name} loading="lazy" className="aspect-square w-full bg-muted object-cover" />
                  </a>
                  <div className="absolute top-1 right-1 rounded-md bg-background/80 backdrop-blur">
                    <DateiEntfernen dateiId={d.id} name={d.name} />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="grid gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-[20px] font-bold tracking-tight">Gravurdateien & Vorlagen</h2>
          <DateiHochladen auftragId={auftragId} />
        </div>
        {!beiFotos && meldung}
        <p className="-mt-1 text-xs text-muted-foreground">
          Logos, Gravurdateien (SVG, PDF, AI, EPS, LBRN …), Kundenfotos – bis 25 MB pro Datei, werden nicht verändert.
        </p>
        {vorlagen.length === 0 ? (
          <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">Noch keine Dateien.</p>
        ) : (
          <ul className="grid gap-2 sm:grid-cols-2">
            {vorlagen.map((d) => {
              const link = `/api/auftraege/dateien/${d.id}`;
              return (
                <li key={d.id} className="flex items-center gap-2 rounded-xl border p-2">
                  <a href={link} target="_blank" rel="noopener" className="flex min-w-0 flex-1 items-center gap-3">
                    {VORSCHAU.test(d.typ) ? (
                      // eslint-disable-next-line @next/next/no-img-element -- privat, ohne Bild-Optimierung
                      <img src={`${link}?klein=1`} alt="" loading="lazy" className="size-12 shrink-0 rounded-md border bg-white object-contain" />
                    ) : (
                      <span className="flex size-12 shrink-0 items-center justify-center rounded-md border bg-muted">
                        <FileText className="size-5 text-muted-foreground" />
                      </span>
                    )}
                    <span className="min-w-0">
                      <span className="block truncate text-sm">{d.name}</span>
                      <span className="text-xs text-muted-foreground">{groesse(d.groesse)}</span>
                    </span>
                  </a>
                  {d.typ.startsWith("image/") && <AlsFotoMarkieren dateiId={d.id} name={d.name} />}
                  <DateiEntfernen dateiId={d.id} name={d.name} />
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
