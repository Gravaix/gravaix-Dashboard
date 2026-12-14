import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Camera, CheckCircle2, ChevronLeft, FileText, Mail, PackageCheck, PenLine } from "lucide-react";
import { dienstName, STATUS_TEXT, tagText } from "@/lib/sendung/anzeige";
import { auftragSpeichern, statusSetzen } from "@/app/(cockpit)/auftraege/actions";
import { Button } from "@/components/ui/button";
import { AngebotListe } from "@/components/angebot/angebot-liste";
import { AuftragDateien } from "@/components/auftrag/auftrag-dateien";
import { DateiHochladen } from "@/components/auftrag/datei-hochladen";
import { FOTO_FEHLER } from "@/lib/datei-typen";
import { AuftragFormular } from "@/components/auftrag/auftrag-formular";
import { AuftragLoeschen } from "@/components/auftrag/auftrag-loeschen";
import { FreigabeBereich } from "@/components/freigabe/freigabe-bereich";
import { Gruppe, KopfLink, Zeile, ZeilenSymbol } from "@/components/liste";
import { PageHeader } from "@/components/page-header";
import { DienstMarke } from "@/components/sendung/dienst-marke";
import { centZuEingabe, centZuEuro } from "@/lib/auftrag/geld";
import { auftragNummer, nachbar, SPALTEN, statusName } from "@/lib/auftrag/status";
import { preisRechnung, satzZuText } from "@/lib/auftrag/steuer";
import { prisma } from "@/lib/db";
import { FREIGABE_STATUS, FREIGABE_TYP, ZEIT, abgelaufen, freigabeLink } from "@/lib/freigabe/freigabe";
import { kundenVorschlaege } from "@/lib/kunde/kunde";

