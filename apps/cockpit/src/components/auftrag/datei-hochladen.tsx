"use client";

import { useRef, useState } from "react";
import { Camera, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Dateien auswählen → werden sofort hochgeladen. art „FOTO“: nur Bilder, am Handy mit Kamera. */
export function DateiHochladen({ auftragId, art = "VORLAGE", gross = false }: { auftragId: number; art?: "VORLAGE" | "FOTO"; gross?: boolean }) {
  const formRef = useRef<HTMLFormElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [laeuft, setLaeuft] = useState(false);
  const foto = art === "FOTO";

  return (
    <form
      ref={formRef}
      method="post"
      encType="multipart/form-data"
      action={`/api/auftraege/${auftragId}/dateien`}
      onSubmit={() => setLaeuft(true)}
    >
      <input type="hidden" name="art" value={art} />
      <input
        ref={inputRef}
        type="file"
        name="dateien"
        multiple
        // Am iPhone/Android: Auswahl „Foto aufnehmen“ oder „Fotomediathek“
        accept={foto ? "image/*" : undefined}
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.length) {
            setLaeuft(true);
            formRef.current?.submit();
          }
        }}
      />
      <Button
        type="button"
        variant={foto ? "default" : "outline"}
        size={gross ? "default" : "sm"}
        className={gross ? "h-10 px-4" : undefined}
        disabled={laeuft}
        onClick={() => inputRef.current?.click()}
      >
        {foto ? <Camera /> : <Upload />}
        {laeuft ? "Lädt hoch …" : foto ? "Foto aufnehmen" : "Dateien hinzufügen"}
      </Button>
    </form>
  );
}
