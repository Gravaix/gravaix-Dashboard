"use client";

import { Trash2 } from "lucide-react";
import { auftragLoeschen } from "@/app/(cockpit)/auftraege/actions";
import { Button } from "@/components/ui/button";

/** Auftrag löschen – mit Rückfrage, weil es nicht rückgängig zu machen ist. */
export function AuftragLoeschen({ id, titel }: { id: number; titel: string }) {
  return (
    <form
      action={auftragLoeschen}
      onSubmit={(e) => {
        if (!confirm(`Auftrag „${titel}“ mit allen Dateien endgültig löschen?\n\nDie verknüpfte Mail bleibt im Postfach.`)) e.preventDefault();
      }}
      className="mt-10 max-w-2xl border-t pt-6"
    >
      <input type="hidden" name="id" value={id} />
      <Button type="submit" variant="destructive" className="h-10 px-4">
        <Trash2 /> Auftrag löschen
      </Button>
      <p className="mt-2 text-xs text-muted-foreground">Z. B. für Test-Aufträge. Erledigte Aufträge besser auf „Erledigt“ lassen – sie zählen zum Umsatz.</p>
    </form>
  );
}
