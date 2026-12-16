"use client";

import { Plus, Trash2 } from "lucide-react";
import { useActionState } from "react";
import { fixpostenAnlegen, fixpostenLoeschen } from "@/app/(cockpit)/kosten/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { RHYTHMEN } from "@/lib/kosten/arten";

/** Feste Kosten ohne Beleg in Lexware eintragen, z. B. Miete. */
export function FixpostenFormular() {
  const [stand, aktion, laeuft] = useActionState(fixpostenAnlegen, {});
  return (
    <form key={stand.gespeichert} action={aktion} className="mt-2 grid gap-2 sm:grid-cols-[1fr_8rem_10rem_auto]">
      <Input name="name" aria-label="Name" placeholder="z. B. Miete Werkstatt" maxLength={120} className="h-10" />
      <Input name="betrag" aria-label="Betrag in Euro" placeholder="Betrag €" inputMode="decimal" className="h-10 text-right tabular-nums" />
      <select name="rhythmus" aria-label="Wie oft" defaultValue={1} className="h-10 rounded-lg border bg-background px-2 text-sm">
        {RHYTHMEN.map((r) => (
          <option key={r.monate} value={r.monate}>
            {r.name}
          </option>
        ))}
      </select>
      <Button type="submit" variant="outline" className="h-10" disabled={laeuft}>
        <Plus /> Eintragen
      </Button>
      {stand.fehler && <p className="text-sm text-destructive sm:col-span-4">{stand.fehler}</p>}
    </form>
  );
}

export function FixpostenLoeschen({ schluessel, name }: { schluessel: string; name: string }) {
  return (
    <form action={fixpostenLoeschen} onSubmit={(e) => !confirm(`„${name}“ aus den Fixkosten entfernen?`) && e.preventDefault()}>
      <input type="hidden" name="schluessel" value={schluessel} />
      <Button type="submit" variant="ghost" size="sm" title="Entfernen">
        <Trash2 /> <span className="sr-only">{name} entfernen</span>
      </Button>
    </form>
  );
}
