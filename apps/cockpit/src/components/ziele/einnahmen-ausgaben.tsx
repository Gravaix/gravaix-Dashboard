import { centZuEuroRund } from "@/lib/auftrag/geld";
import { cn } from "@/lib/utils";
import { MONATE } from "@/lib/ziele/monate";
import type { UmsatzMonatDaten } from "@/lib/ziele/umsatz";

function Zahl({ name, cent, rot }: { name: string; cent: number; rot?: boolean }) {
  return (
    <div className="rounded-lg bg-muted/60 px-3 py-2">
      <dt className="text-xs text-muted-foreground">{name}</dt>
      <dd className={cn("text-lg font-semibold tabular-nums", rot && "text-destructive")}>{centZuEuroRund(cent)}</dd>
    </div>
  );
}

/** Einnahmen und Ausgaben aus Lexware: Summen fürs Jahr und jeder Monat einzeln. */
export function EinnahmenAusgaben({ monate, vonHand, bisMonat, stand }: { monate: UmsatzMonatDaten[]; vonHand: number[]; bisMonat: number; stand: Date | null }) {
  const zeilen = monate.flatMap((m) => (m.lexware ? [{ monat: m.monat, ...m.lexware, ausgabenCent: m.lexware.ausgabenCent + vonHand[m.monat - 1] }] : []));
  const s = (feld: "umsatzCent" | "ausgabenCent" | "offenCent" | "ungeprueft") => zeilen.reduce((n, z) => n + z[feld], 0);
  const rest = s("umsatzCent") - s("ausgabenCent");
  const ungeprueft = s("ungeprueft");
  return (
    <>
      <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Zahl name="Einnahmen" cent={s("umsatzCent")} />
        <Zahl name="Ausgaben" cent={s("ausgabenCent")} />
        <Zahl name="Differenz" cent={rest} rot={rest < 0} />
        <Zahl name="Offene Rechnungen" cent={s("offenCent")} />
      </dl>
      <table className="mt-2 w-full text-sm tabular-nums">
        <thead className="text-xs text-muted-foreground">
          <tr className="border-b text-right">
            <th className="py-2 text-left font-medium">Monat</th>
            <th className="py-2 font-medium">Einnahmen</th>
            <th className="py-2 font-medium">Ausgaben</th>
            <th className="py-2 font-medium">Differenz</th>
          </tr>
        </thead>
        <tbody>
          {zeilen
            .filter((z) => z.monat <= bisMonat || z.umsatzCent || z.ausgabenCent)
            .map((z) => (
              <tr key={z.monat} className="border-b text-right last:border-0">
                <td className="py-2 text-left">{MONATE[z.monat - 1]}</td>
                <td className="py-2">{centZuEuroRund(z.umsatzCent)}</td>
                <td className="py-2">{centZuEuroRund(z.ausgabenCent)}</td>
                <td className={cn("py-2 font-medium", z.umsatzCent < z.ausgabenCent && "text-destructive")}>{centZuEuroRund(z.umsatzCent - z.ausgabenCent)}</td>
              </tr>
            ))}
        </tbody>
      </table>
      <p className="text-xs text-muted-foreground">
        Aus Lexware nach Belegdatum, dazu deine Kosten ohne Beleg von der Seite „Kosten“. Die Differenz ist nicht dein Gewinn laut Steuer (Abschreibungen, Privatanteile und Zahlungsdatum fehlen hier).
        {ungeprueft > 0 && ` ${ungeprueft === 1 ? "1 Beleg liegt" : `${ungeprueft} Belege liegen`} in Lexware noch unter „Zu prüfen“ und ${ungeprueft === 1 ? "zählt" : "zählen"} erst danach mit.`}
        {stand && ` Letzter Abgleich: ${stand.toLocaleString("de-DE", { timeZone: "Europe/Berlin", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })} Uhr, sonst alle 6 Stunden.`}
      </p>
    </>
  );
}
