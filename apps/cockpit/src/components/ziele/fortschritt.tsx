import { cn } from "@/lib/utils";

/**
 * Fortschrittsbalken Ist/Ziel. Optional eine Marke „hier solltest du heute sein“.
 * Über 100 % bleibt der Balken voll.
 */
export function Fortschritt({ ist, ziel, soll, className }: { ist: number; ziel: number; soll?: number; className?: string }) {
  const anteil = ziel > 0 ? Math.min(ist / ziel, 1) : 0;
  const sollAnteil = soll !== undefined && ziel > 0 ? Math.min(soll / ziel, 1) : null;
  return (
    <div
      className={cn("relative h-2 w-full rounded-full bg-brand/15", className)}
      role="meter"
      aria-valuemin={0}
      aria-valuemax={ziel}
      aria-valuenow={ist}
      aria-label="Fortschritt zum Ziel"
    >
      <div className="h-full rounded-full bg-brand" style={{ width: `${anteil * 100}%` }} />
      {sollAnteil !== null && sollAnteil > 0 && sollAnteil < 1 && (
        <div className="absolute -top-1 h-4 w-0.5 rounded-full bg-foreground/60" style={{ left: `${sollAnteil * 100}%` }} title="Stand laut Plan heute" />
      )}
    </div>
  );
}
