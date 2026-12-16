import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, BarChart3, CalendarClock, Gauge, Pencil, RefreshCw, Scale, Table2, Target, TrendingUp, type LucideIcon } from "lucide-react";
import { lexwareZahlenJetzt } from "@/app/(cockpit)/ziele/actions";
import { Symbol, type Ton } from "@/components/ton";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { EinnahmenAusgaben } from "@/components/ziele/einnahmen-ausgaben";
import { Fortschritt } from "@/components/ziele/fortschritt";
import { KennzahlenBlock } from "@/components/ziele/kennzahlen-block";
import { TerminListe } from "@/components/ziele/termin-liste";
import { UmsatzDiagramm } from "@/components/ziele/umsatz-diagramm";
import { centZuEuroRund } from "@/lib/auftrag/geld";
import { lexwareEingerichtet } from "@/lib/lexware/client";
import { jobStand } from "@/lib/worker/status";
import { kostenVonHand } from "@/lib/kosten/uebersicht";
import { heute as heuteTag } from "@/lib/kalender/zeit";
import { cn } from "@/lib/utils";
import { kennzahlenJahr } from "@/lib/ziele/kennzahlen";
import { naechsteTermine } from "@/lib/ziele/termine";
import {
  MONATE,
  MONATE_KURZ,
  WARN_QUOTE,
  fruehwarnung,
  istJahr,
  planJahre,
  prozent,
  quartale,
  stichtag,
  summe,
  umsatzJahr,
  zielBisHeute,
} from "@/lib/ziele/umsatz";

export const metadata: Metadata = { title: "Ziele" };

function Kachel({
  titel,
  icon,
  ton = "grau",
  children,
  className,
}: {
  titel: string;
  icon?: LucideIcon;
  ton?: Ton;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("flex min-w-0 flex-col gap-2 rounded-2xl border bg-card p-4 md:p-5", className)}>
      <h2 className="mb-1 flex items-center gap-2.5 text-sm font-medium text-muted-foreground">
        {icon && <Symbol icon={icon} ton={ton} />}
        {titel}
      </h2>
      {children}
    </section>
  );
}

/** „1.200 € vor Plan“ / „800 € hinter Plan“ */
function Abstand({ ist, soll }: { ist: number; soll: number }) {
  const diff = ist - soll;
  if (soll === 0 && ist === 0) return null;
  return (
    <p className={cn("text-sm", diff >= 0 ? "text-foreground" : "font-medium text-destructive")}>
      {diff >= 0 ? `${centZuEuroRund(diff)} vor Plan` : `${centZuEuroRund(-diff)} hinter Plan`}
      <span className="font-normal text-muted-foreground"> · Stand heute laut Plan {centZuEuroRund(soll)}</span>
    </p>
  );
}

