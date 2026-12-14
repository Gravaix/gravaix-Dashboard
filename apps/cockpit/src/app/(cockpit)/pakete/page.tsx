import type { Metadata } from "next";
import { RefreshCw } from "lucide-react";
import Link from "next/link";
import { paketeJetzt, sendungAktion } from "@/app/(cockpit)/pakete/actions";
import { Gruppe, LeereZeile, PlusKnopf, Umschalter, Zeile } from "@/components/liste";
import { PageHeader } from "@/components/page-header";
import { DienstMarke } from "@/components/sendung/dienst-marke";
import { dienstName, STATUS_TEXT, tagText } from "@/lib/sendung/anzeige";
import { angekommenePakete, nachTagen, offenePakete, VERMUTLICH_DA_TAGE, type PaketMitAuftrag } from "@/lib/sendung/liste";
import { jobStand } from "@/lib/worker/status";

export const metadata: Metadata = { title: "Pakete" };

const ANSICHTEN = ["kommt", "verschickt", "angekommen"] as const;
type Ansicht = (typeof ANSICHTEN)[number];

function PaketZeile({ p, mitTag }: { p: PaketMitAuftrag; mitTag?: boolean }) {
  const st = STATUS_TEXT[p.status];
  const unter = [dienstName(p.dienst), p.auftrag ? p.auftrag.titel : p.meldung].filter(Boolean).join(" · ");
  const ohneTermin = !p.ankunft && (p.status === "ANGEKUENDIGT" || p.status === "UNTERWEGS");
  const bis = p.ankunftBis ? `–${tagText(p.ankunftBis, true)}` : "";
  return (
    <Zeile
      href={`/pakete/${p.id}`}
      titel={p.titel}
      unter={unter}
      links={<DienstMarke dienst={p.dienst} />}
      wert={mitTag && p.ankunft ? `${tagText(p.ankunft, true)}${bis}` : ohneTermin ? `seit ${tagText(p.createdAt, true)}` : st.name}
      wertKlasse={mitTag ? undefined : st.klasse}
    />
  );
}

/** Zeile mit Knopf „Ist da“ für Pakete, die eigentlich schon angekommen sein müssten. */
function SchonDaZeile({ p }: { p: PaketMitAuftrag }) {
  const seit = p.ankunft ? `sollte am ${tagText(p.ankunft, true)} kommen` : `letzte Nachricht ${tagText(p.meldungAm ?? p.createdAt, true)}`;
  return (
    <li className="flex items-center gap-3 pl-4">
      <DienstMarke dienst={p.dienst} />
      <span className="trenner flex min-h-11 min-w-0 flex-1 items-center gap-2 border-border py-2.5 pr-3">
        <Link href={`/pakete/${p.id}`} className="min-w-0 flex-1 text-[17px] leading-snug hover:opacity-80">
          <span className="block break-words">{p.titel}</span>
          <span className="block truncate text-[15px] text-muted-foreground">
            {dienstName(p.dienst)} · {seit}
          </span>
        </Link>
        {p.richtung === "EINGEHEND" && (
          <form action={sendungAktion}>
            <input type="hidden" name="id" value={p.id} />
            <input type="hidden" name="was" value="zugestellt" />
            <button type="submit" className="rounded-full bg-ton-gruen/15 px-3 py-1.5 text-[15px] font-semibold text-ton-gruen hover:bg-ton-gruen/25">
              Ist da
            </button>
          </form>
        )}
      </span>
    </li>
  );
}

export default async function PaketePage({ searchParams }: PageProps<"/pakete">) {
  const sp = await searchParams;
  const ansicht: Ansicht = ANSICHTEN.find((a) => a === sp.ansicht) ?? "kommt";
  const [kommt, verschickt, angekommen, job] = await Promise.all([
    offenePakete("EINGEHEND"),
    offenePakete("AUSGEHEND"),
    angekommenePakete(),
    jobStand().then((j) => j.find((x) => x.name === "pakete")),
  ]);
  const liste = ansicht === "kommt" ? kommt : ansicht === "verschickt" ? verschickt : angekommen;

  return (
    <>
      <PageHeader title="Pakete">
        <form action={paketeJetzt}>
          <button type="submit" className="inline-flex items-center gap-1 px-1 text-[17px] text-brand hover:opacity-80">
            <RefreshCw className="size-4" /> Jetzt prüfen
          </button>
        </form>
        <PlusKnopf href={`/pakete/neu${ansicht === "verschickt" ? "?richtung=AUSGEHEND" : ""}`} label="Paket eintragen" />
      </PageHeader>

      {typeof sp.meldung === "string" && <p className="mb-4 rounded-xl bg-ton-gruen/12 px-4 py-2.5 text-[15px] text-ton-gruen">{sp.meldung}</p>}
      {typeof sp.fehler === "string" && (
        <p role="alert" className="mb-4 rounded-xl bg-destructive/10 px-4 py-2.5 text-[15px] text-destructive">
          {sp.fehler}
        </p>
      )}

      <Umschalter
        aktiv={ansicht}
        optionen={[
          { wert: "kommt", name: `Kommt an (${kommt.length})`, href: "/pakete" },
          { wert: "verschickt", name: `Verschickt (${verschickt.length})`, href: "/pakete?ansicht=verschickt" },
          { wert: "angekommen", name: "Angekommen", href: "/pakete?ansicht=angekommen" },
        ]}
      />

      {liste.length === 0 ? (
        <Gruppe>
          <LeereZeile>
            {ansicht === "kommt"
              ? "Gerade ist kein Paket zu dir unterwegs."
              : ansicht === "verschickt"
                ? "Keine verschickten Pakete unterwegs."
                : "In den letzten 30 Tagen ist nichts angekommen."}
          </LeereZeile>
        </Gruppe>
      ) : ansicht === "angekommen" ? (
        <Gruppe titel="Letzte 30 Tage">
          {liste.map((p) => (
            <PaketZeile key={p.id} p={p} mitTag />
          ))}
        </Gruppe>
      ) : (
        nachTagen(liste).map((g) =>
          g.titel === "Schon angekommen?" ? (
            <Gruppe key={g.titel} titel={g.titel} fuss={`Seit ein paar Tagen keine Nachricht mehr. Nach ${VERMUTLICH_DA_TAGE} Tagen ohne Nachricht gilt ein Paket automatisch als angekommen.`}>
              {g.pakete.map((p) => (
                <SchonDaZeile key={p.id} p={p} />
              ))}
            </Gruppe>
          ) : (
            <Gruppe key={g.titel} titel={g.titel}>
              {g.pakete.map((p) => (
                <PaketZeile key={p.id} p={p} />
              ))}
            </Gruppe>
          ),
        )
      )}

      <p className="px-4 text-[13px] text-muted-foreground">
        Der Worker liest alle 10 Minuten die Versand-Mails (Posteingang, „2 Lieferanten“, „3 Versand & Tracking“, Gesendet) der letzten 30 Tage.
        {job?.letzterLauf && ` Zuletzt: ${job.letzterLauf.toLocaleString("de-DE", { timeZone: "Europe/Berlin", dateStyle: "short", timeStyle: "short" })}${job.ok === false ? " – mit Fehler" : ""}.`}
        {" "}Der Stand kommt aus den Mails, nicht live vom Paketdienst – „Live beim Paketdienst ansehen“ im Paket zeigt den aktuellen.
      </p>
    </>
  );
}
