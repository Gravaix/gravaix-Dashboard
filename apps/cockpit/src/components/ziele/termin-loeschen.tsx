"use client";

import { Trash2 } from "lucide-react";
import { terminLoeschen } from "@/app/(cockpit)/ziele/actions";
import { Button } from "@/components/ui/button";

/** Termin löschen – mit Rückfrage. Der Eintrag im Kalender verschwindet mit. */
export function TerminLoeschen({ id, titel }: { id: number; titel: string }) {
  return (
    <form
      action={terminLoeschen}
      onSubmit={(e) => {
        if (!confirm(`Termin „${titel}“ löschen?\n\nDer Eintrag im Kalender verschwindet mit.`)) e.preventDefault();
      }}
      className="mt-10 max-w-2xl border-t pt-6"
    >
      <input type="hidden" name="id" value={id} />
      <Button type="submit" variant="destructive" className="h-10 px-4">
        <Trash2 /> Termin löschen
      </Button>
      <p className="mt-2 text-xs text-muted-foreground">Erledigte Termine besser nur abhaken – dann bleiben sie als Nachweis in der Liste.</p>
    </form>
  );
}