export const metadata: Metadata = { title: "Auftrag" };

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
      sendungen: { where: { ausgeblendet: false }, orderBy: { createdAt: "desc" }, select: { id: true, dienst: true, nummer: true, status: true, ankunft: true } },
    },
  });
  if (!a) notFound();
  const kunden = await kundenVorschlaege();
  const hochgeladen = Number(suche.hochgeladen);
  const fotoAnzahl = a.dateien.filter((d) => d.art === "FOTO").length;
  const weiter = nachbar(a.status, 1);
  const stufe = SPALTEN.findIndex((s) => s.status === a.status);

  const bearbeiten = suche.bearbeiten === "1";
  const vorlagen = a.dateien.length - fotoAnzahl;
  const freigabe = a.freigaben[0];
  const preis = a.preisCent !== null ? preisRechnung(a.preisCent, a.mwstSatz) : null;
  const freigabeFarbe: Record<string, string> = { gruen: "text-ton-gruen", gold: "text-ton-gold", blau: "text-ton-blau" };
  const fotoMoeglich = a.status === "PRODUKTION" || a.status === "VERSAND" || a.status === "ERLEDIGT";

  return (
    <>
      <PageHeader title={a.titel} description={`${auftragNummer(a.id)} · ${a.kunde}`}>
        <KopfLink href="/auftraege">
          <span className="-ml-2 inline-flex items-center"><ChevronLeft className="size-6" strokeWidth={2.4} />Aufträge</span>
        </KopfLink>
        <span className="flex-1" />
        <KopfLink href={bearbeiten ? `/auftraege/${a.id}` : `/auftraege/${a.id}?bearbeiten=1`}>{bearbeiten ? "Fertig" : "Bearbeiten"}</KopfLink>
      </PageHeader>

      <div className="max-w-2xl">
        <div className="mb-5 px-1">
          <div className="flex gap-1" aria-label={`Stand: ${statusName(a.status)}`}>
            {SPALTEN.map((s, i) => (
              <span key={s.status} className={i <= stufe ? "h-1 flex-1 rounded-full bg-primary" : "h-1 flex-1 rounded-full bg-muted"} />
            ))}
          </div>
          <p className="mt-1.5 text-[15px] text-muted-foreground">{a.status === "ABGESAGT" ? "Abgesagt" : statusName(a.status)}</p>
        </div>

        {weiter && !bearbeiten && (
          // Der nächste Schritt als großer Knopf
          <form action={statusSetzen} className="mb-7">
            <input type="hidden" name="id" value={a.id} />
            <input type="hidden" name="status" value={weiter} />
            <Button type="submit" size="lg" className="h-[50px] w-full rounded-xl text-[17px] font-semibold">
              Weiter zu „{statusName(weiter)}“
            </Button>
          </form>
        )}

        {bearbeiten ? (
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
        ) : (
          <>
            <Gruppe>
              <Zeile titel="Kunde" wert={a.kunde} href={a.kundeId ? `/kunden/${a.kundeId}` : undefined} />
              {(a.menge || a.produkt) && (
                <Zeile titel="Menge" wert={[a.menge && `${a.menge.toLocaleString("de-DE")} ×`, a.produkt].filter(Boolean).join(" ")} />
              )}
              <Zeile
                titel="Preis"
                wert={preis ? `${centZuEuro(preis.brutto)}${a.mwstSatz !== null ? " brutto" : ""}` : "noch offen"}
                href={a.preisCent === null ? "/preise/rechner" : undefined}
              />
              <Zeile
                titel="Liefern bis"
                wert={a.deadline ? a.deadline.toLocaleDateString("de-DE", { timeZone: "UTC", day: "numeric", month: "long" }) : "kein Termin"}
              />
              {a.quelle === "LASERGRAFICS" && <Zeile titel="Herkunft" wert="Lasergrafics" />}
            </Gruppe>

            {(a.gravur || a.notizen) && (
              <Gruppe titel={a.gravur ? "Gravur" : "Notizen"}>
                <li className="whitespace-pre-wrap px-4 py-3 text-[17px]">{a.gravur || a.notizen}</li>
                {a.gravur && a.notizen && <li className="whitespace-pre-wrap border-t px-4 py-3 text-[15px] text-muted-foreground">{a.notizen}</li>}
              </Gruppe>
            )}

            <Gruppe>
              <Zeile
                href="#freigabe"
                titel="Gravurfreigabe"
                links={<ZeilenSymbol icon={CheckCircle2} farbe="bg-[#34C759]" />}
                wert={freigabe ? FREIGABE_STATUS[freigabe.status].name : "noch keine"}
                wertKlasse={freigabe ? freigabeFarbe[FREIGABE_STATUS[freigabe.status].ton] : undefined}
              />
              <Zeile href="#angebote" titel="Angebote" links={<ZeilenSymbol icon={FileText} farbe="bg-[#5856D6]" />} wert={a.angebote.length || "keine"} />
              <Zeile href="#dateien" titel="Gravurdateien" links={<ZeilenSymbol icon={PenLine} farbe="bg-[#007AFF]" />} wert={vorlagen || "keine"} />
              <Zeile
                href="#fotos"
                titel="Fotos vom Stück"
                links={<ZeilenSymbol icon={Camera} farbe="bg-[#FF9500]" />}
                wert={fotoAnzahl || (fotoMoeglich ? "noch keins" : "–")}
                wertKlasse={!fotoAnzahl && (a.status === "VERSAND" || a.status === "ERLEDIGT") ? "text-ton-gold" : undefined}
              />
              {a.sendungen.map((p) => (
                <Zeile
                  key={p.id}
                  href={`/pakete/${p.id}`}
                  titel="Paket"
                  unter={`${dienstName(p.dienst)} ${p.nummer}`}
                  links={<DienstMarke dienst={p.dienst} />}
                  wert={p.status === "ZUGESTELLT" && p.ankunft ? `zugestellt ${tagText(p.ankunft, true)}` : STATUS_TEXT[p.status].name}
                  wertKlasse={STATUS_TEXT[p.status].klasse}
                />
              ))}
              {a.sendungen.length === 0 && (a.status === "VERSAND" || a.status === "ERLEDIGT") && (
                <Zeile href={`/pakete/neu?auftrag=${a.id}`} titel="Sendungsnummer eintragen" links={<ZeilenSymbol icon={PackageCheck} farbe="bg-[#A2845E]" />} />
              )}
              {a.mailMessageId && (
                <Zeile href={`/auftraege/${a.id}/mail`} titel="Mail dazu" unter={a.mailBetreff || undefined} links={<ZeilenSymbol icon={Mail} farbe="bg-[#8E8E93]" />} />
              )}
            </Gruppe>

            {fotoMoeglich && (
              // Am Handy direkt die Kamera öffnen, ohne nach unten zu scrollen
              <div className="mb-7 md:hidden">
                <DateiHochladen auftragId={a.id} art="FOTO" />
              </div>
            )}
          </>
        )}
      </div>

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
      {bearbeiten && <AuftragLoeschen id={a.id} titel={a.titel} />}
    </>
  );
}
