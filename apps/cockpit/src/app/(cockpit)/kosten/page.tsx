import { CalendarSync, Coins, Pencil, Table2, Tags, type LucideIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Fragment } from "react";
import { Einordnung } from "@/components/kosten/einordnung";
import { PostenFormular } from "@/components/kosten/posten-formular";
import { PageHeader } from "@/components/page-header";
import { Symbol, type Ton } from "@/components/ton";
import { centZuEingabe, centZuEuro, centZuEuroRund } from "@/lib/auftrag/geld";
import { ARTEN, EINMALIG, RHYTHMEN, type Art } from "@/lib/kosten/arten";
import { kostenLaden, type Fixposten } from "@/lib/kosten/uebersicht";
import { cn } from "@/lib/utils";
import { jobStand } from "@/lib/worker/status";
import { MONATE_KURZ } from "@/lib/ziele/monate";
import { istJahr, stichtag, summe, umsatzJahr } from "@/lib/ziele/umsatz";

export const metadata: Metadata = { title: "Kosten" };

const rhythmusName = (m: number) => RHYTHMEN.find((r) => r.monate === m)?.name ?? `alle ${m} Monate`;

const monatText = (m: string | null) => (m ? `${MONATE_KURZ[Number(m.slice(5)) - 1]} ${m.slice(0, 4)}` : "–");

function Kachel({ titel, icon, ton, children }: { titel: string; icon: LucideIcon; ton: Ton; children: React.ReactNode }) {
  return (
    <section className="mb-3 min-w-0 rounded-2xl border bg-card p-4 md:p-5">
      <h2 className="mb-3 flex items-center gap-2.5 text-sm font-medium text-muted-foreground">
        <Symbol icon={icon} ton={ton} />
        {titel}
      </h2>
      {children}
    </section>
  );
}

function Zahl({ name, wert, unter }: { name: string; wert: string; unter: string }) {
  return (
    <div className="rounded-2xl border bg-card p-4">
      <dt className="text-xs text-muted-foreground">{name}</dt>
      <dd className="text-2xl font-semibold tracking-tight tabular-nums">{wert}</dd>
      <dd className="text-xs text-muted-foreground">{unter}</dd>
    </div>
  );
}

function FixZeile({ f }: { f: Fixposten }) {
  return (
    <tr className={cn("border-b text-right", !f.aktiv && "text-muted-foreground")}>
      <td className="max-w-0 py-2 text-left">
        <span className="block truncate">{f.name}</span>
        <span className="block truncate text-xs text-muted-foreground">
          {rhythmusName(f.rhythmus)}
          {f.zuletzt ? ` · zuletzt ${MONATE_KURZ[f.zuletzt.monat - 1]} ${f.zuletzt.jahr}` : " · von Hand"}
        </span>
      </td>
      <td className="py-2 pl-2">{centZuEuro(f.proMonatCent)}</td>
      <td className="py-2 pl-2">{centZuEuroRund(f.proJahrCent)}</td>
    </tr>
  );
}

