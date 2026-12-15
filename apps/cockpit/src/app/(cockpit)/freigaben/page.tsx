import type { Metadata } from "next";
import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { LinkKopieren } from "@/components/freigabe/link-kopieren";
import { Gruppe, KopfLink } from "@/components/liste";
import { PageHeader } from "@/components/page-header";
import { Marke, type Ton } from "@/components/ton";
import { Button } from "@/components/ui/button";
import { prisma } from "@/lib/db";
import { FREIGABE_STATUS, ZEIT, abgelaufen, freigabeLink } from "@/lib/freigabe/freigabe";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Freigaben" };

const tag = (d: Date) => d.toLocaleDateString("de-DE", { timeZone: "Europe/Berlin", dateStyle: "medium" });

/** Alle Gravurfreigaben auf einen Blick: pro Auftrag die neueste Version mit dem Link für den Kunden. */
export default async function FreigabenPage() {
  await requireUser();
  const alle = await prisma.freigabe.findMany({
    distinct: ["auftragId"],
    orderBy: [{ auftragId: "desc" }, { version: "desc" }],
    include: { auftrag: { select: { id: true, titel: true, kunde: true } } },
  });
  const zeilen = alle
    .map((f) => {
      const vorbei = abgelaufen(f);
      const gesperrt = f.status === "ERSETZT";
      const status: { name: string; ton: Ton } = vorbei
        ? { name: "Abgelaufen", ton: "grau" }
        : gesperrt
          ? { name: "Gesperrt", ton: "grau" }
          : FREIGABE_STATUS[f.status];
      const wann = f.entschiedenAm
        ? `${f.entschiedenAm.toLocaleString("de-DE", ZEIT)}${f.kundeName ? ` von ${f.kundeName}` : ""}`
        : `erstellt ${tag(f.createdAt)}${f.status === "OFFEN" && !vorbei ? `, gültig bis ${tag(f.gueltigBis)}` : ""}`;
      return { ...f, zustand: vorbei || gesperrt ? "VORBEI" : f.status, marke: status, wann, link: freigabeLink(f.token) };
    })
    .sort((a, b) => (b.entschiedenAm ?? b.createdAt).getTime() - (a.entschiedenAm ?? a.createdAt).getTime());

  const gruppen = [
    { titel: "Änderung gewünscht", zustand: "AENDERUNG" },
    { titel: "Wartet auf Kunde", zustand: "OFFEN" },
    { titel: "Freigegeben", zustand: "FREIGEGEBEN" },
    { titel: "Abgelaufen oder gesperrt", zustand: "VORBEI" },
  ]
    .map((g) => ({ ...g, zeilen: zeilen.filter((z) => z.zustand === g.zustand) }))
    .filter((g) => g.zeilen.length > 0);

  return (
    <>
      <PageHeader title="Freigaben" description="Links zur Gravurfreigabe für deine Kunden. Einen neuen Link erstellst du im jeweiligen Auftrag.">
        <KopfLink href="/auftraege">Zu den Aufträgen</KopfLink>
      </PageHeader>

      {gruppen.length === 0 && (
        <p className="rounded-xl bg-card p-8 text-center text-[15px] text-muted-foreground">
          Noch keine Freigabe. Öffne einen Auftrag, lade die Vorschau hoch und tippe auf „Freigabe-Link erstellen“.
        </p>
      )}

      {gruppen.map((g) => (
        <Gruppe key={g.zustand} titel={g.titel}>
          {g.zeilen.map((z) => (
            <li key={z.id} className="pl-4">
              <div className="trenner flex flex-wrap items-center gap-x-4 gap-y-2.5 border-border py-3 pr-4">
                <Link href={`/auftraege/${z.auftrag.id}#freigabe`} className="min-w-0 flex-1 basis-64 hover:text-brand">
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="text-[17px] leading-snug break-words">{z.auftrag.titel}</span>
                    <Marke ton={z.marke.ton}>{z.marke.name}</Marke>
                  </span>
                  <span className="block text-[15px] text-muted-foreground">
                    {z.auftrag.kunde} · Version {z.version} · {z.wann}
                  </span>
                  {z.status === "AENDERUNG" && z.kommentar && <span className="mt-1 line-clamp-2 text-[15px]">„{z.kommentar}“</span>}
                </Link>
                {z.zustand !== "VORBEI" && (
                  <span className="flex flex-wrap gap-2">
                    <LinkKopieren link={z.link} />
                    <Button variant="outline" size="sm" className="h-9" nativeButton={false} render={<a href={z.link} target="_blank" rel="noopener" />}>
                      <ExternalLink /> Ansehen
                    </Button>
                  </span>
                )}
              </div>
            </li>
          ))}
        </Gruppe>
      ))}
    </>
  );
}
