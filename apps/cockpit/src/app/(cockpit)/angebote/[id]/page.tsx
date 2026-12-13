import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckCircle2, Download, FileText, Send } from "lucide-react";
import { AngebotFormular } from "@/components/angebot/angebot-formular";
import { AngebotStatusLeiste } from "@/components/angebot/angebot-status";
import { AngebotLoeschen } from "@/components/angebot/angebot-loeschen";
import { FirmaHinweis } from "@/components/angebot/firma-hinweis";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { mengeText, positionenLesen } from "@/lib/angebot/angebot";
import { firmaUnvollstaendig, firmendatenLaden } from "@/lib/angebot/firma";
import { centZuEingabe } from "@/lib/auftrag/geld";
import { ABGESCHLOSSEN, auftragNummer } from "@/lib/auftrag/status";
import { satzZuText } from "@/lib/auftrag/steuer";
import { prisma } from "@/lib/db";
import { preislisteFuerAngebot } from "@/lib/preis/liste";

export const metadata: Metadata = { title: "Angebot" };

const tag = (d: Date) => d.toISOString().slice(0, 10);

export default async function AngebotPage({ params, searchParams }: PageProps<"/angebote/[id]">) {
  const id = Number((await params).id);
  const suche = await searchParams;
  if (!Number.isInteger(id) || id < 1) notFound();
  const [a, firma] = await Promise.all([
    prisma.angebot.findUnique({ where: { id }, include: { auftrag: { select: { id: true, titel: true, status: true } } } }),
    firmendatenLaden(),
  ]);
  if (!a) notFound();
  const preisliste = await preislisteFuerAngebot();
  const hinweis = suche.neu
    ? `Angebot ${a.nummer} angelegt.`
    : suche.gesendet === "1"
      ? "Mail mit dem Angebot ist gesendet und liegt im Ordner „Gesendet“."
      : suche.gesendet
        ? "Mail ist gesendet, liegt aber nicht im Ordner „Gesendet“."
        : suche.gespeichert
          ? "Gespeichert."
          : null;

  return (
    <>
      <PageHeader
        title={`Angebot ${a.nummer}`}
        description={a.auftrag ? `Zu ${auftragNummer(a.auftrag.id)} · ${a.auftrag.titel}` : a.kunde}
      />
      <div className="-mt-2 mb-6 flex flex-wrap gap-2">
        <Button className="h-10 px-4" nativeButton={false} render={<a href={`/api/angebote/${a.id}`} target="_blank" rel="noopener" />}>
          <FileText /> PDF ansehen
        </Button>
        <Button variant="outline" className="h-10 px-4" nativeButton={false} render={<Link href={`/mails/neu?angebot=${a.id}`} />}>
          <Send /> Per Mail senden
        </Button>
        <Button variant="outline" className="h-10 px-4" nativeButton={false} render={<a href={`/api/angebote/${a.id}?download=1`} />}>
          <Download /> Herunterladen
        </Button>
      </div>
      {hinweis && (
        <p role="status" className="mb-5 flex max-w-3xl items-center gap-2 rounded-xl bg-ton-gruen/12 px-3 py-2.5 text-sm text-ton-gruen">
          <CheckCircle2 className="size-4 shrink-0" />
          {hinweis}
        </p>
      )}
      <AngebotStatusLeiste a={a} auftragFertig={!!a.auftrag && ABGESCHLOSSEN.includes(a.auftrag.status)} />
      {firmaUnvollstaendig(firma) && <FirmaHinweis />}
      {a.auftrag && (
        <p className="mb-5 text-sm">
          <Link href={`/auftraege/${a.auftrag.id}`} className="text-muted-foreground underline underline-offset-2 hover:text-foreground">
            ← Zurück zum Auftrag
          </Link>
        </p>
      )}
      <AngebotFormular
        preisliste={preisliste}
        abbrechen={a.auftrag ? `/auftraege/${a.auftrag.id}` : "/auftraege"}
        werte={{
          id: a.id,
          kunde: a.kunde,
          kundeAdresse: a.kundeAdresse ?? "",
          datum: tag(a.datum),
          gueltigBis: tag(a.gueltigBis),
          steuer: satzZuText(a.mwstSatz),
          positionen: positionenLesen(a.positionen).map((p) => ({ text: p.text, menge: mengeText(p.menge).replace(/\./g, ""), einzel: centZuEingabe(p.einzelCent) })),
          einleitung: a.einleitung ?? "",
          schluss: a.schluss ?? "",
        }}
      />
      <AngebotLoeschen id={a.id} nummer={a.nummer} />
    </>
  );
}
