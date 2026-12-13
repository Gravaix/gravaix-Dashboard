"use client";

import { Camera } from "lucide-react";
import { dateiArtSetzen } from "@/app/(cockpit)/auftraege/actions";

/** Ein hochgeladenes Bild nachträglich zu den Fotos vom fertigen Stück verschieben. */
export function AlsFotoMarkieren({ dateiId, name }: { dateiId: number; name: string }) {
  return (
    <form action={dateiArtSetzen}>
      <input type="hidden" name="dateiId" value={dateiId} />
      <input type="hidden" name="art" value="FOTO" />
      <button
        type="submit"
        title="Ist ein Foto vom fertigen Stück"
        aria-label={`„${name}“ zu den Fotos vom fertigen Stück`}
        className="flex size-7 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
      >
        <Camera className="size-4" />
      </button>
    </form>
  );
}
