import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ChevronLeft, ExternalLink } from "lucide-react";
import { sendungAktion } from "@/app/(cockpit)/pakete/actions";
import { Gruppe, KopfLink, Zeile } from "@/components/liste";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { ABGESCHLOSSEN, auftragNummer } from "@/lib/auftrag/status";
import { prisma } from "@/lib/db";
import { nachrichtLink } from "@/lib/mail/format";
import { dienstName, linkFuer, STATUS_TEXT, tagText } from "@/lib/sendung/anzeige";

export const metadata: Metadata = { title: "Paket" };

const ZEIT = { timeZone: "Europe/Berlin", dateStyle: "short", timeStyle: "short" } as const;

function AktionKnopf({ id, was, children, rot }: { id: number; was: string; children: React.ReactNode; rot?: boolean }) {
  return (
    <li>
      <form action={sendungAktion}>
        <input type="hidden" name="id" value={id} />
        <input type="hidden" name="was" value={was} />
        <button type="submit" className={`flex min-h-11 w-full items-center pl-4 text-left text-[17px] transition-colors hover:bg-muted/60 ${rot ? "text-destructive" : "text-brand"}`}>
          <span className="trenner flex min-h-11 flex-1 items-center border-border pr-4">{children}</span>
        </button>
      </form>
    </li>
  );
}

export default async function PaketPage({ params }: PageProps<"/pakete/[id]">) {
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id < 1) notFound();
  const s = await prisma.sendung.findUnique({
    where: { id },
    include: { auftrag: { select: { id: true, titel: true, kunde: true } }, mails: { orderBy: { datum: "desc" }, take: 20 } },
  });
  if (!s) notFound();
  const auftraege = await prisma.auftrag.findMany({
    where: { OR: [{ status: { notIn: ABGESCHLOSSEN } }, ...(s.auftragId ? [{ id: s.auftragId }] : [])] },
    orderBy: { id: "desc" },
    select: { id: true, titel: true, kunde: true },
    take: 100,
  });
  const link = linkFuer(s);
  const st = STATUS_TEXT[s.status];
  const ankunft = s.ankunft ? `${tagText(s.ankunft, true)}${s.ankunftBis ? ` – ${tagText(s.ankunftBis, true)}` : ""}` : "noch unbekannt";

  return (
    <>
      <PageHeader title={s.titel} description={`${dienstName(s.dienst)} · ${s.nummer}`}>
        <KopfLink href={s.richtung === "AUSGEHEND" ? "/pakete?ansicht=verschickt" : "/pakete"}>
          <span className="-ml-2 inline-flex items-center">
            <ChevronLeft className="size-6" strokeWidth={2.4} />
            Pakete
          </span>
        </KopfLink>
        <span className="flex-1" />
      </PageHeader>

      <div className="max-w-2xl">
        {link && (
          <Button nativeButton={false} render={<a href={link} target="_blank" rel="noopener noreferrer" />} size="lg" className="mb-7 h-[50px] w-full rounded-xl text-[17px] font-semibold">
            <ExternalLink /> Beim Paketdienst ansehen
          </Button>
        )}

        <Gruppe>
          <Zeile titel="Stand" wert={st.name} wertKlasse={st.klasse} />
          <Zeile titel={s.status === "ZUGESTELLT" ? "Angekommen" : "Ankunft"} wert={ankunft} />
          <Zeile titel="Richtung" wert={s.richtung === "AUSGEHEND" ? "An Kunde verschickt" : "Kommt zu dir"} />
          {s.auftrag && <Zeile titel="Auftrag" wert={`${auftragNummer(s.auftrag.id)} ${s.auftrag.titel}`} href={`/auftraege/${s.auftrag.id}`} />}
        </Gruppe>

        {s.meldung && (
          <Gruppe titel="Letzte Nachricht" fuss={s.meldungAm ? s.meldungAm.toLocaleString("de-DE", ZEIT) : undefined}>
            <li className="px-4 py-3 text-[17px]">{s.meldung}</li>
          </Gruppe>
        )}

        {s.mails.length > 0 && (
          <Gruppe titel="Mails dazu">
            {s.mails.map((m) => (
              <Zeile key={m.id} href={nachrichtLink(m.ordner, m.uid)} titel={m.betreff} unter={m.datum.toLocaleString("de-DE", ZEIT)} />
            ))}
          </Gruppe>
        )}

        <Gruppe titel="Auftrag verknüpfen" fuss="Für Pakete an Kunden: dann steht das Paket auch im Auftrag.">
          <li className="px-4 py-2">
            <form action={sendungAktion} className="flex items-center gap-2">
              <input type="hidden" name="id" value={s.id} />
              <input type="hidden" name="was" value="auftrag" />
              <select name="auftragId" defaultValue={s.auftragId ?? ""} aria-label="Auftrag" className="h-10 min-w-0 flex-1 rounded-lg border bg-card px-2 text-[15px]">
                <option value="">– kein Auftrag –</option>
                {auftraege.map((a) => (
                  <option key={a.id} value={a.id}>
                    {auftragNummer(a.id)} {a.titel} ({a.kunde})
                  </option>
                ))}
              </select>
              <Button type="submit" variant="outline" className="h-10">
                Übernehmen
              </Button>
            </form>
          </li>
        </Gruppe>

        <Gruppe>
          {s.status !== "ZUGESTELLT" && <AktionKnopf id={s.id} was="zugestellt">Ist angekommen</AktionKnopf>}
          <AktionKnopf id={s.id} was="richtung">
            {s.richtung === "AUSGEHEND" ? "Ist doch ein Paket an mich" : "Ist ein Paket an einen Kunden"}
          </AktionKnopf>
          <AktionKnopf id={s.id} was={s.ausgeblendet ? "einblenden" : "ausblenden"} rot={!s.ausgeblendet}>
            {s.ausgeblendet ? "Wieder anzeigen" : "Ausblenden (kein Paket / erledigt)"}
          </AktionKnopf>
        </Gruppe>
      </div>
    </>
  );
}
