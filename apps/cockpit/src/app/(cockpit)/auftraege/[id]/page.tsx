import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Mail, Users } from "lucide-react";
import { auftragSpeichern, statusSetzen } from "@/app/(cockpit)/auftraege/actions";
import { Button } from "@/components/ui/button";
import { AngebotListe } from "@/components/angebot/angebot-liste";
import { AuftragDateien } from "@/components/auftrag/auftrag-dateien";
import { DateiHochladen } from "@/components/auftrag/datei-hochladen";
import { FOTO_FEHLER } from "@/lib/datei-typen";
import { AuftragFormular } from "@/components/auftrag/auftrag-formular";
import { AuftragLoeschen } from "@/components/auftrag/auftrag-loeschen";
import { FreigabeBereich } from "@/components/freigabe/freigabe-bereich";
import { PageHeader } from "@/components/page-header";
import { centZuEingabe } from "@/lib/auftrag/geld";
import { auftragNummer, nachbar, SPALTEN, statusName } from "@/lib/auftrag/status";
import { satzZuText } from "@/lib/auftrag/steuer";
import { prisma } from "@/lib/db";
import { FREIGABE_STATUS, FREIGABE_TYP, ZEIT, abgelaufen, freigabeLink } from "@/lib/freigabe/freigabe";
import { kundenVorschlaege } from "@/lib/kunde/kunde";

export const metadata: Metadata = { title: "Auftrag" };

const DATUM = { timeZone: "Europe/Berlin", dateStyle: "medium", timeStyle: "short" } as const;

