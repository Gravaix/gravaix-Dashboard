import Link from "next/link";
import { BellRing, Check, RotateCcw, X } from "lucide-react";
import { angebotStatusSetzen } from "@/app/(cockpit)/angebote/actions";
import { Marke } from "@/components/ton";
import { Button } from "@/components/ui/button";
import { ANGEBOT_STATUS } from "@/lib/angebot/angebot";
import { MAX_ERINNERUNGEN, NACHFASSEN_TAGE, tageOhneAntwort } from "@/lib/angebot/nachfassen";
import type { AngebotStatus } from "@/generated/prisma/client";

const DATUM = { timeZone: "Europe/Berlin", day: "2-digit", month: "2-digit", year: "numeric" } as const;

type Daten = {
  id: number;
  status: AngebotStatus;
  datum: Date;
  createdAt: Date;
  gesendetAm: Date | null;
  nachgefasstAm: Date | null;
  nachgefasst: number;
};

function StatusKnopf({ id, status, children, variant = "outline" }: { id: number; status: AngebotStatus; children: React.ReactNode; variant?: "outline" | "ghost" }) {
  return (
    <form action={angebotStatusSetzen}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="status" value={status} />
      <Button type="submit" variant={variant} className="h-10 px-4">
        {children}
      </Button>
    </form>
  );
}

/** Wo steht das Angebot: gesendet, nachgefasst, angenommen? Mit Knöpfen zum Abhaken. */
export function AngebotStatusLeiste({ a, auftragFertig }: { a: Daten; auftragFertig: boolean }) {
  const s = ANGEBOT_STATUS[a.status];
  const verlauf = [
    a.gesendetAm ? `per Mail gesendet am ${a.gesendetAm.toLocaleDateString("de-DE", DATUM)}` : "noch nicht aus dem Cockpit gesendet",
    a.nachgefasst > 0 && a.nachgefasstAm && `${a.nachgefasst}× nachgefasst, zuletzt am ${a.nachgefasstAm.toLocaleDateString("de-DE", DATUM)}`,
  ].filter(Boolean);
  const tage = tageOhneAntwort(a);
  const faellig = a.status === "OFFEN" && !auftragFertig && tage >= NACHFASSEN_TAGE;

  return (
    <section className="mb-6 grid max-w-3xl gap-3 rounded-2xl bg-card p-4 ring-1 ring-border">
      <div className="flex flex-wrap items-center gap-2">
        <Marke ton={s.ton}>{s.name}</Marke>
        <span className="text-sm text-muted-foreground">{verlauf.join(" · ")}</span>
      </div>
      {faellig && (
        <p className="flex items-start gap-2 text-sm text-ton-gold">
          <BellRing className="mt-0.5 size-4 shrink-0" />
          {a.nachgefasst >= MAX_ERINNERUNGEN
            ? `Schon ${a.nachgefasst}× erinnert und seit ${tage} Tagen keine Antwort – Zeit, es abzuhaken.`
            : `Seit ${tage} Tagen keine Rückmeldung – kurz nachfassen?`}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        {a.status === "OFFEN" ? (
          <>
            <Button
              variant={faellig && a.nachgefasst < MAX_ERINNERUNGEN ? "default" : "outline"}
              className="h-10 px-4"
              nativeButton={false}
              render={<Link href={`/mails/neu?angebot=${a.id}&nachfassen=1`} />}
            >
              <BellRing /> Nachfassen
            </Button>
            <StatusKnopf id={a.id} status="ANGENOMMEN">
              <Check /> Angenommen
            </StatusKnopf>
            <StatusKnopf id={a.id} status="ABGELEHNT">
              <X /> Abgelehnt
            </StatusKnopf>
          </>
        ) : (
          <StatusKnopf id={a.id} status="OFFEN" variant="ghost">
            <RotateCcw /> Wieder auf offen
          </StatusKnopf>
        )}
      </div>
      {a.status === "OFFEN" && (
        <p className="text-xs text-muted-foreground">
          „Angenommen“ schiebt den Auftrag in die Produktion, „Abgelehnt“ sagt ihn ab (wenn kein anderes Angebot mehr offen ist).
        </p>
      )}
    </section>
  );
}
