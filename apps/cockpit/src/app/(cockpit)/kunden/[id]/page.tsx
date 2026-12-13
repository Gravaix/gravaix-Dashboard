import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckCircle2, FileText, Mail, Phone, Plus } from "lucide-react";
import { FotoRaster } from "@/components/auftrag/foto-raster";
import { KundeFormular } from "@/components/kunde/kunde-formular";
import { KundeWerkzeuge } from "@/components/kunde/kunde-werkzeuge";
import { PageHeader } from "@/components/page-header";
import { Marke, type Ton } from "@/components/ton";
import { Button } from "@/components/ui/button";
import { ANGEBOT_STATUS, angebotSummen, datumText, positionenLesen } from "@/lib/angebot/angebot";
import { centZuEuro, centZuEuroRund } from "@/lib/auftrag/geld";
import { auftragNummer, statusName } from "@/lib/auftrag/status";
import { prisma } from "@/lib/db";
import type { AuftragStatus } from "@/generated/prisma/client";

export const metadata: Metadata = { title: "Kunde" };

const DATUM = { timeZone: "Europe/Berlin", day: "2-digit", month: "2-digit", year: "numeric" } as const;
const STATUS_TON: Record<AuftragStatus, Ton> = {
  ANFRAGE: "blau",
  ANGEBOT: "lila",
  PRODUKTION: "gold",
  VERSAND: "rot",
  ERLEDIGT: "gruen",
  ABGESAGT: "grau",
};

