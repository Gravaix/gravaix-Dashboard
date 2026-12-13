"use client";

import { Trash2 } from "lucide-react";
import { angebotLoeschen } from "@/app/(cockpit)/angebote/actions";
import { Button } from "@/components/ui/button";

export function AngebotLoeschen({ id, nummer }: { id: number; nummer: string }) {
  return (
    <form
      action={angebotLoeschen}
      onSubmit={(e) => {
        if (!confirm(`Angebot ${nummer} endgültig löschen?`)) e.preventDefault();
      }}
      className="mt-10 max-w-3xl border-t pt-6"
    >
      <input type="hidden" name="id" value={id} />
      <Button type="submit" variant="destructive" className="h-10 px-4">
        <Trash2 /> Angebot löschen
      </Button>
      <p className="mt-2 text-xs text-muted-foreground">
        Nur für Fehlversuche. Wurde das Angebot schon verschickt, besser stehen lassen – die Nummer wird nicht neu vergeben.
      </p>
    </form>
  );
}