export default async function KostenPage({ searchParams }: PageProps<"/kosten">) {
  const params = await searchParams;
  const heute = stichtag();
  const gewaehlt = Number(params.jahr);
  const jahr = istJahr(gewaehlt) ? gewaehlt : heute.jahr;
  const [{ eintraege, fix, vonHand, jahre }, umsatz, jobs] = await Promise.all([kostenLaden(jahr, heute), umsatzJahr(jahr), jobStand()]);
  const abgleich = jobs.find((j) => j.name === "zahlen")!;

  const aktiv = fix.filter((f) => f.aktiv);
  const beendet = fix.filter((f) => !f.aktiv);
  const fixMonat = aktiv.reduce((s, f) => s + f.proMonatCent, 0);
  const fixJahr = aktiv.reduce((s, f) => s + f.proJahrCent, 0);
  const umsatzCent = summe(umsatz, "istCent");
  const diesenMonat = `${heute.jahr}-${String(heute.monat).padStart(2, "0")}`;
  const proArt = (art: Art) => eintraege.filter((e) => e.art === art);
  const jahresSumme = (art: Art) => proArt(art).reduce((s, e) => s + e.summeCent, 0);
  const gesamt = eintraege.reduce((s, e) => s + e.summeCent, 0);
  const anteil = (cent: number) => (umsatzCent > 0 ? `${Math.round((cent / umsatzCent) * 100)} % vom Umsatz` : `im Jahr ${jahr}`);

  const monateSumme = (liste: { monate: number[] }[]) => MONATE_KURZ.map((_, i) => liste.reduce((s, e) => s + e.monate[i], 0));
  const kategorien = (art: Art) => {
    const m = new Map<string, number[]>();
    for (const e of proArt(art)) m.set(e.kategorie, e.monate.map((c, i) => c + (m.get(e.kategorie)?.[i] ?? 0)));
    return [...m].map(([name, monate]) => ({ name, monate, summe: monate.reduce((s, c) => s + c, 0) })).sort((a, b) => b.summe - a.summe);
  };
  const geld = (c: number) => (c ? centZuEuroRund(c) : "–");

  return (
    <>
      <PageHeader title="Kosten" description="Was dein Betrieb kostet – automatisch aus Lexware, mehrmals täglich aktualisiert" />

      {jahre.length > 1 && (
        <nav className="mb-4 flex flex-wrap gap-1" aria-label="Jahr">
          {jahre.map((j) => (
            <Link
              key={j}
              href={`/kosten?jahr=${j}`}
              aria-current={j === jahr ? "page" : undefined}
              className="rounded-lg px-3 py-1.5 text-sm font-medium text-muted-foreground hover:bg-muted aria-[current=page]:bg-muted aria-[current=page]:text-brand"
            >
              {j}
            </Link>
          ))}
        </nav>
      )}

      <dl className="mb-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Zahl name="Fixkosten pro Monat" wert={centZuEuro(fixMonat)} unter={`${centZuEuroRund(fixJahr)} im Jahr`} />
        <Zahl name={`Variable Kosten ${jahr}`} wert={centZuEuroRund(jahresSumme("VARIABEL"))} unter={anteil(jahresSumme("VARIABEL"))} />
        <Zahl name={`Werbung & Sonstiges ${jahr}`} wert={centZuEuroRund(jahresSumme("SONSTIGE"))} unter={anteil(jahresSumme("SONSTIGE"))} />
        <Zahl name={`Anschaffungen ${jahr}`} wert={centZuEuroRund(jahresSumme("INVESTITION"))} unter="Maschinen, Möbel, Geräte" />
      </dl>

      <Kachel titel="Laufende Fixkosten" icon={CalendarSync} ton="lila">
        <table className="w-full table-fixed text-sm tabular-nums">
          <thead className="text-xs text-muted-foreground">
            <tr className="border-b text-right">
              <th className="py-2 text-left font-medium">Posten</th>
              <th className="w-24 py-2 font-medium">pro Monat</th>
              <th className="w-20 py-2 font-medium">pro Jahr</th>
            </tr>
          </thead>
          <tbody>
            {aktiv.map((f) => (
              <FixZeile key={f.schluessel} f={f} />
            ))}
            {!aktiv.length && (
              <tr>
                <td colSpan={3} className="py-4 text-center text-muted-foreground">
                  Noch keine festen Kosten erkannt.
                </td>
              </tr>
            )}
          </tbody>
          <tfoot>
            <tr className="text-right font-semibold">
              <td className="py-2 text-left">Summe</td>
              <td className="py-2 pl-2">{centZuEuro(fixMonat)}</td>
              <td className="py-2 pl-2">{centZuEuroRund(fixJahr)}</td>
            </tr>
          </tfoot>
        </table>
        {beendet.length > 0 && (
          <details className="mt-1 text-sm">
            <summary className="cursor-pointer py-1 text-muted-foreground">Nicht mehr aktiv ({beendet.length}) – zählt nicht mit</summary>
            <table className="w-full table-fixed tabular-nums">
              <colgroup>
                <col />
                <col className="w-24" />
                <col className="w-20" />
              </colgroup>
              <tbody>
                {beendet.map((f) => (
                  <FixZeile key={f.schluessel} f={f} />
                ))}
              </tbody>
            </table>
          </details>
        )}
        <p className="mt-2 text-xs text-muted-foreground">
          Betrag = Schnitt der letzten drei Zahlungen. Bleibt eine Zahlung aus, wandert der Posten nach „Nicht mehr aktiv“.
        </p>
      </Kachel>

      <Kachel titel="Kosten ohne Beleg in Lexware" icon={Pencil} ton="gold">
        <p className="text-sm text-muted-foreground">
          Was du in Lexware direkt am Bankumsatz buchst (z. B. Miete), kann das Cockpit nicht sehen. Trag es hier einmal ein, dann zählt es überall mit.
        </p>
        {vonHand.length > 0 && (
          <ul className="mt-3 divide-y border-y">
            {vonHand.map((r) => (
              <li key={r.schluessel}>
                <details>
                  <summary className="flex cursor-pointer items-baseline justify-between gap-2 py-2.5 text-sm">
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{r.name}</span>
                      <span className="block text-xs text-muted-foreground">
                        {r.rhythmus === EINMALIG.monate ? `einmalig im ${monatText(r.abMonat)}` : `${rhythmusName(r.rhythmus ?? 1)} ab ${monatText(r.abMonat)}${r.bisMonat ? ` bis ${monatText(r.bisMonat)}` : ""}`}
                        {" · "}ändern
                      </span>
                    </span>
                    <span className="shrink-0 tabular-nums">{centZuEuro(r.manuellCent ?? 0)}</span>
                  </summary>
                  <PostenFormular
                    heute={diesenMonat}
                    posten={{ schluessel: r.schluessel, name: r.name, betrag: centZuEingabe(r.manuellCent), rhythmus: r.rhythmus ?? 1, art: r.art ?? "FIX", ab: r.abMonat ?? "", bis: r.bisMonat ?? "" }}
                  />
                </details>
              </li>
            ))}
          </ul>
        )}
        <h3 className="mt-4 text-sm font-medium">Neu eintragen</h3>
        <PostenFormular heute={diesenMonat} />
        <p className="mt-2 text-xs text-muted-foreground">
          Nur eintragen, was hier noch nicht auftaucht – sonst zählt es doppelt. Ab 2027 den Nettobetrag nehmen.
        </p>
      </Kachel>

      <Kachel titel={`Alle Kosten ${jahr} nach Monat`} icon={Table2} ton="blau">
        <div className="-mx-4 overflow-x-auto px-4 md:-mx-5 md:px-5">
          <table className="w-full min-w-[58rem] text-sm tabular-nums">
            <thead className="text-xs text-muted-foreground">
              <tr className="border-b text-right">
                <th className="sticky left-0 bg-card py-2 text-left font-medium">Kostenart</th>
                {MONATE_KURZ.map((m) => (
                  <th key={m} className="py-2 pl-2 font-medium">
                    {m}
                  </th>
                ))}
                <th className="py-2 pl-3 font-medium">Summe</th>
              </tr>
            </thead>
            <tbody>
              {ARTEN.filter((a) => proArt(a.art).length).map((a) => (
                <Fragment key={a.art}>
                  <tr className="border-b text-right font-semibold">
                    <td className="sticky left-0 bg-card py-2 pr-2 text-left">{a.name}</td>
                    {monateSumme(proArt(a.art)).map((c, i) => (
                      <td key={i} className="py-2 pl-2">
                        {geld(c)}
                      </td>
                    ))}
                    <td className="py-2 pl-3">{centZuEuroRund(jahresSumme(a.art))}</td>
                  </tr>
                  {kategorien(a.art).map((k) => (
                    <tr key={k.name} className="border-b text-right text-muted-foreground">
                      <td className="sticky left-0 max-w-40 truncate bg-card py-1.5 pr-2 pl-3 text-left" title={k.name}>
                        {k.name}
                      </td>
                      {k.monate.map((c, i) => (
                        <td key={i} className="py-1.5 pl-2">
                          {geld(c)}
                        </td>
                      ))}
                      <td className="py-1.5 pl-3">{centZuEuroRund(k.summe)}</td>
                    </tr>
                  ))}
                </Fragment>
              ))}
            </tbody>
            <tfoot className="text-right">
              <tr className="border-t font-semibold">
                <td className="sticky left-0 bg-card py-2 text-left">Kosten gesamt</td>
                {monateSumme(eintraege).map((c, i) => (
                  <td key={i} className="py-2 pl-2">
                    {geld(c)}
                  </td>
                ))}
                <td className="py-2 pl-3">{centZuEuroRund(gesamt)}</td>
              </tr>
              <tr>
                <td className="sticky left-0 bg-card py-2 text-left">Umsatz</td>
                {umsatz.map((m) => (
                  <td key={m.monat} className="py-2 pl-2">
                    {geld(m.istCent)}
                  </td>
                ))}
                <td className="py-2 pl-3">{centZuEuroRund(umsatzCent)}</td>
              </tr>
              <tr className="border-t font-semibold">
                <td className="sticky left-0 bg-card py-2 text-left">Bleibt übrig</td>
                {monateSumme(eintraege).map((c, i) => {
                  const rest = umsatz[i].istCent - c;
                  return (
                    <td key={i} className={cn("py-2 pl-2", rest < 0 && "text-destructive")}>
                      {geld(rest)}
                    </td>
                  );
                })}
                <td className={cn("py-2 pl-3", umsatzCent < gesamt && "text-destructive")}>{centZuEuroRund(umsatzCent - gesamt)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          Aus Lexware nach Belegdatum, dazu deine Kosten ohne Beleg. „Bleibt übrig“ ist nicht dein Gewinn laut Steuer, dafür gilt die BWA in Lexware
          (Anschaffungen zählen dort verteilt über mehrere Jahre).
          {abgleich.letzterLauf &&
            ` Letzter Abgleich: ${abgleich.letzterLauf.toLocaleString("de-DE", { timeZone: "Europe/Berlin", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })} Uhr.`}
        </p>
      </Kachel>

      <Kachel titel="Wer bekommt das Geld? Einordnung ändern" icon={Tags} ton="gruen">
        <p className="mb-2 text-sm text-muted-foreground">
          Das Cockpit ordnet nach Kategorie und Regelmäßigkeit ein. Passt etwas nicht, wähl die richtige Kostenart – sie gilt auch für künftige Belege.
        </p>
        {ARTEN.map((a) => {
          const liste = proArt(a.art).filter((e) => !e.schluessel.startsWith("manuell:"));
          if (!liste.length) return null;
          return (
            <details key={a.art} className="border-t" open={a.art === "FIX"}>
              <summary className="flex cursor-pointer items-baseline justify-between gap-2 py-3 text-sm font-medium">
                <span>
                  {a.name} <span className="font-normal text-muted-foreground">({liste.length}) · {a.hinweis}</span>
                </span>
                <span className="tabular-nums">{centZuEuroRund(liste.reduce((s, e) => s + e.summeCent, 0))}</span>
              </summary>
              <ul className="mb-2 divide-y">
                {liste.map((e) => (
                  <li key={e.schluessel} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-2 text-sm">
                    <span className="min-w-0 flex-1 basis-40">
                      <span className="block truncate">{e.name}</span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {e.kategorie} · {e.belege === 1 ? "1 Beleg" : `${e.belege} Belege`}
                      </span>
                    </span>
                    <span className="tabular-nums">{centZuEuro(e.summeCent)}</span>
                    <Einordnung schluessel={e.schluessel} name={e.name} art={e.art} vonHand={e.vonHand} rhythmus={e.rhythmus} />
                  </li>
                ))}
              </ul>
            </details>
          );
        })}
        {!eintraege.length && <p className="py-4 text-center text-sm text-muted-foreground"><Coins className="mx-auto mb-1 size-5" /> Noch keine Ausgaben aus Lexware für {jahr}.</p>}
      </Kachel>
    </>
  );
}
