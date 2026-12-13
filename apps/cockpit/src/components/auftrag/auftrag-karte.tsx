import Link from "next/link";
import { CalendarClock, ChevronLeft, ChevronRight } from "lucide-react";
import { statusSetzen } from "@/app/(cockpit)/auftraege/actions";
import type { Auftrag } from "@/generated/prisma/client";
import { centZuEuro } from "@/lib/auftrag/geld";
import { auftragNummer, nachbar, statusName } from "@/lib/auftrag/status";
import { heuteTag, preisRechnung } from "@/lib/auftrag/steuer";
import { Marke, type Ton } from "@/components/ton";
import { cn } from "@/lib/utils";

function deadlineAnzeige(deadline: Date, erledigt: boolean): { text: string; ton: Ton } {
  const tag = deadline.toISOString().slice(0, 10);
  const heute = heuteTag();
  const tage = Math.round((Date.parse(`${tag}T00:00:00Z`) - Date.parse(`${heute}T00:00:00Z`)) / 86_400_000);
  const text = deadline.toLocaleDateString("de-DE", { timeZone: "UTC", day: "numeric", month: "short" });
  if (erledigt) return { text, ton: "grau" };
  if (tage < 0) return { text: `überfällig (${text})`, ton: "rot" };
  if (tage === 0) return { text: "heute", ton: "rot" };
  if (tage === 1) return { text: "morgen", ton: "gold" };
  if (tage <= 3) return { text: `in ${tage} Tagen`, ton: "gold" };
  return { text, ton: "grau" };
}

function PfeilKnopf({ id, status, richtung }: { id: number; status: Auftrag["status"]; richtung: 1 | -1 }) {
  const ziel = nachbar(status, richtung);
  if (!ziel) return <span className="size-7" />;
  const Symbol = richtung === 1 ? ChevronRight : ChevronLeft;
  return (
    <form action={statusSetzen}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="status" value={ziel} />
      <button
        type="submit"
        title={`Nach „${statusName(ziel)}“`}
        aria-label={`Nach „${statusName(ziel)}“ schieben`}
        className="flex size-7 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-brand"
      >
        <Symbol className="size-4" />
      </button>
    </form>
  );
}

export function AuftragKarte({ auftrag }: { auftrag: Auftrag }) {
  const erledigt = auftrag.status === "ERLEDIGT";
  const deadline = auftrag.deadline && deadlineAnzeige(auftrag.deadline, erledigt);

  return (
    <li className={cn("overflow-hidden rounded-xl border bg-card transition-colors hover:border-brand/40", erledigt && "opacity-60")}>
      <Link href={`/auftraege/${auftrag.id}`} className="block px-3 pt-3 pb-1">
        <span className="text-xs text-muted-foreground tabular-nums">{auftragNummer(auftrag.id)}</span>
        <span className="mt-0.5 block text-sm font-semibold break-words">{auftrag.titel}</span>
        <span className="block truncate text-sm text-muted-foreground">{auftrag.kunde}</span>
        {auftrag.quelle === "LASERGRAFICS" && (
          <Marke ton="gold" className="mt-1 px-2 text-[11px]">Lasergrafics</Marke>
        )}
        {(auftrag.menge || auftrag.produkt) && (
          <span className="block truncate text-xs text-muted-foreground">
            {[auftrag.menge && `${auftrag.menge.toLocaleString("de-DE")} ×`, auftrag.produkt].filter(Boolean).join(" ")}
          </span>
        )}
        {auftrag.preisCent !== null && (
          <span className="mt-1.5 block text-[15px] font-bold tracking-tight tabular-nums">
            {centZuEuro(preisRechnung(auftrag.preisCent, auftrag.mwstSatz).brutto)}
            {auftrag.mwstSatz !== null && <span className="font-normal text-muted-foreground"> brutto</span>}
          </span>
        )}
        {deadline && (
          <Marke ton={deadline.ton} className="mt-1.5 gap-1 px-2 font-medium">
            <CalendarClock className="size-3.5" />
            {deadline.text}
          </Marke>
        )}
      </Link>
      <div className="flex items-center justify-between px-1.5 pb-1.5">
        <PfeilKnopf id={auftrag.id} status={auftrag.status} richtung={-1} />
        <PfeilKnopf id={auftrag.id} status={auftrag.status} richtung={1} />
      </div>
    </li>
  );
}
