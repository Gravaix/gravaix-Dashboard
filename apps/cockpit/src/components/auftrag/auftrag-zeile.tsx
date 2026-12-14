import { Zeile } from "@/components/liste";
import type { Auftrag } from "@/generated/prisma/client";
import { centZuEuro } from "@/lib/auftrag/geld";
import { heuteTag, preisRechnung } from "@/lib/auftrag/steuer";

/** Deadline als kurzer Text; `eilig` = heute oder überfällig (rot). */
export function deadlineText(deadline: Date) {
  const tag = deadline.toISOString().slice(0, 10);
  const tage = Math.round((Date.parse(`${tag}T00:00:00Z`) - Date.parse(`${heuteTag()}T00:00:00Z`)) / 86_400_000);
  const datum = deadline.toLocaleDateString("de-DE", { timeZone: "UTC", day: "numeric", month: "short" });
  if (tage < 0) return { text: `überfällig seit ${datum}`, eilig: true };
  if (tage === 0) return { text: "heute fällig", eilig: true };
  if (tage === 1) return { text: "morgen fällig", eilig: false };
  return { text: `bis ${datum}`, eilig: false };
}

/** Ein Auftrag als Listenzeile: Titel, Kunde · Termin, rechts der Preis. */
export function AuftragZeile({ auftrag: a }: { auftrag: Auftrag }) {
  const offen = a.status !== "ERLEDIGT" && a.status !== "ABGESAGT";
  const d = a.deadline && offen ? deadlineText(a.deadline) : null;
  const unter = [a.kunde, a.quelle === "LASERGRAFICS" && "Lasergrafics", d?.text].filter(Boolean).join(" · ");
  return (
    <Zeile
      href={`/auftraege/${a.id}`}
      titel={a.titel}
      unter={unter}
      unterKlasse={d?.eilig ? "text-destructive" : undefined}
      wert={a.preisCent !== null ? centZuEuro(preisRechnung(a.preisCent, a.mwstSatz).brutto).replace(",00", "") : undefined}
    />
  );
}