export default async function AuftragPage({ params, searchParams }: PageProps<"/auftraege/[id]">) {
  const id = Number((await params).id);
  const suche = await searchParams;
  if (!Number.isInteger(id) || id < 1) notFound();
  const a = await prisma.auftrag.findUnique({
    where: { id },
    // Ohne den Dateiinhalt – der wird erst beim Öffnen geladen.
    include: {
      angebote: { select: { id: true, nummer: true, datum: true, gueltigBis: true, mwstSatz: true, positionen: true, status: true }, orderBy: { id: "desc" } },
      dateien: { select: { id: true, name: true, typ: true, groesse: true, art: true }, orderBy: { createdAt: "asc" } },
      freigaben: { orderBy: { version: "desc" } },
    },
  });
  if (!a) notFound();
  const kunden = await kundenVorschlaege();
  const hochgeladen = Number(suche.hochgeladen);
  const fotoAnzahl = a.dateien.filter((d) => d.art === "FOTO").length;
  const weiter = nachbar(a.status, 1);
  const stufe = SPALTEN.findIndex((s) => s.status === a.status);

  return (
    <>
      <PageHeader
        title={a.titel}
        description={`${auftragNummer(a.id)} · ${a.kunde} · ${statusName(a.status)} · geändert ${a.updatedAt.toLocaleString("de-DE", DATUM)}`}
      />
      {weiter && (
        // Der nächste Schritt als großer Knopf – ersetzt die Pfeile vom alten Board
        <form action={statusSetzen} className="mb-4 max-w-2xl">
          <input type="hidden" name="id" value={a.id} />
          <input type="hidden" name="status" value={weiter} />
          <div className="mb-3 flex gap-1" aria-label={`Stand: ${statusName(a.status)}`}>
            {SPALTEN.map((s, i) => (
              <span key={s.status} className={i <= stufe ? "h-1 flex-1 rounded-full bg-primary" : "h-1 flex-1 rounded-full bg-muted"} />
            ))}
          </div>
          <Button type="submit" size="lg" className="h-12 w-full rounded-xl text-[17px] font-semibold">
            Weiter zu „{statusName(weiter)}“
          </Button>
        </form>
      )}
      {a.kundeId && (
        <Link
          href={`/kunden/${a.kundeId}`}
          className="mb-3 flex max-w-2xl items-center gap-2 rounded-lg border px-3 py-2 text-sm hover:bg-muted"
        >
          <Users className="size-4 shrink-0 text-muted-foreground" />
          <span className="text-muted-foreground">Kundenkarte:</span>
          <span className="truncate underline underline-offset-2">{a.kunde}</span>
        </Link>
      )}
      {(a.status === "PRODUKTION" || a.status === "VERSAND" || a.status === "ERLEDIGT") && (
        // Am Handy liegt der Foto-Bereich weit unten – hier direkt die Kamera öffnen
        <div className="mb-3 flex max-w-2xl items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm md:hidden">
          <a href="#fotos" className="text-muted-foreground underline underline-offset-2">
            {fotoAnzahl === 0 ? "Noch kein Foto vom fertigen Stück" : `${fotoAnzahl} ${fotoAnzahl === 1 ? "Foto" : "Fotos"} vom fertigen Stück`}
          </a>
          <DateiHochladen auftragId={a.id} art="FOTO" />
        </div>
      )}
      {a.mailMessageId && (
        <Link
          href={`/auftraege/${a.id}/mail`}
          className="mb-4 flex max-w-2xl items-start gap-2 rounded-lg border px-3 py-2 text-sm hover:bg-muted"
        >
          <Mail className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
          <span className="min-w-0 break-words">
            <span className="text-muted-foreground">Verknüpfte Mail: </span>
            <span className="underline underline-offset-2">{a.mailBetreff || "Mail öffnen"}</span>
          </span>
        </Link>
      )}
      <AuftragFormular
        // neu aufbauen, wenn sich der Auftrag geändert hat (z. B. Status über den Knopf oben)
        key={a.updatedAt.getTime()}
        aktion={auftragSpeichern}
        kunden={kunden}
        knopf="Speichern"
        werte={{
          id: a.id,
          titel: a.titel,
          kunde: a.kunde,
          kundeEmail: a.kundeEmail ?? "",
          produkt: a.produkt ?? "",
          menge: a.menge ? String(a.menge) : "",
          gravur: a.gravur ?? "",
          preis: centZuEingabe(a.preisCent),
          steuer: satzZuText(a.mwstSatz),
          deadline: a.deadline ? a.deadline.toISOString().slice(0, 10) : "",
          status: a.status,
          quelle: a.quelle,
          material: centZuEingabe(a.materialCent),
          notizen: a.notizen ?? "",
        }}
      />
      <AngebotListe auftragId={a.id} angebote={a.angebote} />
      <AuftragDateien
        auftragId={a.id}
        dateien={a.dateien}
        fertig={a.status === "VERSAND" || a.status === "ERLEDIGT"}
        beiFotos={Boolean(suche.foto) || suche.fehler === FOTO_FEHLER}
        hinweis={
          hochgeladen > 0
            ? suche.foto
              ? `${hochgeladen === 1 ? "Foto" : `${hochgeladen} Fotos`} gespeichert – auch in der Galerie.`
              : `${hochgeladen === 1 ? "1 Datei" : `${hochgeladen} Dateien`} hochgeladen.`
            : undefined
        }
        fehler={typeof suche.fehler === "string" ? suche.fehler : undefined}
      />
      <FreigabeBereich
        auftragId={a.id}
        versionen={a.freigaben.map((f) => ({
          id: f.id,
          version: f.version,
          status: FREIGABE_STATUS[f.status],
          offen: f.status === "OFFEN",
          link: freigabeLink(f.token),
          erstellt: f.createdAt.toLocaleString("de-DE", ZEIT),
          entschieden: f.entschiedenAm?.toLocaleString("de-DE", ZEIT) ?? null,
          kundeName: f.kundeName,
          kommentar: f.kommentar,
          gueltigBis: f.gueltigBis.toLocaleDateString("de-DE", { timeZone: "Europe/Berlin", dateStyle: "medium" }),
          abgelaufen: abgelaufen(f),
          entscheidung: f.status === "FREIGEGEBEN" || f.status === "AENDERUNG" ? f.status : null,
        }))}
        dateien={a.dateien.filter((d) => d.art === "VORLAGE" && FREIGABE_TYP.test(d.typ)).map((d) => ({ id: d.id, name: d.name }))}
        vorbelegung={{ produkt: a.produkt ?? "", menge: a.menge ? String(a.menge) : "", gravurtext: a.gravur ?? "" }}
      />
      <AuftragLoeschen id={a.id} titel={a.titel} />
    </>
  );
}