export default async function KundePage({ params, searchParams }: PageProps<"/kunden/[id]">) {
  const id = Number((await params).id);
  const suche = await searchParams;
  if (!Number.isInteger(id) || id < 1) notFound();
  const [k, andere] = await Promise.all([
    prisma.kunde.findUnique({
      where: { id },
      include: {
        auftraege: {
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            titel: true,
            status: true,
            preisCent: true,
            createdAt: true,
            angebote: { select: { id: true, nummer: true, datum: true, mwstSatz: true, positionen: true, status: true }, orderBy: { id: "desc" } },
            dateien: { where: { art: "FOTO" }, select: { id: true, name: true, createdAt: true }, orderBy: { createdAt: "desc" } },
          },
        },
      },
    }),
    prisma.kunde.findMany({ where: { id: { not: id } }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
  ]);
  if (!k) notFound();

  const erledigt = k.auftraege.filter((a) => a.status === "ERLEDIGT");
  const umsatz = erledigt.reduce((s, a) => s + (a.preisCent ?? 0), 0);
  const angebote = k.auftraege.flatMap((a) => a.angebote);
  const fotos = k.auftraege
    .flatMap((a) => a.dateien.map((d) => ({ ...d, auftrag: { id: a.id, titel: a.titel, kunde: k.name } })))
    .sort((x, y) => y.createdAt.getTime() - x.createdAt.getTime());
  const ersterAuftrag = k.auftraege.at(-1)?.createdAt ?? k.createdAt;
  const kacheln = [
    { name: "Umsatz", wert: centZuEuroRund(umsatz) },
    { name: "Aufträge", wert: String(k.auftraege.length) },
    { name: "Ø je Auftrag", wert: erledigt.length ? centZuEuroRund(umsatz / erledigt.length) : "–" },
    { name: "Kunde seit", wert: ersterAuftrag.toLocaleDateString("de-DE", { timeZone: "Europe/Berlin", month: "short", year: "numeric" }) },
  ];

  return (
    <>
      <PageHeader title={k.name} description={k.ansprechpartner ?? undefined} />
      <div className="-mt-2 mb-6 flex flex-wrap gap-2">
        <Button className="h-10 px-4" nativeButton={false} render={<Link href={`/auftraege/neu?kunde=${k.id}`} />}>
          <Plus /> Neuer Auftrag
        </Button>
        {k.email && (
          <Button variant="outline" className="h-10 px-4" nativeButton={false} render={<Link href={`/mails/neu?an=${encodeURIComponent(k.email)}`} />}>
            <Mail /> Mail schreiben
          </Button>
        )}
        {k.telefon && (
          <Button variant="outline" className="h-10 px-4" nativeButton={false} render={<a href={`tel:${k.telefon.replace(/[^\d+]/g, "")}`} />}>
            <Phone /> Anrufen
          </Button>
        )}
      </div>

      {suche.zusammengefuehrt && (
        <p role="status" className="mb-5 flex items-center gap-2 rounded-xl bg-ton-gruen/12 px-3 py-2.5 text-sm text-ton-gruen">
          <CheckCircle2 className="size-4 shrink-0" /> Zusammengeführt – alle Aufträge stehen jetzt hier.
        </p>
      )}

      <div className="mb-8 grid grid-cols-2 gap-3 md:grid-cols-4">
        {kacheln.map((kachel) => (
          <div key={kachel.name} className="rounded-2xl bg-card p-4 ring-1 ring-border">
            <p className="text-xs text-muted-foreground">{kachel.name}</p>
            <p className="mt-1 text-lg font-semibold tabular-nums">{kachel.wert}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-10 lg:grid-cols-2">
        <section>
          <h2 className="mb-3 text-base font-semibold">Kontakt</h2>
          <KundeFormular
            werte={{
              id: k.id,
              name: k.name,
              ansprechpartner: k.ansprechpartner ?? "",
              email: k.email ?? "",
              telefon: k.telefon ?? "",
              anschrift: k.anschrift ?? "",
              notizen: k.notizen ?? "",
            }}
          />
        </section>

        <div className="grid content-start gap-8">
          {fotos.length > 0 && (
            <section>
              <h2 className="mb-3 text-base font-semibold">Fotos ({fotos.length})</h2>
              <FotoRaster fotos={fotos.slice(0, 8)} ohneKunde />
              {fotos.length > 8 && (
                <Link href={`/galerie?q=${encodeURIComponent(k.name)}`} className="mt-2 inline-block text-sm text-muted-foreground underline underline-offset-2">
                  Alle {fotos.length} Fotos in der Galerie
                </Link>
              )}
            </section>
          )}
          <section>
            <h2 className="mb-3 text-base font-semibold">Aufträge</h2>
            {k.auftraege.length === 0 ? (
              <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">Noch keine Aufträge.</p>
            ) : (
              <ul className="divide-y divide-border overflow-hidden rounded-2xl bg-card ring-1 ring-border">
                {k.auftraege.map((a) => (
                  <li key={a.id}>
                    <Link href={`/auftraege/${a.id}`} className="flex items-center gap-3 px-3 py-2.5 hover:bg-muted/50">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{a.titel}</span>
                        <span className="block text-xs text-muted-foreground">
                          {auftragNummer(a.id)} · {a.createdAt.toLocaleDateString("de-DE", DATUM)}
                        </span>
                      </span>
                      <Marke ton={STATUS_TON[a.status]}>{statusName(a.status)}</Marke>
                      <span className="w-20 text-right text-sm font-semibold tabular-nums">{a.preisCent !== null ? centZuEuroRund(a.preisCent) : "–"}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {angebote.length > 0 && (
            <section>
              <h2 className="mb-3 text-base font-semibold">Angebote</h2>
              <ul className="divide-y divide-border overflow-hidden rounded-2xl bg-card ring-1 ring-border">
                {angebote.map((a) => (
                  <li key={a.id}>
                    <Link href={`/angebote/${a.id}`} className="flex items-center gap-3 px-3 py-2.5 hover:bg-muted/50">
                      <FileText className="size-4 shrink-0 text-brand" />
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-medium">{a.nummer}</span>
                        <span className="block text-xs text-muted-foreground">{datumText(a.datum)}</span>
                      </span>
                      <Marke ton={ANGEBOT_STATUS[a.status].ton}>{ANGEBOT_STATUS[a.status].name}</Marke>
                      <span className="text-sm font-semibold tabular-nums">{centZuEuro(angebotSummen(positionenLesen(a.positionen), a.mwstSatz).brutto)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>

      <KundeWerkzeuge id={k.id} name={k.name} auftraege={k.auftraege.length} andere={andere} />
    </>
  );
}
