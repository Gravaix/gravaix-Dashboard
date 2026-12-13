"use client";

import { startTransition, useActionState, useState } from "react";
import { CheckCircle2, Plus, Trash2 } from "lucide-react";
import { type PreisStand, staffelnSpeichern } from "@/app/(cockpit)/preise/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function StaffelFormular({ staffeln }: { staffeln: { abMenge: number; rabattProzent: number }[] }) {
  const [stand, ausfuehren, laeuft] = useActionState<PreisStand, FormData>(staffelnSpeichern, {});
  const [zeilen, setZeilen] = useState(staffeln.map((s) => ({ ab: String(s.abMenge), rabatt: String(s.rabattProzent) })));
  return (
    <form
      className="grid gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        const daten = new FormData(e.currentTarget);
        startTransition(() => ausfuehren(daten));
      }}
    >
      {zeilen.map((z, i) => (
        <div key={i} className="flex items-center gap-2 text-sm">
          <span className="text-muted-foreground">ab</span>
          <Input
            name="abMenge"
            inputMode="numeric"
            value={z.ab}
            onChange={(e) => setZeilen((alt) => alt.map((x, j) => (j === i ? { ...x, ab: e.target.value } : x)))}
            className="h-10 w-20"
            aria-label={`Staffel ${i + 1}: ab Stück`}
          />
          <span className="text-muted-foreground">Stück</span>
          <Input
            name="rabatt"
            inputMode="numeric"
            value={z.rabatt}
            onChange={(e) => setZeilen((alt) => alt.map((x, j) => (j === i ? { ...x, rabatt: e.target.value } : x)))}
            className="h-10 w-16"
            aria-label={`Staffel ${i + 1}: Rabatt in Prozent`}
          />
          <span className="text-muted-foreground">% Rabatt</span>
          <Button type="button" variant="ghost" size="icon" aria-label="Staffel entfernen" onClick={() => setZeilen((alt) => alt.filter((_, j) => j !== i))}>
            <Trash2 />
          </Button>
        </div>
      ))}
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" className="h-10" onClick={() => setZeilen((alt) => [...alt, { ab: "", rabatt: "" }])}>
          <Plus /> Staffel
        </Button>
        <Button type="submit" disabled={laeuft} className="h-10 px-4">
          {laeuft ? "Speichert …" : "Staffeln speichern"}
        </Button>
      </div>
      {stand.fehler && (
        <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {stand.fehler}
        </p>
      )}
      {stand.gespeichert && !laeuft && (
        <p role="status" className="flex items-center gap-2 text-sm text-ton-gruen">
          <CheckCircle2 className="size-4" /> Gespeichert.
        </p>
      )}
    </form>
  );
}
