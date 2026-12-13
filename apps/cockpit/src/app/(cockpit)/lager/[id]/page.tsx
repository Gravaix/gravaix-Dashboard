import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Archive, ArchiveRestore, ArrowLeft, ExternalLink, Minus, Plus } from "lucide-react";
import { artikelArchivieren, artikelSpeichern, bestandBuchen } from "@/app/(cockpit)/lager/actions";
import { ArtikelFormular } from "@/components/lager/artikel-formular";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { prisma } from "@/lib/db";
import { kategorieName, nachbestellen } from "@/lib/lager/kategorien";
import { kurzDatum } from "@/lib/mail/format";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Lagerartikel" };

export default async function ArtikelPage({ params, searchParams }: PageProps<"/lager/[id]">) {
  const id = Number((await params).id);
  const bearbeiten = (await searchParams).bearbeiten === "1";
  const a = Number.isInteger(id) && id > 0
    ? await prisma.lagerArtikel.findUnique({ where: { id }, include: { bewegungen: { orderBy: { id: "desc" }, take: 30 } } })
    : null;
  if (!a) notFound();

  if (bearbeiten) {
    return (
      <>
        <PageHeader title="Artikel bearbeiten" description={a.name} />
        <ArtikelFormular
          aktion={artikelSpeichern}
          werte={{
            id: a.id,
            name: a.name,
            kategorie: a.kategorie,
            einheit: a.einheit,
            bestand: String(a.bestand),
            mindestbestand: a.mindestbestand ? String(a.mindestbestand) : "",
            lieferant: a.lieferant ?? "",
            bestellLink: a.bestellLink ?? "",
            notiz: a.notiz ?? "",
          }}
        />
      </>
    );
  }

  const warn = nachbestellen(a);
  return (
    <>
      <Button variant="ghost" size="sm" className="mb-3" nativeButton={false} render={<Link href="/lager" />}>
        <ArrowLeft /> Lager
      </Button>
      <PageHeader title={a.name} description={`${kategorieName(a.kategorie)}${a.archiviert ? " · archiviert" : ""}`} />

      <div className="grid max-w-2xl gap-6">
        <section className="rounded-xl border bg-card p-4">
          <p className={cn("text-4xl font-semibold tracking-tight tabular-nums", warn && "text-destructive")}>
            {a.bestand} <span className="text-base font-normal text-muted-foreground">{a.einheit}</span>
          </p>
          <p className="text-sm text-muted-foreground">
            {a.mindestbestand > 0 ? `Mindestbestand ${a.mindestbestand}${warn ? " – bitte nachbestellen" : ""}` : "Kein Mindestbestand gesetzt"}
          </p>
          {(a.lieferant || a.bestellLink) && (
            <p className="mt-1 text-sm">
              {a.lieferant}
              {a.bestellLink && (
                <a href={a.bestellLink} target="_blank" rel="noopener noreferrer" className="ml-2 inline-flex items-center gap-1 text-brand hover:underline">
                  Bestellseite <ExternalLink className="size-3" />
                </a>
              )}
            </p>
          )}
          {a.notiz && <p className="mt-2 text-sm whitespace-pre-line text-muted-foreground">{a.notiz}</p>}

          {!a.archiviert && (
            <form action={bestandBuchen} className="mt-4 grid gap-2 sm:grid-cols-[6rem_1fr_auto_auto] sm:items-end">
              <input type="hidden" name="id" value={a.id} />
              <label className="grid gap-1 text-xs font-medium">
                Menge
                <Input name="menge" inputMode="numeric" required className="h-10 text-right tabular-nums" placeholder="0" />
              </label>
              <label className="grid gap-1 text-xs font-medium">
                Grund (optional)
                <Input name="grund" maxLength={200} className="h-10" placeholder="z. B. Lieferung, Auftrag 2027-014, Inventur" />
              </label>
              <Button type="submit" name="richtung" value="ab" variant="outline" className="h-10 px-3">
                <Minus /> Abbuchen
              </Button>
              <Button type="submit" name="richtung" value="zu" className="h-10 px-3">
                <Plus /> Zugang
              </Button>
            </form>
          )}
        </section>

        <section>
          <h2 className="mb-2 text-sm font-medium text-muted-foreground">Verlauf</h2>
          {a.bewegungen.length === 0 ? (
            <p className="text-sm text-muted-foreground">Noch keine Buchungen.</p>
          ) : (
            <ul className="divide-y rounded-xl border text-sm">
              {a.bewegungen.map((b) => (
                <li key={b.id} className="flex items-baseline gap-3 px-4 py-2">
                  <span className="w-16 shrink-0 text-xs text-muted-foreground tabular-nums">{kurzDatum(b.createdAt)}</span>
                  <span className={cn("w-14 shrink-0 text-right font-medium tabular-nums", b.menge < 0 ? "text-destructive" : "text-foreground")}>
                    {b.menge > 0 ? `+${b.menge}` : b.menge}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-muted-foreground">{b.grund}</span>
                  <span className="shrink-0 text-xs text-muted-foreground tabular-nums">→ {b.bestand}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <div className="flex flex-wrap gap-2 border-t pt-4">
          <Button variant="outline" size="sm" nativeButton={false} render={<Link href={`/lager/${a.id}?bearbeiten=1`} />}>
            Bearbeiten
          </Button>
          <form action={artikelArchivieren}>
            <input type="hidden" name="id" value={a.id} />
            {a.archiviert && <input type="hidden" name="archiviert" value="nein" />}
            <Button type="submit" variant="ghost" size="sm">
              {a.archiviert ? <ArchiveRestore /> : <Archive />} {a.archiviert ? "Wieder führen" : "Archivieren"}
            </Button>
          </form>
        </div>
      </div>
    </>
  );
}
