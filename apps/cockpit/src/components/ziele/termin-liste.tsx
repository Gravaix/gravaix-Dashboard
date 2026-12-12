import Link from "next/link";
import { Check, RotateCcw } from "lucide-react";
import type { PlanTermin } from "@/generated/prisma/client";
import { terminErledigt } from "@/app/(cockpit)/ziele/actions";
import { Button } from "@/components/ui/button";
import { centZuEuro, centZuEuroRund } from "@/lib/auftrag/geld";
import { tagName } from "@/lib/kalender/zeit";
import { cn } from "@/lib/utils";
import { ART_NAME } from "@/lib/ziele/termin-arten";

function tageBis(heute: string, tag: string) {
  return Math.round((Date.parse(`${tag}T00:00:00Z`) - Date.parse(`${heute}T00:00:00Z`)) / 86_400_000);
}

function abstand(n: number) {
  if (n === 0) return "heute";
  if (n === 1) return "morgen";
  if (n === -1) return "seit gestern";
  if (n < 0) return `seit ${-n} Tagen`;
  return `in ${n} Tagen`;
}

/** Eine Zeile pro Termin: Datum, Titel, Betrag, Abstand und Knopf „Erledigt“. */
export function TerminListe({ termine, heute, bearbeiten = false }: { termine: PlanTermin[]; heute: string; bearbeiten?: boolean }) {
  return (
    <ul className="divide-y">
      {termine.map((t) => {
        const tag = t.datum.toISOString().slice(0, 10);
        const n = tageBis(heute, tag);
        const faellig = !t.erledigt && n <= 0;
        const bald = !t.erledigt && n > 0 && n <= 14;
        return (
          <li key={t.id} className={cn("flex items-center gap-3 py-2.5", t.erledigt && "text-muted-foreground")}>
            <div className="w-20 shrink-0 text-sm tabular-nums">
              <span className="block font-medium">{tagName(tag, { day: "2-digit", month: "2-digit", year: "numeric" })}</span>
              {!t.erledigt && (
                <span className={cn("block text-xs", faellig ? "font-medium text-destructive" : bald ? "text-foreground" : "text-muted-foreground")}>
                  {abstand(n)}
                </span>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className={cn("text-sm font-medium", t.erledigt && "line-through")}>
                {bearbeiten ? (
                  <Link href={`/ziele/termine/${t.id}`} className="hover:underline">
                    {t.titel}
                  </Link>
                ) : (
                  t.titel
                )}
              </p>
              <p className="truncate text-xs text-muted-foreground">
                {ART_NAME[t.art]}
                {t.betragCent !== null && ` · ${t.betragCent % 100 ? centZuEuro(t.betragCent) : centZuEuroRund(t.betragCent)}`}
                {t.notiz && ` · ${t.notiz}`}
              </p>
            </div>
            <form action={terminErledigt}>
              <input type="hidden" name="id" value={t.id} />
              {t.erledigt ? (
                <>
                  <input type="hidden" name="erledigt" value="nein" />
                  <Button type="submit" variant="ghost" size="sm" title="Wieder öffnen">
                    <RotateCcw /> <span className="sr-only sm:not-sr-only">Öffnen</span>
                  </Button>
                </>
              ) : (
                <Button type="submit" variant="outline" size="sm" title="Als erledigt abhaken">
                  <Check /> <span className="sr-only sm:not-sr-only">Erledigt</span>
                </Button>
              )}
            </form>
          </li>
        );
      })}
    </ul>
  );
}
