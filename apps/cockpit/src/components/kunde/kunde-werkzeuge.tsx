"use client";

import { Merge, Trash2 } from "lucide-react";
import { kundeLoeschen, kundeZusammenfuehren } from "@/app/(cockpit)/kunden/actions";
import { Button } from "@/components/ui/button";

/** Doppelte zusammenführen, leere Kunden löschen. */
export function KundeWerkzeuge({
  id,
  name,
  auftraege,
  andere,
}: {
  id: number;
  name: string;
  auftraege: number;
  andere: { id: number; name: string }[];
}) {
  return (
    <div className="mt-10 grid gap-6 border-t pt-6">
      {andere.length > 0 && (
        <form
          action={kundeZusammenfuehren}
          onSubmit={(e) => {
            const ziel = new FormData(e.currentTarget).get("ziel");
            const zielName = andere.find((k) => String(k.id) === ziel)?.name;
            if (!zielName || !confirm(`„${name}“ in „${zielName}“ überführen?\n\nAlle Aufträge wandern mit, „${name}“ verschwindet aus der Kartei.`))
              e.preventDefault();
          }}
          className="grid gap-2"
        >
          <input type="hidden" name="id" value={id} />
          <label htmlFor="ziel" className="text-sm font-medium">
            Doppelt angelegt? Zusammenführen mit …
          </label>
          <div className="flex flex-wrap gap-2">
            <select id="ziel" name="ziel" required defaultValue="" className="h-10 min-w-0 flex-1 rounded-lg border bg-background px-3 text-sm sm:max-w-xs">
              <option value="" disabled>
                Kunde wählen
              </option>
              {andere.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.name}
                </option>
              ))}
            </select>
            <Button type="submit" variant="outline" className="h-10 px-4">
              <Merge /> Zusammenführen
            </Button>
          </div>
        </form>
      )}
      {auftraege === 0 && (
        <form
          action={kundeLoeschen}
          onSubmit={(e) => {
            if (!confirm(`Kunde „${name}“ löschen?`)) e.preventDefault();
          }}
        >
          <input type="hidden" name="id" value={id} />
          <Button type="submit" variant="destructive" className="h-10 px-4">
            <Trash2 /> Kunde löschen
          </Button>
        </form>
      )}
    </div>
  );
}
