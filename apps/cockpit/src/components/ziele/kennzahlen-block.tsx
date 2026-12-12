import { Fortschritt } from "@/components/ziele/fortschritt";
import { centZuEuroRund } from "@/lib/auftrag/geld";
import { cn } from "@/lib/utils";
import type { Kennzahlen } from "@/lib/ziele/kennzahlen";
import { MATERIAL_QUOTE_PLAN } from "@/lib/ziele/plan";

function Kachel({ titel, wert, zeile, className, warnung }: { titel: string; wert: string; zeile?: React.ReactNode; className?: string; warnung?: boolean }) {
  return (
    <div className={cn("rounded-xl bg-muted/60 p-3", className)}>
      <p className="text-xs text-muted-foreground">{titel}</p>
      <p className={cn("mt-1 text-2xl font-semibold tracking-tight", warnung && "text-destructive")}>{wert}</p>
      {zeile && <p className="mt-0.5 text-xs text-muted-foreground">{zeile}</p>}
    </div>
  );
}

function QuelleZeile({ name, ist, plan, gesamt }: { name: string; ist: number; plan?: number; gesamt: number }) {
  return (
    <div className="grid gap-1.5">
      <p className="flex flex-wrap justify-between gap-x-2 text-sm">
        <span>{name}</span>
        <span className="tabular-nums">
          <span className="font-medium">{centZuEuroRund(ist)}</span>
          <span className="text-muted-foreground">
            {plan ? ` von ${centZuEuroRund(plan)}` : gesamt > 0 ? ` · ${Math.round((ist / gesamt) * 100)} %` : ""}
          </span>
        </span>
      </p>
      {plan ? <Fortschritt ist={ist} ziel={plan} /> : <Fortschritt ist={ist} ziel={gesamt} />}
    </div>
  );
}

/** Messgrößen aus dem Geschäftsplan, berechnet aus dem Auftragsboard. */
export function KennzahlenBlock({ k }: { k: Kennzahlen }) {
  const gesamtQuelle = k.quelle.ist.LASERGRAFICS + k.quelle.ist.EIGEN;
  const m = k.marketing;
  return (
    <div className="grid gap-3">
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        <Kachel titel="Anfragen" wert={String(k.anfragen.anzahl)} zeile={k.anfragen.offen ? `${k.anfragen.offen} noch offen` : "neue Aufträge im Jahr"} />
        <Kachel
          titel="Auftragsquote"
          wert={k.quote.prozent === null ? "–" : `${k.quote.prozent} %`}
          zeile={`${k.quote.gewonnen} angenommen · ${k.quote.abgesagt} abgesagt`}
        />
        <Kachel titel="Neukunden" wert={String(k.neukunden)} zeile="erster Auftrag in diesem Jahr" />
        <Kachel
          titel="Stammkunden"
          wert={k.stammkunden.von ? `${k.stammkunden.anzahl} von ${k.stammkunden.von}` : "–"}
          zeile={k.stammkunden.umsatzAnteil === null ? "Kunden mit 2+ Aufträgen" : `${k.stammkunden.umsatzAnteil} % vom Umsatz`}
        />
        <Kachel
          titel="Ø Auftragswert"
          wert={k.durchschnittCent === null ? "–" : centZuEuroRund(k.durchschnittCent)}
          zeile={`${k.erledigtAnzahl} erledigt`}
        />
        <Kachel
          titel="Materialquote"
          wert={k.material.prozent === null ? "–" : `${k.material.prozent.toLocaleString("de-DE")} %`}
          warnung={k.material.prozent !== null && k.material.prozent > MATERIAL_QUOTE_PLAN}
          zeile={k.material.von ? `Plan ${MATERIAL_QUOTE_PLAN} % · aus ${k.material.mit} von ${k.material.von} Aufträgen` : `Plan ${MATERIAL_QUOTE_PLAN} %`}
        />
        <div className="col-span-2 grid content-start gap-2 rounded-xl bg-muted/60 p-3">
          <p className="text-xs text-muted-foreground">Marketing</p>
          {m.budgetCent > 0 ? (
            <>
              <p className="text-sm">
                <span className="text-2xl font-semibold tracking-tight">{centZuEuroRund(m.ausgabenCent)}</span>
                <span className="text-muted-foreground"> von {centZuEuroRund(m.budgetCent)} Budget</span>
              </p>
              <Fortschritt ist={m.ausgabenCent} ziel={m.budgetCent} soll={m.budgetBisHeuteCent} />
              <p className="text-xs text-muted-foreground">
                Bis jetzt eingeplant: {centZuEuroRund(m.budgetBisHeuteCent)} · Ausgaben unter „Ziele & Korrekturen“ eintragen
              </p>
            </>
          ) : (
            <p className="text-sm">
              <span className="text-2xl font-semibold tracking-tight">{centZuEuroRund(m.ausgabenCent)}</span>
              <span className="text-muted-foreground"> ausgegeben · kein Budget im Plan</span>
            </p>
          )}
        </div>
      </div>

      <div className="grid gap-3 rounded-xl bg-muted/60 p-3">
        <p className="text-xs text-muted-foreground">
          Umsatz nach Quelle{k.quelle.plan ? " – Plan: 60 % Lasergrafics-Übernahme, 40 % eigene Kunden" : ""}
        </p>
        <QuelleZeile name="Lasergrafics-Übernahme" ist={k.quelle.ist.LASERGRAFICS} plan={k.quelle.plan?.LASERGRAFICS} gesamt={gesamtQuelle} />
        <QuelleZeile name="Eigene Kunden" ist={k.quelle.ist.EIGEN} plan={k.quelle.plan?.EIGEN} gesamt={gesamtQuelle} />
      </div>
    </div>
  );
}