export default async function ZielePage({ searchParams }: PageProps<"/ziele">) {
  const params = await searchParams;
  const heute = stichtag();
  const gewaehlt = Number(params.jahr);
  const jahr = istJahr(gewaehlt) ? gewaehlt : heute.jahr;

  const tag = heuteTag();
  const [monate, jahre, kennzahlen, termine, jobs, vonHand] = await Promise.all([
    umsatzJahr(jahr),
    planJahre(heute.jahr),
    kennzahlenJahr(jahr, heute),
    naechsteTermine(tag, 4),
    jobStand(),
    kostenVonHand(jahr, heute),
  ]);
  const terminListe = [...termine.ueberfaellig, ...termine.kommend];
  if (!jahre.includes(jahr)) jahre.push(jahr);

  const istLaufend = jahr === heute.jahr;
  const mitLexware = monate.some((m) => m.lexware);
  const abgleich = jobs.find((j) => j.name === "zahlen")!;
  const zielJahr = summe(monate, "zielCent");
  const istJahrCent = summe(monate, "istCent");
  const sollHeute = zielBisHeute(monate, jahr, heute);
  const qs = quartale(monate, jahr, heute);
  const warnung = fruehwarnung(qs);
  const ohnePreis = monate.reduce((s, m) => s + m.ohnePreis, 0);
  const dieserMonat = istLaufend ? monate[heute.monat - 1] : null;
  const restTage = heute.tageImMonat - heute.tag;

  return (
    <>
      <PageHeader title="Ziele" description="Umsatz netto gegen den Plan aus dem Geschäftsplan" />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <nav className="flex flex-wrap gap-1" aria-label="Jahr">
          {jahre.map((j) => (
            <Link
              key={j}
              href={`/ziele?jahr=${j}`}
              aria-current={j === jahr ? "page" : undefined}
              className="rounded-lg px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted aria-[current=page]:bg-muted aria-[current=page]:text-brand"
            >
              {j}
            </Link>
          ))}
        </nav>
        <div className="flex flex-wrap gap-2">
          {lexwareEingerichtet() && (
            <form action={lexwareZahlenJetzt}>
              <input type="hidden" name="jahr" value={jahr} />
              <Button type="submit" variant="outline" size="sm" title="Läuft sonst automatisch alle 6 Stunden">
                <RefreshCw /> Lexware abgleichen
              </Button>
            </form>
          )}
          <Button variant="outline" size="sm" nativeButton={false} render={<Link href={`/ziele/bearbeiten?jahr=${jahr}`} />}>
            <Pencil /> Ziele & Korrekturen
          </Button>
        </div>
      </div>

      {lexwareEingerichtet() && abgleich.ok === false && (
        <p className="mb-4 rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">Lexware-Abgleich fehlgeschlagen: {abgleich.meldung}</p>
      )}

      {warnung && (
        <p className="mb-4 flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-destructive" />
          <span>
            <span className="font-medium">Frühwarnung:</span> Quartal {warnung[0]} und {warnung[1]} lagen beide unter{" "}
            {Math.round(WARN_QUOTE * 100)} % des Plans. Laut Geschäftsplan jetzt mit Steuerberater und Hausbank sprechen
            (Kosten, Akquise, Privatentnahmen).
          </span>
        </p>
      )}

      <div className="grid gap-3 md:grid-cols-2">
        {dieserMonat ? (
          <Kachel titel={`${MONATE[heute.monat - 1]} ${jahr}`} icon={TrendingUp} ton="gold">
            <p className="text-5xl font-semibold tracking-tight">{centZuEuroRund(dieserMonat.istCent)}</p>
            <p className="text-sm text-muted-foreground">
              {dieserMonat.zielCent > 0 ? (
                <>
                  von {centZuEuroRund(dieserMonat.zielCent)} Ziel · {prozent(dieserMonat.istCent, dieserMonat.zielCent)} %
                </>
              ) : (
                "Für diesen Monat ist kein Ziel eingetragen."
              )}
            </p>
            {dieserMonat.zielCent > 0 && (
              <>
                <Fortschritt
                  ist={dieserMonat.istCent}
                  ziel={dieserMonat.zielCent}
                  soll={Math.round((dieserMonat.zielCent * heute.tag) / heute.tageImMonat)}
                />
                <p className="text-sm">
                  {dieserMonat.istCent >= dieserMonat.zielCent
                    ? "Monatsziel erreicht."
                    : `Noch ${centZuEuroRund(dieserMonat.zielCent - dieserMonat.istCent)} – ${restTage === 0 ? "heute ist der letzte Tag" : restTage === 1 ? "noch 1 Tag" : `noch ${restTage} Tage`}.`}
                </p>
              </>
            )}
          </Kachel>
        ) : (
          <Kachel titel={jahr < heute.jahr ? `${jahr} abgeschlossen` : `${jahr} kommt noch`} icon={TrendingUp} ton="gold">
            <p className="text-5xl font-semibold tracking-tight">{centZuEuroRund(jahr < heute.jahr ? istJahrCent : zielJahr)}</p>
            <p className="text-sm text-muted-foreground">
              {jahr < heute.jahr
                ? zielJahr > 0
                  ? `Umsatz im Jahr · Ziel war ${centZuEuroRund(zielJahr)} (${prozent(istJahrCent, zielJahr)} %)`
                  : "Umsatz im Jahr"
                : "Jahresziel laut Plan"}
            </p>
          </Kachel>
        )}

        <Kachel titel={`Jahr ${jahr}`} icon={Target} ton="gold">
          <p className="text-3xl font-semibold tracking-tight">
            {centZuEuroRund(istJahrCent)}
            <span className="text-base font-normal text-muted-foreground"> von {zielJahr > 0 ? centZuEuroRund(zielJahr) : "– (kein Ziel)"}</span>
          </p>
          {zielJahr > 0 && (
            <>
              <Fortschritt ist={istJahrCent} ziel={zielJahr} soll={istLaufend ? sollHeute : undefined} />
              {istLaufend && <Abstand ist={istJahrCent} soll={sollHeute} />}
              <ul className="mt-1 grid grid-cols-4 gap-2">
                {qs.map((q) => {
                  const p = prozent(q.istCent, q.zielCent);
                  const kritisch = q.abgeschlossen && p !== null && p < WARN_QUOTE * 100;
                  return (
                    <li key={q.nr} className="rounded-lg bg-muted/60 px-2 py-1.5 text-center">
                      <span className="block text-xs text-muted-foreground">Q{q.nr}</span>
                      <span className={cn("block text-sm font-medium tabular-nums", kritisch && "text-destructive")}>
                        {q.abgeschlossen || (istLaufend && (q.nr - 1) * 3 < heute.monat) ? (p === null ? "–" : `${p} %`) : "–"}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </Kachel>

        <Kachel titel="Nächste Termine aus dem Plan" icon={CalendarClock} ton="lila" className="md:col-span-2">
          {terminListe.length ? (
            <TerminListe termine={terminListe} heute={tag} />
          ) : (
            <p className="text-sm text-muted-foreground">Keine offenen Termine.</p>
          )}
          <Button variant="ghost" size="sm" className="self-start" nativeButton={false} render={<Link href="/ziele/termine" />}>
            <CalendarClock /> Alle Termine & Meilensteine
          </Button>
        </Kachel>

        <Kachel titel="Umsatz pro Monat" icon={BarChart3} ton="blau" className="md:col-span-2">
          <UmsatzDiagramm
            aktuell={istLaufend ? heute.monat : undefined}
            monate={monate.map((m) => ({
              name: `${MONATE[m.monat - 1]} ${jahr}`,
              kurz: MONATE_KURZ[m.monat - 1],
              zielCent: m.zielCent,
              istCent: m.istCent,
              zukunft: jahr > heute.jahr || (istLaufend && m.monat > heute.monat),
            }))}
          />
        </Kachel>

        {mitLexware && (
          <Kachel titel={`Einnahmen und Ausgaben ${jahr}`} icon={Scale} ton="gruen" className="md:col-span-2">
            <EinnahmenAusgaben monate={monate} vonHand={vonHand} bisMonat={istLaufend ? heute.monat : jahr < heute.jahr ? 12 : 0} stand={abgleich.letzterLauf} />
          </Kachel>
        )}

        <Kachel titel={`Kennzahlen ${jahr}`} icon={Gauge} ton="gruen" className="md:col-span-2">
          <KennzahlenBlock k={kennzahlen} />
          <p className="text-xs text-muted-foreground">
            Aus dem Auftragsboard: Anfragen und Quote nach Anlagedatum, Umsatz nach Erledigt-Datum. Für Quote, Quelle und Materialquote beim
            Auftrag Status „Abgesagt“, Quelle und Materialkosten pflegen.
          </p>
        </Kachel>

        <Kachel titel="Monate im Detail" icon={Table2} ton="grau" className="md:col-span-2">
          <div className="-mx-4 overflow-x-auto px-4">
            <table className="w-full min-w-[34rem] text-sm tabular-nums">
              <thead className="text-xs text-muted-foreground">
                <tr className="border-b text-right">
                  <th className="py-2 text-left font-medium">Monat</th>
                  <th className="py-2 font-medium">Ziel</th>
                  <th className="py-2 font-medium">{mitLexware ? "Lexware" : "Aufträge"}</th>
                  <th className="py-2 font-medium">Korrektur</th>
                  <th className="py-2 font-medium">Ist</th>
                  <th className="py-2 font-medium">Erreicht</th>
                </tr>
              </thead>
              <tbody>
                {monate.map((m) => {
                  const zukunft = jahr > heute.jahr || (istLaufend && m.monat > heute.monat);
                  const p = prozent(m.istCent, m.zielCent);
                  return (
                    <tr key={m.monat} className={cn("border-b text-right last:border-0", istLaufend && m.monat === heute.monat && "bg-muted/50")}>
                      <td className="py-2 text-left">
                        {MONATE[m.monat - 1]}
                        {m.notiz && <span className="block max-w-48 truncate text-xs text-muted-foreground">{m.notiz}</span>}
                      </td>
                      <td className="py-2">{m.zielCent ? centZuEuroRund(m.zielCent) : "–"}</td>
                      <td className="py-2">
                        {m.lexware ? (
                          m.lexware.einnahmenBelege ? (
                            <>
                              {centZuEuroRund(m.lexware.umsatzCent)}
                              <span className="block text-xs text-muted-foreground">
                                {m.lexware.einnahmenBelege === 1 ? "1 Beleg" : `${m.lexware.einnahmenBelege} Belege`}
                              </span>
                            </>
                          ) : (
                            "–"
                          )
                        ) : m.auftraege ? (
                          <>
                            {centZuEuroRund(m.boardCent)}
                            <span className="block text-xs text-muted-foreground">
                              {m.auftraege} erledigt{m.ohnePreis ? `, ${m.ohnePreis} ohne Preis` : ""}
                            </span>
                          </>
                        ) : (
                          "–"
                        )}
                      </td>
                      <td className="py-2">{m.korrekturCent ? centZuEuroRund(m.korrekturCent) : "–"}</td>
                      <td className="py-2 font-medium">{zukunft && m.istCent === 0 ? "–" : centZuEuroRund(m.istCent)}</td>
                      <td className="py-2">{zukunft || p === null ? "–" : `${p} %`}</td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="border-t text-right font-medium">
                  <td className="py-2 text-left">Summe</td>
                  <td className="py-2">{centZuEuroRund(zielJahr)}</td>
                  <td className="py-2">{centZuEuroRund(mitLexware ? monate.reduce((s, m) => s + (m.lexware?.umsatzCent ?? 0), 0) : summe(monate, "boardCent"))}</td>
                  <td className="py-2">{centZuEuroRund(summe(monate, "korrekturCent"))}</td>
                  <td className="py-2">{centZuEuroRund(istJahrCent)}</td>
                  <td className="py-2">{prozent(istJahrCent, zielJahr) === null ? "–" : `${prozent(istJahrCent, zielJahr)} %`}</td>
                </tr>
              </tfoot>
            </table>
          </div>
          <p className="text-xs text-muted-foreground">
            {mitLexware
              ? "Ist = Rechnungen und Einnahmen aus Lexware (nach Belegdatum, auch noch nicht bezahlte) plus Korrektur von Hand. Entwürfe und Stornos zählen nicht."
              : "Ist = erledigte Aufträge (Preis netto, im Monat, in dem sie auf „Erledigt“ gesetzt wurden) plus Korrektur von Hand."}
            {!mitLexware && ohnePreis === 1 && " 1 erledigter Auftrag hat noch keinen Preis und zählt nicht mit."}
            {!mitLexware && ohnePreis > 1 && ` ${ohnePreis} erledigte Aufträge haben noch keinen Preis und zählen nicht mit.`}
          </p>
        </Kachel>
      </div>
    </>
  );
}
