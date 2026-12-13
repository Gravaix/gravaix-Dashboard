"use client";

import { startTransition, useActionState, useState } from "react";
import { Check, PencilLine } from "lucide-react";
import { type EntscheidungStand, freigabeEntscheiden } from "@/app/f/[token]/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const FELD = "rounded-lg border bg-background px-3 py-2 text-base md:text-sm";

/** Kunde: „Passt so – freigeben“ oder „Änderung wünschen“. */
export function Entscheidung({ token }: { token: string }) {
  const [stand, ausfuehren, laeuft] = useActionState<EntscheidungStand, FormData>(freigabeEntscheiden, {});
  const [modus, setModus] = useState<"FREIGEBEN" | "AENDERUNG">("FREIGEBEN");

  if (stand.erledigt) return null; // Seite lädt mit dem Ergebnis neu

  return (
    <form
      className="grid gap-4 rounded-2xl bg-card p-4 ring-1 ring-border md:p-5"
      onSubmit={(e) => {
        e.preventDefault();
        const daten = new FormData(e.currentTarget);
        daten.set("entscheidung", modus);
        startTransition(() => ausfuehren(daten));
      }}
    >
      <input type="hidden" name="token" value={token} />
      <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Ihre Entscheidung">
        {(
          [
            ["FREIGEBEN", "Passt so", Check],
            ["AENDERUNG", "Änderung wünschen", PencilLine],
          ] as const
        ).map(([wert, name, Icon]) => (
          <button
            key={wert}
            type="button"
            role="radio"
            aria-checked={modus === wert}
            onClick={() => setModus(wert)}
            className={
              "flex items-center justify-center gap-2 rounded-xl px-3 py-3 text-sm font-medium ring-1 transition " +
              (modus === wert ? "bg-brand/15 text-brand ring-brand/60" : "text-muted-foreground ring-border hover:bg-muted")
            }
          >
            <Icon className="size-4" /> {name}
          </button>
        ))}
      </div>

      {modus === "AENDERUNG" ? (
        <div className="grid gap-1.5">
          <Label htmlFor="kommentar">Was soll geändert werden?</Label>
          <textarea id="kommentar" name="kommentar" rows={4} maxLength={4000} className={FELD} placeholder="z. B. Bitte „Müller“ mit ü statt ue, Logo etwas größer" required />
        </div>
      ) : (
        <>
          <label className="flex items-start gap-3 rounded-xl bg-muted/50 p-3 text-sm">
            <input type="checkbox" name="geprueft" className="mt-0.5 size-4 shrink-0" required />
            <span>
              Ich habe Text, Schreibweise und Position geprüft und gebe die Gravur so frei.
              <span className="mt-1 block text-xs text-muted-foreground">Gravuren sind dauerhaft und können nach der Fertigung nicht mehr geändert werden.</span>
            </span>
          </label>
          <div className="grid gap-1.5">
            <Label htmlFor="kommentar-f">Anmerkung (optional)</Label>
            <textarea id="kommentar-f" name="kommentar" rows={2} maxLength={4000} className={FELD} />
          </div>
        </>
      )}

      <div className="grid gap-1.5">
        <Label htmlFor="name">Ihr Name</Label>
        <Input id="name" name="name" autoComplete="name" className="h-10" placeholder="optional" />
      </div>

      {stand.fehler && (
        <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {stand.fehler}
        </p>
      )}
      <Button type="submit" disabled={laeuft} className="h-11 text-base">
        {laeuft ? "Wird gesendet …" : modus === "FREIGEBEN" ? "Gravur freigeben" : "Änderung senden"}
      </Button>
    </form>
  );
}
